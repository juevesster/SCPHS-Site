const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const TIME_SLOTS = ["7:45 – 8:45", "8:45 – 9:45", "10:00 – 11:00", "11:00 – 12:00", "1:00 – 2:00", "2:00 – 3:00", "3:00 – 4:00"];

const CURRICULUM_TEMPLATES = {
  JHS_CORE: [
    { subject: "Filipino", hours: 4 },
    { subject: "English", hours: 4 },
    { subject: "Mathematics", hours: 4 },
    { subject: "Science", hours: 4 },
    { subject: "Araling Panlipunan", hours: 4 },
    { subject: "MAPEH", hours: 4 },
    { subject: "ESP", hours: 4 },
    { subject: "TLE", hours: 4 },
    { subject: "ARAL Program", hours: 2, isSplit: true }
  ],
  SHS_TECHPRO: [
    { subject: "General Mathematics", hours: 5 },
    { subject: "General Science", hours: 5 },
    { subject: "Effective Communication", hours: 4 },
    { subject: "Mabisang Komunikasyon", hours: 4 },
    { subject: "Life and Career Skills", hours: 4 },
    { subject: "Pag-aaral ng Kasaysayan at Lipunang Pilipino", hours: 4 },
    { subject: "TechPro Specialization", hours: 8, isSplit: true }
  ],
  SHS_ACAD: [
    { subject: "General Mathematics", hours: 5 },
    { subject: "General Science", hours: 5 },
    { subject: "Effective Communication", hours: 4 },
    { subject: "Mabisang Komunikasyon", hours: 4 },
    { subject: "Life and Career Skills", hours: 4 },
    { subject: "Pag-aaral ng Kasaysayan at Lipunang Pilipino", hours: 4 },
    { subject: "Academic Track Elective", hours: 8 }
  ]
};

const DEFAULT_DATA = {
  teachers: [
    { id: "t1", name: "Joan B. Dayag", scope: "Both", maxHrs: 24, specs: ["MAPEH", "CPAR", "ARAL Program"] },
    { id: "t2", name: "Airish J. Manuel", scope: "JHS", maxHrs: 24, specs: ["Filipino", "ARAL Program"] },
    { id: "t3", name: "Arman P. Puyao", scope: "JHS", maxHrs: 24, specs: ["Mathematics", "TLE", "ARAL Program"] },
    { id: "t4", name: "Glyzle M. Anquiliano", scope: "Both", maxHrs: 24, specs: ["Science", "General Physics 2"] },
    { id: "t5", name: "Risa M. Himson", scope: "JHS", maxHrs: 24, specs: ["Araling Panlipunan"] },
    { id: "t6", name: "Riza S. Arellano", scope: "Both", maxHrs: 24, specs: ["English", "ESP", "Effective Communication", "ARAL Program"] },
    { id: "t7", name: "Shallon H. Pugong", scope: "JHS", maxHrs: 24, specs: ["TLE", "ESP"] },
    { id: "t8", name: "Nover D. Paclit", scope: "Both", maxHrs: 24, specs: ["Mathematics", "General Mathematics", "ARAL Program"] },
    { id: "t9", name: "Apple W. Velasco", scope: "Both", maxHrs: 24, specs: ["Science", "Chemistry 2", "Academic Track Elective"] },
    { id: "t10", name: "Emmarie M. Dapig", scope: "JHS", maxHrs: 24, specs: ["English", "ESP", "ARAL Program"] },
    { id: "t11", name: "Norberta B. Jomocan", scope: "JHS", maxHrs: 24, specs: ["TLE"] },
    { id: "t12", name: "Wilfredo C. Ligmayo", scope: "JHS", maxHrs: 24, specs: ["TLE"] },
    { id: "t13", name: "Rodelio B. Dela Cruz", scope: "JHS", maxHrs: 24, specs: ["TLE"] },
    { id: "t14", name: "Norbin B. Cangsan", scope: "Both", maxHrs: 24, specs: ["MAPEH", "Life and Career Skills"] },
    { id: "t15", name: "Ephraim V. Carino", scope: "JHS", maxHrs: 24, specs: ["ESP", "Araling Panlipunan"] },
    { id: "t16", name: "Tim M. Luyaman", scope: "JHS", maxHrs: 24, specs: ["Araling Panlipunan"] },
    { id: "t17", name: "Kathlyn B. Danghale", scope: "Both", maxHrs: 24, specs: ["Filipino", "Mabisang Komunikasyon", "CPAR"] },
    { id: "t18", name: "Girly Fin B. Cumilang", scope: "SHS", maxHrs: 24, specs: ["General Science"] },
    { id: "t19", name: "Daisy Ann C. Balasya", scope: "SHS", maxHrs: 24, specs: ["Effective Communication", "Academic Track Elective"] },
    { id: "t20", name: "Chester C. Boliquen", scope: "SHS", maxHrs: 28, specs: ["Pag-aaral ng Kasaysayan at Lipunang Pilipino", "TechPro Specialization"] },
    { id: "t21", name: "Ricardo E. Jueves Jr.", scope: "SHS", maxHrs: 24, specs: ["TechPro Specialization", "Work Immersion"] },
    { id: "t22", name: "Bilenia A. Aladog", scope: "SHS", maxHrs: 24, specs: ["TechPro Specialization", "CPAR"] }
  ],
  sections: [
    { id: "s1", level: "JHS", grade: "Grade 7", name: "Grade 7 – Diamond", track: "JHS_CORE", adviser: "Joan B. Dayag" },
    { id: "s2", level: "JHS", grade: "Grade 9", name: "Grade 9 – Pearl", track: "JHS_CORE", adviser: "Airish J. Manuel" },
    { id: "s3", level: "JHS", grade: "Grade 9", name: "Grade 9 – Ruby", track: "JHS_CORE", adviser: "Norberta B. Jomocan" },
    { id: "s4", level: "SHS", grade: "Grade 11", name: "Grade 11 – CITRINE (TechPro)", track: "SHS_TECHPRO", adviser: "Nover D. Paclit" },
    { id: "s5", level: "SHS", grade: "Grade 11", name: "Grade 11 – AZURITE (ACAD)", track: "SHS_ACAD", adviser: "Apple W. Velasco" }
  ],
  slots: [],
  logs: []
};

