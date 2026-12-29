"use client";

import {
  AlertCircle,
  BarChart3,
  Boxes,
  CheckCircle2,
  LifeBuoy,
  Loader2,
  PackageSearch,
  RotateCcw,
} from "lucide-react";
import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { formatPrice } from "@/lib/format";
import type {
  GetAllCategoriesToolOutput,
  GetInventoryStockToolOutput,
  GetProductDetailsToolOutput,
  GetReturnsHistoryToolOutput,
  GetSalesAnalyticsToolOutput,
  GetSupportTicketsToolOutput,
  SearchProductsToolOutput,
} from "@/lib/types";

function formatWindow(from: string, to: string): string {
  const start = from.slice(0, 10);
  const end = to.slice(0, 10);
  return start === end ? start : `${start} to ${end}`;
}

function AdminToolStatusCard({
  icon,
  title,
  subtitle,
  badge,
  isError = false,
  isLoading = false,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
  badge?: string;
  isError?: boolean;
  isLoading?: boolean;
}) {
  return (
    <div
      className={
        isError
          ? "flex w-full items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"
          : "flex w-full items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-xs"
      }
      role={isError ? "alert" : isLoading ? "status" : undefined}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="shrink-0 text-muted-foreground">
          {isLoading ? (
            <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
          ) : isError ? (
            <AlertCircle className="size-3.5 text-destructive" aria-hidden="true" />
          ) : (
            icon
          )}
        </span>
        <div className="min-w-0">
          <p className="truncate font-medium text-foreground">{title}</p>
          <p className="truncate text-[11px] text-muted-foreground">
            {subtitle}
          </p>
        </div>
      </div>
      {badge && !isError && (
        <Badge variant="secondary" className="shrink-0 text-[10px]">
          {badge}
        </Badge>
      )}
    </div>
  );
}

export function SupportTicketsStatusCard({
  state,
  output,
  errorText,
}: {
  state: string;
  output?: GetSupportTicketsToolOutput;
  errorText?: string;
}) {
  if (state === "input-streaming" || state === "input-available") {
    return (
      <AdminToolStatusCard
        icon={<LifeBuoy className="size-3.5" aria-hidden="true" />}
        title="Checking support tickets…"
        subtitle="Querying back-office support queue"
        isLoading
      />
    );
  }
  if (state === "output-error" || (output && !output.ok)) {
    return (
      <AdminToolStatusCard
        icon={<LifeBuoy className="size-3.5" aria-hidden="true" />}
        title="Support ticket lookup failed"
        subtitle={
          errorText || (output && !output.ok ? output.error : "Request failed")
        }
        isError
      />
    );
  }
  if (!output || !output.ok) return null;

  return (
    <AdminToolStatusCard
      icon={<LifeBuoy className="size-3.5" aria-hidden="true" />}
      title={`Support tickets (${output.tickets.length})`}
      subtitle={`${formatWindow(output.meta.from, output.meta.to)}${output.truncated ? " · Result limit reached" : ""}`}
      badge={`${output.meta.count} matched`}
    />
  );
}

export function ReturnsHistoryStatusCard({
  state,
  output,
  errorText,
}: {
  state: string;
  output?: GetReturnsHistoryToolOutput;
  errorText?: string;
}) {
  if (state === "input-streaming" || state === "input-available") {
    return (
      <AdminToolStatusCard
        icon={<RotateCcw className="size-3.5" aria-hidden="true" />}
        title="Checking returns history…"
        subtitle="Querying returns and refund records"
        isLoading
      />
    );
  }
  if (state === "output-error" || (output && !output.ok)) {
    return (
      <AdminToolStatusCard
        icon={<RotateCcw className="size-3.5" aria-hidden="true" />}
        title="Returns lookup failed"
        subtitle={
          errorText || (output && !output.ok ? output.error : "Request failed")
        }
        isError
      />
    );
  }
  if (!output || !output.ok) return null;

  return (
    <AdminToolStatusCard
      icon={<RotateCcw className="size-3.5" aria-hidden="true" />}
      title={`Returns history (${output.returns.length})`}
      subtitle={`${formatWindow(output.meta.from, output.meta.to)}${output.truncated ? " · Result limit reached" : ""}`}
      badge={`${output.meta.count} matched`}
    />
  );
}

