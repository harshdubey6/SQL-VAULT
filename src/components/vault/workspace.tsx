"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { logout } from "@/app/actions/auth";
import {
  createFolder,
  createQuery,
  deleteFolder,
  deleteQuery,
  duplicateQuery,
  importVault,
  moveQuery,
  recordCopy,
  renameQuery,
  setFavorite,
  updateFolder,
  updateQuery,
} from "@/app/actions/vault";
import { useConfirm } from "@/components/ui/confirm";
import { childrenMap, descendantIds, folderPath } from "@/lib/tree";
import type { ActionResult, Folder, FolderColor, Query, VaultData } from "@/lib/types";
import { isBoolean, isNumber, isStringArray, useStored } from "@/lib/use-stored";
import { Breadcrumb, Header, Legend, TabStepper } from "./chrome";
import { CommandPalette } from "./command-palette";
import { EmptyEditor, OverviewCards } from "./empty-states";
import { Explorer } from "./explorer";
import { QueryEditor, type Position, type QueryDraft } from "./query-editor";

async function call<T>(p: Promise<ActionResult<T>>, quiet = false): Promise<T | null> {
  try {
    const res = await p;
    if (!res.ok) {
      toast.error(res.error);
      return null;
    }
    return res.data;
  } catch (err) {
    console.error(err);
    if (!quiet) toast.error("Network error. Check your connection and try again.");
    return null;
  }
}

const isNullableString = (v: unknown): v is string | null => v === null || typeof v === "string";

