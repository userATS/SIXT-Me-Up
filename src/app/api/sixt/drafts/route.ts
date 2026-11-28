import { createMCPClient } from "@/lib/mcp";
import { z } from "zod";

const DraftRequest = z.object({
  offerId: z.string().trim().min(1).max(200),
  offerMatrixId: z.string().trim().min(1).max(200),
});

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = DraftRequest.safeParse(body);

  if (!parsed.success) {
    return Response.json(
      { error: "Select a valid SIXT offer first." },
      { status: 400 }
    );
  }

  try {
    const client = await createMCPClient();

    try {
      const result = await client.callTool({
        name: "CreateBooking",
        arguments: {
          offer_id: parsed.data.offerId,
          offer_matrix_id: parsed.data.offerMatrixId,
          currency: "EUR",
          language: "en",
        },
      });

      const draft = z.object({
  booking_id: z.string().min(1),
}).safeParse(result.structuredContent);

if (result.isError || !draft.success) {
        console.error("SIXT draft response:", result);
        return Response.json(
          { error: "SIXT did not return a draft ID. Check the Terminal." },
          { status: 502 }
        );
      }

      return Response.json({ bookingId: draft.data.booking_id });
    } finally {
      await client.close();
    }
  } catch (error) {
    console.error("SIXT draft error:", error);
    return Response.json(
      { error: "Could not create the SIXT draft. Check the Terminal." },
      { status: 502 }
    );
  }
}