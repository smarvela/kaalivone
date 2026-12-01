export const XAI_CHAT_URL = "https://api.x.ai/v1/chat/completions";
export const DEFAULT_XAI_MODEL = "grok-4.7";

export type ChatMessage = { role: "system" | "user"; content: string };

type CompletionBody = {
  choices?: { message?: { content?: string | null } }[];
};

/**
 * One offline chat completion. No tools, so the request cannot turn on web or X search.
 * The web app does not call this.
 */
export async function xaiJsonCompletion(args: {
  apiKey: string;
  model: string;
  messages: ChatMessage[];
  fetchImpl?: typeof fetch;
}): Promise<string> {
  const fetchImpl = args.fetchImpl ?? fetch;
  const response = await fetchImpl(XAI_CHAT_URL, {
    method: "POST",
    headers: {
      authorization: `Bearer ${args.apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: args.model,
      temperature: 0,
      reasoning_effort: "low",
      messages: args.messages,
      response_format: { type: "json_object" },
    }),
  });
  if (!response.ok) {
    throw new Error(`xAI request failed (${response.status})`);
  }
  const body = (await response.json()) as CompletionBody;
  const content = body.choices?.[0]?.message?.content;
  if (!content?.trim()) throw new Error("xAI response had no content");
  return content;
}
