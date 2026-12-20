"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  ChevronDown,
  ChevronRight,
  ChevronsLeft,
  Copy,
  CopyPlus,
  Database,
  FileCode2,
  Folder as FolderIcon,
  FolderOpen,
  FolderPlus,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Star,
  StarOff,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Menu, MenuDivider, MenuItem } from "@/components/ui/menu";
import { childrenMap, descendantIds, DND_FOLDER, DND_QUERY, folderPath } from "@/lib/tree";
import { FOLDER_COLORS, type Folder, type FolderColor, type Query } from "@/lib/types";
import { isStringArray, useStored } from "@/lib/use-stored";
import { cn, folderColorHex, folderColorLabel } from "@/lib/utils";

export type ExplorerProps = {
  folders: Folder[];
  queries: Query[];
  activeId: string | null;
  dirtyIds: Set<string>;
  creatingIn: string | "root" | null;
  onCreatingIn: (v: string | "root" | null) => void;
  onSelectFolder: (id: string | null) => void;
  onCollapse: () => void;
  onOpenQuery: (id: string) => void;
  onNewQuery: (folderId: string | null) => void;
  onCreateFolder: (name: string, parentId: string | null) => Promise<Folder | null>;
  onPatchFolder: (id: string, patch: { name?: string; color?: FolderColor; parentId?: string | null }) => void;
  onDeleteFolder: (id: string) => void;
  onRenameQuery: (id: string, name: string) => void;
  onMoveQuery: (id: string, folderId: string | null) => void;
  onCopyQuery: (id: string) => void;
  onDuplicateQuery: (id: string) => void;
  onFavoriteQuery: (id: string) => void;
  onDeleteQuery: (id: string) => void;
};

const ROOT_QUERIES = "root:queries";
const ROOT_FAVORITES = "root:favorites";