let state = JSON.parse(localStorage.getItem("scphs_auto_scheduler_v1")) || null;

function saveState() {
  localStorage.setItem("scphs_auto_scheduler_v1", JSON.stringify(state));
}

function addLog(actor, message) {
  const ts = new Date().toLocaleTimeString();
  state.logs.unshift(`[${ts}] [${actor}] ${message}`);
  if (state.logs.length > 150) state.logs.pop();
  saveState();
}

function initApp() {
  if (!state) {
    state = JSON.parse(JSON.stringify(DEFAULT_DATA));
    addLog("SYSTEM", "Initialized SCPHS Automated JHS/SHS Engine with default faculty & sample sections.");
    autoGenerateAll(true);
  }
  refreshAllViews();
}

function resetDemoData() {
  localStorage.removeItem("scphs_auto_scheduler_v1");
  state = null;
  initApp();
}

// Compute conflicts across entire JHS + SHS pool
function getConflictIds() {
  const map = {};
  const conflicts = new Set();
  state.slots.forEach(s => {
    if (!s.teacher || s.teacher === "Unassigned / Open" || s.isSplit) return;
    const key = `${s.teacher}__${s.day}__${s.timeSlot}`;
    if (!map[key]) map[key] = [];
    map[key].push(s.id);
  });
  Object.values(map).forEach(ids => {
    if (ids.length > 1) ids.forEach(id => conflicts.add(id));
  });
  return conflicts;
}

function getTeacherHours(teacherName) {
  return state.slots.filter(s => s.teacher === teacherName).length;
}

function isTeacherFree(teacherName, day, timeSlot, ignoreSlotId = null) {
  return !state.slots.some(s =>
    s.id !== ignoreSlotId &&
    s.teacher === teacherName &&
    s.day === day &&
    s.timeSlot === timeSlot
  );
}

