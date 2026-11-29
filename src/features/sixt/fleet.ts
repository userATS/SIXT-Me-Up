import { z } from "zod";

import {
  callSixtTool,
  type SixtMCPClient,
} from "./client";

const MAX_PAGES = 20;
const MAX_ATTEMPTS = 2;

const PageSchema = z.object({
  offers: z.array(z.unknown()),

  offer_matrix_id: z.string().min(1),

  pickup_location: z.string(),
  return_location: z.string(),

  pickup_date_time: z.string(),
  return_date_time: z.string(),

  total_offers: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  page_size: z.number().int().positive(),
  total_pages: z.number().int().nonnegative(),
  has_more: z.boolean(),

  next_step: z.string(),
}).passthrough();

type FleetPage = z.infer<typeof PageSchema>;

function errorDetails(error: unknown) {
  return {
    name:
      error instanceof Error
        ? error.name
        : "UnknownError",

    message:
      error instanceof Error
        ? error.message.slice(0, 500)
        : "Unknown error",

    issues:
      error instanceof z.ZodError
        ? error.issues.map(issue => ({
            path: issue.path.join("."),
            code: issue.code,
          }))
        : undefined,
  };
}

function verifyPage(
  page: FleetPage,
  expectedPage: number,
  initialPage?: FleetPage
) {
  if (page.page !== expectedPage) {
    throw new Error(
      `Expected page ${expectedPage}, received ${page.page}.`
    );
  }

  if (initialPage) {
    if (
      page.offer_matrix_id !==
      initialPage.offer_matrix_id
    ) {
      throw new Error(
        "SIXT returned a different offer matrix."
      );
    }

    if (
      page.pickup_location !== initialPage.pickup_location ||
      page.return_location !== initialPage.return_location ||
      page.pickup_date_time !== initialPage.pickup_date_time ||
      page.return_date_time !== initialPage.return_date_time
    ) {
      throw new Error(
        "SIXT returned inconsistent rental details."
      );
    }

    if (
      page.total_pages !== initialPage.total_pages ||
      page.total_offers !== initialPage.total_offers
    ) {
      throw new Error(
        "SIXT returned inconsistent pagination metadata."
      );
    }
  }

  for (const offer of page.offers) {
    if (
      typeof offer === "object" &&
      offer !== null &&
      "offer_matrix_id" in offer &&
      typeof offer.offer_matrix_id === "string" &&
      offer.offer_matrix_id !== page.offer_matrix_id
    ) {
      throw new Error(
        "An offer belongs to a different matrix."
      );
    }
  }
}

export async function fetchSixtFleet(
  client: SixtMCPClient,
  args: Record<string, unknown>
) {
  const startedAt = Date.now();

  const initialResult = await callSixtTool(
    client,
    "GetOffers",
    {
      ...args,
      page: 1,
    }
  );

  const initialPage = PageSchema.parse(
    initialResult.structuredContent
  );

  verifyPage(initialPage, 1);

  const allOffers = [...initialPage.offers];

  const fetchedPages = new Set<number>([1]);

  const failedPages: number[] = [];

  const totalPages = Math.max(
    1,
    initialPage.total_pages
  );

  const pagesToFetch = Math.min(
    totalPages,
    MAX_PAGES
  );

  let lastPage = initialPage;

  console.info("[SIXT Fleet] Search started", {
    matrixId: initialPage.offer_matrix_id,
    totalOffers: initialPage.total_offers,
    totalPages,
    initialOffers: initialPage.offers.length,
  });

  for (
    let pageNumber = 2;
    pageNumber <= pagesToFetch;
    pageNumber++
  ) {
    let fetched = false;

    for (
      let attempt = 1;
      attempt <= MAX_ATTEMPTS;
      attempt++
    ) {
      try {
        const response = await callSixtTool(
          client,
          "GetOffers",
          {
            ...args,

            offer_matrix_id:
              initialPage.offer_matrix_id,

            page: pageNumber,
          }
        );

        const page = PageSchema.parse(
          response.structuredContent
        );

        verifyPage(
          page,
          pageNumber,
          initialPage
        );

        allOffers.push(...page.offers);

        fetchedPages.add(pageNumber);

        lastPage = page;

        fetched = true;

        break;

      } catch (error) {
        console.warn(
          "[SIXT Fleet] Page request failed",
          {
            page: pageNumber,
            attempt,
            ...errorDetails(error),
          }
        );
      }
    }

    if (!fetched) {
      failedPages.push(pageNumber);

      // Continue with the remaining pages.
      // Never discard previously verified data.

      console.warn(
        "[SIXT Fleet] Page unavailable",
        {
          page: pageNumber,
        }
      );
    }
  }

  let lastContiguousPage = 1;

  while (
    fetchedPages.has(lastContiguousPage + 1)
  ) {
    lastContiguousPage += 1;
  }

  const complete =
    fetchedPages.size === totalPages &&
    failedPages.length === 0 &&
    !lastPage.has_more &&
    allOffers.length === initialPage.total_offers;

  console.info("[SIXT Fleet] Search complete", {
    matrixId: initialPage.offer_matrix_id,

    totalProviderOffers:
      initialPage.total_offers,

    totalPages,

    pagesFetched:
      fetchedPages.size,

    receivedOffers:
      allOffers.length,

    failedPages,

    complete,

    durationMs:
      Date.now() - startedAt,
  });

  // Preserve the existing MCP result contract.
  // The structured content now contains the
  // combined pages of the same offer matrix.

  const result = {
    ...initialResult,

    structuredContent: {
      ...initialPage,

      offers: allOffers,

      page: lastContiguousPage,

      has_more: !complete,
    },
  };

  return {
    result,

    pagesFetched: fetchedPages.size,

    totalPages,

    failedPages,

    complete,
  };
}