import { getIdentity } from "../../../cursor/identity.js";
import { sql } from "../../../lib/db.js";
import { actorName, ensureSeeded, json, touch } from "../../../lib/tracker.js";

export const dynamic = "force-dynamic";

export async function PUT(request) {
  const identity = await getIdentity(request);
  const body = await request.json();
  const by = actorName(identity);
  await ensureSeeded();
  await sql(
    `insert into tracker_meta (key, value, updated_by) values ('punchList', $1, $2)
     on conflict (key) do update set value = $1, updated_at = now(), updated_by = $2`,
    [String(body.punchList ?? ""), by],
  );
  await touch(by);
  return json({ ok: true });
}
