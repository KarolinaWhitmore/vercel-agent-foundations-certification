import { WorkflowAgent, type ModelCallStreamPart } from "@ai-sdk/workflow";
import { convertToModelMessages } from "ai";
import { getWritable } from "workflow";
import {
  ADMIN_AGENT_INSTRUCTIONS,
  DEFAULT_ADMIN_MODEL,
  type AdminUIMessage,
} from "@/lib/admin-agent";
import { adminTools } from "@/lib/admin-tools";

export async function adminChatWorkflow(
  messages: AdminUIMessage[],
  modelId: string = DEFAULT_ADMIN_MODEL,
  currentDateIso?: string,
) {
  "use workflow";

  const writable = getWritable<ModelCallStreamPart<typeof adminTools>>();
  const dateLine = currentDateIso
    ? `\n\nCurrent date/time (UTC): ${currentDateIso}. Use this as the reference when resolving relative date ranges like "today", "yesterday", or "this week".`
    : "";

  const agent = new WorkflowAgent({
    model: modelId,
    instructions: `${ADMIN_AGENT_INSTRUCTIONS}${dateLine}`,
    tools: adminTools,
    includeMessagesInToolExecution: false,
  });

  const modelMessages = await convertToModelMessages(messages, {
    tools: adminTools,
    ignoreIncompleteToolCalls: true,
  });

  await agent.stream({
    messages: modelMessages,
    writable,
  });
}