// CORE ONE-CLICK SPECIALIZATION AUTO-ASSIGNMENT ENGINE
function autoGenerateSectionById(sectionId, silent = false) {
  const sec = state.sections.find(x => x.id === sectionId);
  if (!sec) return;

  // Keep locked slots intact; clear unlocked slots for this section
  state.slots = state.slots.filter(s => !(s.sectionId === sectionId && !s.locked));

  const occupiedCells = new Set(
    state.slots.filter(s => s.sectionId === sectionId).map(s => `${s.day}__${s.timeSlot}`)
  );

  // 1. Ensure Monday 7:45 - 8:45 HGP is assigned to Class Adviser unless locked
  if (!occupiedCells.has("Monday__7:45 – 8:45")) {
    state.slots.push({
      id: "slot_" + Math.random().toString(36).slice(2, 9),
      sectionId: sec.id,
      day: "Monday",
      timeSlot: "7:45 – 8:45",
      subject: "HGP",
      teacher: sec.adviser || "Unassigned / Open",
      isSplit: false,
      locked: false
    });
    occupiedCells.add("Monday__7:45 – 8:45");
  }

  const template = CURRICULUM_TEMPLATES[sec.track] || CURRICULUM_TEMPLATES.JHS_CORE;

  // 2. Assign each required subject based on teacher specialization & lowest load
  template.forEach(req => {
    // Count how many locked slots already fulfill this subject
    const existingCount = state.slots.filter(
      s => s.sectionId === sec.id && s.subject === req.subject
    ).length;
    let needed = Math.max(0, req.hours - existingCount);

    // Find eligible teachers by specialization & level scope
    const eligibleTeachers = state.teachers.filter(t =>
      (t.scope === "Both" || t.scope === sec.level) &&
      t.specs.some(sp => sp.toLowerCase() === req.subject.toLowerCase())
    );

    // Iterate over Days & TimeSlots trying to spread across distinct days first
    for (let pass = 0; pass < 2 && needed > 0; pass++) {
      for (const day of DAYS) {
        if (needed <= 0) break;
        const alreadyOnDay = state.slots.some(s => s.sectionId === sec.id && s.day === day && s.subject === req.subject);
        if (pass === 0 && alreadyOnDay) continue;

        for (const ts of TIME_SLOTS) {
          if (needed <= 0) break;
          const cellKey = `${day}__${ts}`;
          if (occupiedCells.has(cellKey)) continue;

          // Sort eligible teachers by fewest current assigned hours
          const candidates = eligibleTeachers
            .filter(t => getTeacherHours(t.name) < t.maxHrs && (req.isSplit || isTeacherFree(t.name, day, ts)))
            .sort((a, b) => getTeacherHours(a.name) - getTeacherHours(b.name));

          const chosenTeacher = candidates.length > 0 ? candidates[0].name : "Unassigned / Open";

          state.slots.push({
            id: "slot_" + Math.random().toString(36).slice(2, 9),
            sectionId: sec.id,
            day,
            timeSlot: ts,
            subject: req.subject,
            teacher: chosenTeacher,
            isSplit: !!req.isSplit,
            locked: false
          });
          occupiedCells.add(cellKey);
          needed--;
        }
      }
    }
  });

  if (!silent) {
    addLog("AUTO-ENGINE", `Auto-assigned schedule for ${sec.name} based on teacher specializations.`);
  }
}

function autoGenerateSection() {
  const secId = document.getElementById("matrixSectionSelect").value;
  autoGenerateSectionById(secId, false);
  saveState();
  refreshAllViews();
}

function autoGenerateAll(silent = false) {
  state.sections.forEach(sec => autoGenerateSectionById(sec.id, true));
  autoResolveConflicts(true);
  if (!silent) {
    addLog("AUTO-ENGINE", `Executed school-wide JHS/SHS auto-assignment across ${state.sections.length} sections (locked slots preserved).`);
  }
  saveState();
  refreshAllViews();
}

