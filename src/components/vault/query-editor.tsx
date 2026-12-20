"use client";

import type { Statistics } from "@uiw/react-codemirror";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  CircleDashed,
  Copy,
  CopyPlus,
  FileCode2,
  History,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { useCallback, useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { listVersions } from "@/app/actions/vault";
import { Menu, MenuDivider, MenuItem } from "@/components/ui/menu";
import { clearEditorStatus, setEditorStatus, type EditorStatus, type SaveState } from "@/lib/editor-status";
import { flattenFolders, folderPath } from "@/lib/tree";
import type { Folder, Query, QueryVersion } from "@/lib/types";
import { useModKey } from "@/lib/use-mod-key";
import { cn, folderColorHex, timeAgo } from "@/lib/utils";
import { SqlEditor } from "./sql-editor";

export type QueryDraft = {
  id: string;
  name: string;
  description: string;
  sql: string;
  tags: string[];
  folderId: string | null;
};

export type Position = { index: number; total: number; prev: Query | null; next: Query | null };

type Field = Exclude<keyof QueryDraft, "id">;
const FIELDS: Field[] = ["name", "description", "sql", "tags", "folderId"];
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const toDraft = (q: Query): QueryDraft => ({
  id: q.id,
  name: q.name,
  description: q.description,
  sql: q.sql,
  tags: q.tags,
  folderId: q.folderId,
});
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "untitled";

type Props = {
  query: Query;
  folders: Folder[];
  active: boolean;
  autosave: boolean;
  fontSize: number;
  focusMode: boolean;
  position: Position;
  sidebarEl: HTMLElement | null;
  onFontSize: (size: number) => void;
  onFocusMode: () => void;
  onNavigate: (id: string) => void;
  onSave: (d: QueryDraft & { checkpoint: boolean }) => Promise<boolean>;
  onDirtyChange: (id: string, dirty: boolean) => void;
  onCopy: (sqlText: string) => void;
  onFavorite: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
};

export function QueryEditor(p: Props) {
  const { query, active } = p;
  const [draft, setDraft] = useState<QueryDraft>(() => toDraft(query));
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [copied, setCopied] = useState(false);
  const [cursor, setCursor] = useState({ line: 1, col: 1, selected: 0 });
  const saving = useRef(false);
  const selection = useRef("");
  const mod = useModKey();

  // Adopt outside changes (rename in the library, drag to a folder, save) for untouched fields.
  const [base, setBase] = useState(query);
  if (base !== query) {
    setBase(query);
    setDraft((d) => {
      const next = { ...d };
      for (const f of FIELDS) if (same(d[f], base[f])) (next as Record<Field, unknown>)[f] = query[f];
      return next;
    });
  }

  const dirty = FIELDS.some((f) => !same(draft[f], query[f]));
  const reportDirty = useEffectEvent((d: boolean) => p.onDirtyChange(query.id, d));
  useEffect(() => {
    reportDirty(dirty);
  }, [dirty]);

  const set = <K extends Field>(k: K, v: QueryDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  // Shared status (used by the header AutoSave chip).
  const statusBase = useRef<(Omit<EditorStatus, "line" | "col" | "selected"> & { active: boolean }) | null>(null);
  useEffect(() => {
    statusBase.current = {
      active,
      queryId: query.id,
      lines: draft.sql ? draft.sql.split("\n").length : 1,
      chars: draft.sql.length,
      dirty,
      saveState,
      updatedAt: query.updatedAt,
    };
    if (!active) return;
    const { active: _a, ...rest } = statusBase.current;
    void _a;
    setEditorStatus({ ...rest, ...cursor });
  });
  useEffect(() => {
    if (!active) return;
    const id = query.id;
    return () => clearEditorStatus(id);
  }, [active, query.id]);

  const onStatistics = (s: Statistics) => {
    selection.current = s.selectionCode;
    const next = { line: s.line.number, col: s.selectionAsSingle.head - s.line.from + 1, selected: s.selectionCode.length };
    setCursor((c) => (c.line === next.line && c.col === next.col && c.selected === next.selected ? c : next));
  };

  // ── Actions ─────────────────────────────────────────────
  const save = useCallback(
    async (checkpoint: boolean) => {
      if (!draft.name.trim()) {
        if (checkpoint) toast.error("Give the query a name first.");
        return;
      }
      if (saving.current) return;
      saving.current = true;
      setSaveState("saving");
      const ok = await p.onSave({ ...draft, name: draft.name.trim(), checkpoint });
      saving.current = false;
      setSaveState(ok ? "saved" : "error");
      if (ok) setTimeout(() => setSaveState((s) => (s === "saved" ? "idle" : s)), 2200);
    },
    [draft, p],
  );

  useEffect(() => {
    if (!p.autosave || !dirty || !draft.name.trim()) return;
    const t = setTimeout(() => void save(false), 1500);
    return () => clearTimeout(t);
  }, [p.autosave, dirty, draft, save]);

  const format = useCallback(async () => {
    try {
      const { format: fmt } = await import("sql-formatter");
      const out = fmt(draft.sql, {
        language: "transactsql",
        keywordCase: "upper",
        functionCase: "upper",
        dataTypeCase: "upper",
        tabWidth: 4,
        linesBetweenQueries: 2,
      });
      setDraft((d) => ({ ...d, sql: out }));
      toast.success("Formatted as T-SQL");
    } catch (err) {
      toast.error("Couldn't format this SQL", { description: String((err as Error).message).split("\n")[0] });
    }
  }, [draft.sql]);

  const copy = () => {
    p.onCopy(selection.current || draft.sql);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const onShortcut = useEffectEvent((e: KeyboardEvent) => {
    if (!active) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "s") {
      e.preventDefault();
      void save(true);
    } else if (e.shiftKey && e.altKey && e.code === "KeyF") {
      e.preventDefault();
      void format();
    }
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => onShortcut(e);
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, []);

  const path = folderPath(p.folders, draft.folderId);
  const url = `vault://${[...path.map((f) => slug(f.name)), slug(draft.name)].join("/")}`;
  const lines = draft.sql ? draft.sql.split("\n").length : 1;

  return (
    <>
      <div className={cn("absolute inset-0 flex flex-col pt-4", !active && "invisible")} aria-hidden={!active}>
        {/* Floating status bubble (like the canvas callouts) */}
        <div className="pointer-events-none absolute right-8 top-0 z-10">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={saveState === "idle" ? (dirty ? "dirty" : "clean") : saveState}
              initial={{ y: 6, opacity: 0, scale: 0.9 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: -6, opacity: 0, scale: 0.9 }}
              transition={{ type: "spring", stiffness: 500, damping: 28 }}
              className="flex items-center gap-1.5 rounded-lg border-[1.5px] border-ink bg-card px-2.5 py-1 text-[12px] font-semibold shadow-[var(--shadow-hard)]"
            >
              {saveState === "saving" ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" /> saving…
                </>
              ) : saveState === "error" ? (
                <span className="flex items-center gap-1.5 text-danger">
                  <X className="size-3.5" /> save failed
                </span>
              ) : dirty ? (
                <>
                  <CircleDashed className="size-3.5 text-coral-500" /> unsaved changes
                </>
              ) : (
                <span className="flex items-center gap-1.5">
                  <Check className="size-3.5 text-ok" /> saved {timeAgo(query.updatedAt)}
                </span>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <motion.div
          className="card-hard flex min-h-0 flex-1 flex-col overflow-hidden"
          initial={false}
          animate={active ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
          transition={{ type: "spring", stiffness: 400, damping: 32 }}
        >
          {/* Window bar */}
          <div className="flex h-10 shrink-0 items-center gap-2 border-b-[1.5px] border-ink px-3">
            <span className="size-2.5 rounded-full border border-ink bg-coral-500" />
            <span className="size-2.5 rounded-full border border-ink bg-card" />
            <span className="size-2.5 rounded-full border border-ink bg-card" />
            <span className="ml-2 min-w-0 flex-1 truncate rounded-md bg-chip px-2 py-0.5 font-mono text-[11px] text-muted" title={url}>
              {url}
            </span>
          </div>

          {/* Title row */}
          <div className="flex h-12 shrink-0 items-center gap-2.5 px-4">
            <span className="grid size-7 place-items-center rounded-md bg-ink text-white">
              <FileCode2 className="size-3.5" />
            </span>
            <input
              value={draft.name}
              onChange={(e) => set("name", e.target.value)}
              maxLength={120}
              aria-label="Query name"
              placeholder="untitled query"
              className="min-w-0 flex-1 rounded-md bg-transparent px-1 py-0.5 font-mono text-[15px] font-semibold text-ink outline-none transition-colors hover:bg-hover focus:bg-hover"
            />
            <span className="pill">t-sql</span>
            <span className="pill">{lines} lines</span>
          </div>

          {/* Code */}
          <div className="relative min-h-0 flex-1 bg-code">
            <div className="absolute inset-0 overflow-auto">
              <SqlEditor value={draft.sql} onChange={(v) => set("sql", v)} onStatistics={onStatistics} fontSize={p.fontSize} />
            </div>
          </div>

          {/* Footer with controls pill */}
          <div className="flex h-12 shrink-0 items-center gap-3 border-t border-[#3d3c37] bg-code px-4">
            <span className="font-mono text-[11px] text-[#8c8a83]">
              Ln {cursor.line}, Col {cursor.col}
              {cursor.selected > 0 && ` · ${cursor.selected} selected`} · {draft.sql.length.toLocaleString()} chars
            </span>
            <div className="ml-auto flex items-center gap-0.5 rounded-lg border-[1.5px] border-ink bg-card p-0.5 shadow-[var(--shadow-hard)]">
              <PillButton label="Format (Shift+Alt+F)" onClick={format}>
                <Sparkles />
              </PillButton>
              <PillButton label="Copy SQL (selection or all)" onClick={copy}>
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span key={String(copied)} initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} className="flex">
                    {copied ? <Check className="text-ok" /> : <Copy />}
                  </motion.span>
                </AnimatePresence>
              </PillButton>
              <PillButton label={`Save (${mod}+S)`} onClick={() => void save(true)} disabled={!dirty || saveState === "saving"}>
                <Save />
              </PillButton>
              <span className="mx-0.5 h-5 w-px bg-line-2" />
              <PillButton label="Smaller text" onClick={() => p.onFontSize(Math.max(11, p.fontSize - 1))}>
                <Minus />
              </PillButton>
              <PillButton label={p.focusMode ? "Exit focus mode" : "Focus mode"} onClick={p.onFocusMode}>
                {p.focusMode ? <Minimize2 /> : <Maximize2 />}
              </PillButton>
              <PillButton label="Larger text" onClick={() => p.onFontSize(Math.min(22, p.fontSize + 1))}>
                <Plus />
              </PillButton>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Right column cards, rendered into the sidebar */}
      {active &&
        p.sidebarEl &&
        createPortal(
          <SidebarCards
            draft={draft}
            query={query}
            folders={p.folders}
            position={p.position}
            lines={lines}
            set={set}
            onNavigate={p.onNavigate}
            onFavorite={p.onFavorite}
            onDuplicate={p.onDuplicate}
            onDelete={p.onDelete}
            onCopy={copy}
            autosave={p.autosave}
            onRestore={(v) => {
              setDraft((d) => ({ ...d, sql: v.sql, name: v.name }));
              toast.success("Version restored", { description: p.autosave ? "AutoSave will keep it." : "Save to keep it." });
            }}
          />,
          p.sidebarEl,
        )}
    </>
  );
}

function PillButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <motion.button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      whileTap={{ scale: 0.85 }}
      className="grid size-8 cursor-pointer place-items-center rounded-md text-ink transition-colors hover:bg-coral-50 hover:text-coral-600 disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent [&_svg]:size-4"
    >
      {children}
    </motion.button>
  );
}

// ───────────────────────── Right column ─────────────────────────

const cardIn = (i: number) => ({
  initial: { opacity: 0, x: 16 },
  animate: { opacity: 1, x: 0 },
  transition: { type: "spring" as const, stiffness: 320, damping: 28, delay: i * 0.05 },
});

function SidebarCards(props: {
  draft: QueryDraft;
  query: Query;
  folders: Folder[];
  position: Position;
  lines: number;
  autosave: boolean;
  set: <K extends Field>(k: K, v: QueryDraft[K]) => void;
  onNavigate: (id: string) => void;
  onFavorite: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onCopy: () => void;
  onRestore: (v: QueryVersion) => void;
}) {
  const { draft, query, set, position } = props;
  const folder = props.folders.find((f) => f.id === draft.folderId);

  return (
    <>
      {/* Query card (step card) */}
      <motion.section {...cardIn(0)} className="card-soft shrink-0 p-4">
        <div className="flex items-center gap-2">
          <span className="label-mono">
            Query {position.index} / {position.total}
          </span>
          <span className="ml-auto max-w-[45%] truncate rounded-md bg-coral-50 px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase tracking-[0.14em] text-coral-600">
            {folder ? folder.name : "My queries"}
          </span>
          <motion.button
            type="button"
            whileTap={{ scale: 0.75 }}
            onClick={props.onFavorite}
            aria-label={query.isFavorite ? "Remove from favorites" : "Add to favorites"}
            title={query.isFavorite ? "Remove from favorites" : "Add to favorites"}
            className="grid size-7 cursor-pointer place-items-center rounded-md hover:bg-hover"
          >
            <motion.span key={String(query.isFavorite)} initial={{ scale: 0.3, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 600, damping: 12 }}>
              <Star className={cn("size-4", query.isFavorite ? "text-coral-500" : "text-muted")} fill={query.isFavorite ? "currentColor" : "none"} />
            </motion.span>
          </motion.button>
          <Menu
            trigger={(t) => (
              <button type="button" onClick={t} aria-label="More actions" className="grid size-7 cursor-pointer place-items-center rounded-md text-muted hover:bg-hover hover:text-ink">
                <MoreHorizontal className="size-4" />
              </button>
            )}
          >
            {(close) => (
              <>
                <MenuItem icon={<Copy />} onClick={() => (close(), props.onCopy())}>
                  Copy SQL
                </MenuItem>
                <MenuItem icon={<CopyPlus />} onClick={() => (close(), props.onDuplicate())}>
                  Save as copy
                </MenuItem>
                <MenuDivider />
                <MenuItem icon={<Trash2 />} danger onClick={() => (close(), props.onDelete())}>
                  Delete query
                </MenuItem>
              </>
            )}
          </Menu>
        </div>

        <textarea
          value={draft.name}
          onChange={(e) => set("name", e.target.value.replace(/\n/g, ""))}
          rows={1}
          maxLength={120}
          aria-label="Name"
          className="mt-2 w-full resize-none rounded-md bg-transparent text-[21px] font-bold leading-snug tracking-tight text-ink outline-none [field-sizing:content] hover:bg-hover focus:bg-hover"
        />
        <textarea
          value={draft.description}
          onChange={(e) => set("description", e.target.value)}
          maxLength={2000}
          rows={2}
          aria-label="Description"
          placeholder="Add a description: what it does, which warehouse or lakehouse it runs on…"
          className="mt-1 max-h-40 w-full resize-none rounded-md bg-transparent text-[14px] leading-relaxed text-ink-2 outline-none [field-sizing:content] placeholder:text-faint hover:bg-hover focus:bg-hover"
        />

        <div className="mt-3 grid gap-2">
          <label className="flex items-center gap-2">
            <span className="label-mono w-14 !text-[10px]">Folder</span>
            <span className="relative min-w-0 flex-1">
              <span
                className="pointer-events-none absolute left-2.5 top-1/2 size-2.5 -translate-y-1/2 rounded-full border border-ink"
                style={{ background: folder ? folderColorHex[folder.color] : "#fff" }}
              />
              <select
                value={draft.folderId ?? ""}
                onChange={(e) => set("folderId", e.target.value || null)}
                className="h-8 w-full cursor-pointer rounded-md border border-line-2 bg-card pl-7 pr-2 font-mono text-[12px] text-ink outline-none focus:border-ink"
              >
                <option value="">my queries</option>
                {flattenFolders(props.folders).map(({ folder: f, depth }) => (
                  <option key={f.id} value={f.id}>
                    {"\u00a0\u00a0".repeat(depth)}
                    {f.name}
                  </option>
                ))}
              </select>
            </span>
          </label>
          <div className="flex items-start gap-2">
            <span className="label-mono mt-2 w-14 shrink-0 !text-[10px]">Tags</span>
            <TagInput tags={draft.tags} onChange={(t) => set("tags", t)} />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2">
          <motion.button
            type="button"
            whileTap={{ scale: 0.95 }}
            disabled={!position.prev}
            onClick={() => position.prev && props.onNavigate(position.prev.id)}
            className="flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-line-2 bg-card px-3.5 text-[13.5px] text-muted transition-colors hover:border-ink hover:text-ink disabled:cursor-default disabled:opacity-40"
          >
            <ArrowLeft className="size-4" /> Back
          </motion.button>
          <motion.button
            type="button"
            whileHover={position.next ? { y: -1 } : undefined}
            whileTap={{ scale: 0.97 }}
            disabled={!position.next}
            onClick={() => position.next && props.onNavigate(position.next.id)}
            className="group flex h-10 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-coral-500 px-3.5 text-[13.5px] font-semibold text-white shadow-[0_8px_18px_-8px_rgb(232_103_63/0.75)] transition-colors hover:bg-coral-600 disabled:cursor-default disabled:opacity-40"
            title={position.next?.name}
          >
            <span className="truncate">{position.next ? `Next: ${position.next.name}` : "Last query"}</span>
            <ArrowRight className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
          </motion.button>
        </div>
      </motion.section>

      {/* Versions card (result-set style) */}
      <motion.section {...cardIn(1)} className="card-soft flex min-h-[180px] flex-1 flex-col overflow-hidden">
        <VersionsCard key={query.updatedAt} queryId={query.id} current={draft.sql} onRestore={props.onRestore} />
      </motion.section>

      {/* Stats card (dark SQL style) */}
      <motion.section {...cardIn(2)} className="card-soft shrink-0 overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-3">
          <BarChart3 className="size-4 text-coral-500" />
          <h3 className="text-[15px] font-bold">Stats</h3>
          <span className="pill ml-auto">t-sql</span>
        </div>
        <ol className="bg-code px-4 py-3 font-mono text-[12.5px] leading-[1.8]">
          {[
            `-- created ${timeAgo(query.createdAt)}`,
            `-- updated ${timeAgo(query.updatedAt)}`,
            `-- copied ${query.copyCount} time${query.copyCount === 1 ? "" : "s"}`,
            `-- ${props.lines} lines, ${draft.sql.length.toLocaleString()} chars`,
          ].map((l, i) => (
            <li key={i} className="flex gap-4">
              <span className="w-3 shrink-0 text-right text-[#6e6c66]">{i + 1}</span>
              <span className="truncate italic text-[#a19d93]">{l}</span>
            </li>
          ))}
        </ol>
        <p className="px-4 py-2.5 font-mono text-[11px] text-muted">
          {query.lastCopiedAt ? `Last copied ${timeAgo(query.lastCopiedAt)}.` : "Not copied yet."}
          {props.autosave ? " AutoSave is on." : " AutoSave is off."}
        </p>
      </motion.section>
    </>
  );
}

function TagInput({ tags, onChange }: { tags: string[]; onChange: (t: string[]) => void }) {
  const [value, setValue] = useState("");
  const add = (raw: string) => {
    const t = raw.trim().toLowerCase().replace(/^#/, "").slice(0, 32);
    if (!t || tags.includes(t) || tags.length >= 12) return setValue("");
    if (!/^[\p{L}\p{N} _\-.#/]+$/u.test(t)) return toast.error("Tags may contain letters, numbers, spaces and - _ . # /");
    onChange([...tags, t]);
    setValue("");
  };
  return (
    <div className="flex min-h-8 min-w-0 flex-1 flex-wrap items-center gap-1 rounded-md border border-line-2 bg-card px-1.5 py-1 focus-within:border-ink">
      <AnimatePresence initial={false}>
        {tags.map((t) => (
          <motion.span
            key={t}
            layout
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={{ type: "spring", stiffness: 600, damping: 30 }}
            className="pill !pr-0.5"
          >
            {t}
            <button
              type="button"
              aria-label={`Remove tag ${t}`}
              onClick={() => onChange(tags.filter((x) => x !== t))}
              className="grid size-4 cursor-pointer place-items-center rounded hover:bg-line-2"
            >
              <X className="size-3" />
            </button>
          </motion.span>
        ))}
      </AnimatePresence>
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add(value);
          } else if (e.key === "Backspace" && !value && tags.length) {
            onChange(tags.slice(0, -1));
          }
        }}
        onBlur={() => value && add(value)}
        placeholder={tags.length ? "" : "add tag ↵"}
        aria-label="Add tag"
        className="h-6 min-w-16 flex-1 bg-transparent px-1 font-mono text-[12px] outline-none placeholder:text-faint"
      />
    </div>
  );
}

function VersionsCard({
  queryId,
  current,
  onRestore,
}: {
  queryId: string;
  current: string;
  onRestore: (v: QueryVersion) => void;
}) {
  const [versions, setVersions] = useState<QueryVersion[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    listVersions({ id: queryId })
      .then((res) => {
        if (!alive) return;
        if (res.ok) setVersions(res.data);
        else {
          toast.error(res.error);
          setVersions([]);
        }
      })
      .catch(() => alive && setVersions([]));
    return () => {
      alive = false;
    };
  }, [queryId]);

  return (
    <>
      <div className="flex shrink-0 items-center gap-2 px-4 py-3">
        <History className="size-4 text-coral-500" />
        <h3 className="text-[15px] font-bold">Versions</h3>
        <span className="pill-dark ml-auto">{versions === null ? "…" : versions.length ? `${versions.length} saved` : "none yet"}</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {versions === null ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed border-line-2 px-3 py-3 text-[13px] text-muted">
            <Loader2 className="size-4 animate-spin" /> loading…
          </div>
        ) : versions.length === 0 ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-dashed border-line-2 px-3 py-3 text-[13px] leading-relaxed text-muted">
            <CircleDashed className="mt-0.5 size-4 shrink-0" />
            No earlier versions yet. Each save that changes the SQL keeps the previous one here.
          </div>
        ) : (
          <ul className="space-y-1.5">
            {versions.map((v, i) => {
              const open = openId === v.id;
              return (
                <motion.li
                  key={v.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  className={cn("overflow-hidden rounded-lg border transition-colors", open ? "border-ink" : "border-line hover:border-line-2")}
                >
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : v.id)}
                    className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left"
                  >
                    <span className="font-mono text-[12px] text-ink">{new Date(v.createdAt).toLocaleString([], { dateStyle: "short", timeStyle: "short" })}</span>
                    <span className="ml-auto truncate font-mono text-[11px] text-faint">{timeAgo(v.createdAt)}</span>
                  </button>
                  <AnimatePresence initial={false}>
                    {open && (
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: "auto" }}
                        exit={{ height: 0 }}
                        transition={{ type: "spring", stiffness: 500, damping: 40 }}
                        className="overflow-hidden"
                      >
                        <pre className="max-h-40 overflow-auto bg-code px-3 py-2 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap text-[#ece9e1]">{v.sql}</pre>
                        <div className="flex items-center justify-between gap-2 px-3 py-2">
                          <span className="truncate text-[12px] text-muted">{v.name}</span>
                          <button
                            type="button"
                            disabled={v.sql === current}
                            onClick={() => onRestore(v)}
                            className="flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded-md bg-ink px-2.5 text-[12px] font-semibold text-white hover:bg-ink-2 disabled:cursor-default disabled:opacity-40"
                          >
                            <RotateCcw className="size-3.5" /> Restore
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
