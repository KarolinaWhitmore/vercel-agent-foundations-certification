"use client";

import { useChat } from "@ai-sdk/react";
import { WorkflowChatTransport } from "@ai-sdk/workflow/client";
import { AlertCircle, RotateCcw, ShoppingBag } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import {
  Message,
  MessageContent,
  MessageResponse,
} from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputBody,
  PromptInputFooter,
  type PromptInputMessage,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { Suggestion, Suggestions } from "@/components/ai-elements/suggestion";
import {
  CategoriesListCard,
  ProductDetailsCard,
  ReturnOrderCard,
  SearchProductsCard,
} from "@/components/shopping-tool-cards";
import { Button } from "@/components/ui/button";
import type { ShoppingUIMessage } from "@/lib/agent";

const STORAGE_KEY = "ship-it-shop:shopping-chat:v1";

const STARTER_SUGGESTIONS = [
  "Browse all categories",
  "Show me featured items",
  "Do you have any hoodies?",
  "I need to return an order",
];

interface PersistedShoppingChat {
  chatId: string;
  messages: ShoppingUIMessage[];
  activeRunId: string | null;
}

function readPersistedChat(): PersistedShoppingChat | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedShoppingChat>;
    if (!parsed || !Array.isArray(parsed.messages)) return null;
    return {
      chatId:
        typeof parsed.chatId === "string" && parsed.chatId
          ? parsed.chatId
          : crypto.randomUUID(),
      messages: parsed.messages,
      activeRunId:
        typeof parsed.activeRunId === "string" && parsed.activeRunId
          ? parsed.activeRunId
          : null,
    };
  } catch {
    return null;
  }
}

function writePersistedChat(state: PersistedShoppingChat) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-browsing errors.
  }
}

