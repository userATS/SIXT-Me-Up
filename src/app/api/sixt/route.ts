import { NextResponse, connection } from "next/server";
import { createMCPClient } from "@/lib/mcp";

export async function GET() {
  await connection();

  try {
    const client = await createMCPClient();

    try {
      const result = await client.listTools();

      return NextResponse.json({
        success: true,
        count: result.tools.length,
        tools: result.tools,
      });
    } finally {
      await client.close();
    }
  } catch (error) {
    console.error("MCP error:", error);

    return NextResponse.json(
      { success: false, error: "MCP connection failed" },
      { status: 500 }
    );
  }
}

