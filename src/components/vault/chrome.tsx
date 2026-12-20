"use client";

import { AnimatePresence, motion, Reorder } from "motion/react";
import { ChevronRight, Download, FilePlus2, Keyboard, Library, Lock, PanelLeft, Plus, Search, Upload, X } from "lucide-react";
import { useRef } from "react";
import { VaultLogo } from "@/components/fx/vault-logo";
import { Menu } from "@/components/ui/menu";
import type { Folder, Query } from "@/lib/types";
import { useModKey } from "@/lib/use-mod-key";
import { cn } from "@/lib/utils";

// ───────────────────────── Header ─────────────────────────

export function Header({
  libraryOpen,
  autosave,
  onToggleLibrary,
  onToggleAutosave,
  onOpenPalette,
  onNewQuery,
  onImport,
  onSignOut,
}: {
  libraryOpen: boolean;
  autosave: boolean;
  onToggleLibrary: () => void;
  onToggleAutosave: () => void;
  onOpenPalette: () => void;
  onNewQuery: () => void;
  onImport: (file: File) => void;
  onSignOut: () => void;
}) {
  const mod = useModKey();
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <motion.header
      className="flex h-12 shrink-0 items-center gap-3"
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 26 }}
    >
      {/* Brand */}
      <div className="flex min-w-0 items-center gap-2.5">
        <VaultLogo size={36} />
        <span className="hidden text-[19px] font-bold tracking-tight sm:inline">
          SQL <span className="rounded-md bg-coral-50 px-1.5 py-0.5 text-coral-500">Vault</span>
        </span>
      </div>

      {/* Center nav */}
      <div className="flex flex-1 items-center justify-center gap-1">
        <motion.button
          type="button"
          onClick={onToggleLibrary}
          whileTap={{ scale: 0.95 }}
          aria-pressed={libraryOpen}
          className={cn(
            "flex h-10 cursor-pointer items-center gap-2 rounded-xl px-4 text-[14px] font-semibold transition-colors",
            libraryOpen
              ? "bg-coral-500 text-white shadow-[0_8px_18px_-8px_rgb(232_103_63/0.8)] hover:bg-coral-600"
              : "border border-line-2 bg-card text-ink-2 hover:border-ink",
          )}
        >
          <Library className="size-4" /> Library
        </motion.button>
        <NavIcon label="New query (Alt+N)" onClick={onNewQuery}>
          <FilePlus2 />
        </NavIcon>
        <NavIcon label="Import backup" onClick={() => fileRef.current?.click()}>
          <Upload />
        </NavIcon>
        <a
          href="/api/export"
          download
          aria-label="Export backup"
          title="Export backup"
          className="grid size-10 place-items-center rounded-xl text-ink-2 transition-colors hover:bg-card hover:text-ink [&>svg]:size-[18px]"
        >
          <Download />
        </a>
        <Menu
          trigger={(t, open) => (
            <NavIcon label="Keyboard shortcuts" onClick={t} pressed={open}>
              <Keyboard />
            </NavIcon>
          )}
          className="w-72 p-3"
        >
          {() => (
            <div className="text-[13px]">
              <div className="label-mono mb-2">Shortcuts</div>
              {[
                [`${mod} K`, "Search everything"],
                ["Alt N", "New SQL query"],
                [`${mod} S`, "Save"],
                ["Shift Alt F", "Format T-SQL"],
                ["Alt W", "Close tab"],
                ["Alt ← →", "Previous / next tab"],
                ["Dbl-click", "Rename in library"],
                ["Right-click", "Library item menu"],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between py-1">
                  <span className="text-ink-2">{v}</span>
                  <kbd className="pill">{k}</kbd>
                </div>
              ))}
            </div>
          )}
        </Menu>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onImport(file);
            e.target.value = "";
          }}
        />
      </div>

      {/* Right */}
      <button
        type="button"
        onClick={onOpenPalette}
        className="group hidden h-10 w-[300px] cursor-pointer items-center gap-2.5 rounded-xl border border-line-2 bg-card px-3 text-[13.5px] text-faint transition-colors hover:border-ink md:flex"
      >
        <Search className="size-4 text-muted transition-transform group-hover:-rotate-12" />
        <span className="flex-1 truncate whitespace-nowrap text-left">Search queries & SQL…</span>
        <kbd className="rounded-md border border-line-2 px-1.5 font-mono text-[11px] text-muted">{mod} K</kbd>
      </button>
      <button
        type="button"
        onClick={onOpenPalette}
        aria-label="Search"
        className="grid size-10 cursor-pointer place-items-center rounded-xl border border-line-2 bg-card md:hidden"
      >
        <Search className="size-4" />
      </button>

      <button
        type="button"
        onClick={onToggleAutosave}
        title="Toggle AutoSave"
        className="flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-line-2 bg-card px-3 font-mono text-[11.5px] font-semibold uppercase tracking-[0.1em] text-ink-2 transition-colors hover:border-ink"
      >
        <span className={cn("relative inline-flex h-4 w-7 items-center rounded-full border-[1.5px] border-ink transition-colors", autosave ? "bg-coral-500" : "bg-chip")}>
          <motion.span
            className="absolute size-2.5 rounded-full border border-ink bg-card"
            animate={{ x: autosave ? 12 : 1 }}
            transition={{ type: "spring", stiffness: 700, damping: 32 }}
          />
        </span>
        <span className="hidden lg:inline">autosave</span>
      </button>

      <motion.button
        type="button"
        onClick={onSignOut}
        whileTap={{ scale: 0.9 }}
        aria-label="Lock vault (sign out)"
        title="Lock vault (sign out)"
        className="grid size-10 cursor-pointer place-items-center rounded-xl bg-ink text-white transition-colors hover:bg-ink-2"
      >
        <Lock className="size-4" />
      </motion.button>
      <div className="hidden flex-col leading-tight xl:flex">
        <span className="text-[11px] text-muted">signed in as</span>
        <span className="text-[13px] font-semibold text-coral-500">@owner</span>
      </div>
    </motion.header>
  );
}

