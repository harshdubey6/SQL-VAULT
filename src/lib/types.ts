/** Serializable shapes passed from the server to client components. */

export const FOLDER_COLORS = ["gold", "amber", "rose", "emerald", "sky", "violet"] as const;
export type FolderColor = (typeof FOLDER_COLORS)[number];

export type Folder = {
  id: string;
  name: string;
  parentId: string | null;
  color: FolderColor;
  position: number;
  createdAt: string;
};

export type Query = {
  id: string;
  folderId: string | null;
  name: string;
  description: string;
  sql: string;
  tags: string[];
  isFavorite: boolean;
  copyCount: number;
  lastCopiedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type QueryVersion = {
  id: string;
  queryId: string;
  name: string;
  sql: string;
  createdAt: string;
};

export type VaultData = { folders: Folder[]; queries: Query[] };

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };
