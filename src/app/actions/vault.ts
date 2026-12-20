"use server";

import { and, desc, eq, inArray, isNull, max, notInArray, sql } from "drizzle-orm";
import { unstable_rethrow } from "next/navigation";
import { getDb, schema } from "@/db";
import { requireOwner } from "@/lib/auth/session";
import { toFolder, toQuery, toVersion } from "@/lib/dal";
import { UserError } from "@/lib/errors";
import type { ActionResult, Folder, Query, QueryVersion, VaultData } from "@/lib/types";
import {
  LIMITS,
  createFolderSchema,
  createQuerySchema,
  favoriteSchema,
  firstIssue,
  idSchema,
  importSchema,
  moveQuerySchema,
  renameQuerySchema,
  updateFolderSchema,
  updateQuerySchema,
} from "@/lib/validation";
import type { z } from "zod";

const MAX_VERSIONS_PER_QUERY = 50;
const AUTOSAVE_CHECKPOINT_MS = 10 * 60 * 1000;

/**
 * Wraps every action: authorize first (redirects to /login when the session is invalid),
 * validate input, and never leak internal error details to the browser.
 */
async function guarded<S extends z.ZodType, T>(
  schemaDef: S,
  input: unknown,
  fn: (data: z.infer<S>) => Promise<T>,
): Promise<ActionResult<T>> {
  await requireOwner();
  const parsed = schemaDef.safeParse(input);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  try {
    return { ok: true, data: await fn(parsed.data) };
  } catch (err) {
    unstable_rethrow(err);
    if (err instanceof UserError) return { ok: false, error: err.message };
    console.error("[vault action]", err);
    return { ok: false, error: "Something went wrong. Please try again." };
  }
}

// ───────────────────────── Folders ─────────────────────────

async function assertFolderExists(id: string | null) {
  if (!id) return;
  const db = await getDb();
  const [row] = await db.select({ id: schema.folders.id }).from(schema.folders).where(eq(schema.folders.id, id));
  if (!row) throw new UserError("That folder no longer exists.");
}

function depthOf(id: string | null, parents: Map<string, string | null>): number {
  let depth = 0;
  let cur = id;
  while (cur) {
    depth++;
    cur = parents.get(cur) ?? null;
    if (depth > 100) break;
  }
  return depth;
}

export async function createFolder(input: unknown): Promise<ActionResult<Folder>> {
  return guarded(createFolderSchema, input, async ({ name, parentId, color }) => {
    const db = await getDb();
    if (parentId) {
      const all = await db.select({ id: schema.folders.id, parentId: schema.folders.parentId }).from(schema.folders);
      const parents = new Map(all.map((f) => [f.id, f.parentId]));
      if (!parents.has(parentId)) throw new UserError("Parent folder no longer exists.");
      if (depthOf(parentId, parents) >= LIMITS.folderDepth)
        throw new UserError(`Folders can nest at most ${LIMITS.folderDepth} levels deep.`);
    }
    const [{ next }] = await db
      .select({ next: sql<number>`coalesce(${max(schema.folders.position)}, -1) + 1` })
      .from(schema.folders)
      .where(parentId ? eq(schema.folders.parentId, parentId) : isNull(schema.folders.parentId));
    const [row] = await db
      .insert(schema.folders)
      .values({ name, parentId, color, position: Number(next) })
      .returning();
    return toFolder(row);
  });
}

export async function updateFolder(input: unknown): Promise<ActionResult<Folder>> {
  return guarded(updateFolderSchema, input, async ({ id, name, color, parentId }) => {
    const db = await getDb();
    if (parentId !== undefined && parentId !== null) {
      const all = await db.select({ id: schema.folders.id, parentId: schema.folders.parentId }).from(schema.folders);
      const parents = new Map(all.map((f) => [f.id, f.parentId]));
      if (!parents.has(parentId)) throw new UserError("Target folder no longer exists.");
      // Prevent cycles: the new parent must not be the folder itself or one of its descendants.
      let cur: string | null = parentId;
      while (cur) {
        if (cur === id) throw new UserError("A folder can't be moved inside itself.");
        cur = parents.get(cur) ?? null;
      }
      // Depth = depth of new parent + height of the moved subtree.
      const children = new Map<string, string[]>();
      for (const f of all) if (f.parentId) children.set(f.parentId, [...(children.get(f.parentId) ?? []), f.id]);
      const height = (fid: string): number => 1 + Math.max(0, ...(children.get(fid) ?? []).map(height));
      if (depthOf(parentId, parents) + height(id) > LIMITS.folderDepth)
        throw new UserError(`Folders can nest at most ${LIMITS.folderDepth} levels deep.`);
    }
    const [row] = await db
      .update(schema.folders)
      .set({
        ...(name !== undefined && { name }),
        ...(color !== undefined && { color }),
        ...(parentId !== undefined && { parentId }),
        updatedAt: new Date(),
      })
      .where(eq(schema.folders.id, id))
      .returning();
    if (!row) throw new UserError("That folder no longer exists.");
    return toFolder(row);
  });
}

