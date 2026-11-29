import {
  ProactiveResultSchema,
  type ProactiveSuggestion,
} from "@/types/proactive";

export async function getProactiveSuggestions(
  signal?: AbortSignal
): Promise<ProactiveSuggestion[]> {
  const response = await fetch(
    "/api/proactive",
    {
      cache: "no-store",
      signal,
    }
  );

  if (!response.ok) {
    throw new Error(
      "Could not load proactive suggestions."
    );
  }

  const data = await response.json();

  return ProactiveResultSchema
    .parse(data)
    .suggestions;
}