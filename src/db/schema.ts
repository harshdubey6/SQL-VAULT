import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

const ts = (name: string) =>
  timestamp(name, { withTimezone: true, mode: "date" }).notNull().defaultNow();

/** Folders can nest. Deleting a folder deletes its sub-folders (cascade). */
export const folders = pgTable(
  "folders",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    parentId: uuid("parent_id").references((): AnyPgColumn => folders.id, {
      onDelete: "cascade",
    }),
    color: text("color").notNull().default("gold"),
    position: integer("position").notNull().default(0),
    createdAt: ts("created_at"),
    updatedAt: ts("updated_at"),
  },
  (t) => [index("folders_parent_idx").on(t.parentId)],
);

/** Queries never get deleted with their folder: they fall back to "Unfiled". */
export const queries = pgTable(
  "queries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    folderId: uuid("folder_id").references(() => folders.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    sql: text("sql").notNull().default(""),
    tags: text("tags").array().notNull().default([]),
    isFavorite: boolean("is_favorite").notNull().default(false),
    copyCount: integer("copy_count").notNull().default(0),
    lastCopiedAt: timestamp("last_copied_at", { withTimezone: true, mode: "date" }),
    createdAt: ts("created_at"),
    updatedAt: ts("updated_at"),
  },
  (t) => [index("queries_folder_idx").on(t.folderId)],
);

/** Snapshot taken every time a query's SQL or name changes on save. */
export const queryVersions = pgTable(
  "query_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    queryId: uuid("query_id")
      .notNull()
      .references(() => queries.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sql: text("sql").notNull(),
    createdAt: ts("created_at"),
  },
  (t) => [index("query_versions_query_idx").on(t.queryId, t.createdAt)],
);

/** Brute-force protection for the login form, stored in the DB so it works on serverless. */
export const loginAttempts = pgTable("login_attempts", {
  key: text("key").primaryKey(),
  failures: integer("failures").notNull().default(0),
  windowStart: ts("window_start"),
  lockedUntil: timestamp("locked_until", { withTimezone: true, mode: "date" }),
});

export type FolderRow = typeof folders.$inferSelect;
export type QueryRow = typeof queries.$inferSelect;
export type QueryVersionRow = typeof queryVersions.$inferSelect;
