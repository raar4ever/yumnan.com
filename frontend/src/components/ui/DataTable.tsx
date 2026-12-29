"use client";

import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
} from "lucide-react";
import { cn } from "../../lib/cn";
import { RowActionsMenu, type RowActionItem } from "./RowActionsMenu";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "start" | "center" | "end";
  /** Stick primary column at start or actions at end during horizontal scroll */
  sticky?: "start" | "end";
  /** Prevent line wrapping (for dates, numbers, emails, IDs, amounts) */
  nowrap?: boolean;
  /** Enable click-to-sort on column header */
  sortable?: boolean;
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
  headerClassName?: string;
  cellClassName?: string;
  /** How this column appears in auto-generated mobile cards (< md) */
  mobileRole?: "title" | "subtitle" | "badge" | "field" | "hidden";
  mobileLabel?: string;
}

export interface DataTableFilterOption {
  value: string;
  label: string;
}

export interface DataTableFilter<T> {
  key: string;
  label: string;
  options: DataTableFilterOption[];
  predicate: (row: T, selectedValue: string) => boolean;
}

interface DataTableProps<T> {
  data: T[];
  columns: DataTableColumn<T>[];
  getRowId: (row: T) => string | number;
  loading?: boolean;
  skeletonRows?: number;
  searchable?: boolean;
  searchPlaceholder?: string;
  searchFilter?: (row: T, query: string) => boolean;
  filters?: DataTableFilter<T>[];
  defaultSort?: { key: string; dir: "asc" | "desc" };
  pageSize?: number;
  emptyState?: React.ReactNode;
  toolbarExtra?: React.ReactNode;
  renderRowActions?: (row: T) => { primary?: RowActionItem; secondary?: RowActionItem[] };
  /** Collapsible expanded detail row (e.g. Journal Entry lines) */
  renderExpandedRow?: (row: T) => React.ReactNode;
  /** Optional custom mobile card renderer; falls back to automatic 3–4 field card */
  renderMobileCard?: (row: T, actions?: { primary?: RowActionItem; secondary?: RowActionItem[] }) => React.ReactNode;
  onRowClick?: (row: T) => void;
  isAr?: boolean;
  className?: string;
}

/**
 * Unified Enterprise DataTable for Yumnan:
 * - Desktop (>= md): max 7 visible columns, 44px rows, single-line headers, sticky name & actions, sort, search, filters, pagination, skeleton loading.
 * - Mobile (< md): automatic 3-4 field cards, zero horizontal scroll, >=44px touch targets.
 */
