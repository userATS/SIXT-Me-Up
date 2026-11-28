import { createMCPClient } from "@/lib/mcp";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("query")?.trim();

  if (!query) {
    return Response.json(
      { error: "Enter a station or city." },
      { status: 400 }
    );
  }

  try {
    const client = await createMCPClient();

    try {
      const result = await client.callTool({
        name: "SuggestLocations",
        arguments: {
          query,
          vehicle_type: 1,
          language: "en",
        },
      });

      if (result.isError) {
        return Response.json(
          { error: "SIXT station search failed." },
          { status: 502 }
        );
      }

      return Response.json(result.structuredContent ?? result.content);
    } finally {
      await client.close();
    }
  } catch (error) {
    console.error("SIXT station search error:", error);
    return Response.json(
      { error: "Could not reach SIXT." },
      { status: 502 }
    );
  }
}