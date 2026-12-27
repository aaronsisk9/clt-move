import { getIdentity } from "../../../cursor/identity.js";
import { sql } from "../../../lib/db.js";
import { actorName, ensureSeeded, json, newId, touch } from "../../../lib/tracker.js";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const identity = await getIdentity(request);
  const body = await request.json();
  const item = String(body.item || "").trim();
  if (!item) return json({ error: "Item is required" }, 400);
  await ensureSeeded();
  const id = newId("item");
  const by = actorName(identity);
  await sql(
    "insert into inventory (id, item, decision, timing, notes, updated_by) values ($1,$2,$3,$4,$5,$6)",
    [id, item, body.decision || "Decide", body.timing || "", body.notes || "", by],
  );
  await touch(by);
  return json({ id });
}