function NavIcon({
  label,
  onClick,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      whileTap={{ scale: 0.88 }}
      className={cn(
        "grid size-10 cursor-pointer place-items-center rounded-xl text-ink-2 transition-colors hover:bg-card hover:text-ink [&>svg]:size-[18px]",
        pressed && "bg-card text-ink",
      )}
    >
      {children}
    </motion.button>
  );
}

// ───────────────────────── Canvas overlays ─────────────────────────

export function Breadcrumb({
  query,
  folders,
  index,
  libraryOpen,
  onToggleLibrary,
}: {
  query: Query | null;
  folders: Folder[];
  index: number;
  libraryOpen: boolean;
  onToggleLibrary: () => void;
}) {
  const path: string[] = [];
  if (query) {
    const byId = new Map(folders.map((f) => [f.id, f]));
    let cur = query.folderId ? byId.get(query.folderId) : undefined;
    while (cur && path.length < 20) {
      path.unshift(cur.name);
      cur = cur.parentId ? byId.get(cur.parentId) : undefined;
    }
  }
  return (
    <div className="flex h-10 min-w-0 items-center gap-2 rounded-xl border border-line bg-card pl-1.5 pr-3.5 shadow-[var(--shadow-soft)]">
      <button
        type="button"
        onClick={onToggleLibrary}
        aria-label={libraryOpen ? "Hide library" : "Show library"}
        title={libraryOpen ? "Hide library" : "Show library"}
        className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg bg-ink text-white transition-colors hover:bg-ink-2"
      >
        <PanelLeft className="size-3.5" />
      </button>
      <span className="pill shrink-0">{query ? String(index).padStart(2, "0") : "--"}</span>
      <span className="flex min-w-0 items-center gap-1.5 text-[14px]">
        <span className="shrink-0 text-muted">My queries</span>
        {path.map((n, i) => (
          <span key={i} className="flex min-w-0 items-center gap-1.5 text-muted">
            <ChevronRight className="size-3.5 shrink-0" />
            <span className="truncate">{n}</span>
          </span>
        ))}
        <ChevronRight className="size-3.5 shrink-0 text-muted" />
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={query?.id ?? "none"}
            className="truncate font-semibold text-ink"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.15 }}
          >
            {query ? query.name : "nothing open"}
          </motion.span>
        </AnimatePresence>
      </span>
    </div>
  );
}

