import { createModelCallToUIChunkTransform } from "@ai-sdk/workflow";
import { createUIMessageStreamResponse } from "ai";
import { start } from "workflow/api";
import { DEFAULT_ADMIN_MODEL, type AdminUIMessage } from "@/lib/admin-agent";
import { isAdminAuthenticated } from "@/lib/admin-session";
import { readAdminMemory } from "@/lib/sandbox";
import { adminChatWorkflow } from "@/lib/workflows/admin-chat-flow";

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: { messages?: AdminUIMessage[] };
  try {
    body = (await request.json()) as { messages?: AdminUIMessage[] };
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return Response.json(
      { error: "Request must include a non-empty messages array." },
      { status: 400 },
    );
  }

  const modelId = process.env.AI_MODEL || DEFAULT_ADMIN_MODEL;
  const nowIso = new Date().toISOString();
  const savedMemory = await readAdminMemory();
  const run = await start(adminChatWorkflow, [
    body.messages,
    modelId,
    nowIso,
    savedMemory,
  ]);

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
