import { sql } from "../../../lib/db.js";
import {
  LIMITS,
  actorName,
  badRequest,
  clip,
  ensureSeeded,
  json,
  requireViewer,
  tooLong,
  touch,
} from "../../../lib/tracker.js";

export const dynamic = "force-dynamic";

export async function PUT(request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const body = await request.json();
  if (tooLong(body.punchList, LIMITS.punchList)) {
    return badRequest("Punch list is too long");
  }
  const by = actorName(identity);
  await ensureSeeded();
  await sql(
    `insert into tracker_meta (key, value, updated_by) values ('punchList', $1, $2)
     on conflict (key) do update set value = $1, updated_at = now(), updated_by = $2`,
    [clip(body.punchList, LIMITS.punchList), by],
  );
  await touch(by);
  return json({ ok: true });
}