// AUTOMATIC WITHIN-SECTION SWAP RESOLVER
function autoResolveConflicts(silent = false) {
  let resolvedCount = 0;
  let conflicts = getConflictIds();

  for (let iter = 0; iter < 5 && conflicts.size > 0; iter++) {
    for (const slotId of Array.from(conflicts)) {
      const slot = state.slots.find(s => s.id === slotId);
      if (!slot || slot.locked || slot.subject === "HGP") continue;

      // Try swapping this slot with another unlocked slot in the same section
      const peerSlots = state.slots.filter(
        p => p.sectionId === slot.sectionId && p.id !== slot.id && !p.locked && p.subject !== "HGP"
      );

      for (const peer of peerSlots) {
        const slotTeacherOkAtPeer = slot.teacher === "Unassigned / Open" || isTeacherFree(slot.teacher, peer.day, peer.timeSlot, slot.id);
        const peerTeacherOkAtSlot = peer.teacher === "Unassigned / Open" || isTeacherFree(peer.teacher, slot.day, slot.timeSlot, peer.id);

        if (slotTeacherOkAtPeer && peerTeacherOkAtSlot) {
          const tmpDay = slot.day, tmpTs = slot.timeSlot;
          slot.day = peer.day; slot.timeSlot = peer.timeSlot;
          peer.day = tmpDay; peer.timeSlot = tmpTs;
          resolvedCount++;
          break;
        }
      }
    }
    conflicts = getConflictIds();
  }

  if (!silent) {
    addLog("AUTO-RESOLVER", `Conflict check complete. Resolved ${resolvedCount} double-booking(s); ${conflicts.size} remaining.`);
    saveState();
    refreshAllViews();
  }
}

// UI RENDERING
function refreshAllViews() {
  const conflicts = getConflictIds();
  document.getElementById("statSections").textContent = state.sections.length;
  document.getElementById("statTeachers").textContent = state.teachers.length;
  document.getElementById("statPeriods").textContent = state.slots.filter(s => s.teacher !== "Unassigned / Open").length;
  document.getElementById("statLocked").textContent = state.slots.filter(s => s.locked).length;

  const cEl = document.getElementById("statConflicts");
  const cCard = document.getElementById("statConflictCard");
  cEl.textContent = conflicts.size;
  cCard.className = "stat-card " + (conflicts.size === 0 ? "ok" : "bad");

  populateSectionDropdowns();
  renderMatrix();
  renderFlatTable();
  renderSectionsTable();
  renderTeachersTable();
  renderLogs();
}

function populateSectionDropdowns() {
  const matSel = document.getElementById("matrixSectionSelect");
  const flatSel = document.getElementById("filterSection");
  const prevMat = matSel.value;
  const prevFlat = flatSel.value;

  matSel.innerHTML = state.sections.map(s => `<option value="${s.id}">${s.name} (${s.level})</option>`).join("");
  if (state.sections.some(s => s.id === prevMat)) matSel.value = prevMat;

  flatSel.innerHTML = `<option value="">All Sections</option>` +
    state.sections.map(s => `<option value="${s.id}">${s.name}</option>`).join("");
  flatSel.value = prevFlat || "";
}

function renderMatrix() {
  const secId = document.getElementById("matrixSectionSelect").value;
  const sec = state.sections.find(s => s.id === secId);
  const tbl = document.getElementById("matrixTable");
  if (!sec) { tbl.innerHTML = ""; return; }

  const badge = document.getElementById("matrixAdviserBadge");
  badge.textContent = `${sec.level} • Adviser: ${sec.adviser || "None"}`;
  badge.className = "badge " + (sec.level === "JHS" ? "badge-jhs" : "badge-shs");

  const conflicts = getConflictIds();
  let html = `<thead><tr><th>Time Slot</th>${DAYS.map(d => `<th>${d}</th>`).join("")}</tr></thead><tbody>`;

  TIME_SLOTS.forEach(ts => {
    html += `<tr><td><strong>${ts}</strong></td>`;
    DAYS.forEach(day => {
      const cellSlots = state.slots.filter(s => s.sectionId === secId && s.day === day && s.timeSlot === ts);
      if (cellSlots.length === 0) {
        html += `<td><div class="slot-box" onclick="openSlotModal(null, '${secId}', '${day}', '${ts}')">
          <div class="slot-subj" style="color:#94a3b8;">+ Open / Assign</div>
          <div class="slot-teach">Click to schedule</div>
        </div></td>`;
      } else {
        html += `<td>` + cellSlots.map(s => {
          const isConf = conflicts.has(s.id);
          const cls = `slot-box ${s.locked ? "locked" : ""} ${isConf ? "conflict" : ""}`;
          return `<div class="${cls}" onclick="openSlotModal('${s.id}')">
            <div class="slot-subj">${s.subject} ${s.locked ? "🔒" : ""} ${isConf ? "⚠️" : ""}</div>
            <div class="slot-teach">${s.teacher}</div>
          </div>`;
        }).join("") + `</td>`;
      }
    });
    html += `</tr>`;
  });
  html += `</tbody>`;
  tbl.innerHTML = html;
}