export function AgentChat() {
  const [input, setInput] = useState("");
  const [chatId, setChatId] = useState("shopping-chat");
  const activeRunIdRef = useRef<string | null>(null);
  const messagesRef = useRef<ShoppingUIMessage[]>([]);
  const hydratedRef = useRef(false);

  const persistState = useCallback(
    (nextMessages: ShoppingUIMessage[], nextRunId: string | null, id: string) => {
      activeRunIdRef.current = nextRunId;
      writePersistedChat({
        chatId: id,
        messages: nextMessages,
        activeRunId: nextRunId,
      });
    },
    [],
  );

  const transport = useMemo(
    () =>
      new WorkflowChatTransport<ShoppingUIMessage>({
        api: "/api/chat",
        onChatSendMessage: (response) => {
          const runId = response.headers.get("x-workflow-run-id");
          if (runId) {
            persistState(messagesRef.current, runId, chatId);
          }
        },
        onChatEnd: () => {
          persistState(messagesRef.current, null, chatId);
        },
        prepareReconnectToStreamRequest: ({ api }) => {
          const savedRunId = activeRunIdRef.current;
          return {
            api: savedRunId
              ? `/api/chat/${encodeURIComponent(savedRunId)}/stream`
              : api,
          };
        },
      }),
    [chatId, persistState],
  );

  const {
    messages,
    setMessages,
    sendMessage,
    resumeStream,
    stop,
    status,
    error,
    clearError,
  } = useChat<ShoppingUIMessage>({
    id: chatId,
    transport,
    onError: () => {
      // Clear stale run ID so a dead/expired stream doesn't keep retrying on reload.
      persistState(messagesRef.current, null, chatId);
    },
  });

  messagesRef.current = messages;

  // Hydrate persisted conversation & resume any active interrupted workflow stream.
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;

    const saved = readPersistedChat();
    if (!saved) return;

    setChatId(saved.chatId);

    if (saved.activeRunId) {
      // Drop any partial assistant turn captured before reload so replaying from
      // startIndex=0 produces a single clean assistant response without duplicates.
      const baseMessages =
        saved.messages.at(-1)?.role === "assistant"
          ? saved.messages.slice(0, -1)
          : saved.messages;
      activeRunIdRef.current = saved.activeRunId;
      setMessages(baseMessages);
      void resumeStream();
    } else if (saved.messages.length > 0) {
      setMessages(saved.messages);
    }
  }, [resumeStream, setMessages]);

  // Keep persisted messages synchronized after hydration.
  useEffect(() => {
    if (!hydratedRef.current) return;
    writePersistedChat({
      chatId,
      messages,
      activeRunId: activeRunIdRef.current,
    });
  }, [chatId, messages]);

  const isBusy = status === "submitted" || status === "streaming";

  const submitText = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed || isBusy) return;
      clearError();
      setInput("");
      void sendMessage({ text: trimmed });
    },
    [clearError, isBusy, sendMessage],
  );

  const handleSubmit = (message: PromptInputMessage) => {
    submitText(message.text);
  };

  const handleResetChat = () => {
    if (isBusy) stop();
    clearError();
    const nextChatId = crypto.randomUUID();
    setChatId(nextChatId);
    setMessages([]);
    persistState([], null, nextChatId);
  };

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-col overflow-x-hidden">
      {messages.length > 0 && (
        <div className="flex items-center justify-end border-b border-border px-3 py-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 text-xs text-muted-foreground"
            onClick={handleResetChat}
            aria-label="Start a new shopping conversation"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            New chat
          </Button>
        </div>
      )}

      <Conversation className="flex-1">
        <ConversationContent>
          {messages.length === 0 ? (
            <ConversationEmptyState
              icon={<ShoppingBag className="size-8" aria-hidden="true" />}
              title="Welcome to Ship It Shop"
              description="Ask about categories, search products, check live stock, or file an order return."
            />
          ) : (
            messages.map((message) => (
              <Message key={message.id} from={message.role}>
                <MessageContent>
                  {message.parts.map((part, index) => {
                    if (part.type === "text") {
                      return (
                        <MessageResponse
                          key={`${message.id}-text-${index}`}
                          isAnimating={
                            isBusy &&
                            message.role === "assistant" &&
                            index === message.parts.length - 1
                          }
                        >
                          {part.text}
                        </MessageResponse>
                      );
                    }

                    if (part.type === "tool-searchProducts") {
                      return (
                        <SearchProductsCard
                          key={part.toolCallId}
                          state={part.state}
                          output={part.output}
                          errorText={part.errorText}
                        />
                      );
                    }

                    if (part.type === "tool-getProductDetails") {
                      return (
                        <ProductDetailsCard
                          key={part.toolCallId}
                          state={part.state}
                          output={part.output}
                          errorText={part.errorText}
                        />
                      );
                    }

                    if (part.type === "tool-getAllCategories") {
                      return (
                        <CategoriesListCard
                          key={part.toolCallId}
                          state={part.state}
                          output={part.output}
                          errorText={part.errorText}
                          onSelectCategory={(name, slug) =>
                            submitText(`Show me products in ${name} (${slug})`)
                          }
                        />
                      );
                    }

                    if (part.type === "tool-returnOrder") {
                      return (
                        <ReturnOrderCard
                          key={part.toolCallId}
                          state={part.state}
                          output={part.output}
                          errorText={part.errorText}
                        />
                      );
                    }

                    return null;
                  })}
                </MessageContent>
              </Message>
            ))
          )}

          {status === "submitted" && messages.at(-1)?.role === "user" && (
            <div
              className="flex items-center gap-2 text-xs text-muted-foreground"
              role="status"
              aria-live="polite"
            >
              <span className="inline-block size-2 animate-pulse rounded-full bg-foreground/60" />
              <span>Thinking…</span>
            </div>
          )}

          {error && (
            <div
              className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive"
              role="alert"
            >
              <AlertCircle
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-medium">Something went wrong</p>
                <p className="text-destructive/90">
                  {error.message || "Unable to reach the shopping assistant."}
                </p>
              </div>
            </div>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="flex flex-col gap-2.5 border-t p-3">
        {messages.length === 0 && (
          <Suggestions>
            {STARTER_SUGGESTIONS.map((suggestion) => (
              <Suggestion
                key={suggestion}
                suggestion={suggestion}
                onClick={submitText}
              />
            ))}
          </Suggestions>
        )}

        <PromptInput onSubmit={handleSubmit}>
          <PromptInputBody>
            <PromptInputTextarea
              value={input}
              onChange={(e) => setInput(e.currentTarget.value)}
              placeholder="Ask about products, stock, or returns…"
              aria-label="Message the shopping assistant"
            />
          </PromptInputBody>
          <PromptInputFooter>
            <PromptInputTools />
            <PromptInputSubmit
              status={status}
              onStop={stop}
              disabled={!isBusy && !input.trim()}
            />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </div>
  );
}
