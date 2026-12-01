"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import Link from "next/link";
import { Camera, FilmSlate as Clapperboard, Lightbulb, Microphone as Mic, ArrowsOutCardinal as Move, Airplane as Plane, MagnifyingGlass as Search, User, X } from "@phosphor-icons/react";

export type CatalogEquipment = {
  id: string;
  name: string;
  brand: string;
  category: string;
  specs: string;
  dailyRate: number;
  isPopular?: boolean;
};

const CATEGORY_ICONS: Record<string, typeof Camera> = {
  "A. Professional Fees": User,
  "Professional Fees": User,
  Cameras: Camera,
  Lenses: Camera,
  "Camera Package": Camera,
  Sound: Mic,
  Audio: Mic,
  "Audio Package": Mic,
  Lights: Lightbulb,
  Lighting: Lightbulb,
  Modifiers: Lightbulb,
  "Lighting Package": Lightbulb,
  Stands: Move,
  "Focus Pulling Systems": Move,
  "Grips & Motion": Move,
  "Photography / Video Accessories": Move,
  Drones: Plane,
  "Drones & Action": Plane,
  "C. Post Production": Clapperboard,
  "Post Production": Clapperboard,
};

function displayCategory(category: string) {
  return category.replace(/^[A-Z]\.\s+/, "");
}

function formatKes(value: number) {
  return new Intl.NumberFormat("en-KE", {
    style: "currency",
    currency: "KES",
    maximumFractionDigits: 0,
  }).format(value);
}

function inquiryMailto(items: CatalogEquipment[]) {
  const lines = items.map(
    (item) => `• ${item.name} — ${formatKes(item.dailyRate)} / day`
  );
  const total = items.reduce((sum, item) => sum + item.dailyRate, 0);
  const subject = encodeURIComponent(
    `Equipment kit inquiry (${items.length} item${items.length === 1 ? "" : "s"})`
  );
  const body = encodeURIComponent(
    [
      "Hello,",
      "",
      "I would like to inquire about the following production kit:",
      "",
      ...lines,
      "",
      `Estimated daily total: ${formatKes(total)}`,
      "",
      "Dates / location:",
      "Notes:",
    ].join("\n")
  );

  return `mailto:somboriot@gmail.com?subject=${subject}&body=${body}`;
}