export function Explorer(p: ExplorerProps) {
  const [expanded, setExpanded] = useStored<string[]>("vault:expanded", [ROOT_QUERIES, ROOT_FAVORITES], isStringArray);
  const [focusKey, setFocusKey] = useState<string | null>(p.activeId);
  const [prevActive, setPrevActive] = useState(p.activeId);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const filterRef = useRef<HTMLInputElement>(null);

  // Follow the active tab: highlight it in the tree.
  if (prevActive !== p.activeId) {
    setPrevActive(p.activeId);
    if (p.activeId) setFocusKey(p.activeId);
  }

  const expandedSet = useMemo(() => new Set(expanded), [expanded]);
  const setOpen = (ids: string[], open: boolean) =>
    setExpanded((cur) => {
      const s = new Set(cur);
      for (const id of ids) {
        if (open) s.add(id);
        else s.delete(id);
      }
      return [...s];
    });
  const toggle = (id: string) => setOpen([id], !expandedSet.has(id));

  // Reveal the active query's folder chain.
  const activeFolder = p.queries.find((q) => q.id === p.activeId)?.folderId ?? null;
  useEffect(() => {
    if (!activeFolder) return;
    const chain = folderPath(p.folders, activeFolder).map((f) => f.id);
    if (chain.some((id) => !expandedSet.has(id)) || !expandedSet.has(ROOT_QUERIES)) setOpen([ROOT_QUERIES, ...chain], true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeFolder]);

  const kids = useMemo(() => childrenMap(p.folders), [p.folders]);
  const byFolder = useMemo(() => {
    const m = new Map<string | null, Query[]>();
    for (const q of p.queries) m.set(q.folderId, [...(m.get(q.folderId) ?? []), q]);
    for (const list of m.values()) list.sort((a, b) => a.name.localeCompare(b.name));
    return m;
  }, [p.queries]);

  // Number of queries in each folder, sub-folders included.
  const totals = useMemo(() => {
    const t = new Map<string, number>();
    const sum = (id: string): number => {
      if (t.has(id)) return t.get(id)!;
      const n = (byFolder.get(id)?.length ?? 0) + (kids.get(id) ?? []).reduce((a, c) => a + sum(c.id), 0);
      t.set(id, n);
      return n;
    };
    for (const f of p.folders) sum(f.id);
    return t;
  }, [p.folders, byFolder, kids]);

  // Filtering: keep matching queries, matching folders, and every ancestor on the way.
  const needle = filter.trim().toLowerCase();
  const match = useMemo(() => {
    if (!needle) return null;
    const queryHit = new Set(
      p.queries
        .filter(
          (q) =>
            q.name.toLowerCase().includes(needle) ||
            q.tags.some((t) => t.includes(needle)) ||
            q.description.toLowerCase().includes(needle) ||
            q.sql.toLowerCase().includes(needle),
        )
        .map((q) => q.id),
    );
    const folderHit = new Set<string>();
    const addChain = (fid: string | null) => {
      for (const f of folderPath(p.folders, fid)) folderHit.add(f.id);
    };
    for (const q of p.queries) if (queryHit.has(q.id)) addChain(q.folderId);
    for (const f of p.folders) if (f.name.toLowerCase().includes(needle)) addChain(f.id);
    return { queryHit, folderHit };
  }, [needle, p.queries, p.folders]);

  const isOpen = (id: string) => (match ? true : expandedSet.has(id));
  const favorites = p.queries.filter((q) => q.isFavorite && (!match || match.queryHit.has(q.id)));

  const focusFolder = (id: string | null) => {
    setFocusKey(id ?? ROOT_QUERIES);
    p.onSelectFolder(id);
  };

  const renderQuery = (q: Query, depth: number, keyPrefix = "") => (
    <QueryRow
      key={keyPrefix + q.id}
      query={q}
      depth={depth}
      focused={focusKey === q.id && !keyPrefix}
      active={p.activeId === q.id}
      dirty={p.dirtyIds.has(q.id)}
      renaming={renaming === q.id && !keyPrefix}
      highlight={needle}
      menuOpen={menuFor === keyPrefix + q.id}
      onMenuOpen={(o) => setMenuFor(o ? keyPrefix + q.id : null)}
      onOpen={() => {
        setFocusKey(q.id);
        p.onSelectFolder(q.folderId);
        p.onOpenQuery(q.id);
      }}
      onStartRename={() => setRenaming(q.id)}
      onRename={(name) => {
        setRenaming(null);
        if (name !== q.name) p.onRenameQuery(q.id, name);
      }}
      onCancelRename={() => setRenaming(null)}
      onCopy={() => p.onCopyQuery(q.id)}
      onDuplicate={() => p.onDuplicateQuery(q.id)}
      onFavorite={() => p.onFavoriteQuery(q.id)}
      onDelete={() => p.onDeleteQuery(q.id)}
    />
  );

  const renderChildren = (parentId: string | null, depth: number): React.ReactNode => {
    const folders = (kids.get(parentId) ?? []).filter((f) => !match || match.folderHit.has(f.id));
    const queries = (byFolder.get(parentId) ?? []).filter((q) => !match || match.queryHit.has(q.id));
    const creatingHere = p.creatingIn === (parentId ?? "root");
    return (
      <>
        {creatingHere && (
          <NewFolderInput
            depth={depth}
            onSubmit={async (name) => {
              const f = await p.onCreateFolder(name, parentId);
              p.onCreatingIn(null);
              if (f) focusFolder(f.id);
            }}
            onCancel={() => p.onCreatingIn(null)}
          />
        )}
        {folders.map((f) => (
          <div key={f.id}>
            <FolderRow
              folder={f}
              count={totals.get(f.id) ?? 0}
              depth={depth}
              expanded={isOpen(f.id)}
              focused={focusKey === f.id}
              renaming={renaming === f.id}
              highlight={needle}
              menuOpen={menuFor === f.id}
              onMenuOpen={(o) => setMenuFor(o ? f.id : null)}
              onToggle={() => toggle(f.id)}
              onClick={() => {
                focusFolder(f.id);
                toggle(f.id);
              }}
              onStartRename={() => setRenaming(f.id)}
              onRename={(name) => {
                setRenaming(null);
                if (name !== f.name) p.onPatchFolder(f.id, { name });
              }}
              onCancelRename={() => setRenaming(null)}
              onNewQuery={() => p.onNewQuery(f.id)}
              onNewSub={() => {
                setOpen([f.id], true);
                p.onCreatingIn(f.id);
              }}
              onColor={(color) => p.onPatchFolder(f.id, { color })}
              onDelete={() => p.onDeleteFolder(f.id)}
              onDropQuery={(qid) => {
                setOpen([f.id], true);
                p.onMoveQuery(qid, f.id);
              }}
              onDropFolder={(fid) => {
                if (fid === f.id || descendantIds(p.folders, fid).has(f.id)) return;
                setOpen([f.id], true);
                p.onPatchFolder(fid, { parentId: f.id });
              }}
            />
            <Collapse open={isOpen(f.id)}>{renderChildren(f.id, depth + 1)}</Collapse>
          </div>
        ))}
        {queries.map((q) => renderQuery(q, depth))}
      </>
    );
  };

  const total = match ? match.queryHit.size : p.queries.length;

  return (
    <motion.div
      className="card-hard flex h-full w-full min-w-0 flex-col overflow-hidden !shadow-[var(--shadow-hard-coral)]"
      initial={{ opacity: 0, y: 16, rotate: -0.6 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ type: "spring", stiffness: 260, damping: 24 }}
    >
      <div className="flex shrink-0 items-center gap-2 px-3.5 pb-2.5 pt-3">
        <span className="grid size-7 place-items-center rounded-md border-[1.5px] border-coral-500 bg-coral-50 text-coral-500">
          <Database className="size-3.5" />
        </span>
        <h2 className="font-mono text-[15px] font-semibold text-ink">library</h2>
        <span className="pill ml-auto">{total} {total === 1 ? "query" : "queries"}</span>
        <button
          type="button"
          onClick={p.onCollapse}
          aria-label="Hide library"
          title="Hide library"
          className="grid size-7 cursor-pointer place-items-center rounded-md text-muted hover:bg-hover hover:text-ink"
        >
          <ChevronsLeft className="size-4" />
        </button>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 px-3.5 pb-2.5">
        <Menu
          align="left"
          trigger={(t, open) => (
            <button
              type="button"
              onClick={t}
              aria-expanded={open}
              className="flex h-8 cursor-pointer items-center gap-1.5 rounded-lg bg-ink px-3 text-[13px] font-semibold text-white transition-colors hover:bg-ink-2"
            >
              <Plus className="size-3.5" /> New
              <ChevronDown className="size-3 opacity-70" />
            </button>
          )}
        >
          {(close) => (
            <>
              <MenuItem icon={<FileCode2 />} hint="Alt+N" onClick={() => (close(), p.onNewQuery(selectedFolderOf(focusKey, p)))}>
                New SQL query
              </MenuItem>
              <MenuItem
                icon={<FolderPlus />}
                onClick={() => {
                  close();
                  const target = selectedFolderOf(focusKey, p);
                  if (target) setOpen([target], true);
                  setOpen([ROOT_QUERIES], true);
                  p.onCreatingIn(target ?? "root");
                }}
              >
                New folder
              </MenuItem>
            </>
          )}
        </Menu>
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-faint" />
          <input
            ref={filterRef}
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setFilter("")}
            placeholder="filter…"
            aria-label="Filter library"
            className="h-8 w-full rounded-lg border border-line-2 bg-card pl-8 pr-7 font-mono text-[12px] outline-none transition-colors placeholder:text-faint focus:border-ink"
          />
          {filter && (
            <button
              type="button"
              aria-label="Clear filter"
              onClick={() => setFilter("")}
              className="absolute right-1 top-1/2 grid size-6 -translate-y-1/2 cursor-pointer place-items-center rounded text-muted hover:bg-hover"
            >
              <X className="size-3" />
            </button>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center border-y border-line px-3.5 py-1.5">
        <span className="label-mono !text-[10px]">Name</span>
        <span className="label-mono ml-auto !text-[10px]">Items</span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-2" role="tree" aria-label="Queries">
        {/* Favorites */}
        <RootRow
          label="Favorites"
          icon={<Star className="size-3.5 text-coral-500" />}
          count={favorites.length}
          expanded={isOpen(ROOT_FAVORITES)}
          onToggle={() => toggle(ROOT_FAVORITES)}
        />
        <Collapse open={isOpen(ROOT_FAVORITES)}>
          {favorites.length ? (
            favorites.map((q) => renderQuery(q, 1, "fav:"))
          ) : (
            <p className="mb-1.5 ml-7 rounded-md border border-dashed border-line-2 px-2.5 py-2 font-mono text-[11px] text-faint">
              star a query to pin it here
            </p>
          )}
        </Collapse>

        {/* Queries */}
        <RootRow
          label="My queries"
          icon={<Database className="size-3.5 text-ink" />}
          count={total}
          expanded={isOpen(ROOT_QUERIES)}
          focused={focusKey === ROOT_QUERIES}
          onToggle={() => toggle(ROOT_QUERIES)}
          onClick={() => {
            focusFolder(null);
            toggle(ROOT_QUERIES);
          }}
          onDropQuery={(qid) => p.onMoveQuery(qid, null)}
          onDropFolder={(fid) => p.onPatchFolder(fid, { parentId: null })}
        />
        <Collapse open={isOpen(ROOT_QUERIES)}>
          {renderChildren(null, 1)}
          {p.queries.length === 0 && p.folders.length === 0 && p.creatingIn === null && (
            <p className="ml-7 rounded-md border border-dashed border-line-2 px-2.5 py-2 font-mono text-[11px] text-faint">
              no queries yet, use “New”
            </p>
          )}
          {match && match.queryHit.size === 0 && match.folderHit.size === 0 && (
            <p className="ml-7 rounded-md border border-dashed border-line-2 px-2.5 py-2 font-mono text-[11px] text-faint">
              nothing matches “{filter}”
            </p>
          )}
        </Collapse>
      </div>
    </motion.div>
  );
}

function selectedFolderOf(focusKey: string | null, p: ExplorerProps): string | null {
  if (!focusKey || focusKey === ROOT_QUERIES) return null;
  if (p.folders.some((f) => f.id === focusKey)) return focusKey;
  return p.queries.find((q) => q.id === focusKey)?.folderId ?? null;
}

// ───────────────────────── Rows ─────────────────────────

function Collapse({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          role="group"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 42 }}
          className="overflow-hidden"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function useDrop(onDropQuery?: (id: string) => void, onDropFolder?: (id: string) => void) {
  const [over, setOver] = useState(false);
  const enabled = !!(onDropQuery || onDropFolder);
  return {
    over,
    handlers: enabled
      ? {
          onDragOver: (e: React.DragEvent) => {
            const t = e.dataTransfer.types;
            if ((onDropQuery && t.includes(DND_QUERY)) || (onDropFolder && t.includes(DND_FOLDER))) {
              e.preventDefault();
              e.stopPropagation();
              setOver(true);
            }
          },
          onDragLeave: () => setOver(false),
          onDrop: (e: React.DragEvent) => {
            e.preventDefault();
            e.stopPropagation();
            setOver(false);
            const q = e.dataTransfer.getData(DND_QUERY);
            const f = e.dataTransfer.getData(DND_FOLDER);
            if (q) onDropQuery?.(q);
            else if (f) onDropFolder?.(f);
          },
        }
      : {},
  };
}

function Highlight({ text, term }: { text: string; term: string }) {
  if (!term) return <>{text}</>;
  const i = text.toLowerCase().indexOf(term);
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded-sm bg-coral-200 text-ink">{text.slice(i, i + term.length)}</mark>
      {text.slice(i + term.length)}
    </>
  );
}

function RowShell({
  depth,
  focused,
  over,
  className,
  children,
  ...rest
}: {
  depth: number;
  focused?: boolean;
  over?: boolean;
  className?: string;
  children: React.ReactNode;
} & React.HTMLAttributes<HTMLDivElement> & { draggable?: boolean }) {
  return (
    <div
      {...rest}
      style={{ marginLeft: depth * 14 }}
      className={cn(
        "group relative mb-1 flex h-[34px] cursor-pointer select-none items-center gap-1 rounded-md border border-transparent pl-1 pr-1 text-[13px] text-ink outline-none transition-colors",
        !focused && "hover:border-line hover:bg-hover",
        className,
      )}
    >
      {focused && (
        <motion.span
          layoutId="explorer-focus"
          className="absolute -inset-px rounded-md border-[1.5px] border-ink bg-coral-50"
          transition={{ type: "spring", stiffness: 600, damping: 45 }}
        />
      )}
      <AnimatePresence>
        {over && (
          <motion.span
            className="absolute -inset-px rounded-md border-2 border-dashed border-coral-500 bg-coral-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          />
        )}
      </AnimatePresence>
      {children}
    </div>
  );
}

function Chevron({ open, onClick, hidden }: { open: boolean; onClick?: () => void; hidden?: boolean }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-hidden
      onClick={(e) => {
        e.stopPropagation();
        onClick?.();
      }}
      className={cn("relative grid size-5 shrink-0 cursor-pointer place-items-center rounded text-muted hover:text-ink", hidden && "invisible")}
    >
      <motion.span animate={{ rotate: open ? 90 : 0 }} transition={{ type: "spring", stiffness: 600, damping: 35 }}>
        <ChevronRight className="size-3.5" />
      </motion.span>
    </button>
  );
}

