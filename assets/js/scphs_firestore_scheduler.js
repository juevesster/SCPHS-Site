// SCPHS Firestore Adapter + Automated JHS/SHS Class Program Engine (Multi-Term + Legacy Support)
// Drop-in module for assets/js/scphs_firestore_scheduler.js
// Compatible with modular Firebase v10+ SDK passed via window.SCPHS_FIREBASE = { db, auth, fs }

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
const TIME_SLOTS = [
  "7:45 – 8:45",
  "8:45 – 9:45",
  "10:00 – 11:00",
  "11:00 – 12:00",
  "1:00 – 2:00",
  "2:00 – 3:00",
  "3:00 – 4:00"
];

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
  schoolYear: "2026-2027",
  activeTerm: 3, // 1, 2, 3, or "legacy"
  includeLegacyInTerm: true,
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

let ACTIVE_TERM = 3; // 1, 2, 3, or "legacy"
let INCLUDE_LEGACY = true;
let state = null;

function storageKey(term = ACTIVE_TERM) {
  return `scphs_auto_scheduler_term_${term}_v2`;
}

function loadLocalState(term = ACTIVE_TERM) {
  try {
    return JSON.parse(localStorage.getItem(storageKey(term)));
  } catch (e) {
    return null;
  }
}

state = loadLocalState(ACTIVE_TERM);

function getFb() {
  const fb = window.SCPHS_FIREBASE;
  if (!fb || !fb.db || !fb.fs) return null;
  return fb;
}

function saveLocalState() {
  if (!state) return;
  try {
    state.activeTerm = ACTIVE_TERM;
    state.includeLegacyInTerm = INCLUDE_LEGACY;
    localStorage.setItem(storageKey(ACTIVE_TERM), JSON.stringify(state));
  } catch (e) {
    console.warn("localStorage save skipped:", e);
  }
}

function formatTermLabel(term = ACTIVE_TERM) {
  return term === "legacy" ? "Legacy / Untagged" : `Term ${term}`;
}

function addLog(actor, message) {
  if (!state) return;
  if (!Array.isArray(state.logs)) state.logs = [];
  const ts = new Date().toLocaleTimeString();
  state.logs.unshift(`[${ts}] [${formatTermLabel()}] [${actor}] ${message}`);
  if (state.logs.length > 200) state.logs.pop();
  saveLocalState();
}

function matchesSelectedTerm(docData, term = ACTIVE_TERM, includeLegacy = INCLUDE_LEGACY) {
  const rawTerm = docData.term;
  const isLegacy = rawTerm === undefined || rawTerm === null || rawTerm === "" || Number(rawTerm) === 0 || String(rawTerm).toLowerCase() === "legacy";

  if (term === "legacy") {
    return isLegacy;
  }
  if (isLegacy) {
    return Boolean(includeLegacy);
  }
  return Number(rawTerm) === Number(term);
}

async function syncToFirestore() {
  saveLocalState();
  const fb = getFb();
  if (!fb) return { ok: false, reason: "Firestore not bound (localStorage active)" };

  const { db, auth, fs } = fb;
  const uid = auth && auth.currentUser ? auth.currentUser.uid : null;
  const email = auth && auth.currentUser ? auth.currentUser.email : null;

  if (!uid) {
    return { ok: false, reason: "Please sign in as Admin/Staff first before syncing to Firestore." };
  }

  const targetTermValue = ACTIVE_TERM === "legacy" ? 3 : Number(ACTIVE_TERM);

  try {
    await fs.setDoc(fs.doc(db, "config", "class_program_automation"), {
      schoolYear: state.schoolYear || "2026-2027",
      lastSyncedTerm: ACTIVE_TERM,
      sections: state.sections,
      teachers: state.teachers,
      recentLogs: state.logs.slice(0, 50),
      updatedAt: fs.serverTimestamp(),
      updatedByUid: uid,
      updatedByEmail: email
    }, { merge: true });

    const batch = fs.writeBatch(db);
    state.slots.forEach((slot) => {
      const sec = state.sections.find((s) => s.id === slot.sectionId);
      if (!sec) return;
      const entryRef = fs.doc(db, "classes", sec.id, "program", slot.id);
      batch.set(entryRef, {
        entryId: slot.id,
        classId: sec.id,
        term: targetTermValue,
        level: sec.level,
        grade: sec.grade,
        section: sec.name,
        day: slot.day,
        timeSlot: slot.timeSlot,
        subject: slot.subject,
        teacher: slot.teacher,
        teacherName: slot.teacher === "Unassigned / Open" ? "" : slot.teacher,
        isSplit: !!slot.isSplit,
        locked: !!slot.locked,
        updatedAt: fs.serverTimestamp(),
        updatedByUid: uid
      }, { merge: true });
    });

    const conflicts = getConflictIds();
    const conflictDetails = state.slots
      .filter((s) => conflicts.has(s.id))
      .map((s) => {
        const sec = state.sections.find((x) => x.id === s.sectionId);
        return {
          slotId: s.id,
          term: targetTermValue,
          section: sec ? sec.name : s.sectionId,
          day: s.day,
          timeSlot: s.timeSlot,
          subject: s.subject,
          teacher: s.teacher
        };
      });

    batch.set(fs.doc(db, "conflict_resolutions", `latest_scan_term_${targetTermValue}`), {
      term: targetTermValue,
      conflictCount: conflictDetails.length,
      conflicts: conflictDetails,
      scannedAt: fs.serverTimestamp(),
      scannedByUid: uid
    }, { merge: true });

    await batch.commit();
    addLog("FIRESTORE-SYNC", `Synced ${state.sections.length} sections & ${state.slots.length} entries to Firestore (${formatTermLabel()} → term ${targetTermValue}).`);
    return { ok: true };
  } catch (err) {
    addLog("FIRESTORE-ERR", err.message || String(err));
    return { ok: false, reason: err.message || String(err) };
  }
}

