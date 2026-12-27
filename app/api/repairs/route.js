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
  if (tooLong(body.title, LIMITS.title) || tooLong(body.notes, LIMITS.notes)) {
    return badRequest("Repair text is too long");
  }
  const title = clip(body.title, LIMITS.title);
  if (!title) return badRequest("Title is required");
  const owner = oneOf(body.owner || "Dave H.", MOVE_SEED.owners);
  const gate = oneOf(body.gate || "Mild Weather", MOVE_SEED.gates.map((item) => item.id));
  const materials = oneOf(body.materials || "Verify", MOVE_SEED.materials);
  if (!owner || !gate || !materials) return badRequest("Invalid repair fields");
  await ensureSeeded();
  const id = newId("repair");
  const by = actorName(identity);
  await sql(
    "insert into repairs (id, title, owner, gate, materials, status, notes, updated_by) values ($1,$2,$3,$4,$5,'Open',$6,$7)",
    [id, title, owner, gate, materials, clip(body.notes, LIMITS.notes), by],
  );
  await touch(by);
  return json({ id });
}
