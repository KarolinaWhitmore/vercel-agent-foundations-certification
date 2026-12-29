import { start } from "workflow/api";
import {
  ApiRequestError,
  getCategories,
  getOrder,
  getProductById,
  getProducts,
  getProductStock,
} from "@/lib/api";
import type {
  GetAllCategoriesToolOutput,
  GetProductDetailsToolOutput,
  ReturnOrderToolOutput,
  SearchProductsToolOutput,
} from "@/lib/types";
import { returnOrderWorkflow } from "@/lib/workflows/return-flow";

export interface SearchProductsStepInput {
  search?: string;
  category?: string;
  featured?: boolean;
  limit?: number;
  page?: number;
}

export async function searchProductsStep(
  input: SearchProductsStepInput,
): Promise<SearchProductsToolOutput> {
  "use step";
  try {
    const products = await getProducts({
      search: input.search || undefined,
      category: input.category || undefined,
      featured: input.featured,
      limit: input.limit ?? 12,
      page: input.page,
    });
    return {
      ok: true,
      products,
      count: products.length,
      query: {
        search: input.search || undefined,
        category: input.category || undefined,
        featured: input.featured,
      },
    };
  } catch (err) {
    if (err instanceof ApiRequestError && err.status >= 400 && err.status < 500) {
      return {
        ok: false,
        products: [],
        count: 0,
        query: {
          search: input.search || undefined,
          category: input.category || undefined,
          featured: input.featured,
        },
        error: err.message,
      };
    }
    throw err;
  }
}

export async function getAllCategoriesStep(): Promise<GetAllCategoriesToolOutput> {
  "use step";
  try {
    const categories = await getCategories();
    return { ok: true, categories };
  } catch (err) {
    if (err instanceof ApiRequestError && err.status >= 400 && err.status < 500) {
      return { ok: false, categories: [], error: err.message };
    }
    throw err;
  }
}

export async function getProductDetailsStep(input: {
  productIdOrSlug: string;
}): Promise<GetProductDetailsToolOutput> {
  "use step";
  try {
    const [product, stock] = await Promise.all([
      getProductById(input.productIdOrSlug),
      getProductStock(input.productIdOrSlug),
    ]);
    return { ok: true, found: true, product, stock };
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 404) {
      return {
        ok: true,
        found: false,
        productIdOrSlug: input.productIdOrSlug,
        message: `No product matched "${input.productIdOrSlug}".`,
      };
    }
    if (err instanceof ApiRequestError && err.status >= 400 && err.status < 500) {
      return {
        ok: false,
        found: false,
        productIdOrSlug: input.productIdOrSlug,
        error: err.message,
      };
    }
    throw err;
  }
}

export async function returnOrderStep(input: {
  orderId: string;
  reason: string;
}): Promise<ReturnOrderToolOutput> {
  "use step";
  try {
    const order = await getOrder(input.orderId);
    if (order.status === "cancelled") {
      return {
        filed: false,
        orderId: input.orderId,
        reason: input.reason,
        error: "This order was cancelled and is not eligible for a return.",
      };
    }
    if (order.items.length === 0) {
      return {
        filed: false,
        orderId: input.orderId,
        reason: input.reason,
        error: "This order has no items available to return.",
      };
    }

    const items = order.items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
    }));
    const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

    // Start the durable return workflow without blocking the chat response.
    const run = await start(returnOrderWorkflow, [
      {
        orderId: order.id,
        items,
        reason: input.reason,
      },
    ]);

    return {
      filed: true,
      runId: run.runId,
      orderId: order.id,
      reason: input.reason,
      itemCount,
      total: order.total,
      currency: order.currency,
      status: "processing",
    };
  } catch (err) {
    if (err instanceof ApiRequestError && err.status === 404) {
      return {
        filed: false,
        orderId: input.orderId,
        reason: input.reason,
        error: `We could not find an order matching "${input.orderId}". Please double-check the order ID.`,
      };
    }
    if (err instanceof ApiRequestError && err.status >= 400 && err.status < 500) {
      return {
        filed: false,
        orderId: input.orderId,
        reason: input.reason,
        error: err.message,
      };
    }
    throw err;
  }
}