async function importFromPortalCollections(existingConfig = null) {
  const fb = getFb();
  if (!fb) return false;
  const { db, fs } = fb;

  try {
    const [clsSnap, usrSnap] = await Promise.all([
      fs.getDocs(fs.collection(db, "classes")),
      fs.getDocs(fs.collection(db, "users"))
    ]);

    const importedSections = [];
    clsSnap.forEach((docSnap) => {
      const c = docSnap.data();
      const gradeStr = String(c.gradeLevel || "");
      const isSHS = /grade\s*(11|12)|\bshs\b/i.test(gradeStr);
      const curr = String(c.curriculum || "");
      const track = isSHS
        ? (/techpro|tvl/i.test(curr) ? "SHS_TECHPRO" : "SHS_ACAD")
        : "JHS_CORE";

      importedSections.push({
        id: docSnap.id,
        level: isSHS ? "SHS" : "JHS",
        grade: gradeStr || (isSHS ? "Grade 11" : "Grade 7"),
        name: c.classLabel || `${c.gradeLevel || ""} – ${c.section || docSnap.id}`.trim(),
        track,
        adviser: c.adviserName || ""
      });
    });

    const importedTeachers = [];
    usrSnap.forEach((docSnap) => {
      const u = docSnap.data();
      const role = String(u.primaryRole || u.role || "").toLowerCase();
      if (!["teacher", "admin"].includes(role)) return;
      if (u.active === false || u.disabled === true) return;
      const name = String(u.name || u.email || "").trim();
      if (!name || /^(visitor|visitors|test|demo|guest|welcome)\b/i.test(name)) return;

      const levels = Array.isArray(u.teachingLevels) && u.teachingLevels.length ? u.teachingLevels : ["Both"];
      const scope = levels.includes("Both") || (levels.includes("JHS") && levels.includes("SHS"))
        ? "Both"
        : (levels[0] || "Both");

      const specs = [
        ...(Array.isArray(u.subjectCodes) ? u.subjectCodes : []),
        ...(Array.isArray(u.specializations) ? u.specializations : [])
      ];

      importedTeachers.push({
        id: docSnap.id,
        name,
        scope,
        maxHrs: Number(u.maxWeeklyHours) || 24,
        specs: specs.length ? Array.from(new Set(specs)) : ["General"]
      });
    });

    const sectionsList = (existingConfig && Array.isArray(existingConfig.sections) && existingConfig.sections.length)
      ? existingConfig.sections
      : (importedSections.length ? importedSections : DEFAULT_DATA.sections);

    const teachersList = (existingConfig && Array.isArray(existingConfig.teachers) && existingConfig.teachers.length)
      ? existingConfig.teachers
      : (importedTeachers.length ? importedTeachers : DEFAULT_DATA.teachers);

    if (sectionsList.length > 0) {
      state = {
        schoolYear: (existingConfig && existingConfig.schoolYear) || "2026-2027",
        activeTerm: ACTIVE_TERM,
        includeLegacyInTerm: INCLUDE_LEGACY,
        sections: sectionsList,
        teachers: teachersList,
        slots: [],
        logs: (existingConfig && Array.isArray(existingConfig.recentLogs)) ? existingConfig.recentLogs : []
      };

      for (const sec of state.sections) {
        const progSnap = await fs.getDocs(fs.collection(db, "classes", sec.id, "program"));
        progSnap.forEach((docSnap) => {
          const d = docSnap.data();
          if (!matchesSelectedTerm(d, ACTIVE_TERM, INCLUDE_LEGACY)) return;
          state.slots.push({
            id: d.entryId || docSnap.id,
            sectionId: sec.id,
            term: d.term ?? null,
            day: d.day || "Monday",
            timeSlot: d.timeSlot || d.timeSlotId || "7:45 – 8:45",
            subject: d.subject || d.subjectName || "Subject",
            teacher: d.teacherName || d.teacher || "Unassigned / Open",
            isSplit: !!d.isSplit,
            locked: !!d.locked
          });
        });
      }

      addLog("PORTAL-LOAD", `Loaded ${state.sections.length} section(s) and ${state.slots.length} slot(s) for ${formatTermLabel()}${INCLUDE_LEGACY && ACTIVE_TERM !== "legacy" ? " (+ legacy)" : ""}.`);
      saveLocalState();
      return true;
    }
  } catch (err) {
    console.warn("Portal collection import skipped:", err);
  }
  return false;
}

