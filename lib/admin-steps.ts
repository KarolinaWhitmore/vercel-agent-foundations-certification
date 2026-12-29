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
import {
  ADMIN_MEMORY_PATH,
  appendAdminMemory,
  runAdminSandboxBash,
} from "@/lib/sandbox";
import type {
  GetInventoryStockToolOutput,
  GetReturnsHistoryToolOutput,
  GetSalesAnalyticsToolOutput,
  GetSupportTicketsToolOutput,
  RunBashToolOutput,
  SaveMemoryToolOutput,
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

export async function runBashStep(input: {
  command: string;
  files?: { path: string; content: string }[];
}): Promise<RunBashToolOutput> {
  "use step";
  try {
    return await runAdminSandboxBash(input);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Sandbox execution failed.";
    return {
      ok: false,
      command: input.command,
      exitCode: null,
      stdout: "",
      stderr: message,
      error: message,
    };
  }
}

export async function saveMemoryStep(input: {
  note: string;
  category?: "preference" | "correction" | "business_context";
}): Promise<SaveMemoryToolOutput> {
  "use step";
  try {
    const result = await appendAdminMemory(input);
    return {
      ok: true,
      savedNote: input.note.trim(),
      memoryPath: result.memoryPath,
      totalLines: result.totalLines,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save admin memory.";
    return {
      ok: false,
      savedNote: input.note.trim(),
      memoryPath: ADMIN_MEMORY_PATH,
      error: message,
    };
  }
}