/** Deletes the folder and its sub-folders. Their queries are kept and become "Unfiled". */
export async function deleteFolder(input: unknown): Promise<ActionResult<{ deletedFolderIds: string[] }>> {
  return guarded(idSchema, input, async ({ id }) => {
    const db = await getDb();
    const all = await db.select({ id: schema.folders.id, parentId: schema.folders.parentId }).from(schema.folders);
    const ids = new Set([id]);
    let grew = true;
    while (grew) {
      grew = false;
      for (const f of all)
        if (f.parentId && ids.has(f.parentId) && !ids.has(f.id)) {
          ids.add(f.id);
          grew = true;
        }
    }
    const list = [...ids];
    await db.update(schema.queries).set({ folderId: null }).where(inArray(schema.queries.folderId, list));
    await db.delete(schema.folders).where(eq(schema.folders.id, id));
    return { deletedFolderIds: list };
  });
}

// ───────────────────────── Queries ─────────────────────────

export async function createQuery(input: unknown): Promise<ActionResult<Query>> {
  return guarded(createQuerySchema, input, async ({ folderId, name, sql: body }) => {
    await assertFolderExists(folderId);
    const db = await getDb();
    const [row] = await db
      .insert(schema.queries)
      .values({
        folderId,
        name: name ?? "Untitled query",
        sql: body ?? "SELECT TOP (100) *\nFROM ",
      })
      .returning();
    return toQuery(row);
  });
}

export async function updateQuery(input: unknown): Promise<ActionResult<Query>> {
  return guarded(updateQuerySchema, input, async ({ id, name, description, sql: body, tags, folderId, checkpoint }) => {
    await assertFolderExists(folderId);
    const db = await getDb();
    const [prev] = await db.select().from(schema.queries).where(eq(schema.queries.id, id));
    if (!prev) throw new UserError("That query no longer exists.");

    // Keep the previous state in history whenever the SQL or the name changes.
    // Autosaves only checkpoint when the newest version is older than 10 minutes.
    let snapshot = (prev.sql !== body || prev.name !== name) && prev.sql.trim().length > 0;
    if (snapshot && !checkpoint) {
      const [latest] = await db
        .select({ createdAt: schema.queryVersions.createdAt })
        .from(schema.queryVersions)
        .where(eq(schema.queryVersions.queryId, id))
        .orderBy(desc(schema.queryVersions.createdAt))
        .limit(1);
      snapshot = !latest || Date.now() - latest.createdAt.getTime() > AUTOSAVE_CHECKPOINT_MS;
    }
    if (snapshot) {
      await db.insert(schema.queryVersions).values({ queryId: id, name: prev.name, sql: prev.sql });
      const keep = db
        .select({ id: schema.queryVersions.id })
        .from(schema.queryVersions)
        .where(eq(schema.queryVersions.queryId, id))
        .orderBy(desc(schema.queryVersions.createdAt))
        .limit(MAX_VERSIONS_PER_QUERY);
      await db
        .delete(schema.queryVersions)
        .where(and(eq(schema.queryVersions.queryId, id), notInArray(schema.queryVersions.id, keep)));
    }

    const [row] = await db
      .update(schema.queries)
      .set({ name, description, sql: body, tags, folderId, updatedAt: new Date() })
      .where(eq(schema.queries.id, id))
      .returning();
    return toQuery(row);
  });
}

export async function renameQuery(input: unknown): Promise<ActionResult<Query>> {
  return guarded(renameQuerySchema, input, async ({ id, name }) => {
    const db = await getDb();
    const [row] = await db
      .update(schema.queries)
      .set({ name, updatedAt: new Date() })
      .where(eq(schema.queries.id, id))
      .returning();
    if (!row) throw new UserError("That query no longer exists.");
    return toQuery(row);
  });
}

export async function moveQuery(input: unknown): Promise<ActionResult<Query>> {
  return guarded(moveQuerySchema, input, async ({ id, folderId }) => {
    await assertFolderExists(folderId);
    const db = await getDb();
    const [row] = await db
      .update(schema.queries)
      .set({ folderId })
      .where(eq(schema.queries.id, id))
      .returning();
    if (!row) throw new UserError("That query no longer exists.");
    return toQuery(row);
  });
}