function renderFlatTable() {
  const lvlF = document.getElementById("filterLevel").value;
  const secF = document.getElementById("filterSection").value;
  const qF = document.getElementById("filterSearch").value.toLowerCase();
  const confOnly = document.getElementById("filterConflictOnly").checked;
  const conflicts = getConflictIds();

  const rows = state.slots.filter(s => {
    const sec = state.sections.find(x => x.id === s.sectionId);
    if (!sec) return false;
    if (lvlF && sec.level !== lvlF) return false;
    if (secF && sec.id !== secF) return false;
    if (confOnly && !conflicts.has(s.id)) return false;
    if (qF && !(s.subject.toLowerCase().includes(qF) || s.teacher.toLowerCase().includes(qF) || sec.name.toLowerCase().includes(qF))) return false;
    return true;
  });

  const tbody = document.getElementById("flatTableBody");
  tbody.innerHTML = rows.map(s => {
    const sec = state.sections.find(x => x.id === s.sectionId);
    const isConf = conflicts.has(s.id);
    const trClass = isConf ? "conflict-row" : (s.locked ? "locked-row" : "");
    const statusBadge = isConf
      ? `<span class="badge badge-conflict">CONFLICT</span>`
      : (s.locked ? `<span class="badge badge-lock">LOCKED</span>` : `<span class="badge badge-ok">OK</span>`);

    return `<tr class="${trClass}">
      <td>${sec.level}</td><td>${sec.grade}</td><td>${sec.name}</td>
      <td>${s.day}</td><td>${s.timeSlot}</td><td><strong>${s.subject}</strong></td>
      <td>${s.teacher}</td><td>${statusBadge}</td>
      <td>
        <button class="btn-secondary btn-sm" onclick="openSlotModal('${s.id}')">Edit</button>
        <button class="btn-warn btn-sm" onclick="toggleLockSlot('${s.id}')">${s.locked ? "Unlock" : "Lock"}</button>
      </td>
    </tr>`;
  }).join("");
}

function renderSectionsTable() {
  const tbody = document.getElementById("sectionsTableBody");
  tbody.innerHTML = state.sections.map(sec => {
    const hrs = state.slots.filter(s => s.sectionId === sec.id && s.teacher !== "Unassigned / Open").length;
    return `<tr>
      <td><span class="badge ${sec.level === "JHS" ? "badge-jhs" : "badge-shs"}">${sec.level}</span></td>
      <td>${sec.grade}</td><td><strong>${sec.name}</strong></td><td>${sec.track}</td>
      <td>${sec.adviser || "—"}</td><td>${hrs} hrs/wk</td>
      <td>
        <button class="btn-primary btn-sm" onclick="autoGenerateSectionById('${sec.id}');saveState();refreshAllViews();">⚡ Auto-Fill</button>
        <button class="btn-secondary btn-sm" onclick="openSectionModal('${sec.id}')">Edit</button>
        <button class="btn-danger btn-sm" onclick="deleteSection('${sec.id}')">Delete</button>
      </td>
    </tr>`;
  }).join("");
}