export function InventoryStockStatusCard({
  state,
  output,
  errorText,
}: {
  state: string;
  output?: GetInventoryStockToolOutput;
  errorText?: string;
}) {
  if (state === "input-streaming" || state === "input-available") {
    return (
      <AdminToolStatusCard
        icon={<Boxes className="size-3.5" aria-hidden="true" />}
        title="Checking inventory stock…"
        subtitle="Querying warehouse availability"
        isLoading
      />
    );
  }
  if (state === "output-error" || (output && !output.ok)) {
    return (
      <AdminToolStatusCard
        icon={<Boxes className="size-3.5" aria-hidden="true" />}
        title="Inventory lookup failed"
        subtitle={
          errorText || (output && !output.ok ? output.error : "Request failed")
        }
        isError
      />
    );
  }
  if (!output || !output.ok) return null;

  const { page, totalPages, total } = output.meta.pagination;
  return (
    <AdminToolStatusCard
      icon={<Boxes className="size-3.5" aria-hidden="true" />}
      title={`Inventory snapshot (${output.items.length} shown)`}
      subtitle={`Page ${page} of ${totalPages} · ${total} total SKUs`}
      badge={`${total} SKUs`}
    />
  );
}

export function SalesAnalyticsStatusCard({
  state,
  output,
  errorText,
}: {
  state: string;
  output?: GetSalesAnalyticsToolOutput;
  errorText?: string;
}) {
  if (state === "input-streaming" || state === "input-available") {
    return (
      <AdminToolStatusCard
        icon={<BarChart3 className="size-3.5" aria-hidden="true" />}
        title="Loading sales analytics…"
        subtitle="Aggregating units sold and revenue"
        isLoading
      />
    );
  }
  if (state === "output-error" || (output && !output.ok)) {
    return (
      <AdminToolStatusCard
        icon={<BarChart3 className="size-3.5" aria-hidden="true" />}
        title="Sales analytics lookup failed"
        subtitle={
          errorText || (output && !output.ok ? output.error : "Request failed")
        }
        isError
      />
    );
  }
  if (!output || !output.ok) return null;

  const { from, to, currency, totals } = output.meta;
  return (
    <AdminToolStatusCard
      icon={<BarChart3 className="size-3.5" aria-hidden="true" />}
      title={`Sales analytics (${output.rows.length} products)`}
      subtitle={`${formatWindow(from, to)} · ${totals.unitsSold} units across ${totals.ordersCount} orders`}
      badge={formatPrice(totals.revenue, currency)}
    />
  );
}

export function AdminCatalogStatusCard({
  label,
  state,
  output,
  errorText,
}: {
  label: string;
  state: string;
  output?:
    | SearchProductsToolOutput
    | GetAllCategoriesToolOutput
    | GetProductDetailsToolOutput;
  errorText?: string;
}) {
  if (state === "input-streaming" || state === "input-available") {
    return (
      <AdminToolStatusCard
        icon={<PackageSearch className="size-3.5" aria-hidden="true" />}
        title={`Checking ${label}…`}
        subtitle="Reading store catalog context"
        isLoading
      />
    );
  }
  if (state === "output-error" || (output && !output.ok)) {
    return (
      <AdminToolStatusCard
        icon={<PackageSearch className="size-3.5" aria-hidden="true" />}
        title={`Catalog ${label} failed`}
        subtitle={
          errorText ||
          (output && !output.ok && "error" in output && output.error
            ? output.error
            : "Request failed")
        }
        isError
      />
    );
  }
  if (!output) return null;

  let summary = "Catalog data loaded";
  if ("products" in output) {
    summary = `${output.products.length} products matched`;
  } else if ("categories" in output) {
    summary = `${output.categories.length} store categories`;
  } else if ("found" in output) {
    summary = output.found ? output.product.name : output.message;
  }

  return (
    <AdminToolStatusCard
      icon={<CheckCircle2 className="size-3.5" aria-hidden="true" />}
      title={`Catalog ${label}`}
      subtitle={summary}
    />
  );
}