export function DataTable<T>({
  data,
  columns,
  getRowId,
  loading = false,
  skeletonRows = 6,
  searchable = true,
  searchPlaceholder,
  searchFilter,
  filters = [],
  defaultSort,
  pageSize: initialPageSize = 15,
  emptyState,
  toolbarExtra,
  renderRowActions,
  renderExpandedRow,
  renderMobileCard,
  onRowClick,
  isAr = true,
  className,
}: DataTableProps<T>) {
  const [search, setSearch] = useState("");
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<string | null>(defaultSort?.key ?? null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">(defaultSort?.dir ?? "desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const [expandedIds, setExpandedIds] = useState<Record<string | number, boolean>>({});

  const toggleExpand = (id: string | number) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSort = (col: DataTableColumn<T>) => {
    if (!col.sortable) return;
    if (sortKey === col.key) {
      setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(col.key);
      setSortDir("asc");
    }
    setPage(1);
  };

  const processed = useMemo(() => {
    const q = search.trim().toLowerCase();
    let rows = data;

    if (q) {
      rows = rows.filter((row) => {
        if (searchFilter) return searchFilter(row, q);
        return JSON.stringify(row).toLowerCase().includes(q);
      });
    }

    for (const f of filters) {
      const val = filterValues[f.key];
      if (val && val !== "all") {
        rows = rows.filter((row) => f.predicate(row, val));
      }
    }

    if (sortKey) {
      const col = columns.find((c) => c.key === sortKey);
      if (col) {
        rows = [...rows].sort((a, b) => {
          const av = col.sortValue ? col.sortValue(a) : String((a as any)[col.key] ?? "");
          const bv = col.sortValue ? col.sortValue(b) : String((b as any)[col.key] ?? "");
          if (typeof av === "number" && typeof bv === "number") {
            return sortDir === "asc" ? av - bv : bv - av;
          }
          const cmp = String(av).localeCompare(String(bv), isAr ? "ar" : "en", { numeric: true });
          return sortDir === "asc" ? cmp : -cmp;
        });
      }
    }

    return rows;
  }, [data, search, searchFilter, filters, filterValues, sortKey, sortDir, columns, isAr]);

  const totalCount = processed.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * pageSize;
  const pageRows = processed.slice(startIdx, startIdx + pageSize);

  const alignClass = (a?: "start" | "center" | "end") =>
    a === "end" ? "text-end" : a === "center" ? "text-center" : "text-start";

  const titleCol = columns.find((c) => c.mobileRole === "title") ?? columns[0];
  const subtitleCol = columns.find((c) => c.mobileRole === "subtitle");
  const badgeCol = columns.find((c) => c.mobileRole === "badge");
  const fieldCols = columns
    .filter(
      (c) =>
        c !== titleCol &&
        c !== subtitleCol &&
        c !== badgeCol &&
        c.mobileRole !== "hidden"
    )
    .slice(0, 4);

  return (
    <div className={cn("rounded-card border border-line bg-surface overflow-hidden", className)}>
      {/* Compact Search + Filters + Toolbar */}
      {(searchable || filters.length > 0 || toolbarExtra) && (
        <div className="p-3 border-b border-line bg-surface-muted/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2 flex-1 min-w-0">
            {searchable && (
              <div className="relative w-full sm:flex-1 sm:max-w-md min-w-[260px]">
                <Search className="w-4 h-4 text-ink-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder={searchPlaceholder || (isAr ? "بحث..." : "Search...")}
                  className="w-full min-h-[44px] sm:min-h-[38px] ps-9 pe-3 rounded-control border border-line bg-surface text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:border-brand"
                />
              </div>
            )}

            {filters.map((f) => (
              <select
                key={f.key}
                aria-label={f.label}
                value={filterValues[f.key] || "all"}
                onChange={(e) => {
                  setFilterValues((prev) => ({ ...prev, [f.key]: e.target.value }));
                  setPage(1);
                }}
                className="w-full sm:w-auto min-h-[44px] sm:min-h-[36px] px-3 rounded-control border border-line bg-surface text-xs text-ink font-medium"
              >
                <option value="all">{f.label}</option>
                {f.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ))}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            {!loading && (
              <span className="text-xs text-ink-muted font-mono tabular-nums whitespace-nowrap">
                {isAr ? `${totalCount} نتيجة` : `${totalCount} results`}
              </span>
            )}
            {toolbarExtra}
          </div>
        </div>
      )}

      {/* Loading Skeleton State (never shows 0 or empty state prematurely) */}
      {loading ? (
        <div className="p-4 space-y-2.5" aria-busy="true" aria-label={isAr ? "جاري التحميل" : "Loading"}>
          {Array.from({ length: skeletonRows }).map((_, i) => (
            <div key={i} className="h-11 rounded-control bg-surface-muted animate-pulse" />
          ))}
        </div>
      ) : pageRows.length === 0 ? (
        <div className="p-6">
          {search.trim() !== "" || Object.values(filterValues).some((v) => v && v !== "all") ? (
            <div className="py-6 text-center space-y-3">
              <p className="text-xs font-medium text-ink-muted">
                {isAr ? "لا توجد نتائج مطابقة لعبارة البحث أو الفلاتر المحددة." : "No matching records found."}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setFilterValues({});
                  setPage(1);
                }}
                className="inline-flex items-center justify-center h-9 px-4 rounded-control border border-line bg-surface hover:bg-surface-muted text-xs font-semibold text-ink cursor-pointer"
              >
                {isAr ? "عرض الكل" : "Show all"}
              </button>
            </div>
          ) : (
            emptyState || (
              <p className="text-center text-xs text-ink-muted py-8">
                {isAr ? "لا توجد بيانات لعرضها." : "No records found."}
              </p>
            )
          )}
        </div>
      ) : (
        <>
          {/* MOBILE CARD VIEW (< md): 3–4 key fields + status + visible action + ⋯, zero horizontal scroll */}
          <div className="md:hidden divide-y divide-line">
            {pageRows.map((row) => {
              const id = getRowId(row);
              const actions = renderRowActions ? renderRowActions(row) : undefined;
              const isExpanded = Boolean(expandedIds[id]);

              if (renderMobileCard) {
                return <div key={id}>{renderMobileCard(row, actions)}</div>;
              }

              return (
                <div
                  key={id}
                  onClick={() => {
                    if (renderExpandedRow) toggleExpand(id);
                    else if (onRowClick) onRowClick(row);
                  }}
                  className="p-3.5 space-y-2.5 text-xs bg-surface hover:bg-surface-muted/40 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-ink truncate">
                        {titleCol.render(row)}
                      </div>
                      {subtitleCol && (
                        <div className="text-2xs text-ink-muted mt-0.5 truncate">
                          {subtitleCol.render(row)}
                        </div>
                      )}
                    </div>
                    {badgeCol && <div className="shrink-0">{badgeCol.render(row)}</div>}
                  </div>

                  {fieldCols.length > 0 && (
                    <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-ink-soft">
                      {fieldCols.map((col) => (
                        <div key={col.key} className="min-w-0">
                          <span className="text-[11px] text-ink-muted block truncate">
                            {col.mobileLabel || col.header}
                          </span>
                          <div className="font-medium text-ink truncate">{col.render(row)}</div>
                        </div>
                      ))}
                    </div>
                  )}

                  {renderExpandedRow && isExpanded && (
                    <div className="pt-2 border-t border-line/70">{renderExpandedRow(row)}</div>
                  )}

                  {(actions?.primary || (actions?.secondary && actions.secondary.length > 0) || renderExpandedRow) && (
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-line/70">
                      {renderExpandedRow ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleExpand(id);
                          }}
                          className="min-h-[44px] px-2.5 inline-flex items-center gap-1 text-xs font-medium text-brand"
                        >
                          <ChevronDown className={cn("w-4 h-4 transition-transform", isExpanded && "rotate-180")} />
                          <span>{isExpanded ? (isAr ? "إخفاء التفاصيل" : "Hide") : (isAr ? "التفاصيل" : "Details")}</span>
                        </button>
                      ) : (
                        <span />
                      )}
                      {actions && (
                        <RowActionsMenu
                          primary={actions.primary}
                          secondary={actions.secondary}
                          mobileFullTouch
                        />
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* DESKTOP TABLE VIEW (>= md): 44px rows, single-line headers, sticky primary & actions */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-start text-xs border-collapse">
              <thead>
                <tr className="bg-surface-muted/80 text-ink-muted border-b border-line h-10">
                  {renderExpandedRow && <th className="w-9 px-2" aria-label="توسيع" />}
                  {columns.map((col) => {
                    const isSorted = sortKey === col.key;
                    return (
                      <th
                        key={col.key}
                        onClick={() => handleSort(col)}
                        className={cn(
                          "px-2 lg:px-2.5 py-2 font-semibold whitespace-nowrap select-none",
                          alignClass(col.align),
                          col.sortable && "cursor-pointer hover:text-ink transition-colors",
                          col.sticky === "start" && "sticky start-0 z-20 bg-surface-muted shadow-[inset_-1px_0_0_var(--color-line)]",
                          col.sticky === "end" && "sticky end-0 z-20 bg-surface-muted shadow-[inset_1px_0_0_var(--color-line)]",
                          col.headerClassName
                        )}
                      >
                        <span className="inline-flex items-center gap-1">
                          <span>{col.header}</span>
                          {col.sortable &&
                            (isSorted ? (
                              sortDir === "asc" ? (
                                <ArrowUp className="w-3 h-3 text-brand" />
                              ) : (
                                <ArrowDown className="w-3 h-3 text-brand" />
                              )
                            ) : (
                              <ArrowUpDown className="w-3 h-3 opacity-40" />
                            ))}
                        </span>
                      </th>
                    );
                  })}
                  {renderRowActions && (
                    <th className="px-2 lg:px-2.5 py-2 font-semibold text-end whitespace-nowrap sticky end-0 z-20 bg-surface-muted shadow-[inset_1px_0_0_var(--color-line)]">
                      {isAr ? "الإجراءات" : "Actions"}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pageRows.map((row) => {
                  const id = getRowId(row);
                  const actions = renderRowActions ? renderRowActions(row) : undefined;
                  const isExpanded = Boolean(expandedIds[id]);
                  const colSpan = columns.length + (renderExpandedRow ? 1 : 0) + (renderRowActions ? 1 : 0);

                  return (
                    <React.Fragment key={id}>
                      <tr
                        onClick={() => {
                          if (renderExpandedRow) toggleExpand(id);
                          else if (onRowClick) onRowClick(row);
                        }}
                        className={cn(
                          "group h-11 bg-surface hover:bg-surface-muted/60 transition-colors",
                          (renderExpandedRow || onRowClick) && "cursor-pointer"
                        )}
                      >
                        {renderExpandedRow && (
                          <td className="px-2 py-2 text-center w-9">
                            <button
                              type="button"
                              aria-label={isExpanded ? "طي السطر" : "توسيع السطر"}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleExpand(id);
                              }}
                              className="w-6 h-6 rounded hover:bg-line/50 inline-flex items-center justify-center text-ink-muted"
                            >
                              <ChevronDown
                                className={cn("w-4 h-4 transition-transform", isExpanded && "rotate-180 text-brand")}
                              />
                            </button>
                          </td>
                        )}
                        {columns.map((col) => (
                          <td
                            key={col.key}
                            className={cn(
                              "px-2 lg:px-2.5 py-2 align-middle",
                              alignClass(col.align),
                              col.nowrap && "whitespace-nowrap tabular-nums",
                              col.sticky === "start" &&
                                "sticky start-0 z-10 bg-surface group-hover:bg-surface-muted shadow-[inset_-1px_0_0_var(--color-line)]",
                              col.sticky === "end" &&
                                "sticky end-0 z-10 bg-surface group-hover:bg-surface-muted shadow-[inset_1px_0_0_var(--color-line)]",
                              col.cellClassName
                            )}
                          >
                            {col.render(row)}
                          </td>
                        ))}
                        {renderRowActions && (
                          <td className="px-2 lg:px-2.5 py-2 text-end whitespace-nowrap sticky end-0 z-10 bg-surface group-hover:bg-surface-muted shadow-[inset_1px_0_0_var(--color-line)]">
                            {actions && (
                              <RowActionsMenu primary={actions.primary} secondary={actions.secondary} />
                            )}
                          </td>
                        )}
                      </tr>
                      {renderExpandedRow && isExpanded && (
                        <tr className="bg-surface-muted/35">
                          <td colSpan={colSpan} className="p-3 border-t border-line/60">
                            {renderExpandedRow(row)}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination & Result Counter Footer */}
          {totalCount > 0 && (
            <div className="px-3 py-2.5 border-t border-line bg-surface-muted/30 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-ink-muted">
                <span className="font-mono tabular-nums">
                  {isAr
                    ? `عرض ${startIdx + 1}–${Math.min(startIdx + pageSize, totalCount)} من ${totalCount}`
                    : `Showing ${startIdx + 1}–${Math.min(startIdx + pageSize, totalCount)} of ${totalCount}`}
                </span>
                <select
                  aria-label={isAr ? "عدد الصفوف" : "Rows per page"}
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                  className="h-8 px-2 rounded-control border border-line bg-surface text-ink font-mono text-xs"
                >
                  {[10, 15, 25, 50].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>

              {totalPages > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="min-h-[36px] min-w-[36px] px-2.5 rounded-control border border-line bg-surface hover:bg-surface-muted disabled:opacity-40 inline-flex items-center justify-center gap-1 text-ink cursor-pointer"
                  >
                    <ChevronRight className="w-3.5 h-3.5 ltr:rotate-180" />
                    <span className="hidden sm:inline">{isAr ? "السابق" : "Prev"}</span>
                  </button>
                  <span className="px-2 font-mono tabular-nums text-ink-soft">
                    {safePage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="min-h-[36px] min-w-[36px] px-2.5 rounded-control border border-line bg-surface hover:bg-surface-muted disabled:opacity-40 inline-flex items-center justify-center gap-1 text-ink cursor-pointer"
                  >
                    <span className="hidden sm:inline">{isAr ? "التالي" : "Next"}</span>
                    <ChevronLeft className="w-3.5 h-3.5 ltr:rotate-180" />
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
