# PRD: Vercel Ship Shop — Store Agents

> **Status:** Chunks 0–3 Complete (Shopping + Back-Office Admin Agents Live) — Next: Chunk 4 (Vercel Sandbox & Persistent Memory)
> **Repository:** Ship It Shop (Vercel Agent Foundations Certification)
> **Default Model (Vercel AI Gateway):** `anthropic/claude-sonnet-4-5` (configurable via `AI_MODEL`)

---

## 1. Overview & Objectives

Build two distinct, production-grade AI agents inside the **Ship It Shop** Next.js storefront without altering the existing storefront UX or weakening admin access controls:

1. **Shopping Agent (Customer-Facing)** — Embedded in the storefront header sidebar (`AgentSidebar` / `AgentChat`), helping shoppers discover products, inspect item details and live stock, and initiate order returns with rich Generative UI, durable Vercel Workflows, and stream recovery.
2. **Store Admin Agent (Employee-Facing)** — Hosted at `/admin` (`AdminAgentChat`), gated behind admin authentication, enabling employees to investigate read-only back-office operations (support tickets, returns history, inventory stock, sales analytics), perform deterministic cross-tool calculations inside an isolated **Vercel Sandbox**, and persist operational memory across conversations.

---

## 2. Shared Requirements & Guardrails

| Area | Specification |
| --- | --- |
| **Framework & SDK** | Next.js 16 (App Router), React 19, TypeScript (`strict: true`), AI SDK (`ai`, `@ai-sdk/react`, `@ai-sdk/workflow`), `workflow`, `@vercel/sandbox`, AI Elements (`components/ai-elements/*`). |
| **Model Access** | Route all model calls through **Vercel AI Gateway** using `anthropic/claude-sonnet-4-5` (tool-calling capable). |
| **Agent Isolation** | Keep Shopping and Store Admin conversations, prompts, routes, and tools strictly separated. The shopping agent must never access back-office data, Vercel Sandbox, or admin memory. |
| **Data Integrity** | Ground all factual answers in live Store API responses (`lib/api.ts`). Validate tool inputs with Zod. Handle invalid inputs, 404s, empty results, and API failures gracefully without fabricating outcomes. |
| **Money & Formatting** | Store API prices and totals are integer cents; always format currency via `formatPrice()` (`lib/format.ts`) or consistent currency formatting. |
| **Secrets & Auth** | Keep `BYPASS_SECRET`, `ADMIN_PASSWORD`, `AI_GATEWAY_API_KEY`, and `VERCEL_OIDC_TOKEN` strictly server-side (never `NEXT_PUBLIC_`, never returned in tool outputs, chat text, or injected into Vercel Sandbox). Enforce `admin_auth` cookie validation on `/api/admin/*`. |
| **Accessibility & Responsiveness** | Both chats work cleanly on desktop and mobile viewports with accessible labels, keyboard navigation, clear loading/error states, and readable responses that do not require users to understand internal tool names. |
| **Static Rendering Preservation** | Keep root `app/layout.tsx` synchronous so `/` stays Static (`○`), `/products/[param]` stays SSG (`●`), and `/search` stays Dynamic (`ƒ`). |

---

## 3. Agent 1: Shopping Agent (Storefront)

### 3.1 User Experience & Generative UI (`components/agent-chat.tsx`)
- Connected to `/api/chat` and `/api/chat/[id]/stream` using `useChat` and `WorkflowChatTransport`.
- Displays customer messages, streaming assistant responses, tool progress, and Generative UI cards in the same conversation:
  - **Product Search Results (`searchProducts`)**: Browsable product cards inside chat featuring product image, name, formatted price (`formatPrice`), and direct link to `/products/[id]`.
  - **Product Details (`getProductDetails`)**: Rich item card showing image, description, formatted price, category/tags, live availability badge (`stock`, `inStock`, `lowStock`), and link to `/products/[id]`.
  - **Categories (`getAllCategories`)**: Clean clickable/readable category summary discovered dynamically from the Store API.
  - **Return Confirmation (`returnOrder`)**: Immediate confirmation card displaying the order ID, return reason, and background processing status.
  - **Tool States**: Clear loading/running indicators during execution and helpful fallback/error UI for missing products, invalid order IDs, empty searches, or API errors.
- Redirects off-topic requests back to Ship It Shop products and order returns.

