import {
  collection, doc, getDoc, getDocs, setDoc, writeBatch, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export const DEFAULT_CAPACITY_POLICY = {
  maxCapacity: 40,
  targetMin: 20,
  lowAlertThreshold: 10,
};

export const DEFAULT_TRACK_CATALOG = {
  categories: ["Academic", "TechPro"],
  programs: [
    { id: "stem", category: "Academic", code: "STEM", label: "STEM", grades: [11, 12] },
    { id: "humss", category: "Academic", code: "HUMSS", label: "HUMSS", grades: [11, 12] },
    { id: "abm", category: "Academic", code: "ABM", label: "ABM", grades: [11, 12] },
    { id: "gas", category: "Academic", code: "GAS", label: "GAS", grades: [11, 12] },
    { id: "sports", category: "Academic", code: "SPORTS", label: "Sports", grades: [11, 12] },
    { id: "auto", category: "TechPro", code: "AUTO", label: "Automotive", grades: [11, 12] },
    { id: "agri", category: "TechPro", code: "AGRI", label: "Agri-Fishery", grades: [11, 12] },
    { id: "carp", category: "TechPro", code: "CARP", label: "Carpentry", grades: [11, 12] },
  ],
};

function formatFirestoreError(err, actionLabel) {
  const code = err?.code || "";
  if (code === "permission-denied") {
    const error = new Error(
      `Missing Firestore permissions to ${actionLabel}. Confirm your account role (admin/coordinator) is allowed on classes and rollover rules.`
    );
    error.code = "permission-denied";
    return error;
  }
  const error = new Error(err?.message || `Failed to ${actionLabel}.`);
  error.code = code || "unknown";
  return error;
}

export function parseGradeNum(classMeta) {
  const raw = String(classMeta?.gradeLevel || classMeta?.classLabel || "");
  const m = raw.match(/\b(7|8|9|10|11|12)\b/);
  return m ? Number(m[1]) : null;
}

export function computeDispositionTarget(classMeta, disposition) {
  const grade = parseGradeNum(classMeta);
  if (disposition === "graduated") {
    return { targetGrade: "Graduated", placementStatus: "graduated", isAlumni: true };
  }
  if (disposition === "transferred") {
    return { targetGrade: grade ?? null, placementStatus: "transferred", isAlumni: false };
  }
  if (disposition === "retained") {
    return { targetGrade: grade ?? null, placementStatus: "pending_section", isAlumni: false };
  }
  // promoted
  if (grade === 12) {
    return { targetGrade: "Graduated", placementStatus: "graduated", isAlumni: true };
  }
  return {
    targetGrade: grade ? grade + 1 : null,
    placementStatus: "pending_section",
    isAlumni: false,
  };
}

export function evaluateSectionCapacity(currentCount, sectionMeta, policy = DEFAULT_CAPACITY_POLICY) {
  const max = Number(sectionMeta?.maxCapacity) || policy.maxCapacity;
  const targetMin = Number(sectionMeta?.targetMin) || policy.targetMin;
  const lowAlert = Number(sectionMeta?.lowAlertThreshold) || policy.lowAlertThreshold;

  if (currentCount >= max) {
    return { level: "full", canAssignNormally: false, label: `Full (${currentCount}/${max})` };
  }
  if (currentCount <= lowAlert) {
    return { level: "low", canAssignNormally: true, label: `Low ≤${lowAlert} (${currentCount}/${max})` };
  }
  if (currentCount < targetMin) {
    return { level: "under", canAssignNormally: true, label: `Under ${targetMin} (${currentCount}/${max})` };
  }
  return { level: "ok", canAssignNormally: true, label: `OK (${currentCount}/${max})` };
}

export function buildRolloverUrl({ from = "rollover", sy = "2026-2027", targetSy = "2027-2028", classId = "", studentId = "", lrn = "" }) {
  const q = new URLSearchParams();
  if (from) q.set("from", from);
  if (sy) q.set("sy", sy);
  if (targetSy) q.set("targetSy", targetSy);
  if (classId) q.set("classId", classId);
  if (studentId) q.set("studentId", studentId);
  if (lrn) q.set("lrn", lrn);
  return `rollover.html?${q.toString()}`;
}

export async function loadSchoolTrackConfig(db) {
  try {
    const snap = await getDoc(doc(db, "config", "school_tracks"));
    if (!snap.exists()) return { ...DEFAULT_TRACK_CATALOG, capacity: { ...DEFAULT_CAPACITY_POLICY } };
    const data = snap.data();
    return {
      categories: Array.isArray(data.categories) && data.categories.length ? data.categories : DEFAULT_TRACK_CATALOG.categories,
      programs: Array.isArray(data.programs) && data.programs.length ? data.programs : DEFAULT_TRACK_CATALOG.programs,
      capacity: { ...DEFAULT_CAPACITY_POLICY, ...(data.capacity || {}) },
    };
  } catch {
    return { ...DEFAULT_TRACK_CATALOG, capacity: { ...DEFAULT_CAPACITY_POLICY } };
  }
}

export async function stageRolloverRecord(db, payload) {
  const {
    targetSy = "2027-2028",
    sourceSy = "2026-2027",
    sourceClassId = "",
    sourceClassLabel = "",
    studentId,
    lrn = "",
    fullName = "",
    sex = "",
    disposition = "promoted",
    entryType = "rollover", // "rollover" | "late_enrollment"
    trackCategory = "",
    programCode = "",
    reason = "",
    actor = {},
    classMeta = {},
  } = payload;

  const target = computeDispositionTarget(classMeta, disposition);
  const docId = `${targetSy}_${studentId}`;
  const ref = doc(db, "enrollment_rollovers", docId);

  const existingSnap = await getDoc(ref);
  const existing = existingSnap.exists() ? existingSnap.data() : {};

  // Preserve an already-assigned section unless explicitly cleared
  const keepAssignedSection =
    target.placementStatus === "pending_section" &&
    existing.targetClassId &&
    existing.targetGrade === target.targetGrade;

  const record = {
    rolloverId: docId,
    sourceSy,
    targetSy,
    sourceClassId,
    sourceClassLabel,
    studentId,
    lrn,
    fullName,
    sex,
    entryType,
    disposition,
    targetGrade: target.targetGrade,
    trackCategory: trackCategory || existing.trackCategory || "",
    programCode: programCode || existing.programCode || "",
    targetClassId: keepAssignedSection ? existing.targetClassId : null,
    targetClassLabel: keepAssignedSection ? existing.targetClassLabel : "",
    placementStatus: target.isAlumni
      ? target.placementStatus
      : (keepAssignedSection ? "assigned" : "pending_section"),
    reason: reason || existing.reason || "",
    updatedBy: actor.email || actor.uid || "coordinator",
    updatedAt: serverTimestamp(),
    createdAt: existing.createdAt || serverTimestamp(),
  };

  try {
    await setDoc(ref, record, { merge: true });
    return record;
  } catch (err) {
    throw formatFirestoreError(err, `stage rollover for ${targetSy}`);
  }
}

export async function reassignRolloverSection(db, {
  rolloverId,
  targetClass,
  actor = {},
  overrideCapacity = false,
  overrideReason = "",
  currentRosterCount = 0,
  policy = DEFAULT_CAPACITY_POLICY,
}) {
  const cap = evaluateSectionCapacity(currentRosterCount, targetClass, policy);
  if (!cap.canAssignNormally && !overrideCapacity) {
    throw new Error(`Section is at capacity (${cap.label}). Enable Admin/Coordinator override with a reason.`);
  }

  try {
    const rolloverRef = doc(db, "enrollment_rollovers", rolloverId);
    const snap = await getDoc(rolloverRef);
    if (!snap.exists()) throw new Error("Rollover record not found.");
    const r = snap.data();

    const batch = writeBatch(db);
    const prevTargetClassId = r.targetClassId || "";

    batch.set(rolloverRef, {
      targetClassId: targetClass.id,
      targetClassLabel: targetClass.classLabel || targetClass.id,
      placementStatus: "assigned",
      capacityOverride: Boolean(overrideCapacity && !cap.canAssignNormally),
      overrideReason: overrideCapacity ? overrideReason : "",
      assignedBy: actor.email || actor.uid || "coordinator",
      assignedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }, { merge: true });

    // Mirror next-SY placement into target class roster (non-destructive merge)
    const newStudentRef = doc(db, "classes", targetClass.id, "students", r.studentId);
    batch.set(newStudentRef, {
      studentId: r.studentId,
      lrn: r.lrn || "",
      fullName: r.fullName || "",
      sex: r.sex || "",
      schoolYear: r.targetSy,
      trackCategory: r.trackCategory || "",
      programCode: r.programCode || "",
      rolledOverFrom: {
        schoolYear: r.sourceSy,
        classId: r.sourceClassId,
        disposition: r.disposition,
        entryType: r.entryType,
      },
      enrollmentStatus: "Pending Confirmation",
      updatedAt: serverTimestamp(),
    }, { merge: true });

    // Mirror summary into enrollment_index
    batch.set(doc(db, "enrollment_index", r.studentId), {
      classId: targetClass.id,
      classLabel: targetClass.classLabel || targetClass.id,
      schoolYear: r.targetSy,
      placementStatus: "assigned",
      trackCategory: r.trackCategory || "",
      programCode: r.programCode || "",
      updatedAt: serverTimestamp(),
    }, { merge: true });

    await batch.commit();
    return { previousClassId: prevTargetClassId, newClassId: targetClass.id };
  } catch (err) {
    if (err?.message === "Rollover record not found.") throw err;
    throw formatFirestoreError(err, `reassign section to ${targetClass?.classLabel || targetClass?.id || "target class"}`);
  }
}

export async function listRolloversForTargetSy(db, targetSy = "2027-2028") {
  try {
    const snap = await getDocs(collection(db, "enrollment_rollovers"));
    return snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((r) => String(r.targetSy) === String(targetSy));
  } catch (err) {
    throw formatFirestoreError(err, `load rollovers for ${targetSy}`);
  }
}

export async function cloneSectionShellsForTargetSy(db, {
  sourceSy = "2026-2027",
  targetSy = "2027-2028",
  actor = {},
  policy = DEFAULT_CAPACITY_POLICY,
}) {
  try {
    const snap = await getDocs(collection(db, "classes"));
    const sourceClasses = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((c) => String(c.schoolYear || "") === String(sourceSy));

    const existingIds = new Set(snap.docs.map((d) => d.id));
    const batch = writeBatch(db);
    let created = 0;
    let skipped = 0;

    for (const src of sourceClasses) {
      const cleanBase = src.id.replace(/[-_](20\d{2}[-_]\d{4})$/, "");
      const targetId = `${cleanBase}_${targetSy.replace(/[^a-zA-Z0-9-]/g, "")}`;

      if (existingIds.has(targetId)) {
        skipped++;
        continue;
      }

      const targetRef = doc(db, "classes", targetId);
      batch.set(targetRef, {
        classLabel: src.classLabel || targetId,
        gradeLevel: src.gradeLevel || "",
        trackCategory: src.trackCategory || "",
        strand: src.strand || "",
        programCode: src.programCode || "",
        schoolYear: targetSy,
        maxCapacity: Number(src.maxCapacity) || policy.maxCapacity,
        targetMin: Number(src.targetMin) || policy.targetMin,
        lowAlertThreshold: Number(src.lowAlertThreshold) || policy.lowAlertThreshold,
        clonedFromClassId: src.id,
        clonedFromSy: sourceSy,
        isEmptyShell: true,
        createdBy: actor.email || actor.uid || "admin",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }, { merge: true });
      created++;
    }

    if (created > 0) {
      await batch.commit();
    }
    return { created, skipped, totalSource: sourceClasses.length };
  } catch (err) {
    throw formatFirestoreError(err, `create ${targetSy} section shells`);
  }
}