function RootRow({
  label,
  icon,
  count,
  expanded,
  focused,
  onToggle,
  onClick,
  onDropQuery,
  onDropFolder,
}: {
  label: string;
  icon: React.ReactNode;
  count: number;
  expanded: boolean;
  focused?: boolean;
  onToggle: () => void;
  onClick?: () => void;
  onDropQuery?: (id: string) => void;
  onDropFolder?: (id: string) => void;
}) {
  const { over, handlers } = useDrop(onDropQuery, onDropFolder);
  return (
    <RowShell depth={0} focused={focused} over={over} role="treeitem" aria-expanded={expanded} onClick={onClick ?? onToggle} {...handlers}>
      <Chevron open={expanded} onClick={onToggle} />
      <span className="relative">{icon}</span>
      <span className="relative ml-0.5 flex-1 truncate font-semibold">{label}</span>
      <span className="relative pr-1.5 font-mono text-[11px] text-muted">{count}</span>
    </RowShell>
  );
}

type FolderRowProps = {
  folder: Folder;
  count: number;
  depth: number;
  expanded: boolean;
  focused: boolean;
  renaming: boolean;
  highlight: string;
  menuOpen: boolean;
  onMenuOpen: (o: boolean) => void;
  onToggle: () => void;
  onClick: () => void;
  onStartRename: () => void;
  onRename: (name: string) => void;
  onCancelRename: () => void;
  onNewQuery: () => void;
  onNewSub: () => void;
  onColor: (c: FolderColor) => void;
  onDelete: () => void;
  onDropQuery: (id: string) => void;
  onDropFolder: (id: string) => void;
};

