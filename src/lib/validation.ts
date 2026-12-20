import { z } from "zod";
import { FOLDER_COLORS } from "./types";

export const LIMITS = {
  name: 120,
  description: 2_000,
  sql: 200_000,
  tag: 32,
  tags: 12,
  folderDepth: 8,
  importBytes: 5_000_000,
  importQueries: 5_000,
  importFolders: 1_000,
} as const;

const id = z.uuid();
const name = z
  .string()
  .trim()
  .min(1, "Name is required")
  .max(LIMITS.name, `Max ${LIMITS.name} characters`)
  // no control characters
  .regex(/^[^\u0000-\u001f\u007f]*$/, "Invalid characters");

const tags = z
  .array(
    z
      .string()
      .trim()
      .toLowerCase()
      .min(1)
      .max(LIMITS.tag)
      .regex(/^[\p{L}\p{N} _\-.#/]+$/u, "Tags may contain letters, numbers, spaces and - _ . # /"),
  )
  .max(LIMITS.tags)
  .transform((t) => [...new Set(t)]);

export const folderColor = z.enum(FOLDER_COLORS);

export const createFolderSchema = z.object({
  name,
  parentId: id.nullable(),
  color: folderColor.default("gold"),
});

export const updateFolderSchema = z.object({
  id,
  name: name.optional(),
  color: folderColor.optional(),
  parentId: id.nullable().optional(),
});

export const idSchema = z.object({ id });

export const createQuerySchema = z.object({
  folderId: id.nullable(),
  name: name.optional(),
  sql: z.string().max(LIMITS.sql).optional(),
});

export const updateQuerySchema = z.object({
  id,
  name,
  description: z.string().max(LIMITS.description).default(""),
  sql: z.string().max(LIMITS.sql),
  tags,
  folderId: id.nullable(),
  /** Manual saves always keep the previous version; autosaves at most every 10 minutes. */
  checkpoint: z.boolean().default(true),
});

export const renameQuerySchema = z.object({ id, name });

export const moveQuerySchema = z.object({ id, folderId: id.nullable() });
export const favoriteSchema = z.object({ id, value: z.boolean() });

const isoDate = z.iso.datetime({ offset: true }).optional();

export const importSchema = z.object({
  app: z.literal("sql-vault"),
  version: z.literal(1),
  folders: z
    .array(
      z.object({
        id: z.string().min(1).max(64),
        name,
        parentId: z.string().min(1).max(64).nullable(),
        color: folderColor.catch("gold"),
      }),
    )
    .max(LIMITS.importFolders),
  queries: z
    .array(
      z.object({
        folderId: z.string().min(1).max(64).nullable(),
        name,
        description: z.string().max(LIMITS.description).catch(""),
        sql: z.string().max(LIMITS.sql),
        tags: tags.catch([]),
        isFavorite: z.boolean().catch(false),
        createdAt: isoDate,
        updatedAt: isoDate,
      }),
    )
    .max(LIMITS.importQueries),
});

export type ImportPayload = z.infer<typeof importSchema>;

export function firstIssue(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) return "Invalid input";
  const where = issue.path.length ? `${issue.path.join(".")}: ` : "";
  return `${where}${issue.message}`;
}
