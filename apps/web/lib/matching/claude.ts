// The Claude call for match scoring, kept apart from the database code so it can be tested with a
// fake client (no network, no API key). lib/matching/service.ts passes in the real Anthropic client.

import type { AskClaude } from "./run-match.ts";

/**
 * Claude Sonnet, as agreed with the PM. The exact API model id is NOT confirmed yet: check it
 * against the Anthropic account once the key exists. Override without a code change by setting
 * MATCH_MODEL. (claude-sonnet-5-5 is the id the seed data already records for match runs.)
 */
export const DEFAULT_MATCH_MODEL = "claude-sonnet-5-5";

export function matchModel(env: Record<string, string | undefined> = process.env): string {
  return env.MATCH_MODEL?.trim() || DEFAULT_MATCH_MODEL;
}

/** The slice of the Anthropic client used here. */
export type MessagesClient = {
  messages: {
    create(params: {
      model: string;
      max_tokens: number;
      system: string;
      messages: { role: "user"; content: string }[];
    }): Promise<{ content: { type: string; text?: string }[]; model: string; stop_reason: string | null }>;
  };
};

export function createAskClaude(client: MessagesClient, model: string, maxTokens = 8_000): AskClaude {
  return async (system, user) => {
    const response = await client.messages.create({ model, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }] });
    if (response.stop_reason === "refusal") throw new Error("Claude declined to score this run");
    // A reply cut off at the token limit is incomplete JSON; fail instead of validating half a reply.
    if (response.stop_reason === "max_tokens") throw new Error("Claude's reply was cut off");
    const text = response.content.map((block) => (block.type === "text" ? (block.text ?? "") : "")).join("");
    if (!text.trim()) throw new Error("Claude returned no text");
    return { text, model: response.model || model };
  };
}