async function loadFromFirestore() {
  const fb = getFb();
  if (!fb) return false;
  const { db, fs } = fb;

  try {
    const cfgSnap = await fs.getDoc(fs.doc(db, "config", "class_program_automation"));
    const cfgData = cfgSnap.exists() ? cfgSnap.data() : null;
    return await importFromPortalCollections(cfgData);
  } catch (err) {
    console.warn("Firestore load fallback to local:", err);
    return false;
  }
}

function getConflictIds() {
  const map = {};
  const conflicts = new Set();
  if (!state || !Array.isArray(state.slots)) return conflicts;
  state.slots.forEach((s) => {
    const slotText = `${s.timeSlot || ""} ${s.subject || ""}`.toLowerCase();
    const isSplitBlock = Boolean(s.isSplit) || /\b(aral|split|team)\b/.test(slotText);
    if (!s.teacher || s.teacher === "Unassigned / Open" || isSplitBlock) return;
    const key = `${s.teacher}__${s.day}__${s.timeSlot}`;
    if (!map[key]) map[key] = [];
    map[key].push(s.id);
  });
  Object.values(map).forEach((ids) => {
    if (ids.length > 1) ids.forEach((id) => conflicts.add(id));
  });
  return conflicts;
}

function getTeacherHours(teacherName) {
  if (!state || !Array.isArray(state.slots)) return 0;
  return state.slots.filter((s) => s.teacher === teacherName).length;
}

function isTeacherFree(teacherName, day, timeSlot, ignoreSlotId = null) {
  return !state.slots.some(
    (s) =>
      s.id !== ignoreSlotId &&
      s.teacher === teacherName &&
      s.day === day &&
      s.timeSlot === timeSlot
  );
}

