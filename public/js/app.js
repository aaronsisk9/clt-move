(function () {
  const UI_KEY = "clt-move-ui-v1";

  function currentWeekNumber() {
    const today = new Date();
    const start = new Date("2027-01-04T00:00:00");
    const end = new Date("2027-05-07T23:59:59");
    if (today < start) return 1;
    if (today > end) return 18;
    const diff = Math.floor((today - start) / 86400000);
    return Math.min(18, Math.max(1, Math.floor(diff / 7) + 1));
  }

  function loadUi() {
    try {
      return JSON.parse(localStorage.getItem(UI_KEY) || "{}");
    } catch (err) {
      return {};
    }
  }

  function saveUi() {
    localStorage.setItem(
      UI_KEY,
      JSON.stringify({
        selectedWeek: state.selectedWeek,
        ownerFilter: state.ownerFilter,
        repairGateFilter: state.repairGateFilter,
        inventoryFilter: state.inventoryFilter,
      }),
    );
  }

  const ui = loadUi();
  let seed = {
    weeks: [],
    gates: [],
    owners: [],
    categories: [],
    materials: [],
    decisions: [],
    places: [],
  };
  let state = {
    selectedWeek: ui.selectedWeek || currentWeekNumber(),
    ownerFilter: ui.ownerFilter || "ALL",
    repairGateFilter: ui.repairGateFilter || "ALL",
    inventoryFilter: ui.inventoryFilter || "ALL",
    punchList: "",
    editing: null,
    tasks: [],
    repairs: [],
    inventory: [],
    deps: [],
    focusTask: null,
    lastChange: null,
    viewer: null,
  };
  let jumping = false;
  let punchTimer = null;
  let pollTimer = null;
  let writing = false;

  const main = document.getElementById("main");
  const progressCard = document.getElementById("progress-card");
  const resetBtn = document.getElementById("reset-btn");
  const shareNote = document.getElementById("share-note");

  async function api(path, options) {
    const res = await fetch(path, {
      headers: { "content-type": "application/json" },
      cache: "no-store",
      ...options,
    });
    if (!res.ok) throw new Error("Request failed");
    return res.json();
  }

  async function refresh(keepEditing) {
    const data = await api("/api/state");
    seed = data.catalog;
    if (state.ownerFilter === "GC") state.ownerFilter = "Dave H.";
    if (state.ownerFilter !== "ALL" && !seed.owners.includes(state.ownerFilter)) {
      state.ownerFilter = "ALL";
    }
    if (state.inventoryFilter !== "ALL" && !seed.decisions.includes(state.inventoryFilter)) {
      state.inventoryFilter = "ALL";
    }
    if (
      state.repairGateFilter !== "ALL" &&
      !seed.gates.some((gate) => gate.id === state.repairGateFilter)
    ) {
      state.repairGateFilter = "ALL";
    }
    state.tasks = data.tasks;
    state.repairs = data.repairs;
    state.inventory = data.inventory;
    state.deps = data.deps || [];
    state.punchList = data.punchList || "";
    state.lastChange = data.lastChange;
    state.viewer = data.viewer;
    if (!keepEditing) state.editing = null;
    renderShareNote();
  }

  function renderShareNote() {
    if (!shareNote) return;
    const last = state.lastChange?.name
      ? " Last change by " + state.lastChange.name + "."
      : "";
    const viewer = state.viewer?.name ? " Signed in as " + state.viewer.name + "." : "";
    const simulated = state.viewer?.simulated
      ? " Local preview uses a simulated viewer."
      : "";
    shareNote.textContent =
      "Shared plan for everyone who can open this app." + last + viewer + simulated;
  }

  function parseRoute() {
    const hash = (location.hash || "#/weeks").replace(/^#/, "");
    const parts = hash.split("/").filter(Boolean);
    if (parts[0] === "week" && parts[1]) {
      const n = Number(parts[1]);
      if (n >= 1 && n <= 18) return { tab: "weeks", week: n };
    }
    if (parts[0] === "tasks") return { tab: "tasks" };
    if (parts[0] === "repairs") return { tab: "repairs" };
    if (parts[0] === "shed") return { tab: "shed" };
    if (parts[0] === "furniture" || parts[0] === "inventory") return { tab: "furniture" };
    return { tab: "weeks", week: state.selectedWeek || 1 };
  }

  function weekMeta(n) {
    return seed.weeks.find((w) => w.n === n);
  }

  function counts() {
    return {
      taskTotal: state.tasks.length,
      taskDoneCount: state.tasks.filter((t) => t.status === "done").length,
      repairTotal: state.repairs.length,
      repairDoneCount: state.repairs.filter((r) => r.status === "Done").length,
    };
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

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function optionList(values, selected) {
    return values
      .map(
        (value) =>
          "<option value='" +
          escapeHtml(value) +
          "'" +
          (String(value) === String(selected) ? " selected" : "") +
          ">" +
          escapeHtml(value) +
          "</option>",
      )
      .join("");
  }

  function placeOptions(selected) {
    const places = seed.places.length ? seed.places : ["furniture", "shed"];
    return places
      .map((value) => {
        const label = value === "shed" ? "Shed" : "Furniture";
        return (
          "<option value='" +
          escapeHtml(value) +
          "'" +
          (String(value) === String(selected) ? " selected" : "") +
          ">" +
          escapeHtml(label) +
          "</option>"
        );
      })
      .join("");
  }

  function ownerClass(owner) {
    return String(owner || "")
      .replace(/[^A-Za-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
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
            escapeHtml(o) +
            "'>" +
            (o === "ALL" ? "Everyone" : escapeHtml(o)) +
            "</button>",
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
            "Week " + w.n + " · " + w.start + "–" + w.end + (w.blackout ? " · Blackout" : "");
          return (
            "<option value='" +
            escapeHtml(w.n) +
            "'" +
            (w.n === weekNum ? " selected" : "") +
            ">" +
            escapeHtml(label) +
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
      escapeHtml(kind) +
      "' data-id='" +
      escapeHtml(id) +
      "'>Edit</button>" +
      "<button type='button' class='text-btn danger' data-delete='" +
      escapeHtml(kind) +
      "' data-id='" +
      escapeHtml(id) +
      "'>Delete</button>" +
      "</div>"
    );
  }

  function dependsOnIds(taskId) {
    return state.deps.filter((dep) => dep.taskId === taskId).map((dep) => dep.dependsOn);
  }

  function neededByIds(taskId) {
    return state.deps.filter((dep) => dep.dependsOn === taskId).map((dep) => dep.taskId);
  }

  function hasDependency(taskId) {
    return dependsOnIds(taskId).length > 0 || neededByIds(taskId).length > 0;
  }

  function depPicker(taskId) {
    const selected = new Set(taskId ? dependsOnIds(taskId) : []);
    return (
      "<fieldset class='dep-picker'><legend>Depends on</legend>" +
      "<p class='meta'>Check the tasks that must happen first. Uncheck to remove a link.</p>" +
      seed.weeks
        .map((week) => {
          const tasks = state.tasks.filter(
            (task) => Number(task.week) === week.n && task.id !== taskId,
          );
          if (!tasks.length) return "";
          return (
            "<details" +
            (tasks.some((task) => selected.has(task.id)) ? " open" : "") +
            "><summary>Week " +
            escapeHtml(week.n) +
            "</summary>" +
            tasks
              .map(
                (task) =>
                  "<label class='dep-choice'><input type='checkbox' name='dependsOn' value='" +
                  escapeHtml(task.id) +
                  "'" +
                  (selected.has(task.id) ? " checked" : "") +
                  " /><span class='dep-choice-title'></span></label>",
              )
              .join("") +
            "</details>"
          );
        })
        .join("") +
      "</fieldset>"
    );
  }

  function depLinks(taskId) {
    const dependsOn = dependsOnIds(taskId);
    const neededBy = neededByIds(taskId);
    if (!dependsOn.length && !neededBy.length) return "";
    const line = (label, ids) =>
      ids.length
        ? "<p class='dep-line'><span>" +
          label +
          "</span> " +
          ids
            .map(
              (id) =>
                "<button type='button' class='dep-link' data-jump-task='" +
                escapeHtml(id) +
                "'></button>",
            )
            .join("<span class='dep-sep'>, </span>") +
          "</p>"
        : "";
    return "<div class='deps'>" + line("Depends on", dependsOn) + line("Needed by", neededBy) + "</div>";
  }

  function readDependsOn(form) {
    return Array.from(form.querySelectorAll("input[name='dependsOn']:checked")).map(
      (field) => field.value,
    );
  }

  function taskForm(task, weekNum) {
    const isNew = !task;
    const current = task || { title: "", owner: "Both", category: "Packing", week: weekNum };
    return (
      "<form class='edit-form' data-form='task' data-id='" +
      escapeHtml(task ? task.id : "") +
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
            escapeHtml(w.n) +
            "'" +
            (Number(current.week) === w.n ? " selected" : "") +
            ">Week " +
            escapeHtml(w.n) +
            "</option>",
        )
        .join("") +
      "</select></label>" +
      "</div>" +
      depPicker(task ? task.id : "") +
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
      owner: "Dave H.",
      gate: "Mild Weather",
      materials: "Verify",
      notes: "",
    };
    return (
      "<form class='edit-form' data-form='repair' data-id='" +
      escapeHtml(repair ? repair.id : "") +
      "'>" +
      "<label>Repair <input name='title' type='text' required maxlength='180' /></label>" +
      "<div class='form-grid'>" +
      "<label>Owner <select name='owner'>" +
      optionList(seed.owners, current.owner) +
      "</select></label>" +
      "<label>Gate <select name='gate'>" +
      optionList(
        seed.gates.map((g) => g.id),
        current.gate,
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

  function inventoryForm(item, place) {
    const isNew = !item;
    const current = item || {
      item: "",
      decision: "Pending",
      timing: "",
      notes: "",
      place: place || "furniture",
    };
    return (
      "<form class='edit-form' data-form='inventory' data-id='" +
      escapeHtml(item ? item.id : "") +
      "'>" +
      "<label>Item <input name='item' type='text' required maxlength='180' /></label>" +
      "<div class='form-grid'>" +
      "<label>Decision <select name='decision'>" +
      optionList(seed.decisions, current.decision) +
      "</select></label>" +
      "<label>List <select name='place'>" +
      placeOptions(current.place || place || "furniture") +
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
    const linked = hasDependency(task.id);
    return (
      "<article class='task" +
      (done ? " done" : "") +
      (linked ? " has-dep" : "") +
      (state.focusTask === task.id ? " focus" : "") +
      "' data-task-id='" +
      escapeHtml(task.id) +
      "'>" +
      "<input class='check' type='checkbox' data-task='" +
      escapeHtml(task.id) +
      "'" +
      (done ? " checked" : "") +
      " />" +
      "<div><p class='title'></p><div class='tags'>" +
      "<span class='tag owner owner-" +
      ownerClass(task.owner) +
      "'></span>" +
      "<span class='tag category'></span>" +
      (linked ? "<span class='tag dep-tag'>Has dependency</span>" : "") +
      "</div>" +
      depLinks(task.id) +
      actionButtons("task", task.id) +
      "</div></article>"
    );
  }

  function fillTitles(root) {
    root.querySelectorAll("[data-task-id]").forEach((card) => {
      const task = state.tasks.find((t) => t.id === card.getAttribute("data-task-id"));
      if (!task) return;
      card.querySelector(".title").textContent = task.title;
      card.querySelector(".owner").textContent = task.owner;
      card.querySelector(".category").textContent = task.category;
    });
    root.querySelectorAll("[data-jump-task]").forEach((button) => {
      const linked = state.tasks.find((task) => task.id === button.getAttribute("data-jump-task"));
      button.textContent = linked
        ? "Week " + linked.week + " · " + linked.title
        : "Missing task";
    });
    root.querySelectorAll(".dep-choice").forEach((label) => {
      const box = label.querySelector("input");
      const linked = state.tasks.find((task) => task.id === box.value);
      label.querySelector(".dep-choice-title").textContent = linked
        ? linked.title + " · " + linked.owner
        : box.value;
    });
    root.querySelectorAll("[data-repair-id]").forEach((card) => {
      const repair = state.repairs.find((r) => r.id === card.getAttribute("data-repair-id"));
      if (!repair) return;
      card.querySelector(".title").textContent = repair.title;
      card.querySelector(".notes").textContent = repair.notes || "";
      card.querySelector(".owner").textContent = repair.owner;
      card.querySelector(".materials").textContent = repair.materials;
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
    saveUi();
    const week = weekMeta(weekNum);
    if (!week) return;
    const tasks = state.tasks.filter((t) => Number(t.week) === weekNum);
    const visible =
      state.ownerFilter === "ALL" ? tasks : tasks.filter((t) => t.owner === state.ownerFilter);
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
      escapeHtml(week.theme) +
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
    focusTaskCard();
  }

  function renderAllTasks() {
    const visible =
      state.ownerFilter === "ALL"
        ? state.tasks
        : state.tasks.filter((task) => task.owner === state.ownerFilter);
    const done = state.tasks.filter((task) => task.status === "done").length;
    const groups = seed.weeks
      .map((week) => {
        const tasks = visible.filter((task) => Number(task.week) === week.n);
        if (!tasks.length) return "";
        return (
          "<div class='week-group'><h3>Week " +
          week.n +
          " · " +
          escapeHtml(week.start) +
          " – " +
          escapeHtml(week.end) +
          "</h3><div class='task-list'>" +
          tasks.map((task) => taskCard(task)).join("") +
          "</div></div>"
        );
      })
      .join("");

    main.innerHTML =
      "<section class='panel'>" +
      "<div class='week-head'><div><h2>All tasks</h2><p class='meta'>" +
      done +
      " of " +
      state.tasks.length +
      " done. This list is for managing every task. Week by Week stays the default view.</p></div></div>" +
      ownerChips(state.ownerFilter) +
      groups +
      "<div class='add-block'><h3>Add a task</h3>" +
      taskForm(null, state.selectedWeek || 1) +
      "</div></section>";
    fillTitles(main);
    focusTaskCard();
  }

  function focusTaskCard() {
    if (!state.focusTask) return;
    const card = main.querySelector("[data-task-id='" + CSS.escape(state.focusTask) + "']");
    if (!card) return;
    card.classList.add("focus");
    card.setAttribute("tabindex", "-1");
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  function jumpToTask(id) {
    const task = state.tasks.find((item) => item.id === id);
    if (!task) return;
    state.focusTask = id;
    const route = parseRoute();
    if (route.tab === "tasks") {
      render();
      return;
    }
    const next = "#/week/" + task.week;
    if (location.hash === next) {
      render();
      return;
    }
    jumping = true;
    location.hash = next;
  }

  function planNotes() {
    return (
      "<div class='plan-grid'>" +
      "<article class='plan-card'><h3>Staging hub</h3><p>Use the 12×12 spare bedroom with Keep / Sell / Donate zones. Guest room stays empty unless that room overflows.</p></article>" +
      "<article class='plan-card'><h3>Move, then list</h3><p>Move out first. Hold cosmetic repairs for an empty-house sprint with Dave H., then list the Sevierville home.</p></article>" +
      "<article class='plan-card'><h3>Furniture rule of thumb</h3><p>Move bedrooms, gym, and non-desk office pieces. Donate most of the living room and the office desk. Dining is Move vs Sell. Tables, cabinets, and shelving each have separate move, sell, and donate lines. Shed tools and the mower are on the Shed tab.</p></article>" +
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
      escapeHtml(repair.id) +
      "'>" +
      "<input class='check' type='checkbox' data-repair='" +
      escapeHtml(repair.id) +
      "'" +
      (done ? " checked" : "") +
      " />" +
      "<div><p class='title'></p><p class='notes'></p><div class='tags'><span class='tag owner owner-" +
      ownerClass(repair.owner) +
      "'></span><span class='tag materials'></span><span class='tag'>" +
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
          escapeHtml(g) +
          "'>" +
          escapeHtml(label) +
          "</button>"
        );
      })
      .join("");

    const groups = gates
      .map((gate) => {
        const items = state.repairs.filter((r) => r.gate === gate.id);
        return (
          "<div class='gate'><h3>" +
          escapeHtml(gate.label) +
          "</h3><p class='meta'>" +
          escapeHtml(gate.blurb) +
          "</p></div><div class='repair-list'>" +
          items.map((r) => repairCard(r)).join("") +
          "</div>"
        );
      })
      .join("");

    main.innerHTML =
      "<section class='panel'><div class='week-head'><div><h2>Repairs</h2><p class='meta'>Mild-weather Dave H. work before close. Cosmetic sprint after the house is empty, before listing.</p></div></div>" +
      "<div class='filters'>" +
      chips +
      "</div>" +
      groups +
      "<div class='add-block'><h3>Add a repair</h3>" +
      repairForm(null) +
      "</div>" +
      "<div class='punch'><h3>Repair add-on log</h3><p class='meta'>Punch-list items that show up after Week 1.</p><textarea id='punch-list' maxlength='4000' placeholder='Add notes for Dave H.…'></textarea></div>" +
      "</section>";
    fillTitles(main);
    const punch = document.getElementById("punch-list");
    punch.value = state.punchList || "";
  }

  function inventoryCard(item) {
    if (state.editing && state.editing.kind === "inventory" && state.editing.id === item.id) {
      return inventoryForm(item, item.place);
    }
    const decision = item.decision;
    return (
      "<article class='inv" +
      (decision === "Pending" ? " pending" : "") +
      "' data-inv='" +
      escapeHtml(item.id) +
      "'><div class='inv-row'><div><p class='title'></p><p class='meta timing'></p></div><label>Decision <select data-item='" +
      escapeHtml(item.id) +
      "'>" +
      optionList(seed.decisions, decision) +
      "</select></label></div><p class='notes'></p>" +
      actionButtons("inventory", item.id) +
      "</article>"
    );
  }

  function renderInventory(place) {
    const decisions = ["ALL"].concat(seed.decisions);
    const chips = decisions
      .map(
        (d) =>
          "<button type='button' class='chip" +
          (state.inventoryFilter === d ? " active" : "") +
          "' data-decision='" +
          escapeHtml(d) +
          "'>" +
          (d === "ALL" ? "All items" : escapeHtml(d)) +
          "</button>",
      )
      .join("");
    const rows = state.inventory.filter((item) => {
      const itemPlace = item.place || "furniture";
      return itemPlace === place && (state.inventoryFilter === "ALL" || item.decision === state.inventoryFilter);
    });
    const heading = place === "shed" ? "Shed" : "Furniture";
    const blurb =
      place === "shed"
        ? "Keep, sell, and donate shed items on separate lines, plus tools and the zero-turn mower. Sort on mild dry days in Feb–Mar. Keep the zero-turn until near closing."
        : "Choose Move, Sell, or Donate. Leave Pending until a choice is made. Donate living room majority and the office desk. Dining is still Move vs Sell. Tables, cabinets, and shelving each have separate move, sell, and donate lines.";

    main.innerHTML =
      "<section class='panel'><div class='week-head'><div><h2>" +
      heading +
      "</h2><p class='meta'>" +
      blurb +
      "</p></div></div>" +
      "<div class='filters'>" +
      chips +
      "</div><div class='inv-list'>" +
      rows.map((item) => inventoryCard(item)).join("") +
      "</div>" +
      "<div class='add-block'><h3>Add an item</h3>" +
      inventoryForm(null, place) +
      "</div></section>";
    fillTitles(main);
  }

  function render() {
    if (!seed.weeks.length) return;
    const route = parseRoute();
    if (route.week) state.selectedWeek = route.week;
    document.querySelectorAll(".tabs a").forEach((a) => {
      a.classList.toggle("active", a.getAttribute("data-tab") === route.tab);
    });
    renderProgress();
    if (route.tab === "repairs") renderRepairs();
    else if (route.tab === "furniture" || route.tab === "shed") renderInventory(route.tab);
    else if (route.tab === "tasks") renderAllTasks();
    else renderWeeks(state.selectedWeek || 1);
  }

  function readForm(form) {
    const data = {};
    Array.from(form.elements).forEach((field) => {
      if (field.name && field.type !== "checkbox") data[field.name] = field.value.trim();
    });
    return data;
  }

  function userIsBusy() {
    if (state.editing || writing) return true;
    const active = document.activeElement;
    if (
      active &&
      main.contains(active) &&
      (active.tagName === "INPUT" || active.tagName === "TEXTAREA" || active.tagName === "SELECT")
    ) {
      return true;
    }
    if (main.querySelector("input[name='dependsOn']:checked, .dep-picker details[open]")) {
      return true;
    }
    return Array.from(main.querySelectorAll("form.edit-form input, form.edit-form textarea")).some(
      (field) => field.type !== "checkbox" && String(field.value || "").trim() !== "",
    );
  }

  async function afterWrite() {
    writing = true;
    try {
      await refresh(false);
      render();
    } finally {
      writing = false;
    }
  }

  main.addEventListener("submit", async (event) => {
    const form = event.target.closest("form[data-form]");
    if (!form) return;
    event.preventDefault();
    writing = true;
    try {
      const kind = form.getAttribute("data-form");
      const id = form.getAttribute("data-id");
      const data = readForm(form);

      if (kind === "task") {
        if (!data.title) return;
        if (id) {
          await api("/api/tasks/" + id, {
            method: "PATCH",
            body: JSON.stringify({
              title: data.title,
              owner: data.owner,
              category: data.category,
              week: Number(data.week),
              dependsOn: readDependsOn(form),
            }),
          });
        } else {
          await api("/api/tasks", {
            method: "POST",
            body: JSON.stringify({
              title: data.title,
              owner: data.owner,
              category: data.category,
              week: Number(data.week),
              dependsOn: readDependsOn(form),
            }),
          });
        }
      }

      if (kind === "repair") {
        if (!data.title) return;
        if (id) {
          await api("/api/repairs/" + id, {
            method: "PATCH",
            body: JSON.stringify(data),
          });
        } else {
          await api("/api/repairs", { method: "POST", body: JSON.stringify(data) });
        }
      }

      if (kind === "inventory") {
        if (!data.item) return;
        if (id) {
          await api("/api/inventory/" + id, {
            method: "PATCH",
            body: JSON.stringify(data),
          });
        } else {
          await api("/api/inventory", { method: "POST", body: JSON.stringify(data) });
        }
      }

      await afterWrite();
    } finally {
      writing = false;
    }
  });

  main.addEventListener("change", async (event) => {
    const t = event.target;
    if (t.id === "week-select") {
      location.hash = "#/week/" + t.value;
      return;
    }
    if (t.matches("[data-task]")) {
      writing = true;
      try {
        await api("/api/tasks/" + t.getAttribute("data-task"), {
          method: "PATCH",
          body: JSON.stringify({ status: t.checked ? "done" : "todo" }),
        });
        await afterWrite();
      } finally {
        writing = false;
      }
    }
    if (t.matches("[data-repair]")) {
      writing = true;
      try {
        await api("/api/repairs/" + t.getAttribute("data-repair"), {
          method: "PATCH",
          body: JSON.stringify({ status: t.checked ? "Done" : "Open" }),
        });
        await afterWrite();
      } finally {
        writing = false;
      }
    }
    if (t.matches("[data-item]")) {
      writing = true;
      try {
        await api("/api/inventory/" + t.getAttribute("data-item"), {
          method: "PATCH",
          body: JSON.stringify({ decision: t.value }),
        });
        await afterWrite();
      } finally {
        writing = false;
      }
    }
  });

  main.addEventListener("input", (event) => {
    if (event.target.id !== "punch-list") return;
    state.punchList = event.target.value;
    clearTimeout(punchTimer);
    punchTimer = setTimeout(() => {
      api("/api/punch", {
        method: "PUT",
        body: JSON.stringify({ punchList: state.punchList }),
      }).catch(() => undefined);
    }, 400);
  });

  main.addEventListener("click", async (event) => {
    const jump = event.target.closest("[data-jump-task]");
    if (jump) {
      jumpToTask(jump.getAttribute("data-jump-task"));
      return;
    }
    const owner = event.target.closest("[data-owner]");
    if (owner) {
      state.ownerFilter = owner.getAttribute("data-owner");
      saveUi();
      render();
      return;
    }
    const gate = event.target.closest("[data-gate]");
    if (gate) {
      state.repairGateFilter = gate.getAttribute("data-gate");
      saveUi();
      render();
      return;
    }
    const decision = event.target.closest("[data-decision]");
    if (decision) {
      state.inventoryFilter = decision.getAttribute("data-decision");
      saveUi();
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
      writing = true;
      const path =
        kind === "task" ? "/api/tasks/" : kind === "repair" ? "/api/repairs/" : "/api/inventory/";
      try {
        await api(path + id, { method: "DELETE" });
        await afterWrite();
      } finally {
        writing = false;
      }
      return;
    }
    if (event.target.closest("[data-cancel]")) {
      state.editing = null;
      render();
    }
  });

  resetBtn.addEventListener("click", async () => {
    if (!confirm("Reset check-offs, edits, and added items to the original plan?")) return;
    writing = true;
    try {
      await api("/api/reset", { method: "POST", body: "{}" });
      location.hash = "#/week/1";
      await afterWrite();
    } finally {
      writing = false;
    }
  });

  window.addEventListener("hashchange", () => {
    if (!jumping) state.focusTask = null;
    jumping = false;
    render();
  });

  async function boot() {
    try {
      await refresh(false);
      if (!location.hash) location.hash = "#/week/" + (state.selectedWeek || 1);
      else render();
      pollTimer = setInterval(async () => {
        if (userIsBusy()) return;
        try {
          await refresh(true);
          if (!userIsBusy()) render();
        } catch (err) {
          /* keep the last good view */
        }
      }, 4000);
    } catch (err) {
      main.innerHTML = "<p class='banner'>Could not load the shared plan. Refresh to try again.</p>";
    }
  }

  boot();
})();
