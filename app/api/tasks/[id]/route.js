import { sql } from "../../../../lib/db.js";
import { MOVE_SEED } from "../../../../lib/seed.js";
import {
  LIMITS,
  actorName,
  badRequest,
  clip,
  ensureSeeded,
  json,
  oneOf,
  replaceTaskDeps,
  requireViewer,
  taskStatus,
  tooLong,
  touch,
  weekNumber,
} from "../../../../lib/tracker.js";

export const dynamic = "force-dynamic";

export async function PATCH(request, { params }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await params;
  if (!id || id.length > LIMITS.id) return badRequest("Invalid id");
  const body = await request.json();
  const by = actorName(identity);
  await ensureSeeded();
  const current = (await sql("select * from tasks where id = $1", [id]))[0];
  if (!current) return json({ error: "Not found" }, 404);

  if (body.title != null && tooLong(body.title, LIMITS.title)) return badRequest("Title is too long");
  const title = body.title != null ? clip(body.title, LIMITS.title) : current.title;
  if (!title) return badRequest("Title is required");
  const owner = body.owner != null ? oneOf(body.owner, MOVE_SEED.owners) : current.owner;
  const category = body.category != null ? oneOf(body.category, MOVE_SEED.categories) : current.category;
  const week = body.week != null ? weekNumber(body.week) : current.week;
  const status = body.status != null ? taskStatus(body.status) : current.status;
  if (!owner || !category || !week || !status) return badRequest("Invalid task fields");

  await sql(
    "update tasks set week=$2, title=$3, owner=$4, category=$5, status=$6, updated_at=now(), updated_by=$7 where id=$1",
    [id, week, title, owner, category, status, by],
  );
  if (body.dependsOn != null) {
    const ok = await replaceTaskDeps(id, body.dependsOn);
    if (!ok) return badRequest("Invalid dependency links");
  }
  await touch(by);
  return json({ ok: true });
}

export async function DELETE(request, { params }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await params;
  if (!id || id.length > LIMITS.id) return badRequest("Invalid id");
  const by = actorName(identity);
  await ensureSeeded();
  await sql("delete from task_deps where task_id = $1 or depends_on = $1", [id]);
  await sql("delete from tasks where id = $1", [id]);
  await touch(by);
  return json({ ok: true });
}