export function Workspace({ initial }: { initial: VaultData }) {
  const [folders, setFolders] = useState<Folder[]>(initial.folders);
  const [queries, setQueries] = useState<Query[]>(initial.queries);
  const [openIds, setOpenIds] = useStored<string[]>("vault:tabs", [], isStringArray);
  const [storedActive, setStoredActive] = useStored<string | null>("vault:active", null, isNullableString);
  const [autosave, setAutosave] = useStored("vault:autosave", true, isBoolean);
  const [fontSize, setFontSize] = useStored("vault:font-size", 14, isNumber);
  const [explorerOpen, setExplorerOpen] = useStored("vault:library", true, isBoolean);
  const [focusMode, setFocusMode] = useState(false);
  const [sideOpen, setSideOpen] = useState(false);
  const [sidebarEl, setSidebarEl] = useState<HTMLElement | null>(null);
  const [, setExpanded] = useStored<string[]>("vault:expanded", ["root:queries", "root:favorites"], isStringArray);
  const [dirtyIds, setDirtyIds] = useState<Set<string>>(new Set());
  const [creatingIn, setCreatingIn] = useState<string | "root" | null>(null);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const confirm = useConfirm();

  const queryMap = useMemo(() => new Map(queries.map((q) => [q.id, q])), [queries]);
  const tabs = useMemo(() => openIds.map((id) => queryMap.get(id)).filter((q): q is Query => !!q), [openIds, queryMap]);
  const activeId = storedActive && tabs.some((t) => t.id === storedActive) ? storedActive : (tabs[0]?.id ?? null);

  // Library order (folders depth-first, then queries by name; top-level queries last), for Back / Next.
  const ordered = useMemo(() => {
    const kids = childrenMap(folders);
    const byFolder = new Map<string | null, Query[]>();
    for (const q of queries) byFolder.set(q.folderId, [...(byFolder.get(q.folderId) ?? []), q]);
    const out: Query[] = [];
    const walk = (parent: string | null) => {
      for (const f of kids.get(parent) ?? []) {
        walk(f.id);
        out.push(...(byFolder.get(f.id) ?? []).sort((a, b) => a.name.localeCompare(b.name)));
      }
    };
    walk(null);
    out.push(...(byFolder.get(null) ?? []).sort((a, b) => a.name.localeCompare(b.name)));
    return out;
  }, [folders, queries]);
  const positionOf = (id: string): Position => {
    const i = ordered.findIndex((q) => q.id === id);
    return { index: i + 1, total: ordered.length, prev: ordered[i - 1] ?? null, next: ordered[i + 1] ?? null };
  };

  const upsert = useCallback((q: Query) => {
    setQueries((list) => (list.some((x) => x.id === q.id) ? list.map((x) => (x.id === q.id ? q : x)) : [q, ...list]));
  }, []);

  const onDirtyChange = useCallback((id: string, dirty: boolean) => {
    setDirtyIds((s) => {
      if (s.has(id) === dirty) return s;
      const n = new Set(s);
      if (dirty) n.add(id);
      else n.delete(id);
      return n;
    });
  }, []);

  const expand = useCallback(
    (ids: string[]) => setExpanded((cur) => [...new Set([...cur, "root:queries", ...ids])]),
    [setExpanded],
  );

  // ── Tabs ─────────────────────────────────────────────────
  const openQuery = useCallback(
    (id: string) => {
      setOpenIds((ids) => {
        if (ids.includes(id)) return ids;
        const at = activeId ? ids.indexOf(activeId) + 1 : ids.length;
        return [...ids.slice(0, at), id, ...ids.slice(at)];
      });
      setStoredActive(id);
    },
    [activeId, setOpenIds, setStoredActive],
  );

  const forgetTab = useCallback(
    (id: string) => {
      const ids = tabs.map((t) => t.id);
      const i = ids.indexOf(id);
      const rest = ids.filter((x) => x !== id);
      setOpenIds(rest);
      if (activeId === id) setStoredActive(rest[Math.min(i, rest.length - 1)] ?? null);
      onDirtyChange(id, false);
    },
    [tabs, activeId, setOpenIds, setStoredActive, onDirtyChange],
  );

  const closeTab = useCallback(
    async (id: string) => {
      if (dirtyIds.has(id)) {
        const ok = await confirm({
          title: "Discard unsaved changes?",
          description: `“${queryMap.get(id)?.name}” has changes that haven't been saved.`,
          confirmLabel: "Discard",
          danger: true,
        });
        if (!ok) return;
      }
      forgetTab(id);
    },
    [dirtyIds, queryMap, confirm, forgetTab],
  );

  // ── Queries ──────────────────────────────────────────────
  const newQuery = useCallback(
    async (folderId?: string | null) => {
      const target = folderId !== undefined ? folderId : selectedFolderId;
      const q = await call(createQuery({ folderId: target }));
      if (!q) return;
      upsert(q);
      openQuery(q.id);
      if (target) expand(folderPath(folders, target).map((f) => f.id));
      toast.success("New query created", { description: "Rename it in the Explorer or in Details." });
    },
    [selectedFolderId, upsert, openQuery, expand, folders],
  );

  const saveQuery = useCallback(
    async (draft: QueryDraft & { checkpoint: boolean }) => {
      const q = await call(updateQuery(draft), !draft.checkpoint);
      if (!q) return false;
      upsert(q);
      if (draft.checkpoint) toast.success("Saved", { description: q.name });
      return true;
    },
    [upsert],
  );

  const renameQ = useCallback(
    async (id: string, name: string) => {
      const q = queryMap.get(id);
      if (!q) return;
      upsert({ ...q, name });
      const res = await call(renameQuery({ id, name }));
      upsert(res ?? q);
    },
    [queryMap, upsert],
  );

  const toggleFavorite = useCallback(
    async (id: string) => {
      const q = queryMap.get(id);
      if (!q) return;
      upsert({ ...q, isFavorite: !q.isFavorite });
      const res = await call(setFavorite({ id, value: !q.isFavorite }));
      upsert(res ?? q);
    },
    [queryMap, upsert],
  );

  const moveQueryTo = useCallback(
    async (id: string, folderId: string | null) => {
      const q = queryMap.get(id);
      if (!q || q.folderId === folderId) return;
      upsert({ ...q, folderId });
      const res = await call(moveQuery({ id, folderId }));
      if (!res) return upsert(q);
      upsert(res);
      const name = folderId ? folders.find((f) => f.id === folderId)?.name : "My queries";
      toast.success(`Moved to ${name}`, { description: q.name });
    },
    [queryMap, folders, upsert],
  );

  const duplicate = useCallback(
    async (id: string) => {
      const q = await call(duplicateQuery({ id }));
      if (!q) return;
      upsert(q);
      openQuery(q.id);
      toast.success("Saved as a copy", { description: q.name });
    },
    [upsert, openQuery],
  );

  const removeQuery = useCallback(
    async (id: string) => {
      const q = queryMap.get(id);
      if (!q) return;
      const ok = await confirm({
        title: "Delete query?",
        description: `“${q.name}” and its version history will be permanently deleted.`,
        confirmLabel: "Delete",
        danger: true,
      });
      if (!ok) return;
      const res = await call(deleteQuery({ id }));
      if (!res) return;
      forgetTab(id);
      setQueries((list) => list.filter((x) => x.id !== id));
      toast.success("Query deleted");
    },
    [queryMap, confirm, forgetTab],
  );

  const copyQuery = useCallback(
    async (id: string, sqlText?: string) => {
      const q = queryMap.get(id);
      if (!q) return;
      try {
        await navigator.clipboard.writeText(sqlText ?? q.sql);
      } catch {
        toast.error("The browser blocked clipboard access.");
        return;
      }
      toast.success("Copied to clipboard", { description: `${q.name}: ready to paste into Fabric` });
      const res = await call(recordCopy({ id }), true);
      if (res)
        setQueries((list) =>
          list.map((x) => (x.id === id ? { ...x, copyCount: res.copyCount, lastCopiedAt: res.lastCopiedAt } : x)),
        );
    },
    [queryMap],
  );

  // ── Folders ──────────────────────────────────────────────
  const addFolder = useCallback(
    async (name: string, parentId: string | null) => {
      const f = await call(createFolder({ name, parentId }));
      if (!f) return null;
      setFolders((list) => [...list, f]);
      setSelectedFolderId(f.id);
      toast.success("Folder created", { description: f.name });
      return f;
    },
    [],
  );

  const patchFolder = useCallback(
    async (id: string, patch: { name?: string; color?: FolderColor; parentId?: string | null }) => {
      const prev = folders.find((f) => f.id === id);
      if (!prev) return;
      setFolders((list) => list.map((f) => (f.id === id ? { ...f, ...patch } : f)));
      const res = await call(updateFolder({ id, ...patch }));
      setFolders((list) => list.map((f) => (f.id === id ? (res ?? prev) : f)));
      if (res && patch.parentId !== undefined) {
        const target = patch.parentId ? folders.find((f) => f.id === patch.parentId)?.name : "My queries";
        toast.success(`Moved “${res.name}” to ${target}`);
      }
    },
    [folders],
  );

  const removeFolder = useCallback(
    async (id: string) => {
      const f = folders.find((x) => x.id === id);
      if (!f) return;
      const ids = descendantIds(folders, id);
      const affected = queries.filter((q) => q.folderId && ids.has(q.folderId)).length;
      const subCount = ids.size - 1;
      const ok = await confirm({
        title: `Delete folder “${f.name}”?`,
        description:
          (subCount ? `Its ${subCount} sub-folder${subCount > 1 ? "s" : ""} will be deleted too. ` : "") +
          (affected
            ? `The ${affected} quer${affected > 1 ? "ies" : "y"} inside are kept and moved to My queries.`
            : "It contains no queries."),
        confirmLabel: "Delete",
        danger: true,
      });
      if (!ok) return;
      const res = await call(deleteFolder({ id }));
      if (!res) return;
      const gone = new Set(res.deletedFolderIds);
      setFolders((list) => list.filter((x) => !gone.has(x.id)));
      setQueries((list) => list.map((q) => (q.folderId && gone.has(q.folderId) ? { ...q, folderId: null } : q)));
      if (selectedFolderId && gone.has(selectedFolderId)) setSelectedFolderId(null);
      toast.success("Folder deleted");
    },
    [folders, queries, selectedFolderId, confirm],
  );

  const startNewFolder = useCallback(() => {
    setExplorerOpen(true);
    if (selectedFolderId) expand(folderPath(folders, selectedFolderId).map((f) => f.id));
    else expand([]);
    setCreatingIn(selectedFolderId ?? "root");
  }, [selectedFolderId, folders, expand, setExplorerOpen]);

  // ── Import / session ─────────────────────────────────────
  const importFile = useCallback(async (file: File) => {
    if (file.size > 5_000_000) return void toast.error("That file is larger than 5 MB.");
    const data = await call(importVault(await file.text()));
    if (!data) return;
    setFolders((list) => [...list, ...data.folders]);
    setQueries((list) => [...data.queries, ...list]);
    toast.success("Import complete", { description: `${data.queries.length} queries · ${data.folders.length} folders added` });
  }, []);

  const signOut = useCallback(async () => {
    if (dirtyIds.size) {
      const ok = await confirm({
        title: "Sign out with unsaved changes?",
        description: `${dirtyIds.size} open quer${dirtyIds.size > 1 ? "ies have" : "y has"} unsaved changes that will be lost.`,
        confirmLabel: "Sign out",
        danger: true,
      });
      if (!ok) return;
    }
    await logout();
  }, [dirtyIds, confirm]);

  // ── Keyboard ─────────────────────────────────────────────
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      } else if (e.altKey && !mod && e.code === "KeyN") {
        e.preventDefault();
        void newQuery();
      } else if (e.altKey && !mod && e.code === "KeyW" && activeId) {
        e.preventDefault();
        void closeTab(activeId);
      } else if (e.altKey && !mod && (e.key === "ArrowLeft" || e.key === "ArrowRight") && tabs.length > 1) {
        e.preventDefault();
        const i = tabs.findIndex((t) => t.id === activeId);
        const next = tabs[(i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
        setStoredActive(next.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [newQuery, closeTab, activeId, tabs, setStoredActive]);

  const anyDirty = useRef(false);
  useEffect(() => {
    anyDirty.current = dirtyIds.size > 0;
  }, [dirtyIds]);
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (anyDirty.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  const activeQuery = activeId ? (queryMap.get(activeId) ?? null) : null;
  const showLibrary = explorerOpen && !focusMode;

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <Header
        libraryOpen={showLibrary}
        autosave={autosave}
        onToggleLibrary={() => {
          setFocusMode(false);
          setExplorerOpen(!showLibrary);
        }}
        onToggleAutosave={() => {
          setAutosave(!autosave);
          toast(`AutoSave ${autosave ? "off" : "on"}`, {
            description: autosave ? "Save with Ctrl+S." : "Changes save 1.5 s after you stop typing.",
          });
        }}
        onOpenPalette={() => setPaletteOpen(true)}
        onNewQuery={() => void newQuery()}
        onImport={importFile}
        onSignOut={() => void signOut()}
      />

      <div className="flex min-h-0 flex-1 gap-3">
        {/* Canvas */}
        <motion.section
          className="bg-grid relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 240, damping: 26 }}
        >
          <div className="flex shrink-0 items-center gap-3 px-4 pt-4">
            <Breadcrumb
              query={activeQuery}
              folders={folders}
              index={activeId ? positionOf(activeId).index : 0}
              libraryOpen={showLibrary}
              onToggleLibrary={() => {
                setFocusMode(false);
                setExplorerOpen(!showLibrary);
              }}
            />
            <div className="ml-auto flex items-center gap-3">
              <Legend />
              <button
                type="button"
                onClick={() => setSideOpen((o) => !o)}
                className="h-8 cursor-pointer rounded-lg border border-line-2 bg-card px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-2 hover:border-ink xl:hidden"
              >
                {sideOpen ? "hide details" : "details"}
              </button>
            </div>
          </div>

          <div className="relative flex min-h-0 flex-1 gap-4 px-4 pb-2 pt-4">
            <AnimatePresence initial={false}>
              {showLibrary && (
                <motion.div
                  key="library"
                  className="absolute inset-y-4 left-4 z-30 flex md:static md:z-auto"
                  initial={{ width: 0, opacity: 0 }}
                  animate={{ width: 310, opacity: 1 }}
                  exit={{ width: 0, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 380, damping: 40 }}
                >
                  <div className="zone relative flex w-[310px] shrink-0 flex-col overflow-visible bg-canvas p-3 pt-9 md:bg-transparent">
                    <span className="label-mono absolute left-4 top-3">Library</span>
                    <Explorer
                      folders={folders}
                      queries={queries}
                      activeId={activeId}
                      dirtyIds={dirtyIds}
                      creatingIn={creatingIn}
                      onCreatingIn={setCreatingIn}
                      onSelectFolder={setSelectedFolderId}
                      onCollapse={() => setExplorerOpen(false)}
                      onOpenQuery={openQuery}
                      onNewQuery={(fid) => void newQuery(fid)}
                      onCreateFolder={addFolder}
                      onPatchFolder={patchFolder}
                      onDeleteFolder={removeFolder}
                      onRenameQuery={renameQ}
                      onMoveQuery={moveQueryTo}
                      onCopyQuery={(id) => void copyQuery(id)}
                      onDuplicateQuery={duplicate}
                      onFavoriteQuery={toggleFavorite}
                      onDeleteQuery={removeQuery}
                    />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="zone relative flex min-w-0 flex-1 flex-col p-3 pt-9">
              <span className="label-mono absolute left-4 top-3">Editor</span>
              <div className="relative min-h-0 flex-1">
                {tabs.map((q) => (
                  <QueryEditor
                    key={q.id}
                    query={q}
                    folders={folders}
                    active={q.id === activeId}
                    autosave={autosave}
                    fontSize={fontSize}
                    focusMode={focusMode}
                    position={positionOf(q.id)}
                    sidebarEl={sidebarEl}
                    onFontSize={setFontSize}
                    onFocusMode={() => setFocusMode((f) => !f)}
                    onNavigate={openQuery}
                    onSave={saveQuery}
                    onDirtyChange={onDirtyChange}
                    onCopy={(text) => void copyQuery(q.id, text)}
                    onFavorite={() => void toggleFavorite(q.id)}
                    onDuplicate={() => void duplicate(q.id)}
                    onDelete={() => void removeQuery(q.id)}
                  />
                ))}
                <AnimatePresence>
                  {tabs.length === 0 && (
                    <EmptyEditor
                      key="empty"
                      hasQueries={queries.length > 0}
                      onNew={() => void newQuery()}
                      onNewFolder={startNewFolder}
                      onSearch={() => setPaletteOpen(true)}
                    />
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          <p className="pointer-events-none hidden shrink-0 px-5 pb-2 font-mono text-[11px] text-faint md:block">
            drag a query onto a folder · double-click to rename · right-click for options · ctrl k to search
          </p>

          <TabStepper
            tabs={tabs}
            activeId={activeId}
            dirtyIds={dirtyIds}
            onActivate={setStoredActive}
            onClose={(id) => void closeTab(id)}
            onReorder={setOpenIds}
            onNew={() => void newQuery()}
          />
        </motion.section>

        {/* Right column: cards come from the active editor (portal) or the overview */}
        <aside
          ref={setSidebarEl}
          className={
            (sideOpen ? "fixed bottom-3 right-3 top-[72px] z-40 flex rounded-2xl bg-paper p-2 shadow-[var(--shadow-pop)] " : "hidden ") +
            "w-[340px] shrink-0 flex-col gap-3 overflow-y-auto xl:static xl:flex xl:bg-transparent xl:p-0 xl:shadow-none" +
            (focusMode ? " xl:hidden" : "")
          }
        >
          {tabs.length === 0 && (
            <OverviewCards
              queries={queries}
              folders={folders}
              onOpen={openQuery}
              onNew={() => void newQuery()}
            />
          )}
        </aside>
      </div>

      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        folders={folders}
        queries={queries}
        onOpenQuery={openQuery}
        onRevealFolder={(id) => {
          setExplorerOpen(true);
          setFocusMode(false);
          setSelectedFolderId(id);
          expand(folderPath(folders, id).map((f) => f.id));
        }}
        onNewQuery={() => void newQuery()}
        onNewFolder={startNewFolder}
        onCopy={(id) => void copyQuery(id)}
        onSignOut={() => void signOut()}
      />
    </div>
  );
}
