(function () {
  const STORAGE_KEY = "clt-move-tracker-v2";
  const LEGACY_KEY = "clt-move-tracker-v1";
  const seed = window.MOVE_SEED;

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function currentWeekNumber() {
    const today = new Date();
    const start = new Date("2027-01-04T00:00:00");
    const end = new Date("2027-05-07T23:59:59");
    if (today < start) return 1;
    if (today > end) return 18;
    const diff = Math.floor((today - start) / 86400000);
    return Math.min(18, Math.max(1, Math.floor(diff / 7) + 1));
  }

  function defaultState() {
    return {
      selectedWeek: currentWeekNumber(),
      ownerFilter: "ALL",
      repairGateFilter: "ALL",
      inventoryFilter: "ALL",
      punchList: "",
      editing: null,
      tasks: clone(seed.tasks),
      repairs: clone(seed.repairs),
      inventory: clone(seed.inventory),
    };
  }

  function migrateLegacy(saved) {
    const next = defaultState();
    next.selectedWeek = saved.selectedWeek || next.selectedWeek;
    next.ownerFilter = saved.ownerFilter === "FOCUS" ? "ALL" : saved.ownerFilter || "ALL";
    next.repairGateFilter = saved.repairGateFilter || "ALL";
    next.inventoryFilter = saved.inventoryFilter || "ALL";
    next.punchList = saved.punchList || "";
    if (saved.tasks && !Array.isArray(saved.tasks)) {
      next.tasks = next.tasks.map((task) => ({
        ...task,
        status: saved.tasks[task.id] || task.status,
      }));
    }
    if (saved.repairs && !Array.isArray(saved.repairs)) {
      next.repairs = next.repairs.map((repair) => ({
        ...repair,
        status: saved.repairs[repair.id] || repair.status,
      }));
    }
    if (saved.inventory && !Array.isArray(saved.inventory)) {
      next.inventory = next.inventory.map((item) => ({
        ...item,
        decision: saved.inventory[item.id] || item.decision,
      }));
    }
    return next;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        const base = defaultState();
        return {
          ...base,
          ...saved,
          editing: null,
          tasks: Array.isArray(saved.tasks) ? saved.tasks : base.tasks,
          repairs: Array.isArray(saved.repairs) ? saved.repairs : base.repairs,
          inventory: Array.isArray(saved.inventory) ? saved.inventory : base.inventory,
        };
      }
      const legacy = localStorage.getItem(LEGACY_KEY);
      if (legacy) return migrateLegacy(JSON.parse(legacy));
      return defaultState();
    } catch (err) {
      return defaultState();
    }
  }

  function saveState() {
    const payload = { ...state, editing: null };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  }

  let state = loadState();

  const main = document.getElementById("main");
  const progressCard = document.getElementById("progress-card");
  const resetBtn = document.getElementById("reset-btn");

  function uid(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);
  }

  function parseRoute() {
    const hash = (location.hash || "#/weeks").replace(/^#/, "");
    const parts = hash.split("/").filter(Boolean);
    if (parts[0] === "week" && parts[1]) {
      const n = Number(parts[1]);
      if (n >= 1 && n <= 18) return { tab: "weeks", week: n };
    }
    if (parts[0] === "repairs") return { tab: "repairs" };
    if (parts[0] === "inventory") return { tab: "inventory" };
    return { tab: "weeks", week: state.selectedWeek || 1 };
  }

  function weekMeta(n) {
    return seed.weeks.find((w) => w.n === n);
  }

  function counts() {
    const taskTotal = state.tasks.length;
    const taskDoneCount = state.tasks.filter((t) => t.status === "done").length;
    const repairTotal = state.repairs.length;
    const repairDoneCount = state.repairs.filter((r) => r.status === "Done").length;
    return { taskTotal, taskDoneCount, repairTotal, repairDoneCount };
  }

  function renderProgress() {
    const c = counts();
    const pct = c.taskTotal ? Math.round((c.taskDoneCount / c.taskTotal) * 100) : 0;
    progressCard.innerHTML =
      "<strong>" +
      c.taskDoneCount +
      " / " +
      c.taskTotal +
      "</strong><span>tasks checked · " +
      c.repairDoneCount +
      "/" +
      c.repairTotal +
      " repairs done</span><div class='bar'><i style='width:" +
      pct +
      "%'></i></div>";
  }

  function optionList(values, selected) {
    return values
      .map(
        (value) =>
          "<option value='" +
          value +
          "'" +
          (value === selected ? " selected" : "") +
          ">" +
          value +
          "</option>"
      )
      .join("");
  }

  function ownerChips(active) {
    const owners = ["ALL"].concat(seed.owners);
    return (
      "<div class='filters'>" +
      owners
        .map(
          (o) =>
            "<button type='button' class='chip" +
            (active === o ? " active" : "") +
            "' data-owner='" +
            o +
            "'>" +
            (o === "ALL" ? "Everyone" : o) +
            "</button>"
        )
        .join("") +
      "</div>"
    );
  }

  function weekSelector(weekNum) {
    return (
      "<label class='week-select-wrap'>Week " +
      "<select id='week-select' aria-label='Select week'>" +
      seed.weeks
        .map((w) => {
          const label =
            "Week " +
            w.n +
            " · " +
            w.start +
            "–" +
            w.end +
            (w.blackout ? " · Blackout" : "");
          return (
            "<option value='" +
            w.n +
            "'" +
            (w.n === weekNum ? " selected" : "") +
            ">" +
            label +
            "</option>"
          );
        })
        .join("") +
      "</select></label>"
    );
  }

  function actionButtons(kind, id) {
    return (
      "<div class='row-actions'>" +
      "<button type='button' class='text-btn' data-edit='" +
      kind +
      "' data-id='" +
      id +
      "'>Edit</button>" +
      "<button type='button' class='text-btn danger' data-delete='" +
      kind +
      "' data-id='" +
      id +
      "'>Delete</button>" +
      "</div>"
    );
  }

  function taskForm(task, weekNum) {
    const isNew = !task;
    const current = task || {
      title: "",
      owner: "Both",
      category: "Packing",
      week: weekNum,
    };
    return (
      "<form class='edit-form' data-form='task' data-id='" +
      (task ? task.id : "") +
      "'>" +
      "<label>Task <input name='title' type='text' required maxlength='180' /></label>" +
      "<div class='form-grid'>" +
      "<label>Owner <select name='owner'>" +
      optionList(seed.owners, current.owner) +
      "</select></label>" +
      "<label>Category <select name='category'>" +
      optionList(seed.categories, current.category) +
      "</select></label>" +
      "<label>Week <select name='week'>" +
      seed.weeks
        .map(
          (w) =>
            "<option value='" +
            w.n +
            "'" +
            (Number(current.week) === w.n ? " selected" : "") +
            ">Week " +
            w.n +
            "</option>"
        )
        .join("") +
      "</select></label>" +
      "</div>" +
      "<div class='form-actions'>" +
      "<button type='submit' class='btn primary'>" +
      (isNew ? "Add task" : "Save task") +
      "</button>" +
      (isNew ? "" : "<button type='button' class='btn' data-cancel>Cancel</button>") +
      "</div></form>"
    );
  }

  function repairForm(repair) {
    const isNew = !repair;
    const current = repair || {
      title: "",
      owner: "GC",
      gate: "Mild Weather",
      materials: "Verify",
      notes: "",
    };
    return (
      "<form class='edit-form' data-form='repair' data-id='" +
      (repair ? repair.id : "") +
      "'>" +
      "<label>Repair <input name='title' type='text' required maxlength='180' /></label>" +
      "<div class='form-grid'>" +
      "<label>Owner <select name='owner'>" +
      optionList(seed.owners, current.owner) +
      "</select></label>" +
      "<label>Gate <select name='gate'>" +
      optionList(
        seed.gates.map((g) => g.id),
        current.gate
      ) +
      "</select></label>" +
      "<label>Materials <select name='materials'>" +
      optionList(seed.materials, current.materials) +
      "</select></label>" +
      "</div>" +
      "<label>Notes <input name='notes' type='text' maxlength='240' /></label>" +
      "<div class='form-actions'>" +
      "<button type='submit' class='btn primary'>" +
      (isNew ? "Add repair" : "Save repair") +
      "</button>" +
      (isNew ? "" : "<button type='button' class='btn' data-cancel>Cancel</button>") +
      "</div></form>"
    );
  }

  function inventoryForm(item) {
    const isNew = !item;
    const current = item || {
      item: "",
      decision: "Decide",
      timing: "",
      notes: "",
    };
    return (
      "<form class='edit-form' data-form='inventory' data-id='" +
      (item ? item.id : "") +
      "'>" +
      "<label>Item <input name='item' type='text' required maxlength='180' /></label>" +
      "<div class='form-grid'>" +
      "<label>Decision <select name='decision'>" +
      optionList(seed.decisions, current.decision) +
      "</select></label>" +
      "<label>Timing <input name='timing' type='text' maxlength='80' /></label>" +
      "</div>" +
      "<label>Notes <input name='notes' type='text' maxlength='240' /></label>" +
      "<div class='form-actions'>" +
      "<button type='submit' class='btn primary'>" +
      (isNew ? "Add item" : "Save item") +
      "</button>" +
      (isNew ? "" : "<button type='button' class='btn' data-cancel>Cancel</button>") +
      "</div></form>"
    );
  }

  function fillForm(form, record) {
    if (!form || !record) return;
    Object.keys(record).forEach((key) => {
      const field = form.elements.namedItem(key);
      if (field && "value" in field) field.value = record[key];
    });
  }

  function taskCard(task) {
    if (state.editing && state.editing.kind === "task" && state.editing.id === task.id) {
      return taskForm(task, task.week);
    }
    const done = task.status === "done";
    return (
      "<article class='task" +
      (done ? " done" : "") +
      "' data-task-id='" +
      task.id +
      "'>" +
      "<input class='check' type='checkbox' data-task='" +
      task.id +
      "'" +
      (done ? " checked" : "") +
      " />" +
      "<div><p class='title'></p><div class='tags'>" +
      "<span class='tag owner-" +
      String(task.owner).replace(/\s+/g, "-") +
      "'>" +
      task.owner +
      "</span>" +
      "<span class='tag'>" +
      task.category +
      "</span></div>" +
      actionButtons("task", task.id) +
      "</div></article>"
    );
  }

  function fillTitles(root) {
    root.querySelectorAll("[data-task-id]").forEach((card) => {
      const task = state.tasks.find((t) => t.id === card.getAttribute("data-task-id"));
      if (task) card.querySelector(".title").textContent = task.title;
    });
    root.querySelectorAll("[data-repair-id]").forEach((card) => {
      const repair = state.repairs.find((r) => r.id === card.getAttribute("data-repair-id"));
      if (!repair) return;
      card.querySelector(".title").textContent = repair.title;
      card.querySelector(".notes").textContent = repair.notes || "";
    });
    root.querySelectorAll("[data-inv]").forEach((card) => {
      const item = state.inventory.find((i) => i.id === card.getAttribute("data-inv"));
      if (!item) return;
      card.querySelector(".title").textContent = item.item;
      card.querySelector(".notes").textContent = item.notes || "";
      card.querySelector(".timing").textContent = item.timing || "";
    });
    root.querySelectorAll("form[data-form]").forEach((form) => {
      const kind = form.getAttribute("data-form");
      const id = form.getAttribute("data-id");
      if (!id) return;
      if (kind === "task") fillForm(form, state.tasks.find((t) => t.id === id));
      if (kind === "repair") fillForm(form, state.repairs.find((r) => r.id === id));
      if (kind === "inventory") fillForm(form, state.inventory.find((i) => i.id === id));
    });
  }

  function renderWeeks(weekNum) {
    state.selectedWeek = weekNum;
    saveState();
    const week = weekMeta(weekNum);
    const tasks = state.tasks.filter((t) => Number(t.week) === weekNum);
    const visible =
      state.ownerFilter === "ALL"
        ? tasks
        : tasks.filter((t) => t.owner === state.ownerFilter);
    const done = tasks.filter((t) => t.status === "done").length;

    main.innerHTML =
      "<section class='panel'>" +
      "<div class='week-toolbar'>" +
      weekSelector(weekNum) +
      "<p class='meta'>" +
      done +
      " of " +
      tasks.length +
      " done</p></div>" +
      "<div class='week-head'><div><h2>Week " +
      week.n +
      "</h2><p class='meta'>" +
      week.start +
      " – " +
      week.end +
      ", 2027 · " +
      week.theme +
      "</p></div></div>" +
      (week.blackout
        ? "<div class='banner'>Blackout March 6–14 is the only pause. Keep packing light and enjoy the time off.</div>"
        : "") +
      ownerChips(state.ownerFilter) +
      "<div class='task-list'>" +
      visible.map((t) => taskCard(t)).join("") +
      "</div>" +
      "<div class='add-block'><h3>Add a task</h3>" +
      taskForm(null, weekNum) +
      "</div>" +
      "<div class='week-nav'>" +
      (weekNum > 1
        ? "<a class='btn' href='#/week/" + (weekNum - 1) + "'>← Week " + (weekNum - 1) + "</a>"
        : "<span></span>") +
      (weekNum < 18
        ? "<a class='btn primary' href='#/week/" + (weekNum + 1) + "'>Week " + (weekNum + 1) + " →</a>"
        : "<span></span>") +
      "</div>" +
      planNotes() +
      "</section>";
    fillTitles(main);
  }

  function planNotes() {
    return (
      "<div class='plan-grid'>" +
      "<article class='plan-card'><h3>Staging hub</h3><p>Use the 12×12 spare bedroom with Keep / Sell / Donate zones. Guest room stays empty unless that room overflows.</p></article>" +
      "<article class='plan-card'><h3>Move, then list</h3><p>Move out first. Hold cosmetic repairs for an empty-house sprint with the GC, then list the Sevierville home.</p></article>" +
      "<article class='plan-card'><h3>Furniture rule of thumb</h3><p>Move bedrooms, gym, non-desk office, and tools. Donate most of the living room and the office desk. Decide dining, tables, cabinets, and shelving case by case.</p></article>" +
      "</div>"
    );
  }

  function repairCard(repair) {
    if (state.editing && state.editing.kind === "repair" && state.editing.id === repair.id) {
      return repairForm(repair);
    }
    const done = repair.status === "Done";
    return (
      "<article class='repair" +
      (done ? " done" : "") +
      "' data-repair-id='" +
      repair.id +
      "'>" +
      "<input class='check' type='checkbox' data-repair='" +
      repair.id +
      "'" +
      (done ? " checked" : "") +
      " />" +
      "<div><p class='title'></p><p class='notes'></p><div class='tags'><span class='tag owner-" +
      String(repair.owner).replace(/\s+/g, "-") +
      "'>" +
      repair.owner +
      "</span><span class='tag'>" +
      repair.materials +
      "</span><span class='tag'>" +
      (done ? "Done" : "Open") +
      "</span></div>" +
      actionButtons("repair", repair.id) +
      "</div></article>"
    );
  }

  function renderRepairs() {
    const gates =
      state.repairGateFilter === "ALL"
        ? seed.gates
        : seed.gates.filter((g) => g.id === state.repairGateFilter);
    const chips = ["ALL"]
      .concat(seed.gates.map((g) => g.id))
      .map((g) => {
        const label = g === "ALL" ? "All gates" : seed.gates.find((x) => x.id === g).label;
        return (
          "<button type='button' class='chip" +
          (state.repairGateFilter === g ? " active" : "") +
          "' data-gate='" +
          g +
          "'>" +
          label +
          "</button>"
        );
      })
      .join("");

    const groups = gates
      .map((gate) => {
        const items = state.repairs.filter((r) => r.gate === gate.id);
        return (
          "<div class='gate'><h3>" +
          gate.label +
          "</h3><p class='meta'>" +
          gate.blurb +
          "</p></div><div class='repair-list'>" +
          items.map((r) => repairCard(r)).join("") +
          "</div>"
        );
      })
      .join("");

    main.innerHTML =
      "<section class='panel'><div class='week-head'><div><h2>Repairs &amp; GC Gate</h2><p class='meta'>Tree crew before spring. Mild-weather GC work before close. Cosmetic sprint after the house is empty, before listing.</p></div></div>" +
      "<div class='filters'>" +
      chips +
      "</div>" +
      groups +
      "<div class='add-block'><h3>Add a repair</h3>" +
      repairForm(null) +
      "</div>" +
      "<div class='punch'><h3>Repair add-on log</h3><p class='meta'>Punch-list items that show up after Week 1.</p><textarea id='punch-list' placeholder='Add notes for the GC…'></textarea></div>" +
      "</section>";
    fillTitles(main);
    const punch = document.getElementById("punch-list");
    punch.value = state.punchList || "";
  }

  function inventoryCard(item) {
    if (state.editing && state.editing.kind === "inventory" && state.editing.id === item.id) {
      return inventoryForm(item);
    }
    const decision = item.decision;
    return (
      "<article class='inv" +
      (decision === "Decide" ? " decide" : "") +
      "' data-inv='" +
      item.id +
      "'><div class='inv-row'><div><p class='title'></p><p class='meta timing'></p></div><label>Decision <select data-item='" +
      item.id +
      "'>" +
      optionList(seed.decisions, decision) +
      "</select></label></div><p class='notes'></p>" +
      actionButtons("inventory", item.id) +
      "</article>"
    );
  }

  function renderInventory() {
    const decisions = ["ALL"].concat(seed.decisions);
    const chips = decisions
      .map(
        (d) =>
          "<button type='button' class='chip" +
          (state.inventoryFilter === d ? " active" : "") +
          "' data-decision='" +
          d +
          "'>" +
          (d === "ALL" ? "All items" : d) +
          "</button>"
      )
      .join("");
    const rows = state.inventory.filter((item) => {
      return state.inventoryFilter === "ALL" || item.decision === state.inventoryFilter;
    });

    main.innerHTML =
      "<section class='panel'><div class='week-head'><div><h2>Furniture &amp; Shed Inventory</h2><p class='meta'>Move bedrooms, gym, non-desk office, and tools. Donate living room majority and the office desk. Outdoor shed work on mild dry days in Feb–Mar. Keep the zero-turn until near closing.</p></div></div>" +
      "<div class='filters'>" +
      chips +
      "</div><div class='inv-list'>" +
      rows.map((item) => inventoryCard(item)).join("") +
      "</div>" +
      "<div class='add-block'><h3>Add an item</h3>" +
      inventoryForm(null) +
      "</div></section>";
    fillTitles(main);
  }

  function render() {
    const route = parseRoute();
    if (route.week) state.selectedWeek = route.week;
    document.querySelectorAll(".tabs a").forEach((a) => {
      a.classList.toggle("active", a.getAttribute("data-tab") === route.tab);
    });
    renderProgress();
    if (route.tab === "repairs") renderRepairs();
    else if (route.tab === "inventory") renderInventory();
    else renderWeeks(state.selectedWeek || 1);
  }

  function readForm(form) {
    const data = {};
    Array.from(form.elements).forEach((field) => {
      if (field.name) data[field.name] = field.value.trim();
    });
    return data;
  }

  main.addEventListener("submit", (event) => {
    const form = event.target.closest("form[data-form]");
    if (!form) return;
    event.preventDefault();
    const kind = form.getAttribute("data-form");
    const id = form.getAttribute("data-id");
    const data = readForm(form);

    if (kind === "task") {
      if (!data.title) return;
      if (id) {
        state.tasks = state.tasks.map((task) =>
          task.id === id
            ? {
                ...task,
                title: data.title,
                owner: data.owner,
                category: data.category,
                week: Number(data.week),
              }
            : task
        );
      } else {
        state.tasks.push({
          id: uid("task"),
          title: data.title,
          owner: data.owner,
          category: data.category,
          week: Number(data.week),
          status: "todo",
        });
      }
    }

    if (kind === "repair") {
      if (!data.title) return;
      if (id) {
        state.repairs = state.repairs.map((repair) =>
          repair.id === id
            ? {
                ...repair,
                title: data.title,
                owner: data.owner,
                gate: data.gate,
                materials: data.materials,
                notes: data.notes,
              }
            : repair
        );
      } else {
        state.repairs.push({
          id: uid("repair"),
          title: data.title,
          owner: data.owner,
          gate: data.gate,
          materials: data.materials,
          notes: data.notes,
          status: "Open",
        });
      }
    }

    if (kind === "inventory") {
      if (!data.item) return;
      if (id) {
        state.inventory = state.inventory.map((item) =>
          item.id === id
            ? {
                ...item,
                item: data.item,
                decision: data.decision,
                timing: data.timing,
                notes: data.notes,
              }
            : item
        );
      } else {
        state.inventory.push({
          id: uid("item"),
          item: data.item,
          decision: data.decision,
          timing: data.timing,
          notes: data.notes,
        });
      }
    }

    state.editing = null;
    saveState();
    render();
  });

  main.addEventListener("change", (event) => {
    const t = event.target;
    if (t.id === "week-select") {
      location.hash = "#/week/" + t.value;
      return;
    }
    if (t.matches("[data-task]")) {
      const id = t.getAttribute("data-task");
      state.tasks = state.tasks.map((task) =>
        task.id === id ? { ...task, status: t.checked ? "done" : "todo" } : task
      );
      saveState();
      render();
    }
    if (t.matches("[data-repair]")) {
      const id = t.getAttribute("data-repair");
      state.repairs = state.repairs.map((repair) =>
        repair.id === id ? { ...repair, status: t.checked ? "Done" : "Open" } : repair
      );
      saveState();
      render();
    }
    if (t.matches("[data-item]")) {
      const id = t.getAttribute("data-item");
      state.inventory = state.inventory.map((item) =>
        item.id === id ? { ...item, decision: t.value } : item
      );
      saveState();
      render();
    }
    if (t.id === "punch-list") {
      state.punchList = t.value;
      saveState();
    }
  });

  main.addEventListener("input", (event) => {
    if (event.target.id === "punch-list") {
      state.punchList = event.target.value;
      saveState();
    }
  });

  main.addEventListener("click", (event) => {
    const owner = event.target.closest("[data-owner]");
    if (owner) {
      state.ownerFilter = owner.getAttribute("data-owner");
      saveState();
      render();
      return;
    }
    const gate = event.target.closest("[data-gate]");
    if (gate) {
      state.repairGateFilter = gate.getAttribute("data-gate");
      saveState();
      render();
      return;
    }
    const decision = event.target.closest("[data-decision]");
    if (decision) {
      state.inventoryFilter = decision.getAttribute("data-decision");
      saveState();
      render();
      return;
    }
    const edit = event.target.closest("[data-edit]");
    if (edit) {
      state.editing = {
        kind: edit.getAttribute("data-edit"),
        id: edit.getAttribute("data-id"),
      };
      render();
      return;
    }
    const del = event.target.closest("[data-delete]");
    if (del) {
      const kind = del.getAttribute("data-delete");
      const id = del.getAttribute("data-id");
      if (!confirm("Delete this item?")) return;
      if (kind === "task") state.tasks = state.tasks.filter((task) => task.id !== id);
      if (kind === "repair") state.repairs = state.repairs.filter((repair) => repair.id !== id);
      if (kind === "inventory") {
        state.inventory = state.inventory.filter((item) => item.id !== id);
      }
      state.editing = null;
      saveState();
      render();
      return;
    }
    if (event.target.closest("[data-cancel]")) {
      state.editing = null;
      render();
    }
  });

  resetBtn.addEventListener("click", () => {
    if (!confirm("Reset check-offs, edits, and added items to the original plan?")) return;
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_KEY);
    state = defaultState();
    location.hash = "#/week/1";
    render();
  });

  window.addEventListener("hashchange", render);

  if (!location.hash) {
    location.hash = "#/week/" + (state.selectedWeek || 1);
  } else {
    render();
  }
})();
