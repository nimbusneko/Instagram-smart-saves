const $ = (id) => document.getElementById(id),
  icon = (n) => `<svg aria-hidden="true"><use href="#ico-${n}"/></svg>`,
  esc = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
let app = "ig",
  lastFocus = {};
let saved = false,
  members = new Set(),
  draft = new Set(),
  collections = [],
  version = 0,
  undo = null,
  failNext = false,
  igEditing = false,
  igError = "",
  search = "",
  igView = "feed";
const defaults = [
  "Design Inspiration",
  "Portfolio Ideas",
  "Typography",
  "Photography",
  "Travel",
  "Recipes",
];
function showToast(id, msg, canUndo = false) {
  let el = $(id);
  el.querySelector("span").textContent = msg;
  el.hidden = false;
  if (id === "igToast") $("toastUndo").hidden = !canUndo;
  clearTimeout(el.timer);
  el.timer = setTimeout(() => (el.hidden = true), 6500);
}
$("toastDismiss").onclick = () => ($("igToast").hidden = true);
function updateRail() {
  $("readout").textContent =
    `All Saved: ${saved ? "yes" : "no"} · ${members.size} collection${members.size === 1 ? "" : "s"}${igEditing ? " · " + draft.size + " selected (draft)" : ""}`;
}
function openSheet(w, html, label) {
  $(w + "Toast").hidden = true;
  const o = $(w + "Overlay"),
    s = $(w + "Sheet");
  if (o.hidden) lastFocus[w] = document.activeElement;
  s.innerHTML = '<div class="handle"></div>' + html;
  s.setAttribute("aria-label", label);
  o.hidden = false;
  const first = s.querySelector("button,input");
  if (first) first.focus({ preventScroll: true });
}
function closeSheet(w) {
  $(w + "Overlay").hidden = true;
  if (lastFocus[w]?.isConnected) lastFocus[w].focus({ preventScroll: true });
}
function head(t, closeId) {
  return `<div class="sheet-head"><h3>${t}</h3><button class="close" id="${closeId}" aria-label="Close">${icon("close")}</button></div>`;
}
function row(id, ic, t, detail = "") {
  return `<button class="row" id="${id}">${icon(ic)}<span>${t}</span><span class="end">${detail}</span></button>`;
}
// Instagram: a confirmed bookmark is independent from its collection edges.
function initIG() {
  collections = defaults.map((name, i) => ({ id: i + 1, name }));
  saved = false;
  members = new Set();
  draft = new Set();
  undo = null;
  version = 0;
  failNext = false;
  igEditing = false;
  igError = "";
  search = "";
  igView = "feed";
  $("igFeed").hidden = false;
  $("igSaved").hidden = true;
  closeSheet("ig");
  $("igToast").hidden = true;
  updateIG();
}
function snapshot() {
  return { saved, members: [...members], version };
}
function mutation(nextSaved, nextMembers, msg) {
  let prev = snapshot();
  saved = nextSaved;
  members = new Set(nextMembers);
  version++;
  undo = { prev, at: version };
  updateIG();
  showToast("igToast", msg, true);
}
function updateIG() {
  $("bookmark").classList.toggle("saved", saved);
  $("bookmark").setAttribute("aria-pressed", saved);
  $("bookmark").setAttribute(
    "aria-label",
    saved ? "Saved post options" : "Save post",
  );
  $("manage").hidden = !saved;
  $("manage").innerHTML =
    `Manage collections <span class="muted">${members.size} ${members.size === 1 ? "collection" : "collections"} ${icon("chevron")}</span>`;
  if (igView === "saved") renderSaved();
  updateRail();
}
function openPicker() {
  igEditing = true;
  draft = new Set(members);
  igError = "";
  search = "";
  picker();
}
function picker() {
  openSheet(
    "ig",
    head("Save to collections", "igCancel") +
      '<div class="muted">Private collections · ' +
      (document.body.dataset.condition === "control"
        ? "Choose one change at a time"
        : "Select all that apply") +
      '</div><label class="search">' +
      icon("search") +
      '<input id="collectionSearch" placeholder="Search collections" aria-label="Search collections" value="' +
      esc(search) +
      '"></label><div class="collection-list" id="collectionList"></div>' +
      row("createCollection", "plus", "New collection") +
      '<div class="err" role="status" id="igErr">' +
      esc(igError) +
      '</div><button class="primary" id="doneCollections">Done</button><button class="secondary" id="igCancel2">Cancel</button>',
    "Save to collections",
  );
  $("createCollection").classList.add("create");
  $("igCancel").onclick = $("igCancel2").onclick = cancelPicker;
  $("collectionSearch").oninput = () => {
    search = $("collectionSearch").value;
    renderCollections();
  };
  $("createCollection").onclick = createSheet;
  $("doneCollections").onclick = commit;
  renderCollections();
}
function renderCollections() {
  let list = collections.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()),
  );
  $("collectionList").innerHTML = list.length
    ? list
        .map(
          (c) =>
            `<label class="collection-row"><span class="cover c${c.id % 6}">${esc(c.name[0])}</span><span>${esc(c.name)}${members.has(c.id) ? '<br><small class="muted">Currently saved here</small>' : ""}</span><input type="checkbox" data-cid="${c.id}" aria-label="${esc(c.name)}" ${draft.has(c.id) ? "checked" : ""}></label>`,
        )
        .join("")
    : '<p class="muted">No matching collections.</p>';
  $("collectionList")
    .querySelectorAll("input")
    .forEach(
      (el) =>
        (el.onchange = () => {
          let id = +el.dataset.cid;
          if (el.checked) draft.add(id);
          else draft.delete(id);
          selectionCount();
          if (document.body.dataset.condition === "control") commit();
        }),
    );
  selectionCount();
}
function selectionCount() {
  $("doneCollections").textContent = `Done · ${draft.size} selected`;
  updateRail();
}
function cancelPicker() {
  igEditing = false;
  draft = new Set();
  closeSheet("ig");
  updateIG();
}
function commit() {
  if (failNext) {
    failNext = false;
    igError = "Couldn’t save changes. Your selections are still here.";
    $("igErr").textContent = igError;
    $("doneCollections").textContent = "Retry · " + draft.size + " selected";
    return;
  }
  let next = [...draft];
  igEditing = false;
  igError = "";
  closeSheet("ig");
  mutation(
    true,
    next,
    next.length
      ? "Saved to " +
          next.length +
          " " +
          (next.length === 1 ? "collection" : "collections")
      : "Saved to All Saved",
  );
  draft = new Set();
}
function createSheet() {
  openSheet(
    "ig",
    head("New collection", "backPicker") +
      '<p class="muted">Only you can see this collection.</p><label for="newName">Collection name</label><input class="textinput" id="newName" maxlength="50" placeholder="e.g. Creative references"><div class="err" role="status" id="createErr"></div><button class="primary" id="createDone">Create collection</button>',
    "New collection",
  );
  $("backPicker").onclick = picker;
  $("newName").focus();
  $("createDone").onclick = () => {
    let name = $("newName").value.trim();
    if (
      !name ||
      collections.some((c) => c.name.toLowerCase() === name.toLowerCase())
    ) {
      $("createErr").textContent = "Enter a unique collection name.";
      return;
    }
    let id = Math.max(0, ...collections.map((c) => c.id)) + 1;
    collections.push({ id, name });
    draft.add(id);
    search = "";
    picker();
  };
}
function savedOptions() {
  openSheet(
    "ig",
    head("Saved post", "igClose") +
      row("manageOption", "bookmark", "Manage collections") +
      row("unsaveOption", "close", "Unsave from all collections"),
    "Saved post options",
  );
  $("igClose").onclick = () => closeSheet("ig");
  $("manageOption").onclick = openPicker;
  $("unsaveOption").classList.add("danger");
  $("unsaveOption").onclick = confirmUnsave;
}
function confirmUnsave() {
  openSheet(
    "ig",
    head("Unsave post?", "igClose") +
      `<p>This removes the bookmark${members.size ? " and its " + members.size + " collection memberships" : ""}.</p><button class="primary" id="confirmUnsave">Unsave</button><button class="secondary" id="cancelUnsave">Cancel</button>`,
    "Confirm unsave",
  );
  $("igClose").onclick = $("cancelUnsave").onclick = () => closeSheet("ig");
  $("confirmUnsave").onclick = () => {
    closeSheet("ig");
    mutation(false, [], "Post unsaved");
  };
}
$("bookmark").onclick = () => {
  if (saved) savedOptions();
  else mutation(true, [], "Saved to All Saved");
};
let hold,
  held = false;
