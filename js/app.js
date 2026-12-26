(function () {
  const STORAGE_KEY = "clt-move-tracker-v1";
  const seed = window.MOVE_SEED;

  const defaultState = () => ({
    simpleMode: false,
    selectedWeek: currentWeekNumber(),
    ownerFilter: "ALL",
    repairGateFilter: "ALL",
    inventoryFilter: "ALL",
    punchList: "",
    tasks: Object.fromEntries(seed.tasks.map((t) => [t.id, t.status])),
    repairs: Object.fromEntries(seed.repairs.map((r) => [r.id, r.status])),
    inventory: Object.fromEntries(seed.inventory.map((i) => [i.id, i.decision])),
  });

  function currentWeekNumber() {
    const today = new Date();
    const start = new Date("2027-01-04T00:00:00");
    const end = new Date("2027-05-07T23:59:59");
    if (today < start) return 1;
    if (today > end) return 18;
    const diff = Math.floor((today - start) / 86400000);
    return Math.min(18, Math.max(1, Math.floor(diff / 7) + 1));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const saved = JSON.parse(raw);
      const base = defaultState();
      return {
        ...base,
        ...saved,
        tasks: { ...base.tasks, ...(saved.tasks || {}) },
        repairs: { ...base.repairs, ...(saved.repairs || {}) },
        inventory: { ...base.inventory, ...(saved.inventory || {}) },
      };
    } catch (err) {
      return defaultState();
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  let state = loadState();

  const main = document.getElementById("main");
  const progressCard = document.getElementById("progress-card");
  const simpleToggle = document.getElementById("simple-toggle");
  const resetBtn = document.getElementById("reset-btn");

  function parseRoute() {
    const hash = (location.hash || "#/weeks").replace(/^#/, "");
    const parts = hash.split("/").filter(Boolean);
    if (parts[0] === "week" && parts[1]) {
      const n = Number(parts[1]);
      if (n >= 1 && n <= 18) return { tab: "weeks", week: n };
    }
    if (parts[0] === "repairs") return { tab: "repairs" };
    if (parts[0] === "inventory") return { tab: "inventory" };
    if (parts[0] === "simple") return { tab: "simple" };
    return { tab: "weeks", week: state.selectedWeek || 1 };
  }

  function weekMeta(n) {
    return seed.weeks.find((w) => w.n === n);
  }

  function taskDone(id) {
    return state.tasks[id] === "done";
  }

  function repairDone(id) {
    return state.repairs[id] === "Done";
  }

  function counts() {
    const taskTotal = seed.tasks.length;
    const taskDoneCount = seed.tasks.filter((t) => taskDone(t.id)).length;
    const repairTotal = seed.repairs.length;
    const repairDoneCount = seed.repairs.filter((r) => repairDone(r.id)).length;
    return { taskTotal, taskDoneCount, repairTotal, repairDoneCount };
  }

  function renderProgress() {
    const c = counts();
    const pct = Math.round((c.taskDoneCount / c.taskTotal) * 100);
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

  function setSimple(on) {
    state.simpleMode = on;
    document.body.classList.toggle("simple", on);
    simpleToggle.setAttribute("aria-pressed", on ? "true" : "false");
    simpleToggle.textContent = on ? "Exit Simple Mode" : "Simple Mode";
    saveState();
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

  function taskCard(task, simple) {
    const done = taskDone(task.id);
    return (
      "<label class='task" +
      (done ? " done" : "") +
      "'>" +
      "<input class='check' type='checkbox' data-task='" +
      task.id +
      "'" +
      (done ? " checked" : "") +
      " />" +
      "<div><p class='title'></p><div class='tags'>" +
      "<span class='tag owner-" +
      task.owner.replace(/\s+/g, "-") +
      "'>" +
      task.owner +
      "</span>" +
      (simple ? "" : "<span class='tag'>" + task.category + "</span>") +
      (simple ? "<span class='tag'>Week " + task.week + "</span>" : "") +
      "</div></div></label>"
    );
  }

  function fillTitles(root) {
    root.querySelectorAll("[data-task]").forEach((input) => {
      const task = seed.tasks.find((t) => t.id === input.getAttribute("data-task"));
      const title = input.closest(".task").querySelector(".title");
      title.textContent = task.title;
    });
    root.querySelectorAll("[data-repair]").forEach((input) => {
      const repair = seed.repairs.find((r) => r.id === input.getAttribute("data-repair"));
      const card = input.closest(".repair");
      card.querySelector(".title").textContent = repair.title;
      card.querySelector(".notes").textContent = repair.notes;
    });
    root.querySelectorAll("[data-item]").forEach((sel) => {
      const item = seed.inventory.find((i) => i.id === sel.getAttribute("data-item"));
      const card = sel.closest(".inv");
      card.querySelector(".title").textContent = item.item;
      card.querySelector(".notes").textContent = item.notes;
      card.querySelector(".timing").textContent = item.timing;
    });
  }

  function renderWeeks(weekNum) {
    state.selectedWeek = weekNum;
    saveState();
    const week = weekMeta(weekNum);
    const tasks = seed.tasks.filter((t) => t.week === weekNum);
    const visible =
      state.ownerFilter === "ALL"
        ? tasks
        : tasks.filter((t) => t.owner === state.ownerFilter);
    const done = tasks.filter((t) => taskDone(t.id)).length;

    const strip = seed.weeks
      .map((w) => {
        const wDone = seed.tasks.filter((t) => t.week === w.n && taskDone(t.id)).length;
        const wTotal = seed.tasks.filter((t) => t.week === w.n).length;
        return (
          "<a class='week-pill" +
          (w.n === weekNum ? " active" : "") +
          (w.blackout ? " blackout" : "") +
          "' href='#/week/" +
          w.n +
          "'><span class='week-num'>" +
          w.n +
          "</span><small>" +
          w.start +
          "</small><small>" +
          wDone +
          "/" +
          wTotal +
          "</small></a>"
        );
      })
      .join("");

    main.innerHTML =
      "<section class='panel'>" +
      "<div class='week-strip'>" +
      strip +
      "</div>" +
      "<div class='week-head'><div><h2>Week " +
      week.n +
      "</h2><p class='meta'>" +
      week.start +
      " – " +
      week.end +
      ", 2027 · " +
      week.theme +
      "</p></div><p class='meta'>" +
      done +
      " of " +
      tasks.length +
      " done</p></div>" +
      (week.blackout
        ? "<div class='banner'>Blackout March 6–14 is the only pause. Keep packing light and enjoy the time off.</div>"
        : "") +
      ownerChips(state.ownerFilter) +
      "<div class='task-list'>" +
      visible.map((t) => taskCard(t, false)).join("") +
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
        const items = seed.repairs.filter((r) => r.gate === gate.id);
        return (
          "<div class='gate'><h3>" +
          gate.label +
          "</h3><p class='meta'>" +
          gate.blurb +
          "</p></div><div class='repair-list'>" +
          items
            .map((r) => {
              const done = repairDone(r.id);
              return (
                "<label class='repair" +
                (done ? " done" : "") +
                "'><input class='check' type='checkbox' data-repair='" +
                r.id +
                "'" +
                (done ? " checked" : "") +
                " /><div><p class='title'></p><p class='notes'></p><div class='tags'><span class='tag owner-" +
                r.owner.replace(/\s+/g, "-") +
                "'>" +
                r.owner +
                "</span><span class='tag'>" +
                r.materials +
                "</span><span class='tag'>" +
                (done ? "Done" : "Open") +
                "</span></div></div></label>"
              );
            })
            .join("") +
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
      "<div class='punch'><h3>Repair add-on log</h3><p class='meta'>Punch-list items that show up after Week 1.</p><textarea id='punch-list' placeholder='Add notes for the GC…'></textarea></div>" +
      "</section>";
    fillTitles(main);
    const punch = document.getElementById("punch-list");
    punch.value = state.punchList || "";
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
    const rows = seed.inventory.filter((item) => {
      const decision = state.inventory[item.id] || item.decision;
      return state.inventoryFilter === "ALL" || decision === state.inventoryFilter;
    });

    main.innerHTML =
      "<section class='panel'><div class='week-head'><div><h2>Furniture &amp; Shed Inventory</h2><p class='meta'>Move bedrooms, gym, non-desk office, and tools. Donate living room majority and the office desk. Outdoor shed work on mild dry days in Feb–Mar. Keep the zero-turn until near closing.</p></div></div>" +
      "<div class='filters'>" +
      chips +
      "</div><div class='inv-list'>" +
      rows
        .map((item) => {
          const decision = state.inventory[item.id] || item.decision;
          return (
            "<article class='inv" +
            (decision === "Decide" ? " decide" : "") +
            "' data-inv='" +
            item.id +
            "'><div class='inv-row'><div><p class='title'></p><p class='meta timing'></p></div><label>Decision <select data-item='" +
            item.id +
            "'>" +
            seed.decisions
              .map(
                (d) =>
                  "<option value='" +
                  d +
                  "'" +
                  (d === decision ? " selected" : "") +
                  ">" +
                  d +
                  "</option>"
              )
              .join("") +
            "</select></label></div><p class='notes'></p></article>"
          );
        })
        .join("") +
      "</div></section>";
    fillTitles(main);
  }

  function renderSimple() {
    const weekNum = state.selectedWeek || currentWeekNumber();
    const week = weekMeta(weekNum);
    const focusOwners = ["Alley", "Both"];
    let tasks = seed.tasks.filter((t) => t.week === weekNum);
    if (state.ownerFilter === "Alley" || state.ownerFilter === "Both") {
      tasks = tasks.filter((t) => t.owner === state.ownerFilter);
    } else if (state.ownerFilter === "FOCUS") {
      tasks = tasks.filter((t) => focusOwners.includes(t.owner));
    }
    const openRepairs = seed.repairs.filter((r) => !repairDone(r.id));

    main.innerHTML =
      "<section class='panel'><div class='simple-bar'>" +
      "<a class='btn' href='#/week/" +
      Math.max(1, weekNum - 1) +
      "'>←</a>" +
      "<strong>Week " +
      weekNum +
      " · " +
      week.start +
      " – " +
      week.end +
      "</strong>" +
      "<a class='btn' href='#/week/" +
      Math.min(18, weekNum + 1) +
      "'>→</a>" +
      "<button type='button' class='chip" +
      (state.ownerFilter === "FOCUS" || state.ownerFilter === "ALL" ? " active" : "") +
      "' data-owner='FOCUS'>Alley + Both</button>" +
      "<button type='button' class='chip" +
      (state.ownerFilter === "Alley" ? " active" : "") +
      "' data-owner='Alley'>Alley</button>" +
      "<button type='button' class='chip" +
      (state.ownerFilter === "ALL" ? " active" : "") +
      "' data-owner='ALL'>Everyone</button>" +
      "</div>" +
      "<div class='week-head'><div><h2>This week’s check-off</h2><p class='meta'>" +
      week.theme +
      "</p></div></div>" +
      (week.blackout
        ? "<div class='banner'>Blackout week. Only check in if something urgent comes up.</div>"
        : "") +
      "<div class='task-list'>" +
      tasks.map((t) => taskCard(t, true)).join("") +
      "</div>" +
      "<div class='gate'><h3>Open repairs</h3></div><div class='repair-list'>" +
      openRepairs
        .map((r) => {
          return (
            "<label class='repair'><input class='check' type='checkbox' data-repair='" +
            r.id +
            "' /><div><p class='title'></p><p class='notes'></p><div class='tags'><span class='tag'>" +
            r.gate +
            "</span></div></div></label>"
          );
        })
        .join("") +
      "</div>" +
      "<p class='meta'><a href='#/repairs'>See every repair gate</a> · <a href='#/inventory'>Furniture decisions</a></p>" +
      "</section>";
    fillTitles(main);
  }

  function render() {
    const route = parseRoute();
    if (route.week) state.selectedWeek = route.week;
    setSimple(state.simpleMode || route.tab === "simple");
    document.querySelectorAll(".tabs a").forEach((a) => {
      a.classList.toggle("active", a.getAttribute("data-tab") === (route.tab === "simple" ? "weeks" : route.tab));
    });
    renderProgress();
    if (route.tab === "repairs") renderRepairs();
    else if (route.tab === "inventory") renderInventory();
    else if (state.simpleMode) renderSimple();
    else renderWeeks(state.selectedWeek || 1);
  }

  main.addEventListener("change", (event) => {
    const t = event.target;
    if (t.matches("[data-task]")) {
      state.tasks[t.getAttribute("data-task")] = t.checked ? "done" : "todo";
      saveState();
      render();
    }
    if (t.matches("[data-repair]")) {
      state.repairs[t.getAttribute("data-repair")] = t.checked ? "Done" : "Open";
      saveState();
      render();
    }
    if (t.matches("[data-item]")) {
      state.inventory[t.getAttribute("data-item")] = t.value;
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
    }
    const gate = event.target.closest("[data-gate]");
    if (gate) {
      state.repairGateFilter = gate.getAttribute("data-gate");
      saveState();
      render();
    }
    const decision = event.target.closest("[data-decision]");
    if (decision) {
      state.inventoryFilter = decision.getAttribute("data-decision");
      saveState();
      render();
    }
  });

  simpleToggle.addEventListener("click", () => {
    const next = !state.simpleMode;
    if (next && state.ownerFilter === "ALL") state.ownerFilter = "FOCUS";
    if (!next && state.ownerFilter === "FOCUS") state.ownerFilter = "ALL";
    setSimple(next);
    if (next) location.hash = "#/week/" + (state.selectedWeek || 1);
    render();
  });

  resetBtn.addEventListener("click", () => {
    if (!confirm("Reset check-offs and decisions to the original plan?")) return;
    localStorage.removeItem(STORAGE_KEY);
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
