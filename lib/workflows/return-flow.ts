import { FatalError } from "workflow";
import {
  ApiRequestError,
  createReturn,
  getOrder,
  notifyReturnInProcess,
  preauthorizeRefund,
} from "@/lib/api";

export interface ReturnOrderWorkflowInput {
  orderId: string;
  reason: string;
  items?: { productId: string; quantity: number }[];
}

function throwIfFatalApiError(err: unknown): never {
  if (err instanceof ApiRequestError && err.status >= 400 && err.status < 500) {
    throw new FatalError(err.message);
  }
  throw err;
}

async function lookupOrderStep(orderId: string) {
  "use step";
  try {
    const order = await getOrder(orderId);
    if (order.items.length === 0) {
      throw new FatalError(`Order ${orderId} has no returnable items.`);
    }
    return order.items.map((item) => ({
      productId: item.productId,
      quantity: item.quantity,
    }));
  } catch (err) {
    throwIfFatalApiError(err);
  }
}

async function notifyCustomerStep(orderId: string) {
  "use step";
  await notifyReturnInProcess(orderId);
  return { notified: true, orderId };
}

async function preauthorizeRefundStep(orderId: string) {
  "use step";
  try {
    return await preauthorizeRefund(orderId);
  } catch (err) {
    throwIfFatalApiError(err);
  }
}

async function fileReturnStep(input: {
  orderId: string;
  items: { productId: string; quantity: number }[];
  reason: string;
}) {
  "use step";
  try {
    return await createReturn({
      orderId: input.orderId,
      items: input.items,
      reason: input.reason,
    });
  } catch (err) {
    throwIfFatalApiError(err);
  }
}

/**
 * Durable order return workflow. Each external side effect runs in its own
 * `"use step"` so transient failures retry only the failed step without
 * duplicating completed notifications or refund pre-authorizations.
 */
export async function returnOrderWorkflow(input: ReturnOrderWorkflowInput) {
  "use workflow";

  const items =
    input.items && input.items.length > 0
      ? input.items
      : await lookupOrderStep(input.orderId);

  await notifyCustomerStep(input.orderId);
  const preauthorization = await preauthorizeRefundStep(input.orderId);
  const filedReturn = await fileReturnStep({
    orderId: input.orderId,
    items,
    reason: input.reason,
  });

  return {
    orderId: input.orderId,
    preauthorizationId: preauthorization.id,
    returnId: filedReturn.id,
    status: filedReturn.status,
  };
}
