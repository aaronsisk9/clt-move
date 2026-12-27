import { sql } from "../../../lib/db.js";
import { MOVE_SEED } from "../../../lib/seed.js";
import {
  LIMITS,
  actorName,
  badRequest,
  clip,
  ensureSeeded,
  json,
  newId,
  oneOf,
  replaceTaskDeps,
  requireViewer,
  tooLong,
  touch,
  weekNumber,
} from "../../../lib/tracker.js";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const body = await request.json();
  if (tooLong(body.title, LIMITS.title)) return badRequest("Title is too long");
  const title = clip(body.title, LIMITS.title);
  if (!title) return badRequest("Title is required");
  const owner = oneOf(body.owner || "Both", MOVE_SEED.owners);
  const category = oneOf(body.category || "Packing", MOVE_SEED.categories);
  const week = weekNumber(body.week || 1);
  if (!owner || !category || !week) return badRequest("Invalid task fields");
  await ensureSeeded();
  const id = newId("task");
  const by = actorName(identity);
  await sql(
    "insert into tasks (id, week, title, owner, category, status, updated_by) values ($1,$2,$3,$4,$5,'todo',$6)",
    [id, week, title, owner, category, by],
  );
  if (body.dependsOn != null) {
    const ok = await replaceTaskDeps(id, body.dependsOn);
    if (!ok) {
      await sql("delete from tasks where id = $1", [id]);
      return badRequest("Invalid dependency links");
    }
  }
  await touch(by);
  return json({ id });
}
