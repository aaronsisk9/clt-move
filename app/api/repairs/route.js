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
  const id = newId("repair");
  const by = actorName(identity);
  await sql(
    "insert into repairs (id, title, owner, gate, materials, status, notes, updated_by) values ($1,$2,$3,$4,$5,'Open',$6,$7)",
    [id, title, body.owner || "Dave H.", body.gate || "Mild Weather", body.materials || "Verify", body.notes || "", by],
  );
  await touch(by);
  return json({ id });
}
