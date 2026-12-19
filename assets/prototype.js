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
