import {
  ApiRequestError,
  getBackOfficeReturns,
  getBackOfficeSales,
  getBackOfficeStock,
  getBackOfficeSupportTickets,
  type GetBackOfficeReturnsParams,
  type GetBackOfficeSalesParams,
  type GetBackOfficeStockParams,
  type GetBackOfficeSupportTicketsParams,
} from "@/lib/api";
import type {
  GetInventoryStockToolOutput,
  GetReturnsHistoryToolOutput,
  GetSalesAnalyticsToolOutput,
  GetSupportTicketsToolOutput,
} from "@/lib/types";

export async function getSupportTicketsStep(
  params: GetBackOfficeSupportTicketsParams,
): Promise<GetSupportTicketsToolOutput> {
  "use step";
  try {
    const limit = params.limit ?? 25;
    const { data, meta } = await getBackOfficeSupportTickets({
      ...params,
      limit,
    });
    return {
      ok: true,
      tickets: data,
      meta,
      truncated: data.length >= limit,
    };
  } catch (err) {
    if (err instanceof ApiRequestError && err.status >= 400 && err.status < 500) {
      return { ok: false, tickets: [], error: err.message };
    }
    throw err;
  }
}

export async function getReturnsHistoryStep(
  params: GetBackOfficeReturnsParams,
): Promise<GetReturnsHistoryToolOutput> {
  "use step";
  try {
    const limit = params.limit ?? 25;
    const { data, meta } = await getBackOfficeReturns({
      ...params,
      limit,
    });
    return {
      ok: true,
      returns: data,
      meta,
      truncated: data.length >= limit,
    };
  } catch (err) {
    if (err instanceof ApiRequestError && err.status >= 400 && err.status < 500) {
      return { ok: false, returns: [], error: err.message };
    }
    throw err;
  }
}

export async function getInventoryStockStep(
  params: GetBackOfficeStockParams,
): Promise<GetInventoryStockToolOutput> {
  "use step";
  try {
    const { data, meta } = await getBackOfficeStock(params);
    return {
      ok: true,
      items: data,
      meta,
    };
  } catch (err) {
    if (err instanceof ApiRequestError && err.status >= 400 && err.status < 500) {
      return { ok: false, items: [], error: err.message };
    }
    throw err;
  }
}

export async function getSalesAnalyticsStep(
  params: GetBackOfficeSalesParams,
): Promise<GetSalesAnalyticsToolOutput> {
  "use step";
  try {
    const { data, meta } = await getBackOfficeSales(params);
    return {
      ok: true,
      rows: data,
      meta,
    };
  } catch (err) {
    if (err instanceof ApiRequestError && err.status >= 400 && err.status < 500) {
      return { ok: false, rows: [], error: err.message };
    }
    throw err;
  }
}
