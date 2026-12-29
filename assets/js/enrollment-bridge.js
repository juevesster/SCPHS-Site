import { db } from "./firebase-config.js";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

function normalizeLrn(val) {
  return String(val ?? "").replace(/\D/g, "").trim();
}

function summarizeAttempt(attempt) {
  if (!attempt || typeof attempt !== "object") return null;
  const s = attempt.scores || {};
  return {
    topTwoRiasec: s.topTwoRiasec || "",
    confidenceMean: s.confidenceMean ?? null,
    confidenceInterpretation: s.confidenceInterpretation || "",
    awarenessMean: s.awarenessMean ?? null,
    awarenessStatus: s.awarenessStatus || "",
    updatedAt: attempt.updatedAt || ""
  };
}

/**
 * Looks up Career Profile (students_career, career_student_profiles, career_profiles),
 * SF10/SF9 GWA, and Adviser ECR summary by LRN.
 */
export async function fetchLearnerBridgeData(lrn) {
  const rawLrn = String(lrn || "").trim();
  const cleanLrn = normalizeLrn(rawLrn);
  const result = {
    career: null,
    academic: null,
    foundAny: false
  };
  if (!cleanLrn && !rawLrn) return result;

  const lrnCandidates = [...new Set([cleanLrn, rawLrn].filter(Boolean))];

  // 1. Career Profile — prioritize canonical students_career first
  const careerCollections = [
    "students_career",
    "career_student_profiles",
    "career_profiles",
    "careerProfiles",
    "career_assessments"
  ];

  for (const colName of careerCollections) {
    let found = false;
    for (const key of lrnCandidates) {
      try {
        const snap = await getDoc(doc(db, colName, key));
        if (snap.exists()) {
          result.career = normalizeCareer(snap.data(), colName);
          result.foundAny = true;
          found = true;
          break;
        }
      } catch (_) {}
    }
    if (found) break;

    for (const key of lrnCandidates) {
      try {
        const qSnap = await getDocs(query(collection(db, colName), where("lrn", "==", key), limit(1)));
        if (!qSnap.empty) {
          result.career = normalizeCareer(qSnap.docs[0].data(), colName);
          result.foundAny = true;
          found = true;
          break;
        }
      } catch (_) {}
    }
    if (found) break;
  }

  // 2. SF10 / SF9 / ECR records
  const academicCollections = ["sf10_archives", "sf10_records", "sf10", "ecr_summaries", "student_records"];
  for (const colName of academicCollections) {
    let found = false;
    for (const key of lrnCandidates) {
      try {
        const snap = await getDoc(doc(db, colName, key));
        if (snap.exists()) {
          result.academic = normalizeAcademic(snap.data(), colName);
          result.foundAny = true;
          found = true;
          break;
        }
      } catch (_) {}
    }
    if (found) break;

    for (const key of lrnCandidates) {
      try {
        const qSnap = await getDocs(query(collection(db, colName), where("lrn", "==", key), limit(1)));
        if (!qSnap.empty) {
          result.academic = normalizeAcademic(qSnap.docs[0].data(), colName);
          result.foundAny = true;
          found = true;
          break;
        }
      } catch (_) {}
    }
    if (found) break;
  }

  return result;
}

function normalizeCareer(d = {}, source = "firestore") {
  const preRaw = d.likertPreTest || d.careerCheck?.likertPreTest || null;
  const postRaw = d.likertPostTest || d.careerCheck?.likertPostTest || null;
  const preTestSummary = d.preTestSummary || summarizeAttempt(preRaw);
  const postTestSummary = d.postTestSummary || summarizeAttempt(postRaw);

  const miTop = d.miTop || d.topMI || d.multipleIntelligencesTop || [];
  const riasecTop = d.riasecTop || d.topRIASEC || d.riasecCode
    || postRaw?.scores?.topTwoRiasec || preRaw?.scores?.topTwoRiasec || "";
  const careerTrack = d.careerTrack || d.recommendedTrack || d.track || "";
  const strand = d.recommendedStrand || d.strand || "";
  const careerGoal = d.careerGoal || d.goal || d.desiredCareer || d.careerChoice || "";
  const recommendedCareers = Array.isArray(d.recommendedCareers) ? d.recommendedCareers : [];

  const miLabel = Array.isArray(miTop) ? miTop.join(", ") : miTop;
  const interpretation =
    d.careerInterpretation ||
    d.interpretation ||
    d.summary ||
    d.narrative ||
    [
      miLabel && `MI: ${miLabel}`,
      riasecTop && `RIASEC: ${riasecTop}`,
      (careerTrack || strand) && `Fit: ${[careerTrack, strand].filter(Boolean).join(" / ")}`
    ]
      .filter(Boolean)
      .join(" • ");

  return {
    track: careerTrack,
    strand,
    careerTrack,
    careerGoal,
    miTop,
    riasecTop,
    recommendedCareers,
    interpretation,
    careerInterpretation: interpretation,
    preTestSummary,
    postTestSummary,
    source
  };
}

function normalizeAcademic(d = {}, source = "firestore") {
  return {
    gwa: d.gwa ?? d.generalAverage ?? d.sf10Gwa ?? d.sf9Gwa ?? "",
    ecrStanding: d.ecrStanding || d.adviserRemarks || d.promotionStatus || "",
    sourceDoc: d.sourceDoc || d.docType || (source.includes("ecr") ? "Adviser ECR" : "SF10/SF9"),
    source
  };
}

/**
 * Saves an enrollment record and records field-level provenance + LIS ACTION.
 */
export async function saveEnrollmentRecord({ classId, schoolYear, payload, fieldSources, action, actorEmail }) {
  const sy = String(schoolYear || "2026-2027").replace(/[^a-zA-Z0-9_-]/g, "");
  const cleanLrn = normalizeLrn(payload.lrn) || String(payload.lrn || "").trim();
  const docId = `${sy}_${cleanLrn}`;
  const studentRef = doc(db, "classes", classId, "students", docId);

  const record = {
    ...payload,
    lrn: cleanLrn,
    schoolYear: sy,
    lisAction: action || "Promoted",
    actionUpdatedAt: new Date().toISOString(),
    actionUpdatedBy: actorEmail || "coordinator/portal",
    fieldSources,
    updatedAt: serverTimestamp()
  };

  await setDoc(studentRef, record, { merge: true });

  await setDoc(
    doc(db, "enrollment_index", docId),
    {
      lrn: cleanLrn,
      fullName: payload.fullName,
      classId,
      schoolYear: sy,
      careerGoal: payload.careerGoal || "",
      careerTrack: payload.careerTrack || "",
      gwa: payload.gwa ?? null,
      lisAction: record.lisAction,
      reportingStatus: payload.reportingStatus || "Reported",
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );

  return docId;
}

/**
 * Batch-updates LIS ACTION for multiple learners in a class (for Coordinator/Adviser queue).
 */
export async function batchUpdateLisAction({ classId, schoolYear, studentDocIds, action, actorEmail }) {
  const sy = String(schoolYear || "2026-2027").replace(/[^a-zA-Z0-9_-]/g, "");
  const batch = writeBatch(db);
  const stamp = new Date().toISOString();

  studentDocIds.forEach((id) => {
    batch.set(
      doc(db, "classes", classId, "students", id),
      { lisAction: action, actionUpdatedAt: stamp, actionUpdatedBy: actorEmail || "coordinator" },
      { merge: true }
    );
    batch.set(
      doc(db, "enrollment_index", id),
      { lisAction: action, actionUpdatedAt: stamp },
      { merge: true }
    );
  });

  await batch.commit();
}