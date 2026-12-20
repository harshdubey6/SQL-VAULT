"use client";

import { Command } from "cmdk";
import { AnimatePresence, motion } from "motion/react";
import { Copy, CornerDownLeft, FileCode2, Folder as FolderIcon, FolderPlus, Lock, Plus, Search, Star } from "lucide-react";
import { useMemo, useState } from "react";
import { folderPath } from "@/lib/tree";
import type { Folder, Query } from "@/lib/types";
import { folderColorHex, sqlPreview } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  folders: Folder[];
  queries: Query[];
  onOpenQuery: (id: string) => void;
  onRevealFolder: (id: string) => void;
  onNewQuery: () => void;
  onNewFolder: () => void;
  onCopy: (id: string) => void;
  onSignOut: () => void;
};

export function CommandPalette(p: Props) {
  const [search, setSearch] = useState("");

  const folderLabel = useMemo(() => {
    const m = new Map<string, string>();
    for (const f of p.folders) m.set(f.id, folderPath(p.folders, f.id).map((x) => x.name).join(" / "));
    return m;
  }, [p.folders]);

  const close = () => {
    p.onOpenChange(false);
    setSearch("");
  };
  const run = (fn: () => void) => () => {
    close();
    fn();
  };

  return (
    <AnimatePresence>
      {p.open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-start justify-center px-4 pt-[10vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
        >
          <div className="absolute inset-0 bg-ink/25 backdrop-blur-[2px]" onClick={close} />
          <motion.div
            role="dialog"
            aria-modal
            aria-label="Search"
            className="card-hard relative w-full max-w-2xl overflow-hidden !shadow-[var(--shadow-hard-coral-lg)]"
            initial={{ opacity: 0, y: -16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.99, transition: { duration: 0.1 } }}
            transition={{ type: "spring", stiffness: 500, damping: 36 }}
          >
            <Command
              loop
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  close();
                }
              }}
              filter={(value, query, keywords) => {
                const hay = `${value} ${(keywords ?? []).join(" ")}`.toLowerCase();
                const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
                if (!terms.length) return 1;
                if (!terms.every((t) => hay.includes(t))) return 0;
                return terms.every((t) => value.toLowerCase().includes(t)) ? 1 : 0.5;
              }}
            >
              <div className="flex items-center gap-3 border-b-[1.5px] border-ink px-4">
                <Search className="size-4 text-coral-500" />
                <Command.Input
                  autoFocus
                  value={search}
                  onValueChange={setSearch}
                  placeholder="Search queries, folders, tags and SQL, or type a command"
                  className="h-14 flex-1 bg-transparent text-[15px] text-ink outline-none placeholder:text-faint"
                />
                <kbd className="pill">esc</kbd>
              </div>

              <Command.List className="max-h-[min(60vh,460px)] overflow-y-auto p-2">
                <Command.Empty className="py-10 text-center font-mono text-[12px] text-muted">No results for “{search}”.</Command.Empty>

                <Command.Group heading="Actions">
                  <Item icon={<Plus />} value="New SQL query" hint="Alt+N" onSelect={run(p.onNewQuery)}>
                    New SQL query
                  </Item>
                  <Item icon={<FolderPlus />} value="New folder" onSelect={run(p.onNewFolder)}>
                    New folder
                  </Item>
                  <Item icon={<Lock />} value="Lock vault sign out logout" onSelect={run(p.onSignOut)}>
                    Lock vault (sign out)
                  </Item>
                </Command.Group>

                {p.queries.length > 0 && (
                  <Command.Group heading="Queries">
                    {p.queries.map((q) => (
                      <Command.Item
                        key={q.id}
                        value={`${q.name} ${q.id}`}
                        keywords={[
                          q.description,
                          ...q.tags,
                          q.folderId ? (folderLabel.get(q.folderId) ?? "") : "",
                          q.sql.slice(0, 4000),
                        ]}
                        onSelect={run(() => p.onOpenQuery(q.id))}
                        className="group mb-1 flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] text-ink"
                      >
                        <FileCode2 className="size-4 shrink-0 text-coral-500" strokeWidth={1.8} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-semibold">{q.name}</span>
                            {q.isFavorite && <Star className="size-3 shrink-0 text-coral-500" fill="currentColor" />}
                            <span className="pill truncate !py-0">{q.folderId ? folderLabel.get(q.folderId) : "my queries"}</span>
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[11.5px] text-muted">{sqlPreview(q.sql, 120)}</div>
                        </div>
                        <button
                          type="button"
                          tabIndex={-1}
                          aria-label="Copy SQL"
                          title="Copy SQL"
                          onClick={(e) => {
                            e.stopPropagation();
                            p.onCopy(q.id);
                          }}
                          className="hidden size-7 cursor-pointer place-items-center rounded-md text-ink hover:bg-ink hover:text-white group-data-[selected=true]:grid"
                        >
                          <Copy className="size-3.5" />
                        </button>
                        <CornerDownLeft className="hidden size-3.5 text-coral-500 group-data-[selected=true]:block" />
                      </Command.Item>
                    ))}
                  </Command.Group>
                )}

                {p.folders.length > 0 && (
                  <Command.Group heading="Folders">
                    {p.folders.map((f) => (
                      <Item
                        key={f.id}
                        value={`folder ${folderLabel.get(f.id)} ${f.id}`}
                        icon={<FolderIcon style={{ color: folderColorHex[f.color] }} />}
                        onSelect={run(() => p.onRevealFolder(f.id))}
                      >
                        {folderLabel.get(f.id)}
                      </Item>
                    ))}
                  </Command.Group>
                )}
              </Command.List>

              <div className="flex items-center gap-4 border-t border-line bg-canvas px-4 py-2 font-mono text-[11px] text-muted">
                <span>↑↓ to navigate</span>
                <span>↵ to open</span>
                <span className="ml-auto">Searches names, tags, descriptions and SQL text</span>
              </div>
            </Command>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Item({
  icon,
  value,
  children,
  onSelect,
  hint,
}: {
  icon: React.ReactNode;
  value: string;
  children: React.ReactNode;
  onSelect: () => void;
  hint?: string;
}) {
  return (
    <Command.Item
      value={value}
      onSelect={onSelect}
      className="mb-1 flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] text-ink [&_svg]:size-4"
    >
      <span className="text-muted">{icon}</span>
      <span className="flex-1 truncate">{children}</span>
      {hint && <kbd className="pill">{hint}</kbd>}
    </Command.Item>
  );
}