### 3.2 Shopping Tools
| Tool | Inputs (Zod) | Backend Integration (`lib/api.ts`) | Behavior |
| --- | --- | --- | --- |
| `searchProducts` | `search?`, `category?`, `limit?`, `page?` | `getProducts(...)` | Searches catalog by text and/or category; supports full catalog browsing and empty-result messaging. |
| `getAllCategories` | `{}` | `getCategories()` | Retrieves live store categories dynamically (never hardcoded). |
| `getProductDetails` | `productIdOrSlug` | `getProductById()` + `getProductStock()` | Returns full product details + live stock status; handles 404 gracefully. |
| `returnOrder` | `orderId`, `reason` | Starts `returnOrderWorkflow` | Validates order, triggers durable background return workflow without blocking chat, and confirms filing immediately. |

### 3.3 Durable Workflows & Stream Recovery
- **`lib/workflows/chat-flow.ts`**: `shoppingChatWorkflow` using `WorkflowAgent` (`@ai-sdk/workflow`) with `"use workflow"` and `"use step"` tool steps so model calls and tool executions automatically retry transient failures.
- **`lib/workflows/return-flow.ts`**: `returnOrderWorkflow` broken into discrete `"use step"` operations:
  1. `lookupOrderStep(orderId)` → `getOrder(orderId)`
  2. `notifyCustomerStep(orderId)` → `notifyReturnInProcess(orderId)`
  3. `preauthorizeRefundStep(orderId)` → `preauthorizeRefund(orderId)`
  4. `fileReturnStep({ orderId, items, reason })` → `createReturn(...)`
  - Because each side effect is an independent workflow step, retrying a failed step never duplicates prior completed side effects (e.g., notification or refund pre-authorization).
- **`app/api/chat/[id]/stream/route.ts`**: Resumes active/completed workflow streams on page refresh or connection drop without duplicate output or re-running the prompt.

---

## 4. Agent 2: Store Admin Agent (`/admin`)

### 4.1 Authentication & Security Fixes
- Keep `/admin` gated behind `/admin/login` (`ADMIN_PASSWORD = "letmeinadminagent"`).
- Fix `admin_auth` cookie `path` in `lib/admin-actions.ts` from `"/admin"` to `"/"` so `/api/admin/*` receives the `httpOnly` cookie.
- Validate `admin_auth` explicitly inside `app/api/admin/chat/route.ts` (and any admin stream resume route), returning `401 Unauthorized` when missing or invalid.

### 4.2 Operational Behavior & UI (`components/admin-agent-chat.tsx`)
- Wired to `/api/admin/chat` via `useChat` (+ durable workflow stream recovery).
- Interactive starter suggestion pills (`SUGGESTIONS`) for operational queries.
- Strict **read-only** store access: never claim to modify inventory, resolve support tickets, or issue refunds.
- Concise, data-grounded answers citing exact product names, counts, date ranges, formatted currency, and explicit assumptions or pagination/date-window limits.
- Displays tool activity and **Vercel Sandbox** execution states (running, stdout/stderr output, exit code/failure).

### 4.3 Back-Office & Catalog Tools (Admin-Only)
| Tool | Inputs (Zod) | Backend Integration (`lib/api.ts`) |
| --- | --- | --- |
| `getSupportTickets` | `from?`, `to?`, `status?`, `priority?`, `category?`, `assignee?`, `limit?` | `getBackOfficeSupportTickets(...)` |
| `getReturnsHistory` | `from?`, `to?`, `status?`, `decision?`, `limit?` | `getBackOfficeReturns(...)` |
| `getInventoryStock` | `productIds?`, `lowStock?`, `inStock?`, `page?`, `limit?` | `getBackOfficeStock(...)` |
| `getSalesAnalytics` | `from?`, `to?`, `productId?` | `getBackOfficeSales(...)` |
| Catalog Context | `searchProducts`, `getAllCategories`, `getProductDetails` | Read-only catalog discovery to resolve product IDs/metadata before combining back-office data. |

### 4.4 Durable Admin Workflows, Vercel Sandbox & Persistent Memory
- **`lib/workflows/admin-chat-flow.ts`**: Runs admin model calls and tools inside a durable `"use workflow"` (`WorkflowAgent`).
- **`lib/sandbox.ts` (`@vercel/sandbox`)**:
  - Uses a single named **persistent** admin sandbox (`Sandbox.get` / `Sandbox.create`) shared across admin conversations.
  - **No secrets in sandbox**: Never pass `BYPASS_SECRET`, `ADMIN_PASSWORD`, or API keys into the sandbox environment.
  - **`runBash` tool (admin-only)**: Executes bash/Python/Node commands inside the isolated Vercel Sandbox to compute deterministic joins and aggregations over fetched store data (e.g., highest product return rates, low-stock top sellers).
  - **Persistent Memory (`/workspace/admin-memory.md`)**:
    - Application code reads `/workspace/admin-memory.md` at the start of every `/api/admin/chat` conversation (handling missing/empty memory cleanly on first run) and passes its contents to the admin agent.
    - Agent has a `saveMemory` / memory-append capability to record employee preferences, corrections, and business context into the same persistent sandbox file so future conversations recall and apply it.

