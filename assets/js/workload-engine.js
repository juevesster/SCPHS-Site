// assets/js/workload-engine.js
export const DEPED_LIMITS = {
  MAX_ORDINARY_DAILY_MINS: 360,   // 6 hrs/day
  MAX_ORDINARY_WEEKLY_MINS: 1800, // 30 hrs/week
  ADVISORY_WEEKLY_MINS: 300,      // 1 hr/day (5 hrs/week) equivalent (includes HGP)
  MAX_OVERLOAD_WEEKLY_MINS: 600,  // +2 hrs/day (10 hrs/week) max overload
};

/**
 * Computes each teacher's cross-level (JHS + SHS) load for a given term.
 * @param {Array} allEntries - All schedule entries across all classes for the term
 * @param {Array} allClasses - All class documents (to detect class advisers)
 * @param {Array} allUsers   - All user documents
 * @param {Map}   slotMap    - Map of timeSlotId -> slot object ({ start, end, minutes, type })
 */
export function computeTeacherLoads(allEntries, allClasses, allUsers, slotMap) {
  const loads = new Map();

  // Initialize teachers
  allUsers
    .filter(u => (u.primaryRole || u.role) === "teacher" || (u.primaryRole || u.role) === "admin")
    .forEach(u => {
      const advisedClasses = allClasses.filter(c => c.adviserUid === u.uid);
      const isAdviser = advisedClasses.length > 0;
      loads.set(u.uid, {
        uid: u.uid,
        name: u.name || u.email,
        isAdviser,
        advisedClasses: advisedClasses.map(c => c.classLabel),
        advisoryMins: isAdviser ? DEPED_LIMITS.ADVISORY_WEEKLY_MINS : 0,
        teachingMins: 0,
        dailyMins: { Monday: 0, Tuesday: 0, Wednesday: 0, Thursday: 0, Friday: 0 },
        busySlots: new Set(), // "Day|timeSlotId"
        subjectCodes: u.subjectCodes || [],
        specializations: u.specializations || [],
        teachingLevels: u.teachingLevels || ["JHS", "SHS"],
      });
    });

  // Tally instructional minutes across JHS & SHS
  for (const entry of allEntries) {
    if (!entry.teacherUid || !loads.has(entry.teacherUid)) continue;
    const slot = slotMap.get(entry.timeSlotId);
    if (!slot || slot.type === "break" || slot.type === "ceremony") continue;

    // Avoid double-counting HGP if already covered by the 300-min advisory credit
    const isHGP = /homeroom/i.test(entry.subject || "") || /homeroom/i.test(entry.subjectName || "");
    const t = loads.get(entry.teacherUid);

    t.busySlots.add(`${entry.day}|${entry.timeSlotId}`);
    if (isHGP && t.isAdviser) continue;

    const mins = Number(slot.minutes) || 60;
    t.teachingMins += mins;
    if (t.dailyMins[entry.day] !== undefined) {
      t.dailyMins[entry.day] += mins;
    }
  }

  // Compute totals & DepEd status flags
  for (const t of loads.values()) {
    t.totalLoadMins = t.teachingMins + t.advisoryMins;
    t.totalLoadHrs = +(t.totalLoadMins / 60).toFixed(2);
    t.teachingHrs = +(t.teachingMins / 60).toFixed(2);
    t.remainingOrdinaryMins = Math.max(0, DEPED_LIMITS.MAX_ORDINARY_WEEKLY_MINS - t.totalLoadMins);
    t.overloadMins = Math.max(0, t.totalLoadMins - DEPED_LIMITS.MAX_ORDINARY_WEEKLY_MINS);
    t.status =
      t.overloadMins > DEPED_LIMITS.MAX_OVERLOAD_WEEKLY_MINS
        ? "exceeds-overload-cap"
        : t.overloadMins > 0
        ? "overload"
        : t.totalLoadMins >= 1500
        ? "optimal"
        : "underloaded";
  }

  return loads;
}

/**
 * Picks the best conflict-free teacher for an unassigned entry.
 */
export function pickBestTeacher(entry, classInfo, loadsMap, prevTermEntries = []) {
  const slotKey = `${entry.day}|${entry.timeSlotId}`;
  const level = /grade\s*(11|12)/i.test(classInfo.gradeLevel || "") ? "SHS" : "JHS";

  // 1. Priority: Same teacher from previous term on this class & subject
  const prevMatch = prevTermEntries.find(
    p => p.subject === entry.subject && (p.specialization || "") === (entry.specialization || "") && p.teacherUid
  );
  if (prevMatch && loadsMap.has(prevMatch.teacherUid)) {
    const candidate = loadsMap.get(prevMatch.teacherUid);
    if (!candidate.busySlots.has(slotKey) && candidate.totalLoadMins < DEPED_LIMITS.MAX_ORDINARY_WEEKLY_MINS) {
      return candidate;
    }
  }

  // 2. Filter eligible teachers by subject code / specialization, level, and free slot
  const candidates = Array.from(loadsMap.values()).filter(t => {
    if (t.busySlots.has(slotKey)) return false;
    if (!t.teachingLevels.includes(level)) return false;

    const codeMatch = t.subjectCodes.includes(entry.subject);
    const specMatch = entry.specialization && t.specializations.includes(entry.specialization);
    return codeMatch || specMatch;
  });

  if (!candidates.length) return null;

  // 3. Rank by DepEd priority: lowest current load first (advisory credit already included)
  candidates.sort((a, b) => a.totalLoadMins - b.totalLoadMins);
  return candidates[0];
}