"use client";

import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Package,
  RotateCcw,
  Search,
  Tag,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { formatPrice } from "@/lib/format";
import type {
  GetAllCategoriesToolOutput,
  GetProductDetailsToolOutput,
  ReturnOrderToolOutput,
  SearchProductsToolOutput,
} from "@/lib/types";

interface BaseToolCardProps {
  state: string;
  errorText?: string;
}

function ToolLoadingCard({ label }: { label: string }) {
  return (
    <div
      className="w-full rounded-lg border border-border bg-card p-3"
      role="status"
      aria-live="polite"
    >
      <div className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
        <span className="inline-block size-2 animate-pulse rounded-full bg-foreground/60" />
        <span>{label}</span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Skeleton className="h-24 w-full rounded-md" />
        <Skeleton className="h-24 w-full rounded-md" />
      </div>
    </div>
  );
}

function ToolErrorCard({
  title,
  message,
}: {
  title: string;
  message: string;
}) {
  return (
    <div
      className="flex w-full items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive"
      role="alert"
    >
      <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <div className="space-y-0.5">
        <p className="font-medium">{title}</p>
        <p className="text-destructive/90">{message}</p>
      </div>
    </div>
  );
}

export function SearchProductsCard({
  state,
  output,
  errorText,
}: BaseToolCardProps & { output?: SearchProductsToolOutput }) {
  if (state === "input-streaming" || state === "input-available") {
    return <ToolLoadingCard label="Searching Ship It Shop catalog…" />;
  }

  if (state === "output-error") {
    return (
      <ToolErrorCard
        title="Product search failed"
        message={errorText || "Unable to search products right now."}
      />
    );
  }

  if (!output) return null;

  if (!output.ok) {
    return (
      <ToolErrorCard
        title="Product search failed"
        message={output.error || "Unable to search products right now."}
      />
    );
  }

  if (output.products.length === 0) {
    return (
      <div className="flex w-full items-center gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <span>
          No products matched
          {output.query.search ? ` "${output.query.search}"` : ""}
          {output.query.category ? ` in ${output.query.category}` : ""}.
        </span>
      </div>
    );
  }

  return (
    <div className="w-full space-y-2">
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Showing {output.products.length}{" "}
          {output.products.length === 1 ? "product" : "products"}
          {output.query.category ? ` in ${output.query.category}` : ""}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        {output.products.map((product) => {
          const image = product.images[0];
          return (
            <Link
              key={product.id}
              href={`/products/${product.id}`}
              className="group flex flex-col overflow-hidden rounded-lg border border-border bg-card transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="relative aspect-square w-full overflow-hidden bg-secondary">
                {image ? (
                  <Image
                    src={image}
                    alt={product.name}
                    fill
                    sizes="180px"
                    className="object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex size-full items-center justify-center text-muted-foreground">
                    <Package className="size-6" aria-hidden="true" />
                  </div>
                )}
              </div>
              <div className="flex flex-1 flex-col justify-between gap-1 p-2.5">
                <p className="line-clamp-2 text-xs font-medium leading-snug text-foreground">
                  {product.name}
                </p>
                <div className="flex items-center justify-between gap-1 pt-0.5">
                  <span className="text-xs font-semibold text-foreground">
                    {formatPrice(product.price, product.currency)}
                  </span>
                  <span className="text-[10px] capitalize text-muted-foreground">
                    {product.category}
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function ProductDetailsCard({
  state,
  output,
  errorText,
}: BaseToolCardProps & { output?: GetProductDetailsToolOutput }) {
  if (state === "input-streaming" || state === "input-available") {
    return <ToolLoadingCard label="Loading product details and stock…" />;
  }

  if (state === "output-error") {
    return (
      <ToolErrorCard
        title="Could not load product"
        message={errorText || "Unable to retrieve product details right now."}
      />
    );
  }

  if (!output) return null;

  if (!output.ok) {
    return (
      <ToolErrorCard
        title="Could not load product"
        message={output.error || "Unable to retrieve product details."}
      />
    );
  }

  if (!output.found) {
    return (
      <div className="flex w-full items-center gap-2.5 rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
        <Package className="size-4 shrink-0" aria-hidden="true" />
        <span>{output.message}</span>
      </div>
    );
  }

  const { product, stock } = output;
  const image = product.images[0];

  const stockBadge = !stock.inStock ? (
    <Badge variant="destructive" className="text-[10px]">
      Out of stock
    </Badge>
  ) : stock.lowStock ? (
    <Badge variant="secondary" className="text-[10px]">
      Low stock ({stock.stock} left)
    </Badge>
  ) : (
    <Badge variant="outline" className="text-[10px]">
      In stock ({stock.stock})
    </Badge>
  );

  return (
    <div className="w-full overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex flex-col gap-3 p-3 sm:flex-row">
        <div className="relative aspect-square w-full shrink-0 overflow-hidden rounded-md bg-secondary sm:w-28">
          {image ? (
            <Image
              src={image}
              alt={product.name}
              fill
              sizes="(max-width: 640px) 100vw, 112px"
              className="object-cover"
            />
          ) : (
            <div className="flex size-full items-center justify-center text-muted-foreground">
              <Package className="size-6" aria-hidden="true" />
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="text-[11px] font-medium capitalize text-muted-foreground">
                {product.category}
              </span>
              {stockBadge}
            </div>
            <h4 className="text-sm font-semibold leading-tight text-foreground">
              {product.name}
            </h4>
            <p className="text-sm font-semibold text-foreground">
              {formatPrice(product.price, product.currency)}
            </p>
            <p className="line-clamp-3 text-xs leading-relaxed text-muted-foreground">
              {product.description}
            </p>
          </div>

          {product.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {product.tags.slice(0, 4).map((tag) => (
                <span
                  key={tag}
                  className="rounded bg-secondary px-1.5 py-0.5 text-[10px] text-secondary-foreground"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          <div className="pt-1">
            <Button asChild size="sm" variant="outline" className="h-7 text-xs">
              <Link href={`/products/${product.id}`}>
                View product
                <ExternalLink className="ml-1.5 size-3" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CategoriesListCard({
  state,
  output,
  errorText,
  onSelectCategory,
}: BaseToolCardProps & {
  output?: GetAllCategoriesToolOutput;
  onSelectCategory?: (categoryName: string, slug: string) => void;
}) {
  if (state === "input-streaming" || state === "input-available") {
    return <ToolLoadingCard label="Loading store categories…" />;
  }

  if (state === "output-error") {
    return (
      <ToolErrorCard
        title="Could not load categories"
        message={errorText || "Unable to fetch store categories right now."}
      />
    );
  }

  if (!output) return null;

  if (!output.ok) {
    return (
      <ToolErrorCard
        title="Could not load categories"
        message={output.error || "Unable to fetch store categories."}
      />
    );
  }

  if (output.categories.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground">
        No categories are currently available.
      </div>
    );
  }

  return (
    <div className="w-full rounded-lg border border-border bg-card p-3">
      <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Tag className="size-3.5" aria-hidden="true" />
        <span>Store categories</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {output.categories.map((category) => (
          <Button
            key={category.slug}
            type="button"
            variant="secondary"
            size="sm"
            className="h-7 rounded-full px-2.5 text-xs"
            onClick={() => onSelectCategory?.(category.name, category.slug)}
          >
            <span>{category.name}</span>
            <span className="ml-1 text-[10px] text-muted-foreground">
              ({category.productCount})
            </span>
          </Button>
        ))}
      </div>
    </div>
  );
}

export function ReturnOrderCard({
  state,
  output,
  errorText,
}: BaseToolCardProps & { output?: ReturnOrderToolOutput }) {
  if (state === "input-streaming" || state === "input-available") {
    return <ToolLoadingCard label="Validating order and starting return…" />;
  }

  if (state === "output-error") {
    return (
      <ToolErrorCard
        title="Return request failed"
        message={errorText || "Unable to file the return right now."}
      />
    );
  }

  if (!output) return null;

  if (!output.filed) {
    return (
      <ToolErrorCard
        title={`Could not file return for ${output.orderId}`}
        message={output.error}
      />
    );
  }

  return (
    <div className="w-full rounded-lg border border-border bg-card p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <CheckCircle2
            className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          <div>
            <p className="text-xs font-semibold text-foreground">
              Return Filed
            </p>
            <p className="text-[11px] text-muted-foreground">
              Order {output.orderId}
            </p>
          </div>
        </div>
        <Badge variant="secondary" className="gap-1 text-[10px] capitalize">
          <RotateCcw className="size-2.5" aria-hidden="true" />
          {output.status}
        </Badge>
      </div>

      <dl className="mt-2.5 grid grid-cols-2 gap-2 border-t border-border pt-2 text-xs">
        <div>
          <dt className="text-[10px] text-muted-foreground">Items</dt>
          <dd className="font-medium text-foreground">
            {output.itemCount} {output.itemCount === 1 ? "item" : "items"}
          </dd>
        </div>
        <div>
          <dt className="text-[10px] text-muted-foreground">Order Total</dt>
          <dd className="font-medium text-foreground">
            {formatPrice(output.total, output.currency)}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="text-[10px] text-muted-foreground">Reason</dt>
          <dd className="text-foreground">{output.reason}</dd>
        </div>
      </dl>

      <p className="mt-2 text-[11px] text-muted-foreground">
        We&apos;ve notified you and started refund pre-authorization in the
        background.
      </p>
    </div>
  );
}
