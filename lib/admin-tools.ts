import { tool } from "ai";
import { z } from "zod";
import {
  getInventoryStockStep,
  getReturnsHistoryStep,
  getSalesAnalyticsStep,
  getSupportTicketsStep,
  runBashStep,
  saveMemoryStep,
} from "@/lib/admin-steps";
import {
  getAllCategoriesStep,
  getProductDetailsStep,
  searchProductsStep,
} from "@/lib/shopping-steps";

const isoDateOrDateTimeSchema = z
  .string()
  .trim()
  .describe("ISO 8601 datetime or YYYY-MM-DD date string.");

const getSupportTicketsInputSchema = z.object({
  from: isoDateOrDateTimeSchema
    .optional()
    .describe("Start of date range (defaults to 30 days before 'to')."),
  to: isoDateOrDateTimeSchema
    .optional()
    .describe("End of date range (defaults to now)."),
  status: z
    .enum(["open", "pending", "resolved", "closed"])
    .optional()
    .describe("Filter by ticket status."),
  priority: z
    .enum(["low", "normal", "high", "urgent"])
    .optional()
    .describe("Filter by ticket priority."),
  category: z
    .enum([
      "shipping",
      "returns",
      "product_quality",
      "sizing",
      "billing",
      "payment",
      "account",
      "other",
    ])
    .optional()
    .describe("Filter by support ticket category."),
  assignee: z
    .string()
    .trim()
    .optional()
    .describe("Staff username (e.g. 'alex'). Unassigned tickets are excluded."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(500)
    .optional()
    .describe("Maximum number of tickets to return (1-500, default 25)."),
});

const getReturnsHistoryInputSchema = z.object({
  from: isoDateOrDateTimeSchema
    .optional()
    .describe("Start of date range (defaults to 30 days before 'to')."),
  to: isoDateOrDateTimeSchema
    .optional()
    .describe("End of date range (defaults to now)."),
  status: z
    .enum(["pending", "processing", "completed"])
    .optional()
    .describe("Filter by return processing status."),
  decision: z
    .enum(["approved", "rejected", "needs_info"])
    .optional()
    .describe("Filter by return decision."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(500)
    .optional()
    .describe("Maximum number of returns to return (1-500, default 25)."),
});

const getInventoryStockInputSchema = z.object({
  productIds: z
    .array(z.string().trim().min(1))
    .optional()
    .describe("Restrict results to specific product IDs."),
  lowStock: z
    .boolean()
    .optional()
    .describe("True to filter to items with 1-5 units in stock; false to exclude them."),
  inStock: z
    .boolean()
    .optional()
    .describe("True for in-stock items (>=1 unit); false for out-of-stock items."),
  page: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe("1-based pagination page number (default 1)."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(200)
    .optional()
    .describe("Results per page (1-200, default 50)."),
});

const getSalesAnalyticsInputSchema = z.object({
  from: isoDateOrDateTimeSchema
    .optional()
    .describe("Start of date range (defaults to 30 days before 'to')."),
  to: isoDateOrDateTimeSchema
    .optional()
    .describe("End of date range (defaults to now)."),
  productId: z
    .string()
    .trim()
    .optional()
    .describe("Optional single product ID to restrict analytics to."),
});

const searchCatalogInputSchema = z.object({
  search: z
    .string()
    .trim()
    .optional()
    .describe("Search text matching product names, descriptions, or tags."),
  category: z
    .string()
    .trim()
    .optional()
    .describe("Category slug discovered from getAllCategories."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .describe("Maximum products to return (1-50, default 25)."),
  page: z.number().int().min(1).optional().describe("1-based page number."),
});

const getProductDetailsInputSchema = z.object({
  productIdOrSlug: z
    .string()
    .trim()
    .min(1)
    .describe("The product ID or URL slug."),
});

const runBashInputSchema = z.object({
  command: z
    .string()
    .trim()
    .min(1)
    .describe(
      "Bash command to run inside the isolated persistent Vercel Sandbox (Python 3 and Node.js are available).",
    ),
  files: z
    .array(
      z.object({
        path: z
          .string()
          .trim()
          .min(1)
          .describe("Relative path inside the sandbox, e.g. data/sales.json."),
        content: z.string().describe("UTF-8 file contents to write before execution."),
      }),
    )
    .optional()
    .describe("Optional JSON or script files to stage in the sandbox before running the command."),
});

const saveMemoryInputSchema = z.object({
  note: z
    .string()
    .trim()
    .min(3)
    .describe(
      "Concise preference, correction, or business rule to remember across future admin conversations.",
    ),
  category: z
    .enum(["preference", "correction", "business_context"])
    .optional()
    .describe("Optional memory category."),
});

export const adminTools = {
  getSupportTickets: tool({
    description:
      "Retrieve support tickets with optional date window, status, priority, category, assignee, and limit filters.",
    inputSchema: getSupportTicketsInputSchema,
    execute: async (input) => getSupportTicketsStep(input),
  }),
  getReturnsHistory: tool({
    description:
      "Retrieve historical returns with optional date window, status, decision, and limit filters, including associated order and refund amounts.",
    inputSchema: getReturnsHistoryInputSchema,
    execute: async (input) => getReturnsHistoryStep(input),
  }),
  getInventoryStock: tool({
    description:
      "Retrieve inventory stock entries with product IDs, low-stock, availability, and pagination filters.",
    inputSchema: getInventoryStockInputSchema,
    execute: async (input) => getInventoryStockStep(input),
  }),
  getSalesAnalytics: tool({
    description:
      "Retrieve product sales, units sold, order counts, and revenue totals for a date range, optionally filtered to one productId.",
    inputSchema: getSalesAnalyticsInputSchema,
    execute: async (input) => getSalesAnalyticsStep(input),
  }),
  searchProducts: tool({
    description:
      "Search the read-only product catalog by keyword or category slug to identify product IDs and metadata.",
    inputSchema: searchCatalogInputSchema,
    execute: async (input) =>
      searchProductsStep({ ...input, limit: input.limit ?? 25 }),
  }),
  getAllCategories: tool({
    description:
      "Retrieve all current store categories and product counts for catalog context.",
    inputSchema: z.object({}),
    execute: async () => getAllCategoriesStep(),
  }),
  getProductDetails: tool({
    description:
      "Retrieve full product details and live stock for a specific product ID or slug.",
    inputSchema: getProductDetailsInputSchema,
    execute: async (input) => getProductDetailsStep(input),
  }),
  runBash: tool({
    description:
      "Execute bash, Python, or Node.js commands inside the isolated persistent Vercel Sandbox to compute exact aggregates, rates, rankings, and cross-tool joins over fetched store data.",
    inputSchema: runBashInputSchema,
    execute: async (input) => runBashStep(input),
  }),
  saveMemory: tool({
    description:
      "Save an employee preference, correction, or business context note into persistent admin memory (admin-memory.md in the admin sandbox) so future conversations recall it.",
    inputSchema: saveMemoryInputSchema,
    execute: async (input) => saveMemoryStep(input),
  }),
};