function renderTeachersTable() {
  const tbody = document.getElementById("teachersTableBody");
  tbody.innerHTML = state.teachers.map(t => {
    const hrs = getTeacherHours(t.name);
    const over = hrs > t.maxHrs;
    return `<tr>
      <td><strong>${t.name}</strong></td>
      <td>${t.scope}</td>
      <td>${t.specs.join(", ")}</td>
      <td>${t.maxHrs}</td>
      <td><strong>${hrs}</strong></td>
      <td><span class="badge ${over ? "badge-conflict" : "badge-ok"}">${over ? "OVERLOAD" : "WITHIN CAP"}</span></td>
      <td>
        <button class="btn-secondary btn-sm" onclick="openTeacherModal('${t.id}')">Edit</button>
        <button class="btn-danger btn-sm" onclick="deleteTeacher('${t.id}')">Delete</button>
      </td>
    </tr>`;
  }).join("");
}

function renderLogs() {
  document.getElementById("logContainer").innerHTML = state.logs
    .map(l => `<div class="log-entry">${l}</div>`).join("");
}

// MODALS & ADMIN CRUD ACTIONS
function openSlotModal(slotId, defaultSecId = null, defaultDay = "Monday", defaultTime = "7:45 – 8:45") {
  const secSel = document.getElementById("slotSectionInput");
  const teachSel = document.getElementById("slotTeacherInput");
  secSel.innerHTML = state.sections.map(s => `<option value="${s.id}">${s.name}</option>`).join("");
  teachSel.innerHTML = `<option value="Unassigned / Open">Unassigned / Open</option>` +
    state.teachers.map(t => `<option value="${t.name}">${t.name} (${t.specs.join("/")})</option>`).join("");

  if (slotId) {
    const s = state.slots.find(x => x.id === slotId);
    document.getElementById("slotModalTitle").textContent = "Edit Schedule Slot (Manual Override)";
    document.getElementById("editSlotId").value = s.id;
    secSel.value = s.sectionId;
    document.getElementById("slotDayInput").value = s.day;
    document.getElementById("slotTimeInput").value = s.timeSlot;
    document.getElementById("slotSubjectInput").value = s.subject;
    teachSel.value = s.teacher;
    document.getElementById("slotSplitInput").checked = !!s.isSplit;
    document.getElementById("slotLockedInput").checked = !!s.locked;
    document.getElementById("deleteSlotBtn").style.display = "inline-block";
  } else {
    document.getElementById("slotModalTitle").textContent = "Add Schedule Slot";
    document.getElementById("editSlotId").value = "";
    if (defaultSecId) secSel.value = defaultSecId;
    document.getElementById("slotDayInput").value = defaultDay;
    document.getElementById("slotTimeInput").value = defaultTime;
    document.getElementById("slotSubjectInput").value = "";
    teachSel.value = "Unassigned / Open";
    document.getElementById("slotSplitInput").checked = false;
    document.getElementById("slotLockedInput").checked = true;
    document.getElementById("deleteSlotBtn").style.display = "none";
  }
  document.getElementById("slotModal").classList.add("open");
}

function saveSlot() {
  const id = document.getElementById("editSlotId").value;
  const payload = {
    sectionId: document.getElementById("slotSectionInput").value,
    day: document.getElementById("slotDayInput").value,
    timeSlot: document.getElementById("slotTimeInput").value,
    subject: document.getElementById("slotSubjectInput").value.trim() || "(Open / Independent Study)",
    teacher: document.getElementById("slotTeacherInput").value,
    isSplit: document.getElementById("slotSplitInput").checked,
    locked: document.getElementById("slotLockedInput").checked
  };
  const sec = state.sections.find(s => s.id === payload.sectionId);

  if (id) {
    const idx = state.slots.findIndex(s => s.id === id);
    state.slots[idx] = { ...state.slots[idx], ...payload };
    addLog("ADMIN-EDIT", `Updated ${sec.name} (${payload.day} ${payload.timeSlot}) -> ${payload.subject} (${payload.teacher}) [Locked: ${payload.locked}]`);
  } else {
    state.slots.push({ id: "slot_" + Math.random().toString(36).slice(2, 9), ...payload });
    addLog("ADMIN-ADD", `Added slot in ${sec.name} (${payload.day} ${payload.timeSlot}) -> ${payload.subject} (${payload.teacher})`);
  }
  saveState();
  closeModal("slotModal");
  refreshAllViews();
}

