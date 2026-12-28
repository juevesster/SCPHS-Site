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

  // 2. Mirror into class student doc so SF1/LIS inline reads work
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
 * 5-layer fallback lookup:
 * 1. students_career/{lrn}
 * 2. students_career/{studentDocId}
 * 3. classes/{classId}/students/{studentDocId} inline fields
 * 4. enrollment_index/{studentDocId}
 * 5. career_student_profiles/{uid} via users.lrn OR users.email match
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

    // Layer 4.5: class student doc may carry uid → direct career_student_profiles/{uid}
  if (classId && studentDocId) {
    try {
      const sSnap = await getDoc(doc(db, "classes", classId, "students", studentDocId));
      if (sSnap.exists()) {
        const uid = sSnap.data().uid;
        if (uid) {
          const pSnap = await getDoc(doc(db, "career_student_profiles", uid));
          if (pSnap.exists()) {
            const d = pSnap.data();
            const pre = d.likertPreTest || null;
            const riasec = d.riasecTop || pre?.scores?.topTwoRiasec || "";
            if (riasec || d.goal || d.assessment) {
              return {
                id: uid,
                lrn: lrn || d.lrn || "",
                learnerName: d.learnerName || d.name || sSnap.data().fullName || "",
                riasecTop: riasec,
                riasecScores: d.riasecScores || pre?.scores?.riasecAvg || {},
                miTop: d.miTop || [],
                careerGoal: d.goal || "",
                careerTrack: d.pathway || d.assessment || "",
                careerInterpretation: d.assessment || "",
                recommendedCareers: d.recommendedCareers || (d.goal ? [d.goal] : [])
              };
            }
          }
        }
      }
    } catch (_) {}
  }

  // Layer 5: career_student_profiles/{uid} via users.lrn or email
  const tryProfileByUid = async (uid) => {
    try {
      const pSnap = await getDoc(doc(db, "career_student_profiles", uid));
      if (pSnap.exists()) {
        const d = pSnap.data();
        const pre = d.likertPreTest || null;
        const riasec = d.riasecTop || pre?.scores?.topTwoRiasec || "";
        if (riasec || d.goal || d.assessment || d.riasecScores || d.miTop?.length) {
          return {
            id: uid,
            lrn: lrn || d.lrn || "",
            learnerName: d.learnerName || d.name || "",
            grade: d.grade || "",
            riasecTop: riasec,
            riasecScores: d.riasecScores || pre?.scores?.riasecAvg || {},
            miTop: d.miTop || [],
            careerGoal: d.goal || "",
            careerTrack: d.pathway || d.assessment || "",
            careerInterpretation: d.assessment || "",
            recommendedCareers: d.recommendedCareers
              || (d.goal ? [d.goal] : [])
          };
        }
      }
    } catch (_) {}
    return null;
  };

  if (lrn) {
    try {
      const uQ = query(collection(db, "users"), where("lrn", "==", String(lrn).trim()));
      const uSnap = await getDocs(uQ);
      for (const uDoc of uSnap.docs) {
        const rec = await tryProfileByUid(uDoc.id);
        if (rec) return rec;
      }
    } catch (_) {}
  }

  // Also try matching users by full name from the class student doc, if available
  if (classId && studentDocId) {
    try {
      const sSnap = await getDoc(doc(db, "classes", classId, "students", studentDocId));
      if (sSnap.exists()) {
        const d = sSnap.data();
        const fullName = d.fullName || "";
        if (fullName) {
          const allUsers = await getDocs(collection(db, "users"));
          for (const uDoc of allUsers.docs) {
            const u = uDoc.data();
            if (
              u.name &&
              u.name.toLowerCase().replace(/\s+/g, " ").trim() ===
              fullName.toLowerCase().replace(/\s+/g, " ").trim()
            ) {
              const rec = await tryProfileByUid(uDoc.id);
              if (rec) return rec;
            }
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