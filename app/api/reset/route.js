import { getIdentity } from "../../../cursor/identity.js";
import { actorName, json, reseed } from "../../../lib/tracker.js";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const identity = await getIdentity(request);
  await reseed(actorName(identity));
  return json({ ok: true });
}