$("bookmark").addEventListener("pointerdown", () => {
  held = false;
  hold = setTimeout(() => {
    held = true;
    openPicker();
  }, 550);
});
for (let e of ["pointerup", "pointercancel", "pointerleave"])
  $("bookmark").addEventListener(e, () => clearTimeout(hold));
$("bookmark").addEventListener(
  "click",
  (e) => {
    if (held) {
      e.stopImmediatePropagation();
      held = false;
    }
  },
  true,
);
$("bookmark").addEventListener("contextmenu", (e) => e.preventDefault());
$("manage").onclick = openPicker;
$("postMenu").onclick = () => {
  if (saved) savedOptions();
  else openPicker();
};
$("toastUndo").onclick = () => {
  if (undo && undo.at === version) {
    saved = undo.prev.saved;
    members = new Set(undo.prev.members);
    version++;
    undo = null;
    updateIG();
    showToast("igToast", "Change undone");
  } else showToast("igToast", "Cannot undo this change");
};
function renderSaved() {
  $("igSaved").innerHTML =
    '<h2>Saved</h2><p class="muted">Confirmed memberships · This demo contains one post.</p>' +
    [{ id: 0, name: "All Saved" }, ...collections]
      .map((c) => {
        let included = c.id === 0 ? saved : members.has(c.id);
        return `<div class="collection-card"><span class="cover c${c.id % 6}">${included ? "f." : esc(c.name[0])}</span><div style="flex:1"><strong>${esc(c.name)}</strong><div class="muted">${included ? "1 post" : "0 posts"}</div></div>${included ? icon("check") : ""}</div>`;
      })
      .join("") +
    (saved
      ? '<button class="manage" id="savedManage">Manage demo post ' +
        icon("chevron") +
        "</button>"
      : "");
  if ($("savedManage")) $("savedManage").onclick = openPicker;
}
$("savedNav").onclick = () => {
  igView = "saved";
  $("igFeed").hidden = true;
  $("igSaved").hidden = false;
  renderSaved();
};
$("feedNav").onclick = () => {
  igView = "feed";
  $("igFeed").hidden = false;
  $("igSaved").hidden = true;
};
function dismiss(w) {
  if (w === "ig" && igEditing) cancelPicker();
  else closeSheet(w);
}
for (let w of ["ig"])
  $(w + "Overlay").addEventListener("click", (e) => {
    if (e.target === $(w + "Overlay")) dismiss(w);
  });
