// assets/js/career-bridge.js
import { db } from "./firebase-config.js";
import {
  doc, getDoc, setDoc, collection, getDocs, query, where, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/**
 * Save or merge a student's career assessment result to:
 *  - students_career/{key}
 *  - classes/{classId}/students/{studentDocId} (if classId+docId provided)
 */
export async function saveCareerAssessment({
  lrn,
  studentDocId,
  classId,
  learnerName,
  grade,
  riasecTop,
  riasecScores,
  miTop,
  careerGoal,
  careerTrack,
  careerInterpretation,
  recommendedCareers,
  actorEmail
}) {
  const key = String(lrn || studentDocId || "").trim();
  if (!key) throw new Error("Missing LRN or studentDocId");

  const payload = {
    lrn: lrn || "",
    studentDocId: studentDocId || "",
    classId: classId || "",
    learnerName: learnerName || "",
    grade: grade || "",
    riasecTop: riasecTop || "",
    riasecScores: riasecScores || {},
    miTop: miTop || [],
    careerGoal: careerGoal || "",
    careerTrack: careerTrack || "",
    careerInterpretation: careerInterpretation || "",
    recommendedCareers: recommendedCareers || [],
    updatedAt: serverTimestamp(),
    updatedBy: actorEmail || ""
  };

  // 1. Canonical career doc keyed by LRN
  await setDoc(doc(db, "students_career", key), payload, { merge: true });

  // 2. Mirror into class student doc if known
  if (classId && studentDocId) {
    await setDoc(
      doc(db, "classes", classId, "students", studentDocId),
      {
        careerGoal: careerGoal || "",
        careerTrack: careerTrack || "",
        riasecTop: riasecTop || "",
        riasecScores: riasecScores || {},
        miTop: miTop || [],
        careerInterpretation: careerInterpretation || "",
        recommendedCareers: recommendedCareers || [],
        careerUpdatedAt: serverTimestamp()
      },
      { merge: true }
    );
  }

  return payload;
}

/**
 * Fetch a student's career record by LRN first, falling back to studentDocId.
 */
export async function getCareerByLRN(lrn, studentDocId = "") {
  const candidates = [lrn, studentDocId].filter(Boolean);
  for (const key of candidates) {
    try {
      const snap = await getDoc(doc(db, "students_career", key));
      if (snap.exists()) return { id: snap.id, ...snap.data() };
    } catch (_) {}
  }
  return null;
}

/**
 * Bulk-fetch career profiles for a list of LRNs (for SF1 / LIS tables).
 */
export async function getCareerMapByLRNs(lrns = []) {
  const map = new Map();
  const valid = [...new Set(lrns.filter(Boolean))];
  await Promise.all(valid.map(async (lrn) => {
    const rec = await getCareerByLRN(lrn);
    if (rec) map.set(lrn, rec);
  }));
  return map;
}