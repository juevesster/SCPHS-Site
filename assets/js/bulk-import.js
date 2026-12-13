// ============================================================
// bulk-import.js
// Refactored Firestore writers, catalog resolvers, and DepEd
// DO 005, s. 2024 cross-level (JHS + SHS) Term 3 auto-assigner
// ============================================================

(function () {
  "use strict";

  const DEPED_LIMITS = {
    MAX_ORDINARY_WEEKLY_MINS: 1800, // 30.00 hrs/week (6.00 hrs/day)
    ADVISORY_WEEKLY_MINS: 300,      // 5.00 hrs/week (1.00 hr/day) equivalent (includes HGP)
    MAX_OVERLOAD_WEEKLY_MINS: 600,  // +10.00 hrs/week (+2.00 hrs/day) overload ceiling
  };

  const EXCLUDED_TEACHER_NAMES = new Set([
    "visitors",
    "visitors view",
    "welcome to scphs",
    "renee aleman",
    "renee frances dela cruz aleman",
  ]);

  const NON_TEACHING_KEYWORDS = [
    "guidance",
    "counselor",
    "counsellor",
    "non-teaching",
    "nonteaching",
    "librarian",
    "nurse",
    "registrar",
    "administrative officer",
    "utility",
    "guard",
  ];

  function isRealTeacherAccount(u) {
    if (typeof window.bkIsRealTeacher === "function") {
      return window.bkIsRealTeacher(u);
    }
    if (!u) return false;
    const role = String(u.primaryRole || u.role || "student").toLowerCase();
    if (!["teacher", "admin"].includes(role)) return false;
    if (u.active === false || u.disabled === true || u.isPlaceholder === true) return false;
    if (u.isTeacher === false || u.excludeFromSchedule === true || u.nonTeaching === true) return false;

    const displayName = String(u.name || u.email || "").trim().toLowerCase();
    if (!displayName || EXCLUDED_TEACHER_NAMES.has(displayName)) return false;
    if (/^(visitor|visitors|test|demo|guest|welcome)\b/i.test(displayName)) return false;

    const metaBlob = [
      u.designation,
      u.position,
      u.title,
      u.department,
      u.staffType,
      u.roleLabel,
      ...(Array.isArray(u.roles) ? u.roles : []),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    if (NON_TEACHING_KEYWORDS.some(kw => metaBlob.includes(kw))) return false;
    return true;
  }

  async function getFirestoreDeps() {
    const { db } = await import("./firebase-config.js");
    const fs = await import("https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js");
    return { db, fs };
  }

  async function loadCatalogs(db, fs) {
    const { ensureTimeSlotsExist, loadTimeSlots } = await import("./schedule-config.js");

    let slots = window.TIME_SLOTS || [];
    if (!slots.length) {
      try {
        slots = await ensureTimeSlotsExist();
      } catch {
        slots = (await loadTimeSlots()) || [];
      }
      window.TIME_SLOTS = slots;
    }

    const [subjSnap, userSnap] = await Promise.all([
      fs.getDocs(fs.collection(db, "subjects")),
      fs.getDocs(fs.collection(db, "users")),
    ]);

    const subjects = subjSnap.docs.map(d => ({ id: d.id, ...d.data() }));
    const users = userSnap.docs
      .map(d => ({ uid: d.id, ...d.data() }))
      .filter(isRealTeacherAccount);

    return { slots, subjects, users };
  }

  function resolveSlotId(start, end, slots) {
    const key = `${start}-${end}`;
    const match = (slots || []).find(s => `${s.start}-${s.end}` === key);
    return match ? match.id : null;
  }

  function resolveSubject(rawSubject, gradeLevel, subjects) {
    const clean = String(rawSubject || "").trim();
    if (!clean) return { code: "", displayName: "", specialization: "" };

    const lower = clean.toLowerCase();
    const gradeNum = (String(gradeLevel || "").match(/\d+/) || [""])[0];

    let hit = subjects.find(s => String(s.code || s.id || "").toLowerCase() === lower);

    if (!hit && gradeNum) {
      hit = subjects.find(
        s =>
          String(s.displayName || "").toLowerCase().startsWith(lower) &&
          String(s.code || s.id || "").endsWith(gradeNum)
      );
    }

    if (!hit) {
      hit = subjects.find(s => String(s.displayName || "").toLowerCase() === lower);
    }

    return hit
      ? {
          code: hit.code || hit.id,
          displayName: hit.displayName || clean,
          specialization: hit.specialization || "",
        }
      : { code: clean, displayName: clean, specialization: "" };
  }

  function resolveTeacher(rawName, users) {
    const clean = String(rawName || "").trim();
    if (!clean) return { uid: "", name: "" };

    const lower = clean.toLowerCase();
    if (EXCLUDED_TEACHER_NAMES.has(lower)) {
      return { uid: "", name: clean };
    }

    const eligibleUsers = (users || []).filter(isRealTeacherAccount);

    // 1. Exact full name or email match
    let hit = eligibleUsers.find(
      u =>
        String(u.name || "").toLowerCase().trim() === lower ||
        String(u.email || "").toLowerCase().trim() === lower
    );

    // 2. Unambiguous exact last-name token match
    if (!hit) {
      const parts = lower.split(/\s+/).filter(Boolean);
      const last = parts[parts.length - 1];
      if (last && last.length > 2) {
        const candidates = eligibleUsers.filter(u => {
          const uTokens = String(u.name || "").toLowerCase().trim().split(/\s+/);
          return uTokens.includes(last);
        });
        if (candidates.length === 1) hit = candidates[0];
      }
    }

    return hit ? { uid: hit.uid, name: hit.name || clean } : { uid: "", name: clean };
  }

  function inferLevel(gradeLevel) {
    return /grade\s*(11|12)|\bshs\b/i.test(String(gradeLevel || "")) ? "SHS" : "JHS";
  }

  async function importSheets(sheets, term, onProgress) {
    const { db, fs } = await getFirestoreDeps();
    const { slots, subjects, users } = await loadCatalogs(db, fs);
    const classMap = new Map((window.bkClasses || []).map(c => [c.id, c]));

    let classesImported = 0;
    let inserted = 0;
    let skipped = 0;
    let errors = 0;

    for (let i = 0; i < sheets.length; i++) {
      const s = sheets[i];
      if (!s.classId || !s.entries?.length) continue;

      if (onProgress) onProgress(i + 1, sheets.length, s.className || s.sheetName);

      try {
        const clsInfo = classMap.get(s.classId) || {};
        const colRef = fs.collection(db, "classes", s.classId, "program");
        const existingSnap = await fs.getDocs(colRef);
        const existingKeys = new Set();

        existingSnap.forEach(d => {
          const e = d.data();
          if (Number(e.term) === Number(term)) {
            existingKeys.add(`${e.day}|${e.timeSlotId}|${e.subject}|${e.teacherUid || e.teacherName || ""}`);
          }
        });

        let classInserted = 0;

        for (const e of s.entries) {
          const slotId = resolveSlotId(e.slotStart, e.slotEnd, slots);
          if (!slotId) {
            errors++;
            continue;
          }

          const subj = resolveSubject(e.subject, clsInfo.gradeLevel, subjects);
          const tchr = resolveTeacher(e.teacher, users);
          const key = `${e.day}|${slotId}|${subj.code}|${tchr.uid || tchr.name}`;

          if (existingKeys.has(key)) {
            skipped++;
            continue;
          }

          try {
            await fs.addDoc(colRef, {
              day: e.day,
              timeSlotId: slotId,
              term: Number(term),
              subject: subj.code,
              subjectName: subj.displayName,
              teacherUid: tchr.uid,
              teacherName: tchr.name,
              specialization: e.specialization || subj.specialization || "",
              room: "",
              entryType: "primary",
              groupIndex: 0,
              notes: "",
              createdAt: fs.serverTimestamp(),
              updatedAt: fs.serverTimestamp(),
              createdBy: window.bkUser?.email || "",
            });
            inserted++;
            classInserted++;
            existingKeys.add(key);
          } catch (err) {
            console.error("[bulk-import] failed to insert:", err);
            errors++;
          }
        }

        if (classInserted > 0) classesImported++;
      } catch (err) {
        console.error("[bulk-import] failed on sheet:", s.sheetName, err);
        errors++;
      }
    }

    return { classesImported, inserted, skipped, errors };
  }

  async function bulkCopyTerms(classes, fromTerm, toTerms, onProgress) {
    const { db, fs } = await getFirestoreDeps();

    let classesProcessed = 0;
    let totalCopied = 0;
    let totalSkipped = 0;
    let errors = 0;

    for (let i = 0; i < classes.length; i++) {
      const cls = classes[i];
      if (onProgress) {
        onProgress(i + 1, classes.length, cls.classLabel, { copied: totalCopied, skipped: totalSkipped });
      }

      try {
        const colRef = fs.collection(db, "classes", cls.id, "program");
        const allSnap = await fs.getDocs(colRef);
        const all = allSnap.docs.map(d => ({ id: d.id, ...d.data() }));

        const sourceEntries = all.filter(e => Number(e.term) === Number(fromTerm));
        if (!sourceEntries.length) continue;

        for (const toTerm of toTerms) {
          const targetEntries = all.filter(e => Number(e.term) === Number(toTerm));
          const targetKeys = new Set(
            targetEntries.map(e => `${e.day}|${e.timeSlotId}|${e.subject}|${e.teacherUid || e.teacherName || ""}`)
          );

          for (const e of sourceEntries) {
            const key = `${e.day}|${e.timeSlotId}|${e.subject}|${e.teacherUid || e.teacherName || ""}`;
            if (targetKeys.has(key)) {
              totalSkipped++;
              continue;
            }

            try {
              await fs.addDoc(colRef, {
                day: e.day,
                timeSlotId: e.timeSlotId,
                term: Number(toTerm),
                subject: e.subject || "",
                subjectName: e.subjectName || e.subject || "",
                teacherUid: e.teacherUid || "",
                teacherName: e.teacherName || "",
                specialization: e.specialization || "",
                room: e.room || "",
                entryType: e.entryType || "primary",
                groupIndex: e.groupIndex || 0,
                notes: e.notes || "",
                createdAt: fs.serverTimestamp(),
                updatedAt: fs.serverTimestamp(),
                createdBy: window.bkUser?.email || "",
                copiedFromTerm: Number(fromTerm),
              });
              totalCopied++;
              targetKeys.add(key);
            } catch (err) {
              console.error("[bulk-copy] insert failed:", err);
              errors++;
            }
          }
        }

        classesProcessed++;
      } catch (err) {
        console.error("[bulk-copy] failed on class:", cls.classLabel, err);
        errors++;
      }
    }

    return { classesProcessed, totalCopied, totalSkipped, errors };
  }

  /**
   * Builds Term 3 across JHS & SHS from Term 2 while respecting:
   * - Existing Term 3 schedules (kept intact as busy slots)
   * - Term 2 carry-over for unchanged subjects (unless teacher is busy or over 30h cap)
   * - Subject code replacements (picks a qualified, conflict-free teacher)
   * - DepEd DO 005, s. 2024 workload balancing (30h/wk ordinary cap; 5h/wk adviser credit)
   */
  async function generateTerm3Balanced(
    allClasses,
    targetClassIds = null,
    subjectReplacements = {},
    { dryRun = true, prebuiltPlan = null, onProgress } = {}
  ) {
    const { db, fs } = await getFirestoreDeps();
    const { slots, subjects, users } = await loadCatalogs(db, fs);
    const slotMap = new Map(slots.map(s => [s.id, s]));

    if (!dryRun && Array.isArray(prebuiltPlan) && prebuiltPlan.length) {
      let saved = 0;
      let errors = 0;
      for (let i = 0; i < prebuiltPlan.length; i++) {
        const p = prebuiltPlan[i];
        if (onProgress) onProgress(i + 1, prebuiltPlan.length, `Saving ${p.classLabel} (${p.subject})…`);
        try {
          const { classId, classLabel, source, ...docData } = p;
          await fs.addDoc(fs.collection(db, "classes", classId, "program"), {
            ...docData,
            notes: "",
            createdAt: fs.serverTimestamp(),
            updatedAt: fs.serverTimestamp(),
            createdBy: window.bkUser?.email || "",
          });
          saved++;
        } catch (err) {
          console.error("[term3-builder] save failed:", err);
          errors++;
        }
      }
      return { saved, errors, plan: prebuiltPlan, teacherSummary: [] };
    }

    const teacherLoads = new Map();
    users
      .filter(isRealTeacherAccount)
      .forEach(u => {
        const isAdviser = allClasses.some(c => c.adviserUid === u.uid);
        teacherLoads.set(u.uid, {
          uid: u.uid,
          name: u.name || u.email,
          isAdviser,
          advisoryMins: isAdviser ? DEPED_LIMITS.ADVISORY_WEEKLY_MINS : 0,
          teachingMins: 0,
          busySlots: new Set(),
          subjectCodesLower: new Set(
            (Array.isArray(u.subjectCodes) ? u.subjectCodes : []).map(c => String(c).trim().toLowerCase())
          ),
          specializationsLower: new Set(
            (Array.isArray(u.specializations) ? u.specializations : []).map(s => String(s).trim().toLowerCase())
          ),
          teachingLevels: Array.isArray(u.teachingLevels) && u.teachingLevels.length
            ? u.teachingLevels
            : ["JHS", "SHS"],
        });
      });

    const recordCommitment = (entry, uid) => {
      if (!uid || !teacherLoads.has(uid)) return;
      const t = teacherLoads.get(uid);
      const slot = slotMap.get(entry.timeSlotId);
      if (!slot || slot.type === "break" || slot.type === "ceremony") return;

      t.busySlots.add(`${entry.day}|${entry.timeSlotId}`);
      const isHGP = /homeroom/i.test(entry.subject || "") || /homeroom/i.test(entry.subjectName || "");
      if (isHGP && t.isAdviser) return;

      t.teachingMins += Number(slot.minutes) || 60;
    };

    const perClass = [];
    for (let i = 0; i < allClasses.length; i++) {
      const cls = allClasses[i];
      if (onProgress) onProgress(i + 1, allClasses.length, `Scanning ${cls.classLabel}…`);

      const snap = await fs.getDocs(fs.collection(db, "classes", cls.id, "program"));
      const all = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      const t2 = all.filter(e => Number(e.term) === 2);
      const t3 = all.filter(e => Number(e.term) === 3);

      perClass.push({ cls, t2, t3 });

      t3.forEach(e => {
        const resolved = e.teacherUid ? { uid: e.teacherUid } : resolveTeacher(e.teacherName, users);
        recordCommitment(e, resolved.uid);
      });
    }

    const ordered = [...perClass].sort((a, b) =>
      String(a.cls.gradeLevel || "").localeCompare(String(b.cls.gradeLevel || ""))
    );

    const targetSet = targetClassIds ? new Set(targetClassIds) : null;
    const plan = [];

    for (const item of ordered) {
      if (item.t3.length > 0) continue;
      if (targetSet && !targetSet.has(item.cls.id)) continue;

      const level = inferLevel(item.cls.gradeLevel);
      const classMap = subjectReplacements[item.cls.id] || {};

      for (const e of item.t2) {
        const newCode = classMap[e.subject] || e.subject;
        const subj = resolveSubject(newCode, item.cls.gradeLevel, subjects);
        const subjectChanged = newCode !== e.subject;
        const slotKey = `${e.day}|${e.timeSlotId}`;
        const slot = slotMap.get(e.timeSlotId);
        const slotMins = Number(slot?.minutes) || 60;
        const isHGP = /homeroom/i.test(subj.code || "") || /homeroom/i.test(subj.displayName || "");

        let chosenUid = "";
        let chosenName = "";
        let source = "unassigned";

        const prevTeacher = e.teacherUid && teacherLoads.has(e.teacherUid)
          ? { uid: e.teacherUid, name: e.teacherName }
          : resolveTeacher(e.teacherName, users);

        if (!subjectChanged && prevTeacher.uid && teacherLoads.has(prevTeacher.uid)) {
          const tObj = teacherLoads.get(prevTeacher.uid);
          const totalNow = tObj.teachingMins + tObj.advisoryMins;
          const addedMins = isHGP && tObj.isAdviser ? 0 : slotMins;
          if (
            !tObj.busySlots.has(slotKey) &&
            totalNow + addedMins <= DEPED_LIMITS.MAX_ORDINARY_WEEKLY_MINS
          ) {
            chosenUid = tObj.uid;
            chosenName = tObj.name;
            source = "carried-from-term2";
          }
        }

        if (!chosenUid) {
          const targetCodeLower = String(subj.code || "").trim().toLowerCase();
          const targetSpecLower = String(e.specialization || subj.specialization || "").trim().toLowerCase();

          const candidates = Array.from(teacherLoads.values()).filter(t => {
            if (t.busySlots.has(slotKey)) return false;
            if (!t.teachingLevels.includes(level)) return false;
            const totalNow = t.teachingMins + t.advisoryMins;
            const addedMins = isHGP && t.isAdviser ? 0 : slotMins;
            if (totalNow + addedMins > DEPED_LIMITS.MAX_ORDINARY_WEEKLY_MINS) return false;

            const codeMatch = targetCodeLower && t.subjectCodesLower.has(targetCodeLower);
            const specMatch = targetSpecLower && t.specializationsLower.has(targetSpecLower);
            return codeMatch || specMatch;
          });

          candidates.sort(
            (a, b) => a.teachingMins + a.advisoryMins - (b.teachingMins + b.advisoryMins)
          );

          if (candidates.length) {
            chosenUid = candidates[0].uid;
            chosenName = candidates[0].name;
            source = "auto-assigned";
          }
        }

        const proposed = {
          classId: item.cls.id,
          classLabel: item.cls.classLabel,
          day: e.day,
          timeSlotId: e.timeSlotId,
          term: 3,
          subject: subj.code,
          subjectName: subj.displayName,
          teacherUid: chosenUid,
          teacherName: chosenName,
          specialization: e.specialization || subj.specialization || "",
          room: e.room || "",
          entryType: e.entryType || "primary",
          groupIndex: e.groupIndex || 0,
          source,
        };

        recordCommitment(proposed, chosenUid);
        plan.push(proposed);
      }
    }

    if (!dryRun) {
      for (let i = 0; i < plan.length; i++) {
        const p = plan[i];
        if (onProgress) onProgress(i + 1, plan.length, `Saving ${p.classLabel} (${p.subject})…`);
        const { classId, classLabel, source, ...docData } = p;
        await fs.addDoc(fs.collection(db, "classes", classId, "program"), {
          ...docData,
          notes: "",
          createdAt: fs.serverTimestamp(),
          updatedAt: fs.serverTimestamp(),
          createdBy: window.bkUser?.email || "",
        });
      }
    }

    return {
      saved: dryRun ? 0 : plan.length,
      errors: 0,
      plan,
      teacherSummary: Array.from(teacherLoads.values()).map(t => ({
        uid: t.uid,
        name: t.name,
        isAdviser: t.isAdviser,
        teachingHrs: +(t.teachingMins / 60).toFixed(2),
        advisoryHrs: +(t.advisoryMins / 60).toFixed(2),
        totalHrs: +((t.teachingMins + t.advisoryMins) / 60).toFixed(2),
      })),
    };
  }

  window.BulkImport = {
    importSheets,
    bulkCopyTerms,
    generateTerm3Balanced,
  };
})();