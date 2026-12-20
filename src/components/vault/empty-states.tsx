"use client";

import { motion } from "motion/react";
import { ArrowRight, BarChart3, Clock, FileCode2, FolderPlus, Search, Star } from "lucide-react";
import type { Folder, Query } from "@/lib/types";
import { useModKey } from "@/lib/use-mod-key";
import { timeAgo } from "@/lib/utils";

export function EmptyEditor({
  hasQueries,
  onNew,
  onNewFolder,
  onSearch,
}: {
  hasQueries: boolean;
  onNew: () => void;
  onNewFolder: () => void;
  onSearch: () => void;
}) {
  const mod = useModKey();
  return (
    <motion.div className="absolute inset-0 flex flex-col pt-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <div className="pointer-events-none absolute right-8 top-0 z-10">
        <motion.div
          initial={{ y: 8, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.15, type: "spring", stiffness: 400, damping: 22 }}
          className="flex items-center gap-1.5 rounded-lg border-[1.5px] border-ink bg-card px-2.5 py-1 text-[12px] font-semibold shadow-[var(--shadow-hard)]"
        >
          <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 3, ease: "linear" }} className="flex">
            <Clock className="size-3.5" />
          </motion.span>
          nothing open yet
        </motion.div>
      </div>

      <div className="card-hard flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="flex h-10 shrink-0 items-center gap-2 border-b-[1.5px] border-ink px-3">
          <span className="size-2.5 rounded-full border border-ink bg-coral-500" />
          <span className="size-2.5 rounded-full border border-ink bg-card" />
          <span className="size-2.5 rounded-full border border-ink bg-card" />
          <span className="ml-2 flex-1 truncate rounded-md bg-chip px-2 py-0.5 font-mono text-[11px] text-muted">vault://</span>
        </div>
        <div className="grid flex-1 place-items-center p-8">
          <div className="flex max-w-md flex-col items-center text-center">
            <motion.div
              className="grid size-16 place-items-center rounded-xl border-[1.5px] border-ink bg-coral-50 text-coral-500 shadow-[var(--shadow-hard)]"
              initial={{ rotate: -12, scale: 0.6 }}
              animate={{ rotate: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 12 }}
            >
              <FileCode2 className="size-7" />
            </motion.div>
            <h2 className="mt-5 text-2xl font-bold tracking-tight">{hasQueries ? "Open a query" : "Start your library"}</h2>
            <p className="mt-2 text-[14.5px] leading-relaxed text-ink-2">
              {hasQueries
                ? `Pick a query from the library, or press ${mod} K to search names, tags and SQL.`
                : "Make folders for your warehouses, lakehouses or reports, then save each Fabric SQL query where it belongs."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <motion.button
                type="button"
                onClick={onNew}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                className="flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-coral-500 px-4 text-[13.5px] font-semibold text-white shadow-[0_8px_18px_-8px_rgb(232_103_63/0.8)] hover:bg-coral-600"
              >
                <FileCode2 className="size-4" /> New SQL query
              </motion.button>
              <button
                type="button"
                onClick={onNewFolder}
                className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-line-2 bg-card px-4 text-[13.5px] text-ink-2 hover:border-ink hover:text-ink"
              >
                <FolderPlus className="size-4" /> New folder
              </button>
              {hasQueries && (
                <button
                  type="button"
                  onClick={onSearch}
                  className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-line-2 bg-card px-4 text-[13.5px] text-ink-2 hover:border-ink hover:text-ink"
                >
                  <Search className="size-4" /> Search
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

/** Right column when no query is open: library overview. */
export function OverviewCards({
  queries,
  folders,
  onOpen,
  onNew,
}: {
  queries: Query[];
  folders: Folder[];
  onOpen: (id: string) => void;
  onNew: () => void;
}) {
  const favorites = queries.filter((q) => q.isFavorite).slice(0, 6);
  const recent = [...queries].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6);
  const copies = queries.reduce((a, q) => a + q.copyCount, 0);
  const anim = (i: number) => ({
    initial: { opacity: 0, x: 16 },
    animate: { opacity: 1, x: 0 },
    transition: { type: "spring" as const, stiffness: 320, damping: 28, delay: i * 0.05 },
  });

  return (
    <>
      <motion.section {...anim(0)} className="card-soft shrink-0 p-4">
        <div className="flex items-center">
          <span className="label-mono">Overview</span>
          <span className="ml-auto rounded-md bg-coral-50 px-2 py-0.5 font-mono text-[10.5px] font-bold tracking-[0.14em] text-coral-600">
            LIBRARY
          </span>
        </div>
        <h2 className="mt-2 text-[21px] font-bold leading-snug tracking-tight">Your query library</h2>
        <p className="mt-1 text-[14px] leading-relaxed text-ink-2">
          {queries.length} queries in {folders.length} folders, copied {copies} times in total. Open one from the library to edit it.
        </p>
        <motion.button
          type="button"
          onClick={onNew}
          whileHover={{ y: -1 }}
          whileTap={{ scale: 0.97 }}
          className="group mt-4 flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-coral-500 text-[13.5px] font-semibold text-white shadow-[0_8px_18px_-8px_rgb(232_103_63/0.75)] hover:bg-coral-600"
        >
          New SQL query <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
        </motion.button>
      </motion.section>

      <motion.section {...anim(1)} className="card-soft shrink-0 overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3">
          <Star className="size-4 text-coral-500" />
          <h3 className="text-[15px] font-bold">Favorites</h3>
          <span className="pill-dark ml-auto">{favorites.length || "none"}</span>
        </div>
        <QuickList items={favorites} onOpen={onOpen} empty="Star a query to pin it here." />
      </motion.section>

      <motion.section {...anim(2)} className="card-soft shrink-0 overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3">
          <BarChart3 className="size-4 text-coral-500" />
          <h3 className="text-[15px] font-bold">Recently edited</h3>
          <span className="pill ml-auto">{recent.length}</span>
        </div>
        <QuickList items={recent} onOpen={onOpen} empty="Nothing yet." showTime />
      </motion.section>
    </>
  );
}

function QuickList({ items, onOpen, empty, showTime }: { items: Query[]; onOpen: (id: string) => void; empty: string; showTime?: boolean }) {
  if (!items.length)
    return <p className="mx-3 mb-3 rounded-lg border border-dashed border-line-2 px-3 py-2.5 text-[13px] text-muted">{empty}</p>;
  return (
    <ul className="space-y-1.5 px-3 pb-3">
      {items.map((q) => (
        <li key={q.id}>
          <button
            type="button"
            onClick={() => onOpen(q.id)}
            className="flex w-full cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-left transition-colors hover:border-ink"
          >
            <FileCode2 className="size-4 shrink-0 text-muted" />
            <span className="truncate text-[13px] font-medium">{q.name}</span>
            {showTime && <span className="ml-auto shrink-0 font-mono text-[11px] text-faint">{timeAgo(q.updatedAt)}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}
