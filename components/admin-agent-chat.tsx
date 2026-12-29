"use client";

import { useChat } from "@ai-sdk/react";
import { WorkflowChatTransport } from "@ai-sdk/workflow/client";
import { AlertCircle, Bot, RotateCcw } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AdminCatalogStatusCard,
  InventoryStockStatusCard,
  ReturnsHistoryStatusCard,
  SalesAnalyticsStatusCard,
  SandboxBashStatusCard,
  SaveMemoryStatusCard,
  SupportTicketsStatusCard,
} from "@/components/admin-tool-cards";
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
import { Button } from "@/components/ui/button";
import type { AdminUIMessage } from "@/lib/admin-agent";

const STORAGE_KEY = "ship-it-shop:admin-chat:v1";

const SUGGESTIONS = [
  "Show me low-stock items",
  "Which products have the highest return rate?",
  "Which top sellers are low on stock?",
  "What were yesterday's top sellers?",
  "Summarize this week's revenue",
];

interface PersistedAdminChat {
  chatId: string;
  messages: AdminUIMessage[];
  activeRunId: string | null;
}

function readPersistedAdminChat(): PersistedAdminChat | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedAdminChat>;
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

function writePersistedAdminChat(state: PersistedAdminChat) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-browsing errors.
  }
}

export function AdminAgentChat() {
  const [input, setInput] = useState("");
  const [chatId, setChatId] = useState("admin-chat");
  const activeRunIdRef = useRef<string | null>(null);
  const messagesRef = useRef<AdminUIMessage[]>([]);
  const hydratedRef = useRef(false);

  const persistState = useCallback(
    (nextMessages: AdminUIMessage[], nextRunId: string | null, id: string) => {
      activeRunIdRef.current = nextRunId;
      writePersistedAdminChat({
        chatId: id,
        messages: nextMessages,
        activeRunId: nextRunId,
      });
    },
    [],
  );

  const transport = useMemo(
    () =>
      new WorkflowChatTransport<AdminUIMessage>({
        api: "/api/admin/chat",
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
              ? `/api/admin/chat/${encodeURIComponent(savedRunId)}/stream`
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
  } = useChat<AdminUIMessage>({
    id: chatId,
    transport,
    onError: () => {
      persistState(messagesRef.current, null, chatId);
    },
  });

  messagesRef.current = messages;

  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;

    const saved = readPersistedAdminChat();
    if (!saved) return;

    setChatId(saved.chatId);

    if (saved.activeRunId) {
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

  useEffect(() => {
    if (!hydratedRef.current) return;
    writePersistedAdminChat({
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
    <div className="flex h-full min-h-0 flex-col">
      {messages.length > 0 && (
        <div className="flex items-center justify-between border-b border-border px-4 py-2">
          <span className="text-xs text-muted-foreground">
            Read-only operations assistant
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 text-xs text-muted-foreground"
            onClick={handleResetChat}
            aria-label="Start a new admin conversation"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            New conversation
          </Button>
        </div>
      )}

      <Conversation className="flex-1">
        <ConversationContent>
          {messages.length === 0 ? (
            <ConversationEmptyState
              icon={<Bot className="size-8" aria-hidden="true" />}
              title="Store Admin Operations"
              description="Investigate support tickets, returns history, inventory levels, and sales analytics across Ship It Shop."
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

                    if (part.type === "tool-getSupportTickets") {
                      return (
                        <SupportTicketsStatusCard
                          key={part.toolCallId}
                          state={part.state}
                          output={part.output}
                          errorText={part.errorText}
                        />
                      );
                    }

                    if (part.type === "tool-getReturnsHistory") {
                      return (
                        <ReturnsHistoryStatusCard
                          key={part.toolCallId}
                          state={part.state}
                          output={part.output}
                          errorText={part.errorText}
                        />
                      );
                    }

                    if (part.type === "tool-getInventoryStock") {
                      return (
                        <InventoryStockStatusCard
                          key={part.toolCallId}
                          state={part.state}
                          output={part.output}
                          errorText={part.errorText}
                        />
                      );
                    }

                    if (part.type === "tool-getSalesAnalytics") {
                      return (
                        <SalesAnalyticsStatusCard
                          key={part.toolCallId}
                          state={part.state}
                          output={part.output}
                          errorText={part.errorText}
                        />
                      );
                    }

                    if (part.type === "tool-searchProducts") {
                      return (
                        <AdminCatalogStatusCard
                          key={part.toolCallId}
                          label="product search"
                          state={part.state}
                          output={part.output}
                          errorText={part.errorText}
                        />
                      );
                    }

                    if (part.type === "tool-getAllCategories") {
                      return (
                        <AdminCatalogStatusCard
                          key={part.toolCallId}
                          label="categories"
                          state={part.state}
                          output={part.output}
                          errorText={part.errorText}
                        />
                      );
                    }

                    if (part.type === "tool-getProductDetails") {
                      return (
                        <AdminCatalogStatusCard
                          key={part.toolCallId}
                          label="product details"
                          state={part.state}
                          output={part.output}
                          errorText={part.errorText}
                        />
                      );
                    }

                    if (part.type === "tool-runBash") {
                      return (
                        <SandboxBashStatusCard
                          key={part.toolCallId}
                          state={part.state}
                          input={part.input}
                          output={part.output}
                          errorText={part.errorText}
                        />
                      );
                    }

                    if (part.type === "tool-saveMemory") {
                      return (
                        <SaveMemoryStatusCard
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
              <span>Analyzing store data…</span>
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
                <p className="font-medium">Admin request failed</p>
                <p className="text-destructive/90">
                  {error.message || "Unable to reach the admin assistant."}
                </p>
              </div>
            </div>
          )}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="flex flex-col gap-3 border-t p-3">
        <Suggestions>
          {SUGGESTIONS.map((s) => (
            <Suggestion key={s} suggestion={s} onClick={submitText} />
          ))}
        </Suggestions>
        <PromptInput onSubmit={handleSubmit}>
          <PromptInputBody>
            <PromptInputTextarea
              value={input}
              onChange={(e) => setInput(e.currentTarget.value)}
              placeholder="Ask the admin agent…"
              aria-label="Message the store admin assistant"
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
