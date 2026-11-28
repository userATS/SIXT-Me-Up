import { createMCPClient } from "@/lib/mcp";
import { z } from "zod";

const Confirmation = z.object({
  bookingId: z.string().uuid(),
  totalPrice: z.string().min(1).max(100),
  confirmed: z.literal(true),
  consentIds: z.array(z.string().min(1)).max(30),
});

export async function POST(request: Request) {
  const parsed = Confirmation.safeParse(await request.json().catch(() => null));

  if (!parsed.success) {
    return Response.json({ error: "Review and approve the test booking." }, { status: 400 });
  }

  const { bookingId, totalPrice, consentIds } = parsed.data;

  try {
    const client = await createMCPClient();

    try {
      const summary = await client.callTool({
        name: "GetBookingSummary",
        arguments: { booking_id: bookingId, currency: "EUR", language: "en" },
      });

      const current = summary.structuredContent;

      if (
        summary.isError ||
        current?.booking_id !== bookingId ||
        current.total_price !== totalPrice ||
        current.next_step !== "ConfirmBooking" ||
        !Array.isArray(current.missing_driver_fields) ||
        current.missing_driver_fields.length !== 0 ||
        !Array.isArray(current.terms)
      ) {
        return Response.json(
          { error: "The draft or price changed. Reload and review the summary." },
          { status: 409 },
        );
      }

      const requiredIds = current.terms
        .filter((term) => term.required === true && term.confirmation !== "none")
        .map((term) => term.consent_id);

      if (
        !requiredIds.every((id) => consentIds.includes(id)) ||
        !consentIds.every((id) => requiredIds.includes(id))
      ) {
        return Response.json(
          { error: "Review and accept the current required SIXT terms." },
          { status: 409 },
        );
      }

      const result = await client.callTool({
        name: "ConfirmBooking",
        arguments: {
          booking_id: bookingId,
          confirmed: true,
          agreed_total_price: totalPrice,
          consent_ids: consentIds,
          currency: "EUR",
          language: "en",
        },
      });

      const reservationId = result.structuredContent?.reservation_id;
      if (result.isError || typeof reservationId !== "string" || !reservationId) {
        return Response.json(
          { error: "SIXT did not return a reservation ID. Check the booking status before retrying." },
          { status: 502 },
        );
      }

      return Response.json({ reservationId });
    } finally {
      await client.close();
    }
  } catch (error) {
    console.error("SIXT confirmation failed:", error);
    return Response.json(
      { error: "Confirmation could not be verified. Check the booking status before retrying." },
      { status: 502 },
    );
  }
}