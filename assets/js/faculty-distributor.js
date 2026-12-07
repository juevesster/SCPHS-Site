// faculty-distributor.js
import {
  collection, doc, getDocs, setDoc, updateDoc, writeBatch, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";
import { MASTER_FACULTY_SEED } from "./faculty-seed.js";

export const ROLE_RULES = {
  NON_ADVISER:  { adviserCredit: 0.0, targetCap: 30.0, hardCap: 30.0, minTeaching: 4.0, priorityWeight: 30 },
  ADVISER:      { adviserCredit: 5.0, targetCap: 25.0, hardCap: 25.0, minTeaching: 4.0, priorityWeight: 20 },
  HEAD_TEACHER: { adviserCredit: 0.0, targetCap: 12.0, hardCap: 18.0, minTeaching: 4.0, priorityWeight: 10 },
};

const norm = (s = "") => String(s).trim().replace(/\s+/g, " ");
const keyOf = (s = "") => norm(s).toLowerCase().replace(/[^a-z0-9]+/g, "-");

/**
 * 1. One-click seed/sync of all teachers & specializations into Firestore `teachers`
 */
export async function syncMasterFacultyToFirestore(db) {
  const batch = writeBatch(db);
  for (const t of MASTER_FACULTY_SEED) {
    const id = keyOf(t.fullName);
    batch.set(doc(db, "teachers", id), {
      ...t,
      id,
      active: true,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  }
  await batch.commit();
  return MASTER_FACULTY_SEED.length;
}

/**
 * 2. Lists all teachers with specialization, role tier, current load, and remaining capacity
 */
export async function getDirectoryWithLoad(db, term = "Term 3") {
  const [tSnap, cSnap] = await Promise.all([
    getDocs(collection(db, "teachers")),
    getDocs(collection(db, "classes")),
  ]);

  const map = new Map();
  tSnap.forEach((d) => {
    const data = d.data();
    const rule = ROLE_RULES[data.roleTier] || ROLE_RULES.NON_ADVISER;
    map.set(keyOf(data.fullName), {
      ...data,
      adviserCredit: data.advisedSection ? 5.0 : rule.adviserCredit,
      targetCap: rule.targetCap,
      hardCap: rule.hardCap,
      teachingHours: 0,
      totalHours: data.advisedSection ? 5.0 : 0,
      subjectsTaught: new Set(),
      occupiedSlots: new Set(), // "Mon::P1"
    });
  });

  cSnap.forEach((d) => {
    const cls = d.data();
    if (String(cls.term || "Term 3") !== String(term)) return;

    // Ensure any teacher in a class schedule is present even if added later
    const sched = cls.schedule || {};
    for (const [day, periods] of Object.entries(sched)) {
      for (const [period, cell] of Object.entries(periods || {})) {
        const items = Array.isArray(cell) ? cell : cell ? [cell] : [];
        for (const item of items) {
          const tName = norm(item.teacherName || item.teacher || "");
          if (!tName || tName.toLowerCase() === "unassigned") continue;
          const k = keyOf(tName);
          if (!map.has(k)) {
            map.set(k, {
              id: k,
              fullName: tName,
              roleTier: "NON_ADVISER",
              specializations: [],
              adviserCredit: 0,
              targetCap: 30.0,
              hardCap: 30.0,
              teachingHours: 0,
              totalHours: 0,
              subjectsTaught: new Set(),
              occupiedSlots: new Set(),
            });
          }
          const rec = map.get(k);
          const hrs = Number(item.hours ?? 1.0);
          rec.teachingHours += hrs;
          rec.totalHours = Number((rec.teachingHours + rec.adviserCredit).toFixed(2));
          if (item.subject) rec.subjectsTaught.add(norm(item.subject));
          rec.occupiedSlots.add(`${day}::${period}`);
        }
      }
    }
  });

  return Array.from(map.values()).map((r) => ({
    ...r,
    subjectsTaught: Array.from(r.subjectsTaught),
    remainingToTarget: Number((r.targetCap - r.teachingHours).toFixed(2)),
    remainingTo30Cap: Number((30.0 - r.totalHours).toFixed(2)),
    needsMinimumSubject: r.teachingHours < 4.0, // Guarantees Head Teachers & all staff get >= 1 subject
  }));
}

/**
 * 3. Balanced Auto-Assigner (Non-Advisers -> Advisers -> Head Teachers w/ >= 1 subject floor)
 *    Creates a pending approval draft instead of immediately overwriting live schedules.
 */
export function buildBalancedAssignmentDraft({ directory, classes, term = "Term 3", classIdFilter = null }) {
  const workingDir = structuredClone(directory).map((t) => ({
    ...t,
    occupiedSlots: new Set(t.occupiedSlots),
    subjectsTaught: new Set(t.subjectsTaught),
  }));
  const proposedChanges = [];

  const scoreCandidate = (t, day, period, subject, hours) => {
    if (t.occupiedSlots.has(`${day}::${period}`)) return -Infinity;
    if (t.totalHours + hours > 30.0) return -Infinity;
    if (t.teachingHours + hours > t.hardCap) return -Infinity;

    const subjLower = subject.toLowerCase();
    const specMatch = (t.specializations || []).some(
      (sp) => subjLower.includes(sp.toLowerCase()) || sp.toLowerCase().includes(subjLower)
    );
    if (!specMatch) return -Infinity; // Strict specialization match first

    let score = 0;
    // Ensure Head Teachers / Master Teachers / ICT Coord get at least 1 subject first
    if (t.roleTier === "HEAD_TEACHER" && t.teachingHours === 0) score += 200;
    // Prefer Non-Advisers next, then Advisers, then Head Teachers within target cap
    const rule = ROLE_RULES[t.roleTier] || ROLE_RULES.NON_ADVISER;
    score += rule.priorityWeight;
    // Balance load proportionally by remaining headroom to targetCap
    score += (t.targetCap - t.teachingHours) * 2;
    // Slight bonus if already teaching this same subject in the same section (keeps blocks unified)
    if (t.subjectsTaught.has(subject)) score += 10;
    return score;
  };

  for (const cls of classes) {
    if (String(cls.term || "Term 3") !== String(term)) continue;
    if (classIdFilter && cls.id !== classIdFilter) continue;

    for (const [day, periods] of Object.entries(cls.schedule || {})) {
      for (const [period, cell] of Object.entries(periods || {})) {
        const items = Array.isArray(cell) ? cell : cell ? [cell] : [];
        for (const item of items) {
          const curTeacher = norm(item.teacherName || item.teacher || "");
          if (curTeacher && curTeacher.toLowerCase() !== "unassigned") continue;
          const subj = norm(item.subject || "");
          if (!subj) continue;
          const hrs = Number(item.hours ?? 1.0);

          const ranked = workingDir
            .map((t) => ({ t, score: scoreCandidate(t, day, period, subj, hrs) }))
            .filter((x) => x.score > -Infinity)
            .sort((a, b) => b.score - a.score);

          if (ranked.length === 0) {
            proposedChanges.push({
              classId: cls.id,
              sectionName: cls.sectionName,
              day,
              period,
              subject: subj,
              proposedTeacher: null,
              status: "UNMATCHED_NEED_MANUAL",
            });
            continue;
          }

          const chosen = ranked[0].t;
          chosen.teachingHours += hrs;
          chosen.totalHours = Number((chosen.teachingHours + chosen.adviserCredit).toFixed(2));
          chosen.occupiedSlots.add(`${day}::${period}`);
          chosen.subjectsTaught.add(subj);

          proposedChanges.push({
            classId: cls.id,
            sectionName: cls.sectionName,
            day,
            period,
            subject: subj,
            proposedTeacher: chosen.fullName,
            roleTier: chosen.roleTier,
            projectedTotalHours: chosen.totalHours,
            status: "PROPOSED",
          });
        }
      }
    }
  }

  return { term, proposedChanges, updatedSummary: workingDir };
}

/**
 * 4. Save Draft for Principal / Coordinator Approval, then Commit on Approval
 */
export async function submitProposalForApproval(db, { term, createdBy, proposedChanges }) {
  const ref = doc(collection(db, "scheduleProposals"));
  await setDoc(ref, {
    id: ref.id,
    term,
    createdBy,
    status: "PENDING_APPROVAL",
    proposedChanges,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function approveAndCommitProposal(db, proposalId, approvedBy) {
  const propSnap = await getDocs(collection(db, "scheduleProposals"));
  const proposal = propSnap.docs.map((d) => d.data()).find((p) => p.id === proposalId);
  if (!proposal) throw new Error("Proposal not found");

  const cSnap = await getDocs(collection(db, "classes"));
  const classMap = new Map(cSnap.docs.map((d) => [d.id, { id: d.id, ...d.data() }]));

  for (const ch of proposal.proposedChanges) {
    if (ch.status !== "PROPOSED" || !ch.proposedTeacher) continue;
    const cls = classMap.get(ch.classId);
    if (!cls?.schedule?.[ch.day]?.[ch.period]) continue;
    const cell = cls.schedule[ch.day][ch.period];
    const items = Array.isArray(cell) ? cell : [cell];
    for (const item of items) {
      if (norm(item.subject) === norm(ch.subject)) {
        item.teacherName = ch.proposedTeacher;
        item.teacher = ch.proposedTeacher;
      }
    }
  }

  const batch = writeBatch(db);
  for (const [id, cls] of classMap.entries()) {
    batch.set(doc(db, "classes", id), cls, { merge: true });
  }
  batch.update(doc(db, "scheduleProposals", proposalId), {
    status: "APPROVED",
    approvedBy,
    approvedAt: serverTimestamp(),
  });
  await batch.commit();
}