export function Legend() {
  return (
    <div className="hidden items-center gap-3 text-[12px] text-ink-2 lg:flex">
      <span className="flex items-center gap-1.5">
        <span className="size-3 rounded-[3px] border border-ink bg-coral-500" /> open
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-3 rounded-[3px] border-[1.5px] border-ink bg-card" /> unsaved
      </span>
    </div>
  );
}

// ───────────────────────── Stepper (open tabs) ─────────────────────────

export function TabStepper({
  tabs,
  activeId,
  dirtyIds,
  onActivate,
  onClose,
  onReorder,
  onNew,
}: {
  tabs: Query[];
  activeId: string | null;
  dirtyIds: Set<string>;
  onActivate: (id: string) => void;
  onClose: (id: string) => void;
  onReorder: (ids: string[]) => void;
  onNew: () => void;
}) {
  return (
    <div className="flex h-14 shrink-0 items-center gap-2 border-t border-line bg-card/90 px-3 backdrop-blur">
      {tabs.length === 0 ? (
        <span className="px-2 font-mono text-[12px] text-faint">no open queries · pick one from the library</span>
      ) : (
        <Reorder.Group
          axis="x"
          values={tabs.map((t) => t.id)}
          onReorder={onReorder}
          className="flex min-w-0 flex-1 items-center overflow-x-auto [scrollbar-width:none]"
          role="tablist"
        >
          <AnimatePresence initial={false}>
            {tabs.map((t, i) => {
              const active = t.id === activeId;
              const dirty = dirtyIds.has(t.id);
              return (
                <Reorder.Item
                  key={t.id}
                  value={t.id}
                  role="tab"
                  aria-selected={active}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.15 } }}
                  transition={{ type: "spring", stiffness: 500, damping: 34 }}
                  whileDrag={{ scale: 1.05, zIndex: 10 }}
                  className="flex shrink-0 items-center"
                >
                  {i > 0 && <span className="mx-1.5 h-px w-5 bg-line-2" aria-hidden />}
                  <div
                    onPointerDown={() => onActivate(t.id)}
                    onAuxClick={(e) => e.button === 1 && onClose(t.id)}
                    title={t.name}
                    className={cn(
                      "group relative flex h-9 max-w-56 cursor-pointer select-none items-center gap-2 rounded-full py-1 pl-1 pr-3 text-[13.5px] transition-colors",
                      active ? "text-ink" : "text-muted hover:text-ink",
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="stepper-active"
                        className="absolute inset-0 rounded-full bg-coral-50"
                        transition={{ type: "spring", stiffness: 500, damping: 38 }}
                      />
                    )}
                    <span
                      className={cn(
                        "relative grid size-7 shrink-0 place-items-center rounded-full font-mono text-[12px] font-semibold",
                        active ? "bg-coral-500 text-white" : "border-[1.5px] border-line-2 bg-card text-ink-2",
                      )}
                    >
                      {i + 1}
                      {dirty && (
                        <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full border-[1.5px] border-card bg-coral-500" title="Unsaved changes" />
                      )}
                    </span>
                    <span className={cn("relative truncate", active && "font-semibold")}>{t.name}</span>
                    <button
                      type="button"
                      aria-label={`Close ${t.name}`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onClose(t.id);
                      }}
                      className="relative -mr-1.5 grid size-5 shrink-0 cursor-pointer place-items-center rounded-full text-muted opacity-0 transition-opacity hover:bg-ink hover:text-white group-hover:opacity-100"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                </Reorder.Item>
              );
            })}
          </AnimatePresence>
        </Reorder.Group>
      )}
      <motion.button
        type="button"
        onClick={onNew}
        whileTap={{ scale: 0.88 }}
        aria-label="New query"
        title="New query (Alt+N)"
        className="ml-auto grid size-8 shrink-0 cursor-pointer place-items-center rounded-full border-[1.5px] border-dashed border-line-2 text-muted transition-colors hover:border-ink hover:text-ink"
      >
        <Plus className="size-4" />
      </motion.button>
    </div>
  );
}
