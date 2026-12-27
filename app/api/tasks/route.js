import { getIdentity } from "../../../cursor/identity.js";
import { sql } from "../../../lib/db.js";
import { actorName, ensureSeeded, json, newId, touch } from "../../../lib/tracker.js";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const identity = await getIdentity(request);
  const body = await request.json();
  const title = String(body.title || "").trim();
  if (!title) return json({ error: "Title is required" }, 400);
  await ensureSeeded();
  const id = newId("task");
  const by = actorName(identity);
  await sql(
    "insert into tasks (id, week, title, owner, category, status, updated_by) values ($1,$2,$3,$4,$5,'todo',$6)",
    [id, Number(body.week) || 1, title, body.owner || "Both", body.category || "Packing", by],
  );
  await touch(by);
  return json({ id });
}
