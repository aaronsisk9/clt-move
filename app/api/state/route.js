import { getIdentity } from "../../../cursor/identity.js";
import { actorName, getState, json } from "../../../lib/tracker.js";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const identity = await getIdentity(request);
  const state = await getState();
  return json({
    ...state,
    viewer: { name: actorName(identity), simulated: Boolean(identity.simulated) },
  });
}
