import { createMCPClient } from "@/lib/mcp";

export type SixtMCPClient = Awaited<
  ReturnType<typeof createMCPClient>
>;

export async function withSixtClient<T>(
  operation: (client: SixtMCPClient) => Promise<T>
): Promise<T> {
  const client = await createMCPClient();

  try {
    return await operation(client);
  } finally {
    await client.close();
  }
}

export async function callSixtTool(
  client: SixtMCPClient,
  name: string,
  args: Record<string, unknown>
) {
  const result = await client.callTool({
    name,
    arguments: args,
  });

  if (result.isError === true) {
    throw new Error(
      `SIXT tool failed: ${name}`
    );
  }

  return result;
}