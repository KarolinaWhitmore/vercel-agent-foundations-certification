import { WorkflowAgent, type ModelCallStreamPart } from "@ai-sdk/workflow";
import { convertToModelMessages } from "ai";
import { getWritable } from "workflow";
import {
  DEFAULT_SHOPPING_MODEL,
  SHOPPING_AGENT_INSTRUCTIONS,
  type ShoppingUIMessage,
} from "@/lib/agent";
import { shoppingTools } from "@/lib/tools";

export async function shoppingChatWorkflow(
  messages: ShoppingUIMessage[],
  modelId: string = DEFAULT_SHOPPING_MODEL,
) {
  "use workflow";

  const writable = getWritable<ModelCallStreamPart<typeof shoppingTools>>();

  const agent = new WorkflowAgent({
    model: modelId,
    instructions: SHOPPING_AGENT_INSTRUCTIONS,
    tools: shoppingTools,
    includeMessagesInToolExecution: false,
  });

  const modelMessages = await convertToModelMessages(messages, {
    tools: shoppingTools,
    ignoreIncompleteToolCalls: true,
  });

  await agent.stream({
    messages: modelMessages,
    writable,
  });
}