document.addEventListener("keydown", (e) => {
  let o = $(app + "Overlay");
  if (o.hidden) return;
  if (e.key === "Escape") {
    e.preventDefault();
    dismiss(app);
  }
  if (e.key === "Tab") {
    let f = [
      ...o.querySelectorAll("button:not(:disabled),input:not(:disabled)"),
    ].filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) {
      e.preventDefault();
      f.at(-1).focus();
    } else if (!e.shiftKey && document.activeElement === f.at(-1)) {
      e.preventDefault();
      f[0].focus();
    }
  }
});
$("failureBtn").onclick = () => {
  failNext = true;
  if (igEditing && $("igErr")) {
    $("igErr").textContent = "Test mode: next save will fail.";
  } else showToast("igToast", "Next collection commit will fail (simulation)");
};
$("resetBtn").onclick = initIG;
initIG();
// Research harness: browser-local, consent-gated, no personal identifiers or raw media in telemetry.
let studyData = { trials: [], events: [] },
  current = null;
try {
  const x = JSON.parse(
    localStorage.getItem("instagram-smart-saves-study-v1") || "null",
  );
  if (x && Array.isArray(x.trials) && Array.isArray(x.events)) studyData = x;
} catch {}
const uid = () =>
  globalThis.crypto?.randomUUID?.() ||
  Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
