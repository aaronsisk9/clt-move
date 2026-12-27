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
  requireViewer,
  tooLong,
  touch,
} from "../../../lib/tracker.js";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const body = await request.json();
  if (
    tooLong(body.item, LIMITS.title) ||
    tooLong(body.timing, LIMITS.timing) ||
    tooLong(body.notes, LIMITS.notes)
  ) {
    return badRequest("Item text is too long");
  }
  const item = clip(body.item, LIMITS.title);
  if (!item) return badRequest("Item is required");
  const decision = oneOf(body.decision || "Decide", MOVE_SEED.decisions);
  if (!decision) return badRequest("Invalid decision");
  await ensureSeeded();
  const id = newId("item");
  const by = actorName(identity);
  await sql(
    "insert into inventory (id, item, decision, timing, notes, updated_by) values ($1,$2,$3,$4,$5,$6)",
    [id, item, decision, clip(body.timing, LIMITS.timing), clip(body.notes, LIMITS.notes), by],
  );
  await touch(by);
  return json({ id });
}
