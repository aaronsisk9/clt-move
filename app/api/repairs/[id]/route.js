import { getIdentity } from "../../../../cursor/identity.js";
import { sql } from "../../../../lib/db.js";
import { actorName, json, touch } from "../../../../lib/tracker.js";

export const dynamic = "force-dynamic";

export async function PATCH(request, { params }) {
  const identity = await getIdentity(request);
  const { id } = await params;
  const body = await request.json();
  const by = actorName(identity);
  const current = (await sql("select * from repairs where id = $1", [id]))[0];
  if (!current) return json({ error: "Not found" }, 404);
  await sql(
    "update repairs set title=$2, owner=$3, gate=$4, materials=$5, status=$6, notes=$7, updated_at=now(), updated_by=$8 where id=$1",
    [
      id,
      body.title != null ? String(body.title).trim() : current.title,
      body.owner ?? current.owner,
      body.gate ?? current.gate,
      body.materials ?? current.materials,
      body.status ?? current.status,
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
  await sql("delete from repairs where id = $1", [id]);
  await touch(by);
  return json({ ok: true });
}
