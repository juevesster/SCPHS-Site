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

/**
 * Looks up Career Profile (MI/RIASEC), SF10/SF9 GWA, and Adviser ECR summary by LRN.
 * Adjust collection names here if your portal uses different top-level names.
 */
export async function fetchLearnerBridgeData(lrn) {
  const cleanLrn = String(lrn || "").trim();
  const result = {
    career: null,   // { track, strand, careerGoal, miTop, riasecTop, interpretation, source }
    academic: null, // { gwa, sourceDoc, ecrStanding, honorStatus, source }
    foundAny: false
  };
  if (!cleanLrn) return result;

  // 1. Career Profile (check doc-by-LRN first, then query by lrn field)
  const careerCollections = ["career_profiles", "careerProfiles", "career_assessments"];
  for (const colName of careerCollections) {
    try {
      const snap = await getDoc(doc(db, colName, cleanLrn));
      if (snap.exists()) {
        result.career = normalizeCareer(snap.data(), colName);
        result.foundAny = true;
        break;
      }
      const qSnap = await getDocs(query(collection(db, colName), where("lrn", "==", cleanLrn), limit(1)));
      if (!qSnap.empty) {
        result.career = normalizeCareer(qSnap.docs[0].data(), colName);
        result.foundAny = true;
        break;
      }
    } catch (_) {
      // Ignore permission/missing-collection errors so manual entry still works
    }
  }

  // 2. SF10 / SF9 / ECR records
  const academicCollections = ["sf10_records", "sf10", "ecr_summaries", "student_records"];
  for (const colName of academicCollections) {
    try {
      const snap = await getDoc(doc(db, colName, cleanLrn));
      if (snap.exists()) {
        result.academic = normalizeAcademic(snap.data(), colName);
        result.foundAny = true;
        break;
      }
      const qSnap = await getDocs(query(collection(db, colName), where("lrn", "==", cleanLrn), limit(1)));
      if (!qSnap.empty) {
        result.academic = normalizeAcademic(qSnap.docs[0].data(), colName);
        result.foundAny = true;
        break;
      }
    } catch (_) {
      // Ignore and allow manual encoding
    }
  }

  return result;
}

function normalizeCareer(d = {}, source = "firestore") {
  const miTop = d.miTop || d.topMI || d.multipleIntelligencesTop || "";
  const riasecTop = d.riasecTop || d.topRIASEC || d.riasecCode || "";
  const track = d.recommendedTrack || d.track || "";
  const strand = d.recommendedStrand || d.strand || "";
  const careerGoal = d.careerGoal || d.desiredCareer || d.careerChoice || "";
  const interpretation =
    d.interpretation ||
    d.summary ||
    d.narrative ||
    [miTop && `MI: ${miTop}`, riasecTop && `RIASEC: ${riasecTop}`, (track || strand) && `Fit: ${[track, strand].filter(Boolean).join(" / ")}`]
      .filter(Boolean)
      .join(" • ");

  return { track, strand, careerGoal, miTop, riasecTop, interpretation, source };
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
  const docId = `${sy}_${payload.lrn}`;
  const studentRef = doc(db, "classes", classId, "students", docId);

  const record = {
    ...payload,
    schoolYear: sy,
    lisAction: action || "Promoted",
    actionUpdatedAt: new Date().toISOString(),
    actionUpdatedBy: actorEmail || "coordinator/portal",
    fieldSources, // e.g. { careerGoal: "career_profile", gwa: "manual_override" }
    updatedAt: serverTimestamp()
  };

  await setDoc(studentRef, record, { merge: true });

  // Mirror a lightweight index doc for Coordinator/Adviser queues & SF1/LIS reconciliation
  await setDoc(
    doc(db, "enrollment_index", docId),
    {
      lrn: payload.lrn,
      fullName: payload.fullName,
      classId,
      schoolYear: sy,
      careerGoal: payload.careerGoal || "",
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