function FolderRow(p: FolderRowProps) {
  const { over, handlers } = useDrop(p.onDropQuery, p.onDropFolder);
  const Icon = p.expanded ? FolderOpen : FolderIcon;
  return (
    <RowShell
      depth={p.depth}
      focused={p.focused}
      over={over}
      role="treeitem"
      aria-expanded={p.expanded}
      draggable={!p.renaming}
      onDragStart={(e) => {
        e.dataTransfer.setData(DND_FOLDER, p.folder.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      onClick={() => !p.renaming && p.onClick()}
      onDoubleClick={p.onStartRename}
      onContextMenu={(e) => {
        e.preventDefault();
        p.onMenuOpen(true);
      }}
      {...handlers}
    >
      <Chevron open={p.expanded} onClick={p.onToggle} />
      <motion.span
        className="relative"
        animate={over ? { scale: 1.2, rotate: -6 } : { scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 500, damping: 18 }}
      >
        <Icon className="size-4" strokeWidth={1.8} style={{ color: folderColorHex[p.folder.color] }} />
      </motion.span>
      {p.renaming ? (
        <RenameInput initial={p.folder.name} onSubmit={p.onRename} onCancel={p.onCancelRename} />
      ) : (
        <>
          <span className="relative ml-0.5 min-w-0 flex-1 truncate font-medium">
            <Highlight text={p.folder.name} term={p.highlight} />
          </span>
          <span className="relative pr-1 font-mono text-[11px] text-faint group-hover:hidden">{p.count || ""}</span>
        </>
      )}
      {!p.renaming && (
        <RowMenu open={p.menuOpen} onOpenChange={p.onMenuOpen} label="Folder options">
          {(close) => (
            <>
              <MenuItem icon={<FileCode2 />} onClick={() => (close(), p.onNewQuery())}>
                New SQL query
              </MenuItem>
              <MenuItem icon={<FolderPlus />} onClick={() => (close(), p.onNewSub())}>
                New sub-folder
              </MenuItem>
              <MenuItem icon={<Pencil />} hint="Dbl-click" onClick={() => (close(), p.onStartRename())}>
                Rename
              </MenuItem>
              <MenuDivider />
              <div className="label-mono px-2.5 pb-1.5 pt-1.5 !text-[10px]">Color</div>
              <div className="flex items-center gap-1.5 px-2.5 pb-2">
                {FOLDER_COLORS.map((c) => (
                  <motion.button
                    key={c}
                    type="button"
                    aria-label={folderColorLabel[c]}
                    title={folderColorLabel[c]}
                    whileHover={{ scale: 1.2 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => (close(), p.onColor(c))}
                    className={cn("size-5 cursor-pointer rounded-full border-[1.5px] border-ink ring-offset-2", p.folder.color === c && "ring-2 ring-ink")}
                    style={{ background: folderColorHex[c] }}
                  />
                ))}
              </div>
              <MenuDivider />
              <MenuItem icon={<Trash2 />} danger onClick={() => (close(), p.onDelete())}>
                Delete folder
              </MenuItem>
            </>
          )}
        </RowMenu>
      )}
    </RowShell>
  );
}

type QueryRowProps = {
  query: Query;
  depth: number;
  focused: boolean;
  active: boolean;
  dirty: boolean;
  renaming: boolean;
  highlight: string;
  menuOpen: boolean;
  onMenuOpen: (o: boolean) => void;
  onOpen: () => void;
  onStartRename: () => void;
  onRename: (name: string) => void;
  onCancelRename: () => void;
  onCopy: () => void;
  onDuplicate: () => void;
  onFavorite: () => void;
  onDelete: () => void;
};

function QueryRow(p: QueryRowProps) {
  return (
    <RowShell
      depth={p.depth}
      focused={p.focused}
      role="treeitem"
      aria-selected={p.active}
      draggable={!p.renaming}
      onDragStart={(e) => {
        e.dataTransfer.setData(DND_QUERY, p.query.id);
        e.dataTransfer.setData("text/plain", p.query.sql);
        e.dataTransfer.effectAllowed = "copyMove";
      }}
      onClick={() => !p.renaming && p.onOpen()}
      onDoubleClick={p.onStartRename}
      onContextMenu={(e) => {
        e.preventDefault();
        p.onMenuOpen(true);
      }}
      title={p.query.description || p.query.name}
    >
      <span className="w-5 shrink-0" />
      <span className="relative">
        <FileCode2 className={cn("size-4", p.active ? "text-coral-500" : "text-muted")} strokeWidth={1.7} />
      </span>
      {p.renaming ? (
        <RenameInput initial={p.query.name} onSubmit={p.onRename} onCancel={p.onCancelRename} />
      ) : (
        <span className={cn("relative ml-0.5 min-w-0 flex-1 truncate", p.active && "font-semibold")}>
          <Highlight text={p.query.name} term={p.highlight} />
        </span>
      )}
      {p.dirty && !p.renaming && <span className="relative mr-1 size-2 shrink-0 rounded-[2px] border-[1.5px] border-ink group-hover:hidden" title="Unsaved changes" />}
      {p.query.isFavorite && !p.renaming && <Star className="relative mr-1 size-3 shrink-0 text-coral-500 group-hover:hidden" fill="currentColor" />}
      {!p.renaming && (
        <RowMenu open={p.menuOpen} onOpenChange={p.onMenuOpen} label="Query options">
          {(close) => (
            <>
              <MenuItem icon={<FileCode2 />} onClick={() => (close(), p.onOpen())}>
                Open
              </MenuItem>
              <MenuItem icon={<Pencil />} hint="Dbl-click" onClick={() => (close(), p.onStartRename())}>
                Rename
              </MenuItem>
              <MenuItem icon={<Copy />} onClick={() => (close(), p.onCopy())}>
                Copy SQL
              </MenuItem>
              <MenuItem icon={<CopyPlus />} onClick={() => (close(), p.onDuplicate())}>
                Duplicate
              </MenuItem>
              <MenuItem icon={p.query.isFavorite ? <StarOff /> : <Star />} onClick={() => (close(), p.onFavorite())}>
                {p.query.isFavorite ? "Remove from favorites" : "Add to favorites"}
              </MenuItem>
              <MenuDivider />
              <MenuItem icon={<Trash2 />} danger onClick={() => (close(), p.onDelete())}>
                Delete
              </MenuItem>
            </>
          )}
        </RowMenu>
      )}
    </RowShell>
  );
}

function RowMenu({
  open,
  onOpenChange,
  label,
  children,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  label: string;
  children: (close: () => void) => React.ReactNode;
}) {
  return (
    <div
      className={cn("relative shrink-0 opacity-0 group-hover:opacity-100", open && "opacity-100")}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <Menu
        open={open}
        onOpenChange={onOpenChange}
        trigger={(toggle) => (
          <button
            type="button"
            aria-label={label}
            onClick={toggle}
            className="grid size-6 cursor-pointer place-items-center rounded text-muted hover:bg-chip hover:text-ink"
          >
            <MoreHorizontal className="size-4" />
          </button>
        )}
      >
        {children}
      </Menu>
    </div>
  );
}

function RenameInput({ initial, onSubmit, onCancel }: { initial: string; onSubmit: (v: string) => void; onCancel: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => ref.current?.select(), []);
  const commit = () => {
    if (done.current) return;
    done.current = true;
    const v = ref.current?.value.trim() ?? "";
    if (v) onSubmit(v);
    else onCancel();
  };
  return (
    <input
      ref={ref}
      defaultValue={initial}
      maxLength={120}
      aria-label="New name"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Enter") commit();
        if (e.key === "Escape") {
          done.current = true;
          onCancel();
        }
      }}
      onBlur={commit}
      className="relative ml-0.5 h-6 min-w-0 flex-1 rounded border-[1.5px] border-ink bg-card px-1.5 font-mono text-[12.5px] text-ink outline-none"
    />
  );
}

function NewFolderInput({ depth, onSubmit, onCancel }: { depth: number; onSubmit: (name: string) => Promise<void>; onCancel: () => void }) {
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const submit = async () => {
    const v = ref.current?.value.trim();
    if (!v) return onCancel();
    setBusy(true);
    await onSubmit(v);
  };
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: 34 }}
      className="mb-1 flex items-center gap-1 pl-1 pr-1"
      style={{ marginLeft: depth * 14 }}
    >
      <span className="w-5 shrink-0" />
      <FolderPlus className="size-4 shrink-0 text-coral-500" strokeWidth={1.8} />
      <input
        ref={ref}
        autoFocus
        disabled={busy}
        maxLength={120}
        placeholder="Folder name"
        aria-label="Folder name"
        onKeyDown={(e) => {
          if (e.key === "Enter") void submit();
          if (e.key === "Escape") onCancel();
        }}
        onBlur={() => !busy && (ref.current?.value.trim() ? void submit() : onCancel())}
        className="ml-0.5 h-7 min-w-0 flex-1 rounded border-[1.5px] border-ink bg-card px-1.5 font-mono text-[12.5px] outline-none placeholder:text-faint"
      />
    </motion.div>
  );
}