---

## 5. Environment Variables

| Variable | Required | Scope | Description |
| --- | --- | --- | --- |
| `BYPASS_SECRET` | Yes | Server-only | Vercel deployment-protection bypass secret sent to the Swag Store API. |
| `API_BASE_URL` | No | Server-only | Swag Store API base URL (defaults to `https://vercel-agentic-swag-store-api.vercel.app/api`). |
| `VERCEL_OIDC_TOKEN` | Yes (local OIDC) | Server-only | Pulled via `vercel env pull .env.local` for Vercel AI Gateway & Sandbox auth (refreshed every 12h locally). |
| `AI_GATEWAY_API_KEY` | Optional | Server-only | Alternative to OIDC for authenticating Vercel AI Gateway requests. |
| `AI_MODEL` | No | Server-only | Optional override for AI Gateway model ID (defaults to `anthropic/claude-sonnet-4-5`). |
| `NEXT_PUBLIC_SITE_URL` | No | Public | Canonical site URL for metadata (defaults to `http://localhost:3000`). |

---

## 6. Chunked Delivery Plan & Progress Tracker

- [x] **Chunk 0 — PRD & Environment Setup**
  - Create `PRD.md`
  - Run `pnpm install`, link Vercel project (`vercel link`), pull `.env.local` (`BYPASS_SECRET`, `VERCEL_OIDC_TOKEN`)
  - Verify storefront loads live products and `/admin` login works locally
- [x] **Chunk 1 — Shopping Agent & Generative UI**
  - Implement `searchProducts`, `getAllCategories`, `getProductDetails` in `lib/tools.ts`
  - Implement Shopping Agent in `lib/agent.ts` & `/api/chat/route.ts`
  - Connect `components/agent-chat.tsx` with `useChat`, AI Elements, and Generative UI cards + loading/error states
- [x] **Chunk 2 — Durable Shopping Workflows, Returns & Stream Recovery**
  - Enable `withWorkflow` in `next.config.mjs`
  - Implement `returnOrderWorkflow` (`lib/workflows/return-flow.ts`) with idempotent `"use step"`s + non-blocking `returnOrder` tool
  - Implement `shoppingChatWorkflow` (`lib/workflows/chat-flow.ts`) and `/api/chat/[id]/stream/route.ts`
  - Wire `WorkflowChatTransport` & refresh/reconnect stream recovery in `components/agent-chat.tsx`
- [x] **Chunk 3 — Store Admin Agent & Back-Office Tools**
  - Fix `admin_auth` cookie path (`"/"`) in `lib/admin-actions.ts` and enforce auth in `/api/admin/chat`
  - Implement read-only back-office tools (`getSupportTickets`, `getReturnsHistory`, `getInventoryStock`, `getSalesAnalytics`) + catalog context
  - Implement `adminChatWorkflow` (`lib/workflows/admin-chat-flow.ts`) and `/api/admin/chat/route.ts`
  - Connect `components/admin-agent-chat.tsx` with clickable starter suggestions and clean operational UI
- [ ] **Chunk 4 — Vercel Sandbox Computation & Persistent Memory**
  - Implement persistent sandbox manager + memory reader/writer (`lib/sandbox.ts`)
  - Add admin-only `runBash` & `saveMemory` tools and pre-conversation memory injection in `/api/admin/chat`
  - Render sandbox command execution running/output/failure UI in `components/admin-agent-chat.tsx`
  - Verify cross-tool analytics (return rates, low-stock top sellers) and memory persistence across new conversations
- [ ] **Chunk 5 — Final Verification, Polish & Deployment Readiness**
  - Security & isolation audit (zero leaked secrets, zero client-exposed server secrets, strict shopping/admin boundary)
  - Accessibility & mobile/desktop responsiveness check
  - Verify `pnpm tsc --noEmit` and `pnpm build` (`/` `○`, `/products/[param]` `●`, `/search` `ƒ`)
  - Update `README.md` with complete setup & env var documentation
