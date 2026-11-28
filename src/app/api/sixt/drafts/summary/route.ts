import { createMCPClient } from "@/lib/mcp";

export async function GET(request: Request) {
  const bookingId = new URL(request.url).searchParams
    .get("bookingId")
    ?.trim();

  if (!bookingId || bookingId.length > 200) {
    return Response.json(
      { error: "Enter a valid SIXT draft ID." },
      { status: 400 }
    );
  }

  try {
    const client = await createMCPClient();

    try {
      const result = await client.callTool({
        name: "GetBookingSummary",
        arguments: {
          booking_id: bookingId,
          currency: "EUR",
          language: "en",
        },
      });

      if (result.isError) {
        console.error("SIXT summary response:", result);
        return Response.json(
          { error: "SIXT could not return the summary. Check the Terminal." },
          { status: 502 }
        );
      }

      return Response.json(result.structuredContent ?? result.content);
    } finally {
      await client.close();
    }
  } catch (error) {
    console.error("SIXT summary error:", error);
    return Response.json(
      { error: "Could not load the SIXT summary." },
      { status: 502 }
    );
  }
}