function deleteCurrentSlot() {
  const id = document.getElementById("editSlotId").value;
  if (!id) return;
  state.slots = state.slots.filter(s => s.id !== id);
  addLog("ADMIN-DEL", `Deleted schedule slot ${id}.`);
  saveState();
  closeModal("slotModal");
  refreshAllViews();
}

function toggleLockSlot(id) {
  const s = state.slots.find(x => x.id === id);
  if (!s) return;
  s.locked = !s.locked;
  addLog("ADMIN-LOCK", `${s.locked ? "Locked" : "Unlocked"} ${s.subject} (${s.day} ${s.timeSlot}).`);
  saveState();
  refreshAllViews();
}

function openSectionModal(secId) {
  const advSel = document.getElementById("secAdviserInput");
  advSel.innerHTML = `<option value="">-- Select Adviser --</option>` +
    state.teachers.map(t => `<option value="${t.name}">${t.name}</option>`).join("");

  if (secId) {
    const sec = state.sections.find(s => s.id === secId);
    document.getElementById("sectionModalTitle").textContent = "Edit Grade Section";
    document.getElementById("editSectionId").value = sec.id;
    document.getElementById("secLevelInput").value = sec.level;
    document.getElementById("secGradeInput").value = sec.grade;
    document.getElementById("secNameInput").value = sec.name;
    document.getElementById("secTrackInput").value = sec.track;
    advSel.value = sec.adviser || "";
  } else {
    document.getElementById("sectionModalTitle").textContent = "Add New Grade Section";
    document.getElementById("editSectionId").value = "";
    document.getElementById("secNameInput").value = "";
    advSel.value = "";
  }
  document.getElementById("sectionModal").classList.add("open");
}

function saveSection() {
  const id = document.getElementById("editSectionId").value;
  const payload = {
    level: document.getElementById("secLevelInput").value,
    grade: document.getElementById("secGradeInput").value,
    name: document.getElementById("secNameInput").value.trim(),
    track: document.getElementById("secTrackInput").value,
    adviser: document.getElementById("secAdviserInput").value
  };
  if (!payload.name) return alert("Please enter a section name.");

  let targetId = id;
  if (id) {
    const idx = state.sections.findIndex(s => s.id === id);
    state.sections[idx] = { ...state.sections[idx], ...payload };
    addLog("ADMIN-SEC", `Updated section ${payload.name} (${payload.level}).`);
  } else {
    targetId = "sec_" + Math.random().toString(36).slice(2, 9);
    state.sections.push({ id: targetId, ...payload });
    addLog("ADMIN-SEC", `Added new section ${payload.name} (${payload.level}).`);
  }

  if (document.getElementById("secAutoFillNow").checked) {
    autoGenerateSectionById(targetId, false);
  }
  saveState();
  closeModal("sectionModal");
  refreshAllViews();
}

function deleteSection(secId) {
  const sec = state.sections.find(s => s.id === secId);
  if (!sec || !confirm(`Delete section "${sec.name}" and all its scheduled slots?`)) return;
  state.sections = state.sections.filter(s => s.id !== secId);
  state.slots = state.slots.filter(s => s.sectionId !== secId);
  addLog("ADMIN-DEL", `Deleted section ${sec.name} and freed its teacher hours.`);
  saveState();
  refreshAllViews();
}

function openTeacherModal(teachId) {
  if (teachId) {
    const t = state.teachers.find(x => x.id === teachId);
    document.getElementById("teacherModalTitle").textContent = "Edit Teacher";
    document.getElementById("editTeacherId").value = t.id;
    document.getElementById("teachNameInput").value = t.name;
    document.getElementById("teachScopeInput").value = t.scope;
    document.getElementById("teachMaxHrsInput").value = t.maxHrs;
    document.getElementById("teachSpecsInput").value = t.specs.join(", ");
  } else {
    document.getElementById("teacherModalTitle").textContent = "Add Teacher";
    document.getElementById("editTeacherId").value = "";
    document.getElementById("teachNameInput").value = "";
    document.getElementById("teachScopeInput").value = "Both";
    document.getElementById("teachMaxHrsInput").value = 24;
    document.getElementById("teachSpecsInput").value = "";
  }
  document.getElementById("teacherModal").classList.add("open");
}

