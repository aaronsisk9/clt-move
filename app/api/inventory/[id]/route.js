import { sql } from "../../../../lib/db.js";
import { MOVE_SEED } from "../../../../lib/seed.js";
import {
  LIMITS,
  actorName,
  badRequest,
  clip,
  json,
  oneOf,
  requireViewer,
  tooLong,
  touch,
} from "../../../../lib/tracker.js";

export const dynamic = "force-dynamic";

export async function PATCH(request, { params }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await params;
  if (!id || id.length > LIMITS.id) return badRequest("Invalid id");
  const body = await request.json();
  const by = actorName(identity);
  const current = (await sql("select * from inventory where id = $1", [id]))[0];
  if (!current) return json({ error: "Not found" }, 404);

  if (body.item != null && tooLong(body.item, LIMITS.title)) return badRequest("Item is too long");
  if (body.timing != null && tooLong(body.timing, LIMITS.timing)) return badRequest("Timing is too long");
  if (body.notes != null && tooLong(body.notes, LIMITS.notes)) return badRequest("Notes are too long");
  const item = body.item != null ? clip(body.item, LIMITS.title) : current.item;
  if (!item) return badRequest("Item is required");
  const decision = body.decision != null ? oneOf(body.decision, MOVE_SEED.decisions) : current.decision;
  const place = body.place != null ? oneOf(body.place, MOVE_SEED.places) : current.place || "furniture";
  if (!decision || !place) return badRequest("Invalid inventory fields");
  const timing = body.timing != null ? clip(body.timing, LIMITS.timing) : current.timing;
  const notes = body.notes != null ? clip(body.notes, LIMITS.notes) : current.notes;

  await sql(
    "update inventory set item=$2, decision=$3, timing=$4, notes=$5, place=$6, updated_at=now(), updated_by=$7 where id=$1",
    [id, item, decision, timing, notes, place, by],
  );
  await touch(by);
  return json({ ok: true });
}

export async function DELETE(request, { params }) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const { id } = await params;
  if (!id || id.length > LIMITS.id) return badRequest("Invalid id");
  const by = actorName(identity);
  await sql("delete from inventory where id = $1", [id]);
  await touch(by);
  return json({ ok: true });
}
