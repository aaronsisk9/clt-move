import { getIdentity } from "../../../../cursor/identity.js";
import { sql } from "../../../../lib/db.js";
import { actorName, json, touch } from "../../../../lib/tracker.js";

export const dynamic = "force-dynamic";

export async function PATCH(request, { params }) {
  const identity = await getIdentity(request);
  const { id } = await params;
  const body = await request.json();
  const by = actorName(identity);
  const current = (await sql("select * from inventory where id = $1", [id]))[0];
  if (!current) return json({ error: "Not found" }, 404);
  await sql(
    "update inventory set item=$2, decision=$3, timing=$4, notes=$5, updated_at=now(), updated_by=$6 where id=$1",
    [
      id,
      body.item != null ? String(body.item).trim() : current.item,
      body.decision ?? current.decision,
      body.timing ?? current.timing,
      body.notes ?? current.notes,
      by,
    ],
  );
  await touch(by);
  return json({ ok: true });
}

export async function DELETE(request, { params }) {
  const identity = await getIdentity(request);
  const { id } = await params;
  const by = actorName(identity);
  await sql("delete from inventory where id = $1", [id]);
  await touch(by);
  return json({ ok: true });
}
