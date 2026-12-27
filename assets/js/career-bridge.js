// assets/js/career-bridge.js
import { db } from "./firebase-config.js";
import {
  doc, getDoc, setDoc, collection, getDocs, query, where, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

function cleanPayload(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    if (typeof v === "string" && v.trim() === "") continue;
    if (Array.isArray(v) && v.length === 0) continue;
    if (
      typeof v === "object" &&
      !Array.isArray(v) &&
      !(typeof v._methodName === "string") &&
      Object.keys(v).length === 0
    ) {
      continue;
    }
    out[k] = v;
  }
  return out;
}

export async function saveCareerAssessment({
  lrn, studentDocId, classId, learnerName, grade,
  riasecTop, riasecScores, miTop, careerGoal, careerTrack,
  careerInterpretation, recommendedCareers, actorEmail
}) {
  const cleanLrn = lrn ? String(lrn).trim() : "";
  const cleanId = studentDocId ? String(studentDocId).trim() : "";
  const key = cleanLrn || cleanId;
  if (!key) throw new Error("Missing LRN or studentDocId");

  const payload = cleanPayload({
    lrn: cleanLrn,
    studentDocId: cleanId,
    classId: classId ? String(classId).trim() : "",
    learnerName: learnerName ? String(learnerName).trim() : "",
    grade: grade ? String(grade).trim() : "",
    riasecTop,
    riasecScores,
    miTop,
    careerGoal,
    careerTrack,
    careerInterpretation,
    recommendedCareers,
    updatedAt: serverTimestamp(),
    updatedBy: actorEmail ? String(actorEmail).trim() : ""
  });

  // 1. Canonical doc keyed by LRN (or studentDocId fallback)
  await setDoc(doc(db, "students_career", key), payload, { merge: true });

  // 2. Mirror into class student doc (non-destructive)
  if (classId && cleanId) {
    const studentPatch = cleanPayload({
      careerGoal,
      careerTrack,
      riasecTop,
      riasecScores,
      miTop,
      careerInterpretation,
      recommendedCareers,
      careerUpdatedAt: serverTimestamp()
    });
    if (Object.keys(studentPatch).length > 0) {
      await setDoc(
        doc(db, "classes", classId, "students", cleanId),
        studentPatch,
        { merge: true }
      );
    }
  }

  return payload;
}

/**
 * Multi-source lookup:
 * 1. students_career/{lrn}
 * 2. students_career/{studentDocId}
 * 3. classes/{classId}/students/{studentDocId} inline fields
 * 4. enrollment_index/{studentDocId}
 * 5. career_student_profiles/{uid} via users.lrn lookup
 */
export async function getCareerByLRN(lrn, studentDocId = "", classId = "") {
  const normLrn = lrn ? String(lrn).trim() : "";
  const normId = studentDocId ? String(studentDocId).trim() : "";
  const keys = [...new Set([normLrn, normId].filter(Boolean))];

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

  if (classId && normId) {
    try {
      const sSnap = await getDoc(doc(db, "classes", classId, "students", normId));
      if (sSnap.exists()) {
        const d = sSnap.data();
        if (d.riasecTop || d.careerGoal || d.careerTrack || d.recommendedCareers?.length) {
          return {
            id: normId,
            lrn: d.lrn ? String(d.lrn).trim() : normLrn,
            learnerName: d.fullName || "",
            riasecTop: d.riasecTop || "",
            riasecScores: d.riasecScores || {},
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

  if (normId) {
    try {
      const eSnap = await getDoc(doc(db, "enrollment_index", normId));
      if (eSnap.exists()) {
        const d = eSnap.data();
        if (d.riasecTop || d.careerGoal || d.careerTrack || d.recommendedCareers?.length) {
          return {
            id: normId,
            lrn: d.lrn ? String(d.lrn).trim() : normLrn,
            learnerName: d.fullName || "",
            riasecTop: d.riasecTop || "",
            riasecScores: d.riasecScores || {},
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

  // Fallback to career_student_profiles/{uid} via users lookup
  if (normLrn) {
    try {
      const uQ = query(collection(db, "users"), where("lrn", "==", normLrn));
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
              lrn: normLrn,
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
  const valid = [...new Set(lrns.map(v => String(v || "").trim()).filter(Boolean))];
  await Promise.all(valid.map(async (lrn) => {
    const rec = await getCareerByLRN(lrn);
    if (rec) map.set(lrn, rec);
  }));
  return map;
}