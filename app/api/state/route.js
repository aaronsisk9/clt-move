import { actorName, getState, json, requireViewer } from "../../../lib/tracker.js";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const identity = await requireViewer(request);
  if (identity instanceof Response) return identity;
  const state = await getState();
  return json({
    ...state,
    viewer: { name: actorName(identity), simulated: Boolean(identity.simulated) },
  });
}