export default function EquipmentCatalog() {
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [selectedItems, setSelectedItems] = useState<CatalogEquipment[]>([]);
  const [categories, setCategories] = useState<string[]>(["All"]);
  const [filtered, setFiltered] = useState<CatalogEquipment[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [pending, setPending] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page) });
    if (query.trim()) params.set("q", query.trim());
    if (activeCategory !== "All") params.set("category", activeCategory);
    const timeout = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/public/equipment?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error("The equipment catalog is temporarily unavailable.");
        const result: { items: CatalogEquipment[]; hasMore: boolean; categories?: string[] } = await response.json();
        if (controller.signal.aborted) return;
        setFiltered((current) => page === 0 ? result.items : [...current, ...result.items]);
        setHasMore(result.hasMore);
        if (result.categories) setCategories(["All", ...result.categories]);
      } catch {
        if (!controller.signal.aborted) setLoadError("The equipment catalog is temporarily unavailable.");
      } finally {
        if (!controller.signal.aborted) setPending(false);
      }
    }, query.trim() ? 250 : 0);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [activeCategory, page, query, retry]);

  function changeFilters(nextQuery: string, nextCategory: string) {
    if (nextQuery === query && nextCategory === activeCategory) return;
    setQuery(nextQuery);
    setActiveCategory(nextCategory);
    setPage(0);
    setPending(true);
    setLoadError("");
  }

  const kitTotal = selectedItems.reduce(
    (sum, item) => sum + item.dailyRate,
    0
  );

  function toggleSelected(item: CatalogEquipment) {
    setSelectedItems((current) =>
      current.some(({ id }) => id === item.id)
        ? current.filter(({ id }) => id !== item.id)
        : [...current, item]
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <form
          role="search"
          className="relative w-full lg:max-w-md"
          onSubmit={(event) => event.preventDefault()}
        >
          <label htmlFor="equipment-search" className="sr-only">
            Search equipment
          </label>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
          />
          <input
            id="equipment-search"
            type="search"
            value={query}
            onChange={(event) => changeFilters(event.target.value, activeCategory)}
            placeholder="Search cameras, lighting, audio…"
            autoComplete="off"
            className="h-12 w-full rounded-xl border border-slate-200 bg-white pl-11 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-primary focus:ring-4 focus:ring-ring dark:border-zinc-800 dark:bg-zinc-950 dark:text-white dark:placeholder:text-zinc-500 dark:focus:ring-ring"
          />
          {query && (
            <button
              type="button"
              onClick={() => changeFilters("", activeCategory)}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring dark:hover:text-white"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </form>

        <p
          id="equipment-results-count"
          aria-live="polite"
          className="text-xs font-sans uppercase tracking-widest text-slate-500 dark:text-zinc-500"
        >
          {pending && page === 0 ? "Loading equipment…" : `${filtered.length} shown`}
          {activeCategory !== "All"
            ? ` in ${displayCategory(activeCategory)}`
            : ""}
        </p>
      </div>

      <div
        role="tablist"
        aria-label="Equipment categories"
        className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1"
      >
        {categories.map((category) => {
          const selected = activeCategory === category;
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => changeFilters(query, category)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-sans uppercase tracking-widest transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                selected
                  ? "bg-primary text-white"
                  : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
              }`}
            >
              {displayCategory(category)}
            </button>
          );
        })}
      </div>

      {pending && page === 0 ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
          {[1, 2, 3].map((item) => <Skeleton key={item} className="h-64 rounded-xl" />)}
        </div>
      ) : loadError && page === 0 ? null : filtered.length === 0 ? (
        <div
          role="status"
          className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-zinc-800 dark:bg-zinc-950"
        >
          <p className="text-lg font-light text-slate-900 dark:text-white">
            No equipment matches those filters.
          </p>
          <p className="mt-2 text-sm text-slate-500 dark:text-zinc-500">
            Try another category, or clear search to browse the full kit.
          </p>
          <button
            type="button"
            onClick={() => {
              changeFilters("", "All");
            }}
            className="mt-6 inline-flex rounded-full px-5 py-2.5 text-xs font-sans uppercase tracking-widest bg-primary text-primary-foreground hover:bg-primary/90"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const Icon = CATEGORY_ICONS[item.category] ?? Camera;
            const selected = selectedItems.some(({ id }) => id === item.id);

            return (
              <li key={item.id}>
                <article
                  className={`flex h-full flex-col justify-between rounded-3xl border bg-white p-6 shadow-sm transition dark:bg-zinc-950 ${
                    selected
                      ? "border-primary ring-4 ring-ring dark:ring-ring"
                      : "border-slate-200 dark:border-zinc-800 hover:border-primary/40"
                  }`}
                >
                  <div className="space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary dark:bg-primary/15 dark:text-primary">
                        <Icon aria-hidden="true" className="h-5 w-5" />
                      </div>
                      <div className="flex flex-wrap justify-end gap-2">
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-sans uppercase tracking-widest text-slate-600 dark:bg-zinc-900 dark:text-zinc-400">
                          {displayCategory(item.category)}
                        </span>
                        {item.isPopular && (
                          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[10px] font-sans uppercase tracking-widest text-primary dark:text-primary">
                            Popular
                          </span>
                        )}
                      </div>
                    </div>

                    <div>
                      <h2 className="text-lg font-medium leading-snug text-slate-900 dark:text-white">
                        {item.name}
                      </h2>
                      <p className="mt-1 text-xs font-sans uppercase tracking-widest text-primary dark:text-primary">
                        {item.brand}
                      </p>
                    </div>

                    <p className="min-h-10 text-sm leading-relaxed text-slate-600 dark:text-zinc-400">
                      {item.specs || "Production-ready equipment available for hire."}
                    </p>
                  </div>

                  <div className="mt-6 flex items-end justify-between gap-4 border-t border-slate-100 pt-4 dark:border-zinc-800">
                    <div>
                      <p className="text-[10px] font-sans uppercase tracking-widest text-slate-400">
                        Daily rate
                      </p>
                      <p className="mt-1 text-xl font-medium text-slate-900 dark:text-white">
                        {formatKes(item.dailyRate)}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleSelected(item)}
                      className={`rounded-full px-4 py-2 text-xs font-sans uppercase tracking-widest transition ${
                        selected ? "bg-primary text-primary-foreground hover:bg-primary/90" : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
                      }`}
                      aria-pressed={selected}
                    >
                      {selected ? "Selected" : "Add to kit"}
                    </button>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      {loadError && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
        <p>{loadError}</p>
        <Button variant="outline" onClick={() => { setLoadError(""); setPending(true); setRetry((value) => value + 1); }}>Retry</Button>
      </div>}
      {hasMore && !loadError && !(pending && page === 0) && (
        <Button variant="outline" disabled={pending} onClick={() => { setPending(true); setPage((value) => value + 1); }}>
          {pending ? "Loading equipment…" : "Load more equipment"}
        </Button>
      )}

      {selectedItems.length > 0 && (
        <aside className="sticky bottom-4 z-20 rounded-3xl border border-primary bg-white/95 p-5 shadow-xl backdrop-blur dark:border-primary/50 dark:bg-zinc-950/95">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs font-sans uppercase tracking-widest text-primary dark:text-primary">
                Selected kit
              </p>
              <p className="mt-1 text-sm text-slate-600 dark:text-zinc-400">
                {selectedItems.length} item{selectedItems.length === 1 ? "" : "s"} · estimated daily equipment total
              </p>
              <p className="mt-1 text-2xl font-medium text-slate-900 dark:text-white">
                {formatKes(kitTotal)}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedItems([])}
                className="rounded-full px-4 py-2 text-xs font-sans uppercase tracking-widest bg-secondary text-secondary-foreground hover:bg-secondary/80"
              >
                Clear kit
              </button>
              <Link
                href={inquiryMailto(selectedItems)}
                className="rounded-full px-4 py-2 text-xs font-sans uppercase tracking-widest bg-primary text-primary-foreground hover:bg-primary/90"
              >
                Request quote
              </Link>
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
