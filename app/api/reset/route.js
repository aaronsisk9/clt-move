import { actorName, json, reseed, requireViewer } from "../../../lib/tracker.js";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  await reseed(actorName(identity));
  return json({ ok: true });
}
