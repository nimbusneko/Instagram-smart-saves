const $ = (id) => document.getElementById(id),
  now = () => performance.now(),
  round = (n) => Math.round(n * 10) / 10;
let rows = [];
try {
  rows = JSON.parse(
    localStorage.getItem("instagram-smart-saves-audit-v1") || "[]",
  );
} catch {}
const persist = () => {
  try {
    localStorage.setItem(
      "instagram-smart-saves-audit-v1",
      JSON.stringify(rows),
    );
    return true;
  } catch {
    return false;
  }
};
function append(rec) {
  rows.push({ timestamp: new Date().toISOString(), ...rec });
  const ok = persist();
  renderLog();
  return ok
    ? "Observation recorded locally."
    : "Recorded in memory only. Export CSV before closing.";
}
function renderLog() {
  $("total").textContent = rows.length;
  $("nativeCount").textContent = rows.filter(
    (r) => r.condition === "Native",
  ).length;
  $("protoCount").textContent = rows.filter(
    (r) => r.condition === "Prototype",
  ).length;
  $("logRows").replaceChildren();
  if (!rows.length) {
    let tr = document.createElement("tr"),
      td = document.createElement("td");
    td.colSpan = 9;
    td.textContent =
      "No observations yet. Real research data will appear here.";
    tr.append(td);
    $("logRows").append(tr);
  } else
    rows.forEach((r) => {
      let tr = document.createElement("tr");
      [
        "participant",
        "product",
        "condition",
        "seconds",
        "actions",
        "errors",
        "outcome",
        "ease",
        "notes",
      ].forEach((k) => {
        let td = document.createElement("td");
        td.textContent = r[k] ?? "";
        tr.append(td);
      });
      $("logRows").append(tr);
    });
}
document.querySelectorAll("nav button").forEach(
  (b) =>
    (b.onclick = () => {
      document
        .querySelectorAll("nav button")
        .forEach((x) => x.setAttribute("aria-selected", x === b));
      document
        .querySelectorAll("main>section")
        .forEach((s) => (s.hidden = s.id !== b.dataset.tab));
    }),
);
const tasks = {
  Instagram:
    "Save one eligible post into three private collections, then remove it from the third only. Check that it remains in the first two and All Saved.",
};
function nativeTask() {
  $("nativeTask").textContent = tasks[$("platform").value];
}
$("platform").onchange = nativeTask;
nativeTask();
let audit = { started: null, seconds: 0, actions: 0, errors: 0 };
function showAudit() {
  $("clock").textContent = (
    audit.started === null
      ? audit.seconds
      : round((now() - audit.started) / 1000)
  ).toFixed(1);
  $("clicks").textContent = audit.actions;
  $("errors").textContent = audit.errors;
}
$("start").onclick = () => {
  audit = { started: now(), seconds: 0, actions: 0, errors: 0 };
  $("start").disabled = true;
  $("stop").disabled = false;
  showAudit();
};
$("stop").onclick = () => {
  if (audit.started === null) return;
  audit.seconds = round((now() - audit.started) / 1000);
  audit.started = null;
  $("start").disabled = false;
  $("stop").disabled = true;
  showAudit();
};
$("interaction").onclick = () => {
  audit.actions++;
  showAudit();
};
$("error").onclick = () => {
  audit.errors++;
  showAudit();
};
$("resetAudit").onclick = () => {
  audit = { started: null, seconds: 0, actions: 0, errors: 0 };
  $("start").disabled = false;
  $("stop").disabled = true;
  showAudit();
};
$("auditForm").onsubmit = (e) => {
  e.preventDefault();
  if (audit.started !== null || !audit.seconds) {
    $("auditNotice").textContent = "Start and stop the timer before saving.";
    return;
  }
  $("auditNotice").textContent = append({
    participant: $("participant").value.trim(),
    product: $("platform").value,
    condition: "Native",
    device: $("device").value,
    version: $("version").value,
    seconds: audit.seconds,
    actions: audit.actions,
    errors: audit.errors,
    outcome: $("outcome").value,
    ease: $("ease").value,
    notes: $("notes").value,
  });
};
let collections = [
    "Design Inspiration",
    "Portfolio Ideas",
    "Typography",
    "Photography",
    "Travel",
  ],
  members = new Set(),
  draft = new Set(),
  saved = false,
  undoState = null,
  saveTest = null,
  saveReport = null;
