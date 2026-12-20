import { hasValidSession } from "@/lib/auth/session";
import { getVaultData } from "@/lib/dal";

export async function GET() {
  if (!(await hasValidSession())) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { folders, queries } = await getVaultData();
  const payload = {
    app: "sql-vault",
    version: 1,
    exportedAt: new Date().toISOString(),
    folders: folders.map(({ id, name, parentId, color }) => ({ id, name, parentId, color })),
    queries: queries.map(({ folderId, name, description, sql, tags, isFavorite, createdAt, updatedAt }) => ({
      folderId,
      name,
      description,
      sql,
      tags,
      isFavorite,
      createdAt,
      updatedAt,
    })),
  };
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="sql-vault-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
