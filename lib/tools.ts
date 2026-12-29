import { tool } from "ai";
import { z } from "zod";
import {
  getAllCategoriesStep,
  getProductDetailsStep,
  returnOrderStep,
  searchProductsStep,
} from "@/lib/shopping-steps";

const searchProductsInputSchema = z.object({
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
  featured: z
    .boolean()
    .optional()
    .describe("Set true to limit results to featured store items."),
  limit: z
    .number()
    .int()
    .min(1)
    .max(50)
    .optional()
    .describe("Maximum number of products to return (1-50, default 12)."),
  page: z
    .number()
    .int()
    .min(1)
    .optional()
    .describe("1-based pagination page number."),
});

const getProductDetailsInputSchema = z.object({
  productIdOrSlug: z
    .string()
    .trim()
    .min(1)
    .describe("The product ID (e.g. hoodie_001) or URL slug."),
});

const returnOrderInputSchema = z.object({
  orderId: z
    .string()
    .trim()
    .min(1)
    .describe("The customer order identifier to return."),
  reason: z
    .string()
    .trim()
    .min(3)
    .describe("The reason the customer is returning the order."),
});

export const shoppingTools = {
  searchProducts: tool({
    description:
      "Search the Ship It Shop product catalog by keyword, category slug, or featured status. Omit filters to browse the catalog.",
    inputSchema: searchProductsInputSchema,
    execute: async (input) => searchProductsStep(input),
  }),
  getAllCategories: tool({
    description:
      "Retrieve the store's current product categories and product counts directly from store data.",
    inputSchema: z.object({}),
    execute: async () => getAllCategoriesStep(),
  }),
  getProductDetails: tool({
    description:
      "Retrieve full details and live inventory stock status for a single product by ID or slug.",
    inputSchema: getProductDetailsInputSchema,
    execute: async (input) => getProductDetailsStep(input),
  }),
  returnOrder: tool({
    description:
      "Validate an order and start a durable return workflow (customer notification, refund pre-authorization, and return filing) without blocking the chat.",
    inputSchema: returnOrderInputSchema,
    execute: async (input) => returnOrderStep(input),
  }),
};
