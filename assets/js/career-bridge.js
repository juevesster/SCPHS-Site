// assets/js/career-bridge.js
import { db } from "./firebase-config.js";
import {
  doc, getDoc, setDoc, collection, getDocs, query, where, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

export async function saveCareerAssessment({
  lrn, studentDocId, classId, learnerName, grade,
  riasecTop, riasecScores, miTop, careerGoal, careerTrack,
  careerInterpretation, recommendedCareers, actorEmail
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

  // 1. Canonical doc keyed by LRN
  await setDoc(doc(db, "students_career", key), payload, { merge: true });

  // 2. Mirror into class student doc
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
 * Multi-source lookup so existing students (saved in career_student_profiles
 * or inline on their class student doc) still show in enrollment / LIS / SF1.
 */
export async function getCareerByLRN(lrn, studentDocId = "", classId = "") {
  const keys = [lrn, studentDocId].filter(Boolean);
  for (const key of keys) {
    try {
      const snap = await getDoc(doc(db, "students_career", key));
      if (snap.exists()) {
        const d = snap.data();
        if (d.riasecTop || d.careerGoal || d.careerTrack || d.recommendedCareers?.length) {
          return { id: snap.id, ...d };
        }
      }
    } catch (_) {}
  }

  // Fallback 1: inline fields on classes/{classId}/students/{studentDocId}
  if (classId && studentDocId) {
    try {
      const sSnap = await getDoc(doc(db, "classes", classId, "students", studentDocId));
      if (sSnap.exists()) {
        const d = sSnap.data();
        if (d.riasecTop || d.careerGoal || d.careerTrack || d.recommendedCareers?.length) {
          return {
            id: studentDocId,
            lrn: d.lrn || lrn || "",
            learnerName: d.fullName || "",
            riasecTop: d.riasecTop || "",
            miTop: d.miTop || [],
            careerGoal: d.careerGoal || "",
            careerTrack: d.careerTrack || "",
            careerInterpretation: d.careerInterpretation || "",
            recommendedCareers: d.recommendedCareers || []
          };
        }
      }
    } catch (_) {}
  }

  // Fallback 2: enrollment_index/{studentDocId}
  if (studentDocId) {
    try {
      const eSnap = await getDoc(doc(db, "enrollment_index", studentDocId));
      if (eSnap.exists()) {
        const d = eSnap.data();
        if (d.riasecTop || d.careerGoal) {
          return {
            id: studentDocId,
            lrn: d.lrn || lrn || "",
            learnerName: d.fullName || "",
            riasecTop: d.riasecTop || "",
            careerGoal: d.careerGoal || "",
            careerTrack: d.careerTrack || "",
            recommendedCareers: d.recommendedCareers || []
          };
        }
      }
    } catch (_) {}
  }

  // Fallback 3: career_student_profiles/{uid} via users lookup by LRN/email
  if (lrn) {
    try {
      const uQ = query(collection(db, "users"), where("lrn", "==", String(lrn).trim()));
      const uSnap = await getDocs(uQ);
      for (const uDoc of uSnap.docs) {
        const pSnap = await getDoc(doc(db, "career_student_profiles", uDoc.id));
        if (pSnap.exists()) {
          const d = pSnap.data();
          const pre = d.likertPreTest || null;
          const riasec = d.riasecTop || pre?.scores?.topTwoRiasec || "";
          if (riasec || d.goal || d.assessment) {
            return {
              id: uDoc.id,
              lrn,
              learnerName: d.learnerName || d.name || "",
              grade: d.grade || "",
              riasecTop: riasec,
              riasecScores: d.riasecScores || pre?.scores?.riasecAvg || {},
              miTop: d.miTop || [],
              careerGoal: d.goal || "",
              careerTrack: d.pathway || d.assessment || "",
              careerInterpretation: d.assessment || "",
              recommendedCareers: d.goal ? [d.goal] : []
            };
          }
        }
      }
    } catch (_) {}
  }

  return null;
}

export async function getCareerMapByLRNs(lrns = []) {
  const map = new Map();
  const valid = [...new Set(lrns.filter(Boolean))];
  await Promise.all(valid.map(async (lrn) => {
    const rec = await getCareerByLRN(lrn);
    if (rec) map.set(lrn, rec);
  }));
  return map;
}