function saveTeacher() {
  const id = document.getElementById("editTeacherId").value;
  const payload = {
    name: document.getElementById("teachNameInput").value.trim(),
    scope: document.getElementById("teachScopeInput").value,
    maxHrs: parseInt(document.getElementById("teachMaxHrsInput").value, 10) || 24,
    specs: document.getElementById("teachSpecsInput").value.split(",").map(x => x.trim()).filter(Boolean)
  };
  if (!payload.name) return alert("Teacher name is required.");

  if (id) {
    const idx = state.teachers.findIndex(t => t.id === id);
    const oldName = state.teachers[idx].name;
    state.teachers[idx] = { ...state.teachers[idx], ...payload };
    // Sync teacher name rename across existing schedule slots
    state.slots.forEach(s => { if (s.teacher === oldName) s.teacher = payload.name; });
    addLog("ADMIN-TEACH", `Updated teacher ${payload.name} [${payload.specs.join(", ")}].`);
  } else {
    state.teachers.push({ id: "t_" + Math.random().toString(36).slice(2, 9), ...payload });
    addLog("ADMIN-TEACH", `Added teacher ${payload.name} [${payload.specs.join(", ")}].`);
  }
  saveState();
  closeModal("teacherModal");
  refreshAllViews();
}

function deleteTeacher(teachId) {
  const t = state.teachers.find(x => x.id === teachId);
  if (!t || !confirm(`Remove teacher "${t.name}"? Their slots will revert to Unassigned.`)) return;
  state.teachers = state.teachers.filter(x => x.id !== teachId);
  state.slots.forEach(s => { if (s.teacher === t.name) s.teacher = "Unassigned / Open"; });
  addLog("ADMIN-DEL", `Removed teacher ${t.name}.`);
  saveState();
  refreshAllViews();
}

// EXPORT PORTAL FLAT CSV (Matches SCPHS Portal UI Importer Schema)
function exportPortalCSV() {
  const conflicts = getConflictIds();
  const headers = ["Record_ID", "Level", "Grade", "Section", "Day", "Time_Slot", "Subject", "Teacher", "Block_Type", "Conflict_Check"];
  const lines = [headers.join(",")];

  state.slots.forEach((s, idx) => {
    const sec = state.sections.find(x => x.id === s.sectionId);
    if (!sec) return;
    const bType = s.teacher === "Unassigned / Open" ? "Open / Study" : (s.isSplit ? "Team / Track Split" : (s.subject === "HGP" ? "HGP" : "Regular Class"));
    const status = conflicts.has(s.id) ? "CONFLICT!" : "OK";
    const row = [
      `SCPHS-${String(idx + 1).padStart(4, "0")}`,
      sec.level, sec.grade, sec.name, s.day, s.timeSlot, s.subject, s.teacher, bType, status
    ].map(v => `"${String(v).replace(/"/g, '""')}"`);
    lines.push(row.join(","));
  });

  downloadBlob(lines.join("\n"), "SCPHS_Portal_UI_Import_AutoGenerated.csv", "text/csv;charset=utf-8;");
  addLog("EXPORT", "Exported Portal_UI_Import CSV ready for School Portal Importer.");
  renderLogs();
}

function exportBackupJSON() {
  downloadBlob(JSON.stringify(state, null, 2), "SCPHS_Scheduler_Backup.json", "application/json");
}

function downloadBlob(content, filename, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function switchTab(tabKey, btn) {
  document.querySelectorAll(".tab").forEach(b => b.classList.remove("active"));
  document.querySelectorAll(".panel").forEach(p => p.classList.remove("active"));
  btn.classList.add("active");
  document.getElementById("panel-" + tabKey).classList.add("active");
}

function closeModal(id) { document.getElementById(id).classList.remove("open"); }
function clearLogs() { state.logs = []; saveState(); renderLogs(); }

initApp();
