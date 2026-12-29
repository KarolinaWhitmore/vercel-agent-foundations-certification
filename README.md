# Ship It Shop — Vercel Store Agents

A Next.js 16 e-commerce storefront (**Ship It Shop**) extended with two isolated, durable AI agents built for the [Vercel Agent Foundations Certification](https://ship-sf-agent-foundations-docs.vercel.app/docs):

1. **Shopping Agent (Customer-Facing)** — Embedded in the storefront header sidebar (`Bot` icon), helping shoppers search the catalog, inspect product details and live stock, and initiate order returns with Generative UI, durable Vercel Workflows, and stream recovery.
2. **Store Admin Agent (Employee-Facing)** — Hosted at `/admin` behind admin authentication, helping employees investigate read-only back-office operations (support tickets, returns history, inventory stock, sales analytics), perform deterministic cross-tool calculations in **Vercel Sandbox**, and persist operational memory across conversations.

---

## Tech Stack

- **Next.js 16** (App Router) + **React 19** + **TypeScript** (`strict: true`)
- **Tailwind CSS v4** + **shadcn/ui** + **AI Elements** (`components/ai-elements/*`)
- **AI SDK 7** (`ai`, `@ai-sdk/react`, `@ai-sdk/workflow`) routing model calls through **Vercel AI Gateway** (`anthropic/claude-sonnet-4-5` by default)
- **Vercel Workflows** (`workflow`, `workflow/next`) for durable model calls, step retries, non-blocking returns, and stream resumption
- **Vercel Sandbox** (`@vercel/sandbox`) for isolated computation and persistent admin memory

---

## Setup & Local Development

### Prerequisites

- Node.js 22+ (Node.js 24+ recommended)
- [pnpm](https://pnpm.io) >= 11
- A Vercel account + [Vercel CLI](https://vercel.com/docs/cli) (for OIDC authentication to AI Gateway and Vercel Sandbox)

### 1. Install dependencies

```bash
pnpm install
```

### 2. Configure environment variables

Copy `.env.example` or pull your linked Vercel project's Development environment variables:

```bash
vercel link
vercel env pull .env.local
```

> Local `VERCEL_OIDC_TOKEN` values expire every 12 hours—re-run `vercel env pull .env.local` if local AI Gateway or Vercel Sandbox requests begin returning auth errors.

### Environment Variables

| Variable | Required | Scope | Description |
| --- | --- | --- | --- |
| `BYPASS_SECRET` | Yes | Server-only | Vercel deployment-protection bypass secret sent to the Swag Store API. Never expose with `NEXT_PUBLIC_`. |
| `API_BASE_URL` | No | Server-only | Swag Store API base URL. Defaults to `https://vercel-agentic-swag-store-api.vercel.app/api`. |
| `VERCEL_OIDC_TOKEN` | Yes (local OIDC) | Server-only | Pulled by `vercel env pull .env.local` to authenticate Vercel AI Gateway and Vercel Sandbox locally. |
| `AI_GATEWAY_API_KEY` | Optional | Server-only | Explicit Vercel AI Gateway API key (used instead of OIDC when set). |
| `AI_MODEL` | No | Server-only | Override the AI Gateway model ID (defaults to `anthropic/claude-sonnet-4-5`). |
| `ADMIN_SANDBOX_NAME` | No | Server-only | Override the persistent admin sandbox name (defaults to `ship-it-shop-admin`). |
| `NEXT_PUBLIC_SITE_URL` | No | Public | Canonical site URL for metadata (defaults to `http://localhost:3000`). |

### 3. Run locally

```bash
pnpm dev
```

- **Storefront & Shopping Agent**: Open [http://localhost:3000](http://localhost:3000) and click the robot icon in the top-right header navigation.
- **Store Admin Agent**: Visit [http://localhost:3000/admin](http://localhost:3000/admin) and sign in with `letmeinadminagent`.

---

## Architecture

### Storefront & Shopping Agent

- **Routes**:
  - `POST /api/chat` (`app/api/chat/route.ts`) starts `shoppingChatWorkflow` (`lib/workflows/chat-flow.ts`) and streams `UIMessageChunk` events with `x-workflow-run-id`.
  - `GET /api/chat/[id]/stream` (`app/api/chat/[id]/stream/route.ts`) resumes active or completed workflow streams by UI chunk `startIndex` when the shopper refreshes or reconnects.
- **Tools (`lib/tools.ts`, `lib/shopping-steps.ts`)**:
  - `searchProducts` — Searches catalog by keyword, category slug, or featured status.
  - `getAllCategories` — Discovers live store categories and counts dynamically.
  - `getProductDetails` — Fetches full product details and live stock in parallel.
  - `returnOrder` — Validates the order and starts `returnOrderWorkflow` (`lib/workflows/return-flow.ts`) non-blocking; customer notification, refund pre-authorization, and return filing each run in independent `"use step"` functions so retries never duplicate completed side effects.
- **Generative UI (`components/agent-chat.tsx`, `components/shopping-tool-cards.tsx`)**:
  - Renders browsable product search grids, detailed product cards with live stock badges, interactive category pills, return confirmation cards, loading skeletons, and error states.

### Store Admin Agent

- **Auth (`proxy.ts`, `lib/admin-actions.ts`, `lib/admin-session.ts`)**:
  - `/admin` is gated behind `/admin/login` (`admin_auth` `httpOnly` cookie), and `/api/admin/chat*` explicitly enforces admin auth (`401 Unauthorized` when missing or invalid).
- **Routes**:
  - `POST /api/admin/chat` (`app/api/admin/chat/route.ts`) loads persistent admin memory from the sandbox (`readAdminMemory()`), injects it into context, and starts `adminChatWorkflow` (`lib/workflows/admin-chat-flow.ts`).
  - `GET /api/admin/chat/[id]/stream` (`app/api/admin/chat/[id]/stream/route.ts`) supports stream resumption for admin runs.
- **Read-Only Back-Office, Sandbox & Memory Tools (`lib/admin-tools.ts`, `lib/admin-steps.ts`, `lib/sandbox.ts`)**:
  - `getSupportTickets`, `getReturnsHistory`, `getInventoryStock`, `getSalesAnalytics`, plus read-only catalog helpers (`searchProducts`, `getAllCategories`, `getProductDetails`).
  - `runBash` — Executes bash, Python, or Node.js commands inside a named persistent **Vercel Sandbox** (`Sandbox.getOrCreate`) to compute exact joins and aggregates over fetched store data. Store secrets are never passed into the sandbox.
  - `saveMemory` — Persists employee preferences, corrections, and business context to `admin-memory.md` in the same persistent sandbox, automatically recalled at the start of future conversations.
- **Admin UI (`components/admin-agent-chat.tsx`, `components/admin-tool-cards.tsx`)**:
  - Includes clickable starter prompts, tool status/summary cards, collapsible Vercel Sandbox command/stdout/stderr/failure output cards, and memory save indicators.

---

## Verification Commands

```bash
pnpm exec tsc --noEmit
pnpm build
```

`pnpm build` verifies workflow compilation and preserves route rendering modes (`/` Static `○`, `/products/[param]` SSG `●`, `/search` Dynamic `ƒ`).
