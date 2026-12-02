// Run with: npm test
// A fake client stands in for Anthropic: no network and no API key.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createAskClaude, DEFAULT_MATCH_MODEL, matchModel, type MessagesClient } from "./claude.ts";

type Reply = Awaited<ReturnType<MessagesClient["messages"]["create"]>>;
function fake(reply: Reply | Error) {
  const calls: Parameters<MessagesClient["messages"]["create"]>[0][] = [];
  const client: MessagesClient = {
    messages: {
      async create(params) {
        calls.push(params);
        if (reply instanceof Error) throw reply;
        return reply;
      },
    },
  };
  return { client, calls };
}

test("the model defaults to Sonnet and can be overridden by MATCH_MODEL", () => {
  assert.equal(matchModel({}), DEFAULT_MATCH_MODEL);
  assert.equal(matchModel({ MATCH_MODEL: "  " }), DEFAULT_MATCH_MODEL);
  assert.equal(matchModel({ MATCH_MODEL: " claude-sonnet-test " }), "claude-sonnet-test");
  assert.match(DEFAULT_MATCH_MODEL, /sonnet/);
});

test("sends the system prompt and user message and returns the text and answering model", async () => {
  const { client, calls } = fake({ content: [{ type: "text", text: '{"a":' }, { type: "text", text: "1}" }], model: "claude-answered", stop_reason: "end_turn" });
  const reply = await createAskClaude(client, "claude-requested")("SYSTEM", "USER");
  assert.deepEqual(reply, { text: '{"a":1}', model: "claude-answered" });
  assert.equal(calls[0].model, "claude-requested");
  assert.equal(calls[0].system, "SYSTEM");
  assert.deepEqual(calls[0].messages, [{ role: "user", content: "USER" }]);
});

test("refusals, cut-off replies, empty replies and API errors all throw", async () => {
  const text = [{ type: "text", text: "{}" }];
  await assert.rejects(createAskClaude(fake({ content: text, model: "m", stop_reason: "refusal" }).client, "m")("s", "u"), /declined/);
  await assert.rejects(createAskClaude(fake({ content: text, model: "m", stop_reason: "max_tokens" }).client, "m")("s", "u"), /cut off/);
  await assert.rejects(createAskClaude(fake({ content: [{ type: "tool_use" }], model: "m", stop_reason: "end_turn" }).client, "m")("s", "u"), /no text/);
  await assert.rejects(createAskClaude(fake(new Error("529 overloaded")).client, "m")("s", "u"), /overloaded/);
});
