import type { Folder } from "./types";

export type View =
  | { kind: "all" }
  | { kind: "favorites" }
  | { kind: "recent" }
  | { kind: "unfiled" }
  | { kind: "folder"; id: string };

export function childrenMap(folders: Folder[]) {
  const map = new Map<string | null, Folder[]>();
  for (const f of folders) {
    const key = f.parentId ?? null;
    map.set(key, [...(map.get(key) ?? []), f]);
  }
  for (const list of map.values())
    list.sort((a, b) => a.position - b.position || a.name.localeCompare(b.name));
  return map;
}

export function descendantIds(folders: Folder[], id: string): Set<string> {
  const kids = childrenMap(folders);
  const out = new Set<string>([id]);
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const c of kids.get(cur) ?? []) {
      if (!out.has(c.id)) {
        out.add(c.id);
        stack.push(c.id);
      }
    }
  }
  return out;
}

export function folderPath(folders: Folder[], id: string | null): Folder[] {
  const byId = new Map(folders.map((f) => [f.id, f]));
  const path: Folder[] = [];
  let cur = id ? byId.get(id) : undefined;
  while (cur && path.length < 50) {
    path.unshift(cur);
    cur = cur.parentId ? byId.get(cur.parentId) : undefined;
  }
  return path;
}

/** Depth-first flattened list, for <select> pickers. */
export function flattenFolders(folders: Folder[]): { folder: Folder; depth: number }[] {
  const kids = childrenMap(folders);
  const out: { folder: Folder; depth: number }[] = [];
  const walk = (parent: string | null, depth: number) => {
    for (const f of kids.get(parent) ?? []) {
      out.push({ folder: f, depth });
      walk(f.id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

export const DND_QUERY = "application/x-vault-query";
export const DND_FOLDER = "application/x-vault-folder";
