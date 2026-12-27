import { requireIdentity } from "../cursor/identity.js";
import { sql } from "./db.js";
import { MOVE_SEED } from "./seed.js";

export const LIMITS = {
  title: 180,
  notes: 240,
  timing: 80,
  punchList: 4000,
  id: 80,
};

export async function requireViewer(request) {
  return requireIdentity(request);
}

export function actorName(identity) {
  if (!identity?.verified) return "Someone";
  if (identity.kind === "key") return identity.name || "API key";
  return identity.name || identity.email || "Someone";
}

export function clip(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

export function tooLong(value, max) {
  return String(value ?? "").trim().length > max;
}

export function oneOf(value, allowed) {
  return allowed.includes(value) ? value : null;
}

export function weekNumber(value) {
  const week = Number(value);
  return Number.isInteger(week) && week >= 1 && week <= 18 ? week : null;
}

export function taskStatus(value) {
  return value === "done" || value === "todo" ? value : null;
}

export function repairStatus(value) {
  return value === "Done" || value === "Open" ? value : null;
}

export function badRequest(message) {
  return json({ error: message }, 400);
}

export async function ensureSeeded() {
  const rows = await sql("select count(*)::int as n from tasks");
  if ((rows[0]?.n ?? 0) === 0) {
    await reseed("Plan");
    return;
  }
  await insertMissingSeedTasks("Plan");
  await retireDroppedPlanItems();
  await renameGcToDaveH();
  await assignInventoryPlaces();
  await splitSellDonateRows();
  await retireOldInventoryDecisions();
  await ensureTaskDeps();
}

async function ensureTaskDeps() {
  await sql(
    "create table if not exists task_deps (task_id text not null, depends_on text not null, primary key (task_id, depends_on))",
  );
  const seeded = await sql("select value from tracker_meta where key = 'taskDepsSeeded'");
  if (seeded[0]?.value === "1") return;
  const existing = new Set((await sql("select id from tasks")).map((row) => row.id));
  for (const dep of MOVE_SEED.deps) {
    if (!existing.has(dep.taskId) || !existing.has(dep.dependsOn)) continue;
    await sql(
      "insert into task_deps (task_id, depends_on) values ($1, $2) on conflict do nothing",
      [dep.taskId, dep.dependsOn],
    );
  }
  await sql(
    `insert into tracker_meta (key, value, updated_by) values ('taskDepsSeeded', '1', 'Plan')
     on conflict (key) do update set value = '1', updated_at = now(), updated_by = 'Plan'`,
  );
  await sql(
    "delete from task_deps where task_id not in (select id from tasks) or depends_on not in (select id from tasks)",
  );
}

export async function replaceTaskDeps(taskId, dependsOn) {
  const ids = Array.isArray(dependsOn) ? dependsOn : [];
  if (ids.length > 20) return false;
  const unique = [...new Set(ids.map((id) => String(id || "").trim()).filter(Boolean))];
  if (unique.some((id) => id === taskId || id.length > LIMITS.id)) return false;
  for (const id of unique) {
    const found = await sql("select id from tasks where id = $1", [id]);
    if (!found[0]) return false;
  }
  await sql("delete from task_deps where task_id = $1", [taskId]);
  for (const id of unique) {
    await sql("insert into task_deps (task_id, depends_on) values ($1, $2)", [taskId, id]);
  }
  return true;
}

async function retireOldInventoryDecisions() {
  await sql(
    "update inventory set decision = 'Pending' where decision in ('Decide', 'Consolidate', 'Empty') or decision is null or btrim(decision) = ''",
  );
}

async function assignInventoryPlaces() {
  await sql("alter table inventory add column if not exists place text not null default 'furniture'");
  const assigned = await sql("select value from tracker_meta where key = 'inventoryPlacesAssigned'");
  if (assigned[0]?.value === "1") return;
  for (const item of MOVE_SEED.inventory) {
    await sql("update inventory set place = $2 where id = $1", [item.id, item.place]);
  }
  await sql(
    "update inventory set notes = $1 where id = 'i14' and notes = $2",
    [
      "Surplus shelving: Move vs Sell/Donate. Kept on Furniture because it may be indoor or shed shelving.",
      "Surplus shelving: Move vs Sell/Donate.",
    ],
  );
  await sql(
    `insert into tracker_meta (key, value, updated_by) values ('inventoryPlacesAssigned', '1', 'Plan')
     on conflict (key) do update set value = '1', updated_at = now(), updated_by = 'Plan'`,
  );
}

async function retireDroppedPlanItems() {
  await sql("delete from tasks where id in ('w1-3', 'w5-1') or owner = 'Tree Crew'");
  await sql(
    "delete from repairs where id = 'r1' or owner = 'Tree Crew' or gate = 'Pre-Spring'",
  );
  await sql(
    "create table if not exists task_deps (task_id text not null, depends_on text not null, primary key (task_id, depends_on))",
  );
  await sql(
    "delete from task_deps where task_id not in (select id from tasks) or depends_on not in (select id from tasks)",
  );
}

async function renameGcToDaveH() {
  await sql("update tasks set owner = 'Dave H.' where owner = 'GC'");
  await sql("update repairs set owner = 'Dave H.' where owner = 'GC'");
  await sql("update tasks set title = replace(title, 'GC', 'Dave H.') where title like '%GC%'");
  await sql("update repairs set title = replace(title, 'GC', 'Dave H.') where title like '%GC%'");
  await sql("update repairs set notes = replace(notes, 'GC', 'Dave H.') where notes like '%GC%'");
  await sql("update repairs set notes = replace(notes, 'the Dave H.', 'Dave H.') where notes like '%the Dave H.%'");
  await sql(
    "update tracker_meta set value = replace(value, 'GC', 'Dave H.') where key = 'punchList' and value like '%GC%'",
  );
}

const SELL_DONATE_SPLITS = [
  {
    id: "i9",
    oldItem: "Storage building seasonal items",
    sellId: "i21",
    donateId: "i22",
  },
  {
    id: "i12",
    oldItem: "Tables (case-by-case)",
    sellId: "i15",
    donateId: "i16",
  },
  {
    id: "i13",
    oldItem: "Cabinets (case-by-case)",
    sellId: "i17",
    donateId: "i18",
  },
  {
    id: "i14",
    oldItem: "Shelving (case-by-case)",
    sellId: "i19",
    donateId: "i20",
  },
];

function seedInventory(id) {
  return MOVE_SEED.inventory.find((item) => item.id === id);
}

async function insertInventoryItem(item, updatedBy) {
  await sql(
    "insert into inventory (id, item, decision, timing, notes, place, updated_by) values ($1,$2,$3,$4,$5,$6,$7)",
    [item.id, item.item, item.decision, item.timing, item.notes, item.place || "furniture", updatedBy],
  );
}

async function splitSellDonateRows() {
  await sql("alter table inventory add column if not exists place text not null default 'furniture'");
  for (const split of SELL_DONATE_SPLITS) {
    const source = (await sql("select id, item from inventory where id = $1", [split.id]))[0];
    if (!source) continue;
    const keep = seedInventory(split.id);
    if (source.item === split.oldItem && keep) {
      await sql(
        "update inventory set item=$2, decision=$3, timing=$4, notes=$5, place=$6, updated_at=now(), updated_by=$7 where id=$1",
        [keep.id, keep.item, keep.decision, keep.timing, keep.notes, keep.place, "Plan"],
      );
    }
    for (const extraId of [split.sellId, split.donateId]) {
      const exists = (await sql("select id from inventory where id = $1", [extraId]))[0];
      const extra = seedInventory(extraId);
      if (exists || !extra) continue;
      await insertInventoryItem(extra, "Plan");
    }
  }
}

async function insertMissingSeedTasks(updatedBy) {
  const existing = new Set((await sql("select id from tasks")).map((row) => row.id));
  for (const task of MOVE_SEED.tasks) {
    if (existing.has(task.id)) continue;
    await sql(
      "insert into tasks (id, week, title, owner, category, status, updated_by) values ($1,$2,$3,$4,$5,$6,$7)",
      [task.id, task.week, task.title, task.owner, task.category, task.status, updatedBy],
    );
  }
}

export async function reseed(updatedBy) {
  await sql(
    "create table if not exists task_deps (task_id text not null, depends_on text not null, primary key (task_id, depends_on))",
  );
  await sql("delete from task_deps");
  await sql("delete from tasks");
  await sql("delete from repairs");
  await sql("delete from inventory");
  for (const task of MOVE_SEED.tasks) {
    await sql(
      "insert into tasks (id, week, title, owner, category, status, updated_by) values ($1,$2,$3,$4,$5,$6,$7)",
      [task.id, task.week, task.title, task.owner, task.category, task.status, updatedBy],
    );
  }
  for (const repair of MOVE_SEED.repairs) {
    await sql(
      "insert into repairs (id, title, owner, gate, materials, status, notes, updated_by) values ($1,$2,$3,$4,$5,$6,$7,$8)",
      [repair.id, repair.title, repair.owner, repair.gate, repair.materials, repair.status, repair.notes, updatedBy],
    );
  }
  for (const item of MOVE_SEED.inventory) {
    await insertInventoryItem(item, updatedBy);
  }
  for (const dep of MOVE_SEED.deps) {
    await sql("insert into task_deps (task_id, depends_on) values ($1, $2)", [dep.taskId, dep.dependsOn]);
  }
  await sql(
    `insert into tracker_meta (key, value, updated_by) values ('taskDepsSeeded', '1', $1)
     on conflict (key) do update set value = '1', updated_at = now(), updated_by = $1`,
    [updatedBy],
  );
  await sql(
    `insert into tracker_meta (key, value, updated_by) values ('punchList', '', $1)
     on conflict (key) do update set value = '', updated_at = now(), updated_by = $1`,
    [updatedBy],
  );
  await touch(updatedBy);
}

export async function touch(updatedBy) {
  await sql(
    `insert into tracker_meta (key, value, updated_by) values ('lastChange', $1, $1)
     on conflict (key) do update set value = $1, updated_at = now(), updated_by = $1`,
    [updatedBy],
  );
}

export async function getState() {
  await ensureSeeded();
  const tasks = await sql(
    "select id, week, title, owner, category, status, updated_by as \"updatedBy\" from tasks order by week, id",
  );
  const repairs = await sql(
    "select id, title, owner, gate, materials, status, notes, updated_by as \"updatedBy\" from repairs order by id",
  );
  const inventory = (
    await sql(
      "select id, item, decision, timing, notes, place, updated_by as \"updatedBy\" from inventory",
    )
  ).sort(bySeedInventory);
  const deps = await sql(
    "select task_id as \"taskId\", depends_on as \"dependsOn\" from task_deps order by task_id, depends_on",
  );
  const meta = await sql("select key, value, updated_at as \"updatedAt\", updated_by as \"updatedBy\" from tracker_meta");
  const punch = meta.find((row) => row.key === "punchList");
  const last = meta.find((row) => row.key === "lastChange");
  return {
    tasks,
    repairs,
    inventory,
    deps,
    punchList: punch?.value ?? "",
    lastChange: last
      ? { name: last.updatedBy || last.value, at: last.updatedAt }
      : null,
    catalog: {
      weeks: MOVE_SEED.weeks,
      gates: MOVE_SEED.gates,
      owners: MOVE_SEED.owners,
      categories: MOVE_SEED.categories,
      materials: MOVE_SEED.materials,
      decisions: MOVE_SEED.decisions,
      places: MOVE_SEED.places,
    },
  };
}

export function json(data, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}

export function newId(prefix) {
  return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
}

function bySeedInventory(a, b) {
  const order = new Map(MOVE_SEED.inventory.map((item, index) => [item.id, index]));
  const ia = order.has(a.id) ? order.get(a.id) : Number.MAX_SAFE_INTEGER;
  const ib = order.has(b.id) ? order.get(b.id) : Number.MAX_SAFE_INTEGER;
  if (ia !== ib) return ia - ib;
  return String(a.id).localeCompare(String(b.id));
}