function sAction() {
  if (saveTest?.active) saveTest.actions++;
}
function checkpoint() {
  undoState = { saved, members: [...members] };
  $("undo").disabled = false;
}
function updateMembership() {
  $("quickSave").textContent = saved ? "★ Saved" : "☆ Save";
  $("quickSave").setAttribute("aria-pressed", saved);
  $("saveStatus").textContent = saved ? "Saved to All Saved." : "Not saved.";
  $("memberships").textContent = saved
    ? ["All Saved", ...members].join(" · ")
    : "None";
  $("memberCount").textContent = members.size;
  if (
    saveTest?.active &&
    saved &&
    ["Design Inspiration", "Portfolio Ideas", "Typography"].every((x) =>
      members.has(x),
    )
  )
    saveTest.everThree = true;
}
function renderPicker() {
  let q = $("search").value.trim().toLowerCase();
  $("collectionList").replaceChildren();
  collections
    .filter((n) => n.toLowerCase().includes(q))
    .forEach((n) => {
      let label = document.createElement("label");
      label.className = "collection";
      let c = document.createElement("input");
      c.type = "checkbox";
      c.checked = draft.has(n);
      c.onchange = () => {
        sAction();
        c.checked ? draft.add(n) : draft.delete(n);
        updateConfirm();
      };
      let t = document.createElement("span");
      t.textContent = n;
      label.append(c, t);
      $("collectionList").append(label);
    });
  updateConfirm();
}
function updateConfirm() {
  $("confirmCollections").textContent =
    `Apply changes (${draft.size} selected)`;
}
function closePicker() {
  $("picker").hidden = true;
  draft = new Set();
}
$("quickSave").onclick = () => {
  sAction();
  if (saved && !confirm("Unsave from All Saved and every collection?")) return;
  checkpoint();
  saved = !saved;
  if (!saved) members.clear();
  updateMembership();
  closePicker();
};
$("manage").onclick = () => {
  sAction();
  draft = new Set(members);
  $("search").value = "";
  $("picker").hidden = false;
  renderPicker();
};
$("closePicker").onclick = () => {
  sAction();
  closePicker();
};
$("search").oninput = renderPicker;
$("search").onchange = sAction;
$("confirmCollections").onclick = () => {
  sAction();
  checkpoint();
  members = new Set(draft);
  saved = true;
  closePicker();
  updateMembership();
};
$("addCollection").onclick = () => {
  sAction();
  let n = $("newName").value.trim();
  if (!n || collections.some((x) => x.toLowerCase() === n.toLowerCase())) {
    $("saveStatus").textContent = "Choose a unique collection name.";
    if (saveTest?.active) saveTest.errors++;
    return;
  }
  collections.push(n);
  draft.add(n);
  $("newName").value = "";
  $("search").value = "";
  renderPicker();
};
$("undo").onclick = () => {
  sAction();
  if (!undoState) return;
  saved = undoState.saved;
  members = new Set(undoState.members);
  undoState = null;
  $("undo").disabled = true;
  closePicker();
  updateMembership();
};
$("beginSaveTest").onclick = () => {
  collections = [
    "Design Inspiration",
    "Portfolio Ideas",
    "Typography",
    "Photography",
    "Travel",
  ];
  members = new Set();
  saved = false;
  undoState = null;
  $("undo").disabled = true;
  closePicker();
  saveReport = null;
  saveTest = {
    active: true,
    start: now(),
    actions: 0,
    errors: 0,
    everThree: false,
  };
  $("saveSave").disabled = true;
  $("saveResult").textContent = "Task running.";
  updateMembership();
};
$("finishSaveTest").onclick = () => {
  if (!saveTest?.active) return;
  saveTest.active = false;
  const correct =
    saveTest.everThree &&
    saved &&
    members.size === 2 &&
    members.has("Design Inspiration") &&
    members.has("Portfolio Ideas");
  saveReport = {
    seconds: round((now() - saveTest.start) / 1000),
    actions: saveTest.actions,
    errors: saveTest.errors,
    outcome: correct ? "Complete" : saved ? "Partial" : "Failed",
    notes: `All three assigned: ${saveTest.everThree}; final All Saved: ${saved}; final collections: ${[...members].join("; ")}`,
  };
  $("saveResult").textContent = `${saveReport.outcome} · ${saveReport.notes}`;
  $("saveSave").disabled = false;
};
$("saveForm").onsubmit = (e) => {
  e.preventDefault();
  if (!saveReport) return;
  $("saveSaved").textContent = append({
    ...saveReport,
    participant: $("savePid").value.trim(),
    product: "Instagram",
    condition: "Prototype",
    device: navigator.userAgent,
    version: "Lab v1",
    ease: $("saveEase").value,
    notes: saveReport.notes + " | " + $("saveNotes").value,
  });
  $("saveSave").disabled = true;
  saveReport = null;
};
updateMembership();
setInterval(() => {
  showAudit();
  $("saveTime").textContent = (
    saveTest?.active
      ? round((now() - saveTest.start) / 1000)
      : (saveReport?.seconds ?? 0)
  ).toFixed(1);
  $("saveActions").textContent = saveTest?.actions ?? 0;
}, 40);
$("export").onclick = () => {
  let fields = [
    "timestamp",
    "participant",
    "product",
    "condition",
    "device",
    "version",
    "seconds",
    "actions",
    "errors",
    "outcome",
    "ease",
    "notes",
  ];
  const q = (x) => {
    let s = String(x ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  let csv = [
    fields.join(","),
    ...rows.map((r) => fields.map((k) => q(r[k])).join(",")),
  ].join("\r\n");
  let url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  let a = document.createElement("a");
  a.href = url;
  a.download = "pm-feature-observations.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
$("clearLog").onclick = () => {
  if (
    confirm("Clear all locally recorded observations? Export first if needed.")
  ) {
    rows = [];
    persist();
    renderLog();
    $("logNotice").textContent = "Local log cleared.";
  }
};
renderLog();
