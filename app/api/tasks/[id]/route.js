import { getIdentity } from "../../../../cursor/identity.js";
import { sql } from "../../../../lib/db.js";
import { actorName, json, touch } from "../../../../lib/tracker.js";

export const dynamic = "force-dynamic";

export async function PATCH(request, { params }) {
  const identity = await getIdentity(request);
  const { id } = await params;
  const body = await request.json();
  const by = actorName(identity);
  const current = (await sql("select * from tasks where id = $1", [id]))[0];
  if (!current) return json({ error: "Not found" }, 404);
  await sql(
    "update tasks set week=$2, title=$3, owner=$4, category=$5, status=$6, updated_at=now(), updated_by=$7 where id=$1",
    [
      id,
      body.week != null ? Number(body.week) : current.week,
      body.title != null ? String(body.title).trim() : current.title,
      body.owner ?? current.owner,
      body.category ?? current.category,
      body.status ?? current.status,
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
  await sql("delete from tasks where id = $1", [id]);
  await touch(by);
  return json({ ok: true });
}
