// scheduler-engine.js
// Coordinator Engine for Firestore Class Programs, Teacher Load Audit & Auto-Assignment

export const LOAD_RULES = {
  MAX_WEEKLY_HOURS: 30.0,
  ADVISER_CREDIT_HOURS: 5.0,
  NEAR_CAP_THRESHOLD: 27.0,
  INCLUDE_ARAL_IN_LOAD: false, // Keep 4:00-5:00 PM Aral Program separate by default
};

const NON_TEACHING_LABELS = new Set([
  "",
  "unassigned",
  "none",
  "n/a",
  "flag ceremony",
  "health break",
  "health break / recess",
  "recess",
  "lunch break",
]);

export function normalizeName(name = "") {
  return String(name).trim().replace(/\s+/g, " ");
}

export function nameKey(name = "") {
  return normalizeName(name).toLowerCase();
}

export function normalizeSectionId(section = "") {
  return String(section)
    .toLowerCase()
    .replace(/\(.*?\)/g, "")
    .replace(/grade\s*/g, "g")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function isNonTeachingSlot(slot = {}) {
  const subj = nameKey(slot.subject || "");
  const teacher = nameKey(slot.teacherName || slot.teacher || "");
  const kind = nameKey(slot.slotType || slot.periodType || "");

  if (kind === "break" || kind === "ceremony" || kind === "lunch") return true;
  if (!LOAD_RULES.INCLUDE_ARAL_IN_LOAD && (kind === "aral" || subj.includes("aral program"))) {
    return true;
  }
  if (!teacher || NON_TEACHING_LABELS.has(teacher)) return true;
  if (NON_TEACHING_LABELS.has(subj) && !teacher) return true;
  return false;
}

/**
 * Normalizes a Firestore class document into a flat list of slot records:
 * { classId, className, sectionKey, gradeLevel, term, day, period, hours, subject, teacherName, teacherKey, locked }
 */
export function extractClassSlots(classDoc) {
  const slots = [];
  const classId = classDoc.id || classDoc.classId || "";
  const className = normalizeName(classDoc.sectionName || classDoc.className || classId);
  const sectionKey = normalizeSectionId(className);
  const gradeLevel = Number(classDoc.gradeLevel || 0) || null;
  const term = String(classDoc.term || "Term 3");

  // Supports schedule as array of slot objects OR object keyed by day -> period
  if (Array.isArray(classDoc.slots)) {
    for (const s of classDoc.slots) {
      slots.push({
        classId,
        className,
        sectionKey,
        gradeLevel,
        term,
        day: normalizeName(s.day || ""),
        period: normalizeName(s.period || ""),
        hours: Number(s.hours ?? 1.0),
        subject: normalizeName(s.subject || ""),
        teacherName: normalizeName(s.teacherName || s.teacher || ""),
        teacherKey: nameKey(s.teacherName || s.teacher || ""),
        slotType: s.slotType || "",
        locked: Boolean(s.locked),
      });
    }
    return slots;
  }

  const sched = classDoc.schedule || {};
  for (const [day, periods] of Object.entries(sched)) {
    if (!periods || typeof periods !== "object") continue;
    for (const [period, cell] of Object.entries(periods)) {
      const entries = Array.isArray(cell) ? cell : cell ? [cell] : [];
      for (const item of entries) {
        if (!item || typeof item !== "object") continue;
        slots.push({
          classId,
          className,
          sectionKey,
          gradeLevel,
          term,
          day: normalizeName(day),
          period: normalizeName(period),
          hours: Number(item.hours ?? 1.0),
          subject: normalizeName(item.subject || ""),
          teacherName: normalizeName(item.teacherName || item.teacher || ""),
          teacherKey: nameKey(item.teacherName || item.teacher || ""),
          slotType: item.slotType || "",
          locked: Boolean(item.locked),
        });
      }
    }
  }
  return slots;
}

/**
 * Builds complete faculty profiles, weekly hours (with adviser credit),
 * occupied time slots, duplicate entries, and cross-class clashes for a term.
 */
export function auditTermSchedules({ teachers = [], classes = [], term = "Term 3" }) {
  const termClasses = classes.filter((c) => String(c.term || "Term 3") === String(term));
  const rosterMap = new Map();

  const ensureTeacher = (rawName, seed = {}) => {
    const clean = normalizeName(rawName);
    const key = nameKey(clean);
    if (!key || NON_TEACHING_LABELS.has(key)) return null;

    if (!rosterMap.has(key)) {
      rosterMap.set(key, {
        id: seed.id || key,
        fullName: clean,
        nameKey: key,
        levelScope: seed.levelScope || "JHS/SHS",
        specializations: Array.isArray(seed.specializations) ? seed.specializations : [],
        ancillaryRole: seed.ancillaryRole || "",
        maxWeeklyHours: Number(seed.maxWeeklyHours ?? LOAD_RULES.MAX_WEEKLY_HOURS),
        advisedSections: [],
        adviserHours: 0,
        scheduledHours: 0,
        totalHours: 0,
        remainingHours: Number(seed.maxWeeklyHours ?? LOAD_RULES.MAX_WEEKLY_HOURS),
        slotCount: 0,
        occupiedSlotKeys: new Set(),
        assignments: [],
        clashes: [],
        duplicates: [],
        status: "OK", // OK | NEAR_CAP | OVER_CAP | CLASH
      });
    } else {
      const existing = rosterMap.get(key);
      if (seed.levelScope) existing.levelScope = seed.levelScope;
      if (Array.isArray(seed.specializations) && seed.specializations.length) {
        existing.specializations = seed.specializations;
      }
      if (seed.ancillaryRole) existing.ancillaryRole = seed.ancillaryRole;
    }
    return rosterMap.get(key);
  };

  // 1. Seed from teachers collection
  for (const t of teachers) {
    ensureTeacher(t.fullName || t.name || t.displayName, t);
  }

  // 2. Discover advisers and apply 5.00h adviser credit per advised section
  const seenAdviserSections = new Map();
  for (const cls of termClasses) {
    const advName = normalizeName(cls.adviserName || cls.adviser || "");
    const secKey = normalizeSectionId(cls.sectionName || cls.className || cls.id);
    if (!advName || NON_TEACHING_LABELS.has(nameKey(advName))) continue;

    const tProfile = ensureTeacher(advName);
    if (!tProfile) continue;

    const dedupeKey = `${tProfile.nameKey}::${secKey}`;
    if (!seenAdviserSections.has(dedupeKey)) {
      seenAdviserSections.set(dedupeKey, true);
      tProfile.advisedSections.push(cls.sectionName || cls.className || cls.id);
      tProfile.adviserHours += LOAD_RULES.ADVISER_CREDIT_HOURS;
    }
  }

  // 3. Aggregate all schedule slots and detect duplicates & time clashes
  const slotOccupancy = new Map(); // `${teacherKey}::${day}::${period}` -> slot[]
  const unassignedSlots = [];

  for (const cls of termClasses) {
    const slots = extractClassSlots(cls);
    for (const s of slots) {
      if (isNonTeachingSlot(s)) {
        if (!s.teacherKey && s.subject && !NON_TEACHING_LABELS.has(nameKey(s.subject))) {
          unassignedSlots.push(s);
        }
        continue;
      }

      const tProfile = ensureTeacher(s.teacherName);
      if (!tProfile) continue;

      const timeKey = `${tProfile.nameKey}::${s.day}::${s.period}`;
      const priorAtSameTime = slotOccupancy.get(timeKey) || [];

      const sameSectionDup = priorAtSameTime.find((p) => p.sectionKey === s.sectionKey);
      const otherSectionClash = priorAtSameTime.find((p) => p.sectionKey !== s.sectionKey);

      if (sameSectionDup) {
        tProfile.duplicates.push({
          day: s.day,
          period: s.period,
          section: s.className,
          subject: s.subject,
          wastedHours: s.hours,
        });
        // Avoid double-counting identical duplicate slot hours in load total
        continue;
      }

      if (otherSectionClash) {
        tProfile.clashes.push({
          day: s.day,
          period: s.period,
          withSection: otherSectionClash.className,
          withSubject: otherSectionClash.subject,
          inSection: s.className,
          inSubject: s.subject,
        });
      }

      priorAtSameTime.push(s);
      slotOccupancy.set(timeKey, priorAtSameTime);

      tProfile.scheduledHours += s.hours;
      tProfile.slotCount += 1;
      tProfile.occupiedSlotKeys.add(`${s.day}::${s.period}`);
      tProfile.assignments.push(s);
    }
  }

  // 4. Finalize totals & statuses
  const faculty = Array.from(rosterMap.values()).map((t) => {
    t.totalHours = Number((t.scheduledHours + t.adviserHours).toFixed(2));
    t.remainingHours = Number((t.maxWeeklyHours - t.totalHours).toFixed(2));
    if (t.clashes.length > 0) {
      t.status = "CLASH";
    } else if (t.totalHours > t.maxWeeklyHours) {
      t.status = "OVER_CAP";
    } else if (t.totalHours >= LOAD_RULES.NEAR_CAP_THRESHOLD) {
      t.status = "NEAR_CAP";
    } else {
      t.status = "OK";
    }
    return t;
  });

  faculty.sort((a, b) => b.totalHours - a.totalHours || a.fullName.localeCompare(b.fullName));

  return {
    term,
    faculty,
    overCapTeachers: faculty.filter((t) => t.totalHours > t.maxWeeklyHours),
    nearCapTeachers: faculty.filter(
      (t) => t.totalHours >= LOAD_RULES.NEAR_CAP_THRESHOLD && t.totalHours <= t.maxWeeklyHours
    ),
    clashingTeachers: faculty.filter((t) => t.clashes.length > 0),
    duplicateEntries: faculty.flatMap((t) => t.duplicates.map((d) => ({ teacher: t.fullName, ...d }))),
    unassignedSlots,
  };
}

/**
 * Ranks eligible teachers for a target set of slots (e.g., 8 slots of CPAR or 1 blank slot).
 */
export function findEligibleTeachers({
  auditResult,
  subject = "",
  targetSlots = [], // [{ day, period, hours }]
  gradeLevel = null,
}) {
  const subjLower = nameKey(subject);
  const neededHours = targetSlots.reduce((sum, s) => sum + Number(s.hours ?? 1.0), 0);

  return auditResult.faculty
    .map((t) => {
      const busySlots = targetSlots.filter((s) => t.occupiedSlotKeys.has(`${s.day}::${s.period}`));
      const projectedHours = Number((t.totalHours + neededHours).toFixed(2));
      const fitsCap = projectedHours <= t.maxWeeklyHours;

      const specs = (t.specializations || []).map((x) => nameKey(x));
      const matchesSpec = specs.some(
        (sp) => subjLower.includes(sp) || sp.includes(subjLower)
      );

      const matchesGrade =
        !gradeLevel ||
        t.levelScope === "JHS/SHS" ||
        (gradeLevel <= 10 && t.levelScope === "JHS") ||
        (gradeLevel >= 11 && t.levelScope === "SHS");

      // Score: higher is better
      let score = 0;
      if (busySlots.length === 0) score += 100;
      if (fitsCap) score += 50;
      if (matchesSpec) score += 40;
      if (matchesGrade) score += 15;
      score += Math.max(0, t.remainingHours); // Prefer teachers with more spare capacity

      return {
        teacher: t,
        busySlots,
        neededHours,
        projectedHours,
        fitsCap,
        matchesSpec,
        matchesGrade,
        eligible: busySlots.length === 0 && fitsCap,
        score,
      };
    })
    .sort((a, b) => b.score - a.score || b.teacher.remainingHours - a.teacher.remainingHours);
}

/**
 * Bulk-reassigns all matching subject slots in a section (or across selected sections)
 * to a new teacher, returning updated class objects and a conflict/cap report.
 */
export function bulkReassignSubject({
  classes,
  term,
  targetTeacherName,
  subjectMatch,
  sectionFilter = null, // null = all sections in term, or array/set of classIds
  existingTeachers = [],
}) {
  const newTeacherClean = normalizeName(targetTeacherName);
  const subjKey = nameKey(subjectMatch);
  const allowedIds = sectionFilter ? new Set(sectionFilter) : null;
  const warnings = [];

  const updatedClasses = classes.map((cls) => {
    if (String(cls.term || "Term 3") !== String(term)) return cls;
    if (allowedIds && !allowedIds.has(cls.id)) return cls;

    const clone = structuredClone(cls);
    const slots = extractClassSlots(clone);

    for (const s of slots) {
      const matchesSubj =
        s.subject.toLowerCase().includes(subjKey) || subjKey.includes(s.subject.toLowerCase());
      if (!matchesSubj || s.locked) continue;

      // Write back to array or map structure
      if (Array.isArray(clone.slots)) {
        const target = clone.slots.find(
          (x) => normalizeName(x.day) === s.day && normalizeName(x.period) === s.period && nameKey(x.subject) === nameKey(s.subject)
        );
        if (target) {
          target.teacherName = newTeacherClean;
          target.teacher = newTeacherClean;
        }
      } else if (clone.schedule?.[s.day]?.[s.period]) {
        const cell = clone.schedule[s.day][s.period];
        if (Array.isArray(cell)) {
          cell.forEach((item) => {
            if (nameKey(item.subject) === nameKey(s.subject)) {
              item.teacherName = newTeacherClean;
              item.teacher = newTeacherClean;
            }
          });
        } else {
          cell.teacherName = newTeacherClean;
          cell.teacher = newTeacherClean;
        }
      }
    }

    return clone;
  });

  const postAudit = auditTermSchedules({
    teachers: existingTeachers,
    classes: updatedClasses,
    term,
  });

  const targetSummary = postAudit.faculty.find((f) => f.nameKey === nameKey(newTeacherClean));
  if (targetSummary) {
    if (targetSummary.totalHours > targetSummary.maxWeeklyHours) {
      warnings.push(
        `${targetSummary.fullName} is at ${targetSummary.totalHours}h / ${targetSummary.maxWeeklyHours}h cap.`
      );
    }
    if (targetSummary.clashes.length > 0) {
      warnings.push(
        `${targetSummary.fullName} has ${targetSummary.clashes.length} time clash(es) after reassignment.`
      );
    }
  }

  return { updatedClasses, audit: postAudit, warnings };
}

/**
 * Auto-assigns unassigned slots for a given class (or all classes in a term)
 * without violating time occupancy or the 30.00h cap. Returns proposed changes for preview.
 */
export function autoAssignUnassignedSlots({
  classes,
  teachers = [],
  term = "Term 3",
  targetClassId = null,
}) {
  const workingClasses = structuredClone(classes);
  const proposals = [];

  const getAudit = () => auditTermSchedules({ teachers, classes: workingClasses, term });

  for (const cls of workingClasses) {
    if (String(cls.term || "Term 3") !== String(term)) continue;
    if (targetClassId && cls.id !== targetClassId) continue;

    const gradeLevel = Number(cls.gradeLevel || 0) || null;
    const slots = extractClassSlots(cls).filter(
      (s) => !s.locked && !s.teacherKey && s.subject && !NON_TEACHING_LABELS.has(nameKey(s.subject))
    );

    for (const s of slots) {
      const currentAudit = getAudit();
      const candidates = findEligibleTeachers({
        auditResult: currentAudit,
        subject: s.subject,
        targetSlots: [{ day: s.day, period: s.period, hours: s.hours }],
        gradeLevel,
      });

      const best = candidates.find((c) => c.eligible);
      if (!best) {
        proposals.push({
          classId: cls.id,
          className: s.className,
          day: s.day,
          period: s.period,
          subject: s.subject,
          assignedTeacher: null,
          reason: "No eligible teacher free in slot within 30.00h cap",
        });
        continue;
      }

      // Apply to workingClasses so subsequent slots reflect updated hours & occupancy
      if (Array.isArray(cls.slots)) {
        const hit = cls.slots.find(
          (x) =>
            normalizeName(x.day) === s.day &&
            normalizeName(x.period) === s.period &&
            nameKey(x.subject) === nameKey(s.subject) &&
            !nameKey(x.teacherName || x.teacher)
        );
        if (hit) {
          hit.teacherName = best.teacher.fullName;
          hit.teacher = best.teacher.fullName;
        }
      } else if (cls.schedule?.[s.day]?.[s.period]) {
        const cell = cls.schedule[s.day][s.period];
        if (Array.isArray(cell)) {
          const hit = cell.find(
            (item) => nameKey(item.subject) === nameKey(s.subject) && !nameKey(item.teacherName || item.teacher)
          );
          if (hit) {
            hit.teacherName = best.teacher.fullName;
            hit.teacher = best.teacher.fullName;
          }
        } else if (!nameKey(cell.teacherName || cell.teacher)) {
          cell.teacherName = best.teacher.fullName;
          cell.teacher = best.teacher.fullName;
        }
      }

      proposals.push({
        classId: cls.id,
        className: s.className,
        day: s.day,
        period: s.period,
        subject: s.subject,
        assignedTeacher: best.teacher.fullName,
        projectedHours: best.projectedHours,
        matchedSpecialization: best.matchesSpec,
      });
    }
  }

  return {
    proposals,
    proposedClasses: workingClasses,
    finalAudit: getAudit(),
  };
}