import "server-only";
import { asc, desc } from "drizzle-orm";
import { getDb, schema } from "@/db";
import type { FolderRow, QueryRow, QueryVersionRow } from "@/db/schema";
import { requireOwner } from "./auth/session";
import { FOLDER_COLORS, type Folder, type FolderColor, type Query, type QueryVersion, type VaultData } from "./types";

export function toFolder(row: FolderRow): Folder {
  return {
    id: row.id,
    name: row.name,
    parentId: row.parentId,
    color: (FOLDER_COLORS as readonly string[]).includes(row.color) ? (row.color as FolderColor) : "gold",
    position: row.position,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toQuery(row: QueryRow): Query {
  return {
    id: row.id,
    folderId: row.folderId,
    name: row.name,
    description: row.description,
    sql: row.sql,
    tags: row.tags,
    isFavorite: row.isFavorite,
    copyCount: row.copyCount,
    lastCopiedAt: row.lastCopiedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toVersion(row: QueryVersionRow): QueryVersion {
  return {
    id: row.id,
    queryId: row.queryId,
    name: row.name,
    sql: row.sql,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Everything the workspace needs. Authorizes itself: callers cannot skip the check. */
export async function getVaultData(): Promise<VaultData> {
  await requireOwner();
  const db = await getDb();
  const [folderRows, queryRows] = await Promise.all([
    db.select().from(schema.folders).orderBy(asc(schema.folders.position), asc(schema.folders.name)),
    db.select().from(schema.queries).orderBy(desc(schema.queries.updatedAt)),
  ]);
  return { folders: folderRows.map(toFolder), queries: queryRows.map(toQuery) };
}
