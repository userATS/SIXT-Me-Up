import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

export async function createMCPClient() {
  const url = process.env.SIXT_MCP_URL;

  if (!url) {
    throw new Error("SIXT_MCP_URL is not configured");
  }

  const client = new Client({
    name: "sixt-me-up",
    version: "1.0.0",
  });

  const transport = new StreamableHTTPClientTransport(
    new URL(url)
  );

  await client.connect(transport);

  return client;
}