export async function setFavorite(input: unknown): Promise<ActionResult<Query>> {
  return guarded(favoriteSchema, input, async ({ id, value }) => {
    const db = await getDb();
    const [row] = await db
      .update(schema.queries)
      .set({ isFavorite: value })
      .where(eq(schema.queries.id, id))
      .returning();
    if (!row) throw new UserError("That query no longer exists.");
    return toQuery(row);
  });
}

export async function duplicateQuery(input: unknown): Promise<ActionResult<Query>> {
  return guarded(idSchema, input, async ({ id }) => {
    const db = await getDb();
    const [src] = await db.select().from(schema.queries).where(eq(schema.queries.id, id));
    if (!src) throw new UserError("That query no longer exists.");
    const [row] = await db
      .insert(schema.queries)
      .values({
        folderId: src.folderId,
        name: `${src.name} (copy)`.slice(0, LIMITS.name),
        description: src.description,
        sql: src.sql,
        tags: src.tags,
      })
      .returning();
    return toQuery(row);
  });
}

export async function deleteQuery(input: unknown): Promise<ActionResult<{ id: string }>> {
  return guarded(idSchema, input, async ({ id }) => {
    const db = await getDb();
    await db.delete(schema.queries).where(eq(schema.queries.id, id));
    return { id };
  });
}

export async function recordCopy(input: unknown): Promise<ActionResult<Query>> {
  return guarded(idSchema, input, async ({ id }) => {
    const db = await getDb();
    const [row] = await db
      .update(schema.queries)
      .set({ copyCount: sql`${schema.queries.copyCount} + 1`, lastCopiedAt: new Date() })
      .where(eq(schema.queries.id, id))
      .returning();
    if (!row) throw new UserError("That query no longer exists.");
    return toQuery(row);
  });
}

export async function listVersions(input: unknown): Promise<ActionResult<QueryVersion[]>> {
  return guarded(idSchema, input, async ({ id }) => {
    const db = await getDb();
    const rows = await db
      .select()
      .from(schema.queryVersions)
      .where(eq(schema.queryVersions.queryId, id))
      .orderBy(desc(schema.queryVersions.createdAt))
      .limit(MAX_VERSIONS_PER_QUERY);
    return rows.map(toVersion);
  });
}

// ───────────────────────── Import ─────────────────────────

/** Adds the folders and queries of an export file to the vault. Never overwrites anything. */
export async function importVault(raw: unknown): Promise<ActionResult<VaultData>> {
  await requireOwner();
  if (typeof raw !== "string" || raw.length > LIMITS.importBytes)
    return { ok: false, error: "File is too large or unreadable." };
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: "That file is not valid JSON." };
  }
  return guarded(importSchema, json, async ({ folders, queries }) => {
    const db = await getDb();
    const idMap = new Map<string, string>();
    const known = new Set(folders.map((f) => f.id));
    const createdFolders: Folder[] = [];

    // Insert parents before children; anything with an unknown or cyclic parent goes to the root.
    let pending = folders.map((f) => ({ ...f, parentId: f.parentId && known.has(f.parentId) ? f.parentId : null }));
    while (pending.length) {
      const ready = pending.filter((f) => !f.parentId || idMap.has(f.parentId));
      const batch = ready.length ? ready : [{ ...pending[0], parentId: null }];
      for (const f of batch) {
        const [row] = await db
          .insert(schema.folders)
          .values({ name: f.name, color: f.color, parentId: f.parentId ? idMap.get(f.parentId)! : null })
          .returning();
        idMap.set(f.id, row.id);
        createdFolders.push(toFolder(row));
      }
      const done = new Set(batch.map((f) => f.id));
      pending = pending.filter((f) => !done.has(f.id));
    }

    const createdQueries: Query[] = [];
    for (let i = 0; i < queries.length; i += 100) {
      const chunk = queries.slice(i, i + 100);
      if (!chunk.length) break;
      const rows = await db
        .insert(schema.queries)
        .values(
          chunk.map((q) => ({
            folderId: q.folderId ? (idMap.get(q.folderId) ?? null) : null,
            name: q.name,
            description: q.description,
            sql: q.sql,
            tags: q.tags,
            isFavorite: q.isFavorite,
            createdAt: q.createdAt ? new Date(q.createdAt) : new Date(),
            updatedAt: q.updatedAt ? new Date(q.updatedAt) : new Date(),
          })),
        )
        .returning();
      createdQueries.push(...rows.map(toQuery));
    }
    return { folders: createdFolders, queries: createdQueries };
  });
}
