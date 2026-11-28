import OpenAI from "openai";

export const llm = new OpenAI({
  apiKey: process.env.LLM_GW_API_KEY,
  baseURL: process.env.LLM_BASE_URL,
  timeout: 60000,
  maxRetries: 0,
});

export const LLM_MODEL =
  process.env.LLM_MODEL || "claude-haiku-5.5";