function autoGenerateSectionById(sectionId, silent = false) {
  const sec = state.sections.find((x) => x.id === sectionId);
  if (!sec) return;

  const termVal = ACTIVE_TERM === "legacy" ? 3 : Number(ACTIVE_TERM);
  state.slots = state.slots.filter((s) => !(s.sectionId === sectionId && !s.locked));
  const occupiedCells = new Set(
    state.slots.filter((s) => s.sectionId === sectionId).map((s) => `${s.day}__${s.timeSlot}`)
  );

  if (!occupiedCells.has("Monday__7:45 – 8:45")) {
    state.slots.push({
      id: "slot_" + Math.random().toString(36).slice(2, 9),
      sectionId: sec.id,
      term: termVal,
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
  template.forEach((req) => {
    const existingCount = state.slots.filter(
      (s) => s.sectionId === sec.id && s.subject === req.subject
    ).length;
    let needed = Math.max(0, req.hours - existingCount);

    const eligibleTeachers = state.teachers.filter(
      (t) =>
        (t.scope === "Both" || t.scope === sec.level) &&
        t.specs.some((sp) => sp.toLowerCase() === req.subject.toLowerCase())
    );

    for (let pass = 0; pass < 2 && needed > 0; pass++) {
      for (const day of DAYS) {
        if (needed <= 0) break;
        const alreadyOnDay = state.slots.some(
          (s) => s.sectionId === sec.id && s.day === day && s.subject === req.subject
        );
        if (pass === 0 && alreadyOnDay) continue;

        for (const ts of TIME_SLOTS) {
          if (needed <= 0) break;
          const cellKey = `${day}__${ts}`;
          if (occupiedCells.has(cellKey)) continue;

          const candidates = eligibleTeachers
            .filter(
              (t) =>
                getTeacherHours(t.name) < t.maxHrs &&
                (req.isSplit || isTeacherFree(t.name, day, ts))
            )
            .sort((a, b) => getTeacherHours(a.name) - getTeacherHours(b.name));

          const chosenTeacher = candidates.length > 0 ? candidates[0].name : "Unassigned / Open";
          state.slots.push({
            id: "slot_" + Math.random().toString(36).slice(2, 9),
            sectionId: sec.id,
            term: termVal,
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
    addLog("AUTO-ENGINE", `Auto-assigned ${sec.name} from teacher specializations.`);
  }
}

function autoResolveConflicts(silent = false) {
  let resolvedCount = 0;
  let conflicts = getConflictIds();

  for (let iter = 0; iter < 5 && conflicts.size > 0; iter++) {
    for (const slotId of Array.from(conflicts)) {
      const slot = state.slots.find((s) => s.id === slotId);
      if (!slot || slot.locked || slot.subject === "HGP") continue;

      const peerSlots = state.slots.filter(
        (p) =>
          p.sectionId === slot.sectionId &&
          p.id !== slot.id &&
          !p.locked &&
          p.subject !== "HGP"
      );

      for (const peer of peerSlots) {
        const slotOk =
          slot.teacher === "Unassigned / Open" ||
          isTeacherFree(slot.teacher, peer.day, peer.timeSlot, slot.id);
        const peerOk =
          peer.teacher === "Unassigned / Open" ||
          isTeacherFree(peer.teacher, slot.day, slot.timeSlot, peer.id);

        if (slotOk && peerOk) {
          const tmpDay = slot.day;
          const tmpTs = slot.timeSlot;
          slot.day = peer.day;
          slot.timeSlot = peer.timeSlot;
          peer.day = tmpDay;
          peer.timeSlot = tmpTs;
          resolvedCount++;
          break;
        }
      }
    }
    conflicts = getConflictIds();
  }

  if (!silent) {
    addLog("AUTO-RESOLVER", `Resolved ${resolvedCount} conflict(s); ${conflicts.size} remaining.`);
  }
}

async function setTerm(term, includeLegacy = INCLUDE_LEGACY, onRender = null, forceRemote = true) {
  ACTIVE_TERM = term === "legacy" ? "legacy" : Number(term);
  INCLUDE_LEGACY = Boolean(includeLegacy);
  state = loadLocalState(ACTIVE_TERM);

  if (!state || !Array.isArray(state.sections)) {
    state = JSON.parse(JSON.stringify(DEFAULT_DATA));
    state.activeTerm = ACTIVE_TERM;
    state.includeLegacyInTerm = INCLUDE_LEGACY;
  }

  if (forceRemote) {
    await loadFromFirestore();
  }

  saveLocalState();
  if (typeof onRender === "function") onRender(state);
}

async function initSchedulerEngine(onRender, options = {}) {
  if (options.term !== undefined) {
    ACTIVE_TERM = options.term === "legacy" ? "legacy" : Number(options.term);
  }
  if (options.includeLegacy !== undefined) {
    INCLUDE_LEGACY = Boolean(options.includeLegacy);
  }

  state = loadLocalState(ACTIVE_TERM);
  if (!state || !Array.isArray(state.sections)) {
    state = JSON.parse(JSON.stringify(DEFAULT_DATA));
  }
  const loadedRemote = await loadFromFirestore();
  if (!loadedRemote && state.slots.length === 0) {
    state.sections.forEach((sec) => autoGenerateSectionById(sec.id, true));
    autoResolveConflicts(true);
    addLog("SYSTEM", `Initialized default JHS/SHS schedule for ${formatTermLabel()}.`);
  }
  saveLocalState();
  if (typeof onRender === "function") onRender(state);
}

window.SCPHS_SCHEDULER = {
  DAYS,
  TIME_SLOTS,
  CURRICULUM_TEMPLATES,
  getActiveTerm: () => ACTIVE_TERM,
  getIncludeLegacy: () => INCLUDE_LEGACY,
  setTerm,
  getState: () => state,
  initSchedulerEngine,
  autoGenerateSectionById,
  autoResolveConflicts,
  getConflictIds,
  getTeacherHours,
  addLog,
  syncToFirestore,
  loadFromFirestore
};
