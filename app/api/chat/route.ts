import { createModelCallToUIChunkTransform } from "@ai-sdk/workflow";
import { createUIMessageStreamResponse } from "ai";
import { start } from "workflow/api";
import { DEFAULT_SHOPPING_MODEL, type ShoppingUIMessage } from "@/lib/agent";
import { shoppingChatWorkflow } from "@/lib/workflows/chat-flow";

export async function POST(request: Request) {
  let body: { messages?: ShoppingUIMessage[] };
  try {
    body = (await request.json()) as { messages?: ShoppingUIMessage[] };
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return Response.json(
      { error: "Request must include a non-empty messages array." },
      { status: 400 },
    );
  }

  const modelId = process.env.AI_MODEL || DEFAULT_SHOPPING_MODEL;
  const run = await start(shoppingChatWorkflow, [body.messages, modelId]);

  const uiStream = run.readable.pipeThrough(
    createModelCallToUIChunkTransform(),
  );

  return createUIMessageStreamResponse({
    stream: uiStream,
    headers: {
      "x-workflow-run-id": run.runId,
    },
  });
}