const clock = () => performance.now();
const f1 = (x) => Math.round(x * 10) / 10;
function persistStudy() {
  try {
    localStorage.setItem(
      "instagram-smart-saves-study-v1",
      JSON.stringify(studyData),
    );
    $("dataNotice").textContent =
      "Saved locally. Export a backup after each session.";
  } catch {
    $("dataNotice").textContent =
      "Local storage unavailable. Download JSON backup now.";
  }
}
function eventLog(name, detail = "") {
  if (!current) return;
  current.events.push({
    event_id: uid(),
    trial_id: current.id,
    event_name: name,
    elapsed_ms: Math.round(clock() - current.start),
    detail: String(detail),
  });
}
function controlLock(on) {
  for (let id of [
    "pcode",
    "trialProduct",
    "trialArm",
    "trialOrder",
    "dataClass",
    "consent",
    "startTrial",
    "resetBtn",
    "failureBtn",
  ])
    $(id).disabled = on;
  $("abortTrial").disabled = !on;
  $("endTiming").disabled = !on;
  $("finishTrial").disabled = true;
  document.body.dataset.trial = on ? "active" : "idle";
}
function chooseCondition() {
  document.body.dataset.condition = $("trialArm").value;
  $("resetBtn").click();
  const ctrl = $("trialArm").value === "control";
  $("trialInstruction").textContent =
    "Save into Design Inspiration, Portfolio Ideas and Typography. Remove only Typography and verify the final state in Saved.";
  $("taskSteps").textContent = $("trialInstruction").textContent;
}
$("trialProduct").onchange = $("trialArm").onchange = chooseCondition;
$("startTrial").onclick = () => {
  let code = $("pcode").value.trim(),
    product = $("trialProduct").value,
    condition = $("trialArm").value,
    cls = $("dataClass").value,
    order = +$("trialOrder").value;
  if (!/^[A-Za-z0-9_-]{1,30}$/.test(code)) {
    $("trialStatus").textContent = "Use a short anonymous code such as P01.";
    return;
  }
  if (cls === "human" && !$("consent").checked) {
    $("trialStatus").textContent =
      "Consent is required before recording human data.";
    return;
  }
  if (
    studyData.trials.some(
      (t) =>
        t.participant === code &&
        t.product === product &&
        t.condition === condition &&
        t.data_class === cls,
    )
  ) {
    $("trialStatus").textContent =
      "This participant already has a recorded attempt in this condition. Use a new code only for a different participant.";
    return;
  }
  if (
    studyData.trials.some(
      (t) =>
        t.participant === code &&
        t.product === product &&
        t.data_class === cls &&
        t.trial_order === order,
    )
  ) {
    $("trialStatus").textContent =
      "The other condition already uses this order. Choose the other order.";
    return;
  }
  chooseCondition();
  current = {
    id: uid(),
    participant: code,
    product,
    condition,
    data_class: cls,
    trial_order: order,
    start: clock(),
    timestamp: new Date().toISOString(),
    actions: 0,
    events: [],
    count: 0,
    armed: false,
    previous: null,
    played: 0,
    firstPass: null,
    hadThree: false,
    verified: false,
    lastPass: 0,
    seekErrors: [],
    boundaryErrors: [],
    lastVersion: version,
    lastFailure: "",
    lastMediaTime: null,
  };
  $("mErrors").value = 0;
  $("mCritical").value = "0";
  $("mEase").value = "";
  $("mNotes").value = "";
  controlLock(true);
  eventLog("trial_started");
  $("trialStatus").textContent =
    "Trial running. Do not coach the participant. End timing immediately when the participant finishes or gives up, then record observations.";
};
function addAction(el) {
  if (!current || current.ended || !el.closest(".phone")) return;
  current.actions++;
  eventLog(
    "control_action",
    el.id ||
      (el.dataset.cid
        ? "collection_" + el.dataset.cid
        : el.getAttribute("aria-label") || el.tagName),
  );
}
document.addEventListener(
  "click",
  (e) => {
    const b = e.target.closest("button");
    if (b) addAction(b);
  },
  true,
);
document.addEventListener(
  "change",
  (e) => {
    if (e.target.matches("input")) addAction(e.target);
  },
  true,
);
function studyTick() {
  if (current && !current.ended) {
    let c = current;
    if (saved && [1, 2, 3].every((id) => members.has(id)) && !c.hadThree) {
      c.hadThree = true;
      eventLog("three_memberships_confirmed");
    }
    if (
      c.hadThree &&
      saved &&
      members.size === 2 &&
      members.has(1) &&
      members.has(2) &&
      igView === "saved" &&
      !c.verified
    ) {
      c.verified = true;
      eventLog("final_membership_verified");
    }
    if (c.lastVersion !== version) {
      eventLog(
        "bookmark_state_changed",
        saved ? "saved_" + members.size : "unsaved",
      );
      if (!saved && c.lastVersion > 0) eventLog("global_unsave");
      c.lastVersion = version;
    }
    if (igError && igError !== c.lastFailure)
      eventLog("collection_commit_failed");
    c.lastFailure = igError;
    $("mProgress").textContent =
      (c.hadThree ? "3 saved; " : "") +
      (saved ? members.size + " memberships" : "not saved");
    $("mTime").textContent = f1((clock() - c.start) / 1000);
    $("mActions").textContent = c.actions;
  }
  requestAnimationFrame(studyTick);
}
requestAnimationFrame(studyTick);
$("abortTrial").onclick = () => {
  current = null;
  controlLock(false);
  $("trialStatus").textContent = "Trial discarded. No data saved.";
  chooseCondition();
};
$("endTiming").onclick = () => {
  if (!current || current.ended) return;
  let c = current;
  c.success =
    c.hadThree &&
    c.verified &&
    saved &&
    members.size === 2 &&
    members.has(1) &&
    members.has(2) &&
    igView === "saved";
  c.elapsed = f1((clock() - c.start) / 1000);
  eventLog("task_ended", c.success ? "success" : "failure");
  c.ended = true;
  $("endTiming").disabled = true;
  $("finishTrial").disabled = false;
  $("trialStatus").textContent =
    "Timing stopped. Record observations and the participant’s ease rating, then save.";
};
$("finishTrial").onclick = () => {
  if (!current || !current.ended) return;
  let c = current;
  let success = c.success;
  let errors = Number($("mErrors").value);
  if (!Number.isInteger(errors) || errors < 0) {
    $("trialStatus").textContent = "Enter a nonnegative integer error count.";
    return;
  }
  eventLog("trial_finished", success ? "success" : "failure");
  let elapsed = c.elapsed;
  studyData.trials.push({
    trial_id: c.id,
    participant: c.participant,
    product: c.product,
    condition: c.condition,
    data_class: c.data_class,
    trial_order: c.trial_order,
    timestamp: c.timestamp,
    success: success ? 1 : 0,
    seconds: elapsed,
    actions: c.actions,
    errors,
    critical_error: +$("mCritical").value,
    ease: $("mEase").value === "" ? "" : +$("mEase").value,
    passes: "",
    overhead_seconds: "",
    start_error_seconds: c.seekErrors.length
      ? f1(c.seekErrors.reduce((a, b) => a + b, 0) / c.seekErrors.length)
      : "",
    notes: $("mNotes").value,
  });
  studyData.events.push(...c.events);
  current = null;
  controlLock(false);
  $("trialStatus").textContent =
    "Recorded " +
    (success ? "successful" : "unsuccessful") +
    " attempt. Export backup and switch condition for the paired trial.";
  persistStudy();
  renderStudy();
};
function median(v) {
  let a = v.slice().sort((x, y) => x - y);
  return a.length ? (a[(a.length - 1) >> 1] + a[a.length >> 1]) / 2 : null;
}
function fmt(x) {
  return x === null ? "—" : f1(x).toLocaleString();
}
function renderStudy() {
  let human = studyData.trials.filter((t) => t.data_class === "human");
  $("kpis").innerHTML = ["Instagram"]
    .map((product) => {
      let r = human.filter((t) => t.product === product),
        ctrl = r.filter((t) => t.condition === "control"),
        feat = r.filter((t) => t.condition === "feature"),
        pairs = ctrl
          .map((c) => [c, feat.find((f) => f.participant === c.participant)])
          .filter((p) => p[1]),
        valid = pairs.filter(([a, b]) => a.success && b.success),
        reduction = median(
          valid
            .filter(([a]) => a.actions > 0)
            .map(([a, b]) => (100 * (a.actions - b.actions)) / a.actions),
        ),
        timeDiff = median(valid.map(([a, b]) => a.seconds - b.seconds));
      let rate = (a) =>
        a.length
          ? f1((100 * a.filter((t) => t.success).length) / a.length) +
            "% (" +
            a.length +
            " trials)"
          : "—";
      let critical = feat.filter((t) => t.critical_error).length;
      return `<h3>${product}</h3><div class="stats"><div>Control completion<b>${rate(ctrl)}</b></div><div>Feature completion<b>${rate(feat)}</b></div><div>Complete pairs<b>${pairs.length}</b></div><div>Median action reduction<b>${reduction === null ? "—" : fmt(reduction) + "%"}</b></div><div>Median seconds saved<b>${fmt(timeDiff)}</b></div><div>Feature critical errors<b>${feat.length ? critical : "—"}</b></div></div><p>Efficiency denominator: ${valid.length} pairs successful in both arms. Feature gate: at least 5 pairs, ≥80% feature completion, ≥30% median paired action reduction, zero observed critical errors. ${pairs.length < 5 ? "Insufficient data for gate." : feat.filter((t) => t.success).length / feat.length >= 0.8 && reduction !== null && reduction >= 30 && critical === 0 ? "Provisional usability gate met; not launch approval." : "Provisional usability gate not met."}</p>`;
    })
    .join("");
  $("trialRows").innerHTML = studyData.trials.length
    ? studyData.trials
        .map(
          (t) =>
            "<tr>" +
            [
              t.participant,
              t.product,
              t.condition,
              t.data_class,
              t.success ? "Success" : "Failure",
              t.seconds,
              t.actions,
              t.errors,
              t.critical_error ? "Yes" : "No",
            ]
              .map((x) => "<td>" + esc(x) + "</td>")
              .join("") +
            "</tr>",
        )
        .join("")
    : '<tr><td colspan="9">No recorded trials.</td></tr>';
}
const trialCols = [
  "trial_id",
  "participant",
  "product",
  "condition",
  "data_class",
  "trial_order",
  "timestamp",
  "success",
  "seconds",
  "actions",
  "errors",
  "critical_error",
  "ease",
  "passes",
  "overhead_seconds",
  "start_error_seconds",
  "notes",
];
const eventCols = [
  "event_id",
  "trial_id",
  "event_name",
  "elapsed_ms",
  "detail",
];
function dl(name, content, type) {
  let u = URL.createObjectURL(new Blob([content], { type })),
    a = document.createElement("a");
  a.href = u;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 1000);
}
function csv(rows, cols) {
  let q = (x) =>
    '"' +
    String(x ?? "")
      .replace(/^[=+@-]/, "'$&")
      .replace(/"/g, '""') +
    '"';
  return [
    cols.join(","),
    ...rows.map((r) => cols.map((c) => q(r[c])).join(",")),
  ].join("\r\n");
}
$("exportTrials").onclick = () =>
  dl("trials.csv", csv(studyData.trials, trialCols), "text/csv");
$("exportEvents").onclick = () =>
  dl("events.csv", csv(studyData.events, eventCols), "text/csv");
$("backup").onclick = () =>
  dl(
    "instagram-smart-saves-backup.json",
    JSON.stringify(studyData, null, 2),
    "application/json",
  );
$("importBackup").onchange = async (e) => {
  try {
    let x = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(x.trials) || !Array.isArray(x.events))
      throw Error("Invalid backup");
    for (let t of x.trials) {
      if (
        !trialCols.every((k) => Object.hasOwn(t, k)) ||
        !["human", "qa"].includes(t.data_class) ||
        !["control", "feature"].includes(t.condition) ||
        !["Instagram"].includes(t.product) ||
        ![0, 1].includes(t.success) ||
        ![0, 1].includes(t.critical_error) ||
        !Number.isFinite(t.seconds) ||
        t.seconds < 0 ||
        !Number.isInteger(t.actions) ||
        t.actions < 0 ||
        !Number.isInteger(t.errors) ||
        t.errors < 0 ||
        ![1, 2].includes(t.trial_order)
      )
        throw Error("Invalid trial row");
    }
    if (x.events.some((v) => !eventCols.every((k) => Object.hasOwn(v, k))))
      throw Error("Invalid event row");
    let existing = new Set(studyData.trials.map((t) => t.trial_id)),
      keys = new Set(
        studyData.trials.map((t) =>
          [t.participant, t.product, t.condition, t.data_class].join("|"),
        ),
      ),
      added = new Set();
    for (let t of x.trials) {
      let key = [t.participant, t.product, t.condition, t.data_class].join("|");
      if (!existing.has(t.trial_id) && !keys.has(key)) {
        studyData.trials.push(t);
        existing.add(t.trial_id);
        keys.add(key);
        added.add(t.trial_id);
      }
    }
    studyData.events.push(...x.events.filter((v) => added.has(v.trial_id)));
    persistStudy();
    renderStudy();
    $("dataNotice").textContent =
      "Imported " +
      added.size +
      " new trials. Duplicate participant/product/condition rows ignored.";
  } catch (err) {
    $("dataNotice").textContent = "Import failed: " + err.message;
  }
  e.target.value = "";
};
chooseCondition();
renderStudy();
