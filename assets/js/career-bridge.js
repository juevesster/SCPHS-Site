// assets/js/career-bridge.js
import { db } from "./firebase-config.js";
import {
  doc, getDoc, setDoc, collection, getDocs, query, where, limit, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

function normalizeLrn(val) {
  return String(val ?? "").replace(/\D/g, "").trim();
}

function normalizeName(val) {
  return String(val ?? "")
    .toLowerCase()
    .replace(/,/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function cleanPayload(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj || {})) {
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

function extractAttempt(d, mode) {
  if (!d) return null;
  const topKey = mode === "post" ? "likertPostTest" : "likertPreTest";
  const nestedKey = mode === "post" ? "likertPostTest" : "likertPreTest";
  return d[topKey] || d.careerCheck?.[nestedKey] || null;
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

function hasCareerData(d) {
  if (!d) return false;
  const pre = extractAttempt(d, "pre");
  const post = extractAttempt(d, "post");
  return Boolean(
    d.riasecTop ||
    d.careerGoal ||
    d.goal ||
    d.careerTrack ||
    d.pathway ||
    d.assessment ||
    d.careerInterpretation ||
    (Array.isArray(d.recommendedCareers) && d.recommendedCareers.length) ||
    (Array.isArray(d.miTop) && d.miTop.length) ||
    pre?.scores?.topTwoRiasec ||
    post?.scores?.topTwoRiasec
  );
}

function normalizeProfileDoc(id, d, fallbackLrn = "", fallbackName = "") {
  const pre = extractAttempt(d, "pre");
  const post = extractAttempt(d, "post");
  const preSummary = summarizeAttempt(pre);
  const postSummary = summarizeAttempt(post);

  const riasecTop =
    d.riasecTop ||
    post?.scores?.topTwoRiasec ||
    pre?.scores?.topTwoRiasec ||
    "";

  const riasecScores =
    (d.riasecScores && Object.keys(d.riasecScores).length ? d.riasecScores : null) ||
    post?.scores?.riasecAvg ||
    pre?.scores?.riasecAvg ||
    {};

  const miTop =
    (Array.isArray(d.miTop) && d.miTop.length ? d.miTop : null) ||
    post?.scores?.topMi ||
    pre?.scores?.topMi ||
    [];

  const careerGoal = d.careerGoal || d.goal || "";
  const careerTrack = d.careerTrack || d.pathway || "";
  const careerInterpretation =
    d.careerInterpretation ||
    d.assessment ||
    (postSummary
      ? `Post-Test: Confidence ${postSummary.confidenceMean ?? "—"}/5, Awareness ${postSummary.awarenessMean ?? "—"}/5`
      : preSummary
        ? `Pre-Test: Confidence ${preSummary.confidenceMean ?? "—"}/5, Awareness ${preSummary.awarenessMean ?? "—"}/5`
        : "");

  const recommendedCareers =
    (Array.isArray(d.recommendedCareers) && d.recommendedCareers.length
      ? d.recommendedCareers
      : null) || (careerGoal ? [careerGoal] : []);

  return {
    id,
    uid: d.uid || "",
    lrn: normalizeLrn(d.lrn) || fallbackLrn,
    learnerName: d.learnerName || d.name || d.fullName || fallbackName,
    grade: d.grade || "",
    riasecTop,
    riasecScores,
    miTop,
    careerGoal,
    careerTrack,
    careerInterpretation,
    recommendedCareers,
    preTestSummary: preSummary,
    postTestSummary: postSummary,
    source: d.source || "career_bridge"
  };
}

export async function saveCareerAssessment({
  lrn, studentDocId, classId, learnerName, grade,
  riasecTop, riasecScores, miTop, careerGoal, careerTrack,
  careerInterpretation, recommendedCareers, preTestSummary, postTestSummary,
  uid, actorEmail
}) {
  const cleanLrn = normalizeLrn(lrn);
  const cleanId = String(studentDocId || "").trim();
  const key = cleanLrn || cleanId;
  if (!key) throw new Error("Missing LRN or studentDocId");

  const payload = cleanPayload({
    lrn: cleanLrn,
    uid: String(uid || "").trim(),
    studentDocId: cleanId,
    classId: String(classId || "").trim(),
    learnerName: String(learnerName || "").trim(),
    grade: String(grade || "").trim(),
    riasecTop,
    riasecScores,
    miTop,
    careerGoal,
    careerTrack,
    careerInterpretation,
    recommendedCareers,
    preTestSummary,
    postTestSummary,
    updatedAt: serverTimestamp(),
    updatedBy: String(actorEmail || "").trim()
  });

  // 1. Canonical doc keyed by normalized LRN (or studentDocId)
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
      preTestSummary,
      postTestSummary,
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

export async function getCareerByLRN(lrn, studentDocId = "", classId = "", studentObj = null) {
  const rawLrn = String(lrn ?? "").trim();
  const normLrn = normalizeLrn(lrn);
  const normId = String(studentDocId || "").trim();
  const keys = [...new Set([normLrn, rawLrn, normId].filter(Boolean))];

  // Layer 1: students_career (primary coordinator source)
  for (const key of keys) {
    try {
      const snap = await getDoc(doc(db, "students_career", key));
      if (snap.exists() && hasCareerData(snap.data())) {
        return normalizeProfileDoc(snap.id, snap.data(), normLrn, studentObj?.fullName || "");
      }
    } catch (_) {}
  }

  // Layer 2: inline fields on class student doc (or passed studentObj)
  if (studentObj && hasCareerData(studentObj)) {
    return normalizeProfileDoc(normId || studentObj.id || "", studentObj, normLrn, studentObj.fullName || "");
  }
  if (classId && normId) {
    try {
      const sSnap = await getDoc(doc(db, "classes", classId, "students", normId));
      if (sSnap.exists() && hasCareerData(sSnap.data())) {
        const d = sSnap.data();
        return normalizeProfileDoc(normId, d, normLrn, d.fullName || "");
      }
    } catch (_) {}
  }

  // Layer 3: enrollment_index
  if (normId) {
    try {
      const eSnap = await getDoc(doc(db, "enrollment_index", normId));
      if (eSnap.exists() && hasCareerData(eSnap.data())) {
        const d = eSnap.data();
        return normalizeProfileDoc(normId, d, normLrn, d.fullName || "");
      }
    } catch (_) {}
  }

  // Layer 4: direct career_student_profiles/{uid} if uid is known
  const tryProfileByUid = async (uid, fallbackName = "") => {
    if (!uid) return null;
    try {
      const pSnap = await getDoc(doc(db, "career_student_profiles", uid));
      if (pSnap.exists() && hasCareerData(pSnap.data())) {
        return normalizeProfileDoc(uid, pSnap.data(), normLrn, fallbackName);
      }
    } catch (_) {}
    return null;
  };

  const directUid = String(studentObj?.uid || "").trim();
  if (directUid) {
    const rec = await tryProfileByUid(directUid, studentObj?.fullName || "");
    if (rec) return rec;
  }

  // Only attempt users lookup if rules allow (avoids noisy console errors for non-admins)
  const candidates = [...new Set([normLrn, rawLrn].filter(Boolean))];
  for (const cand of candidates) {
    const queriesToTry = [
      query(collection(db, "users"), where("lrn", "==", cand), limit(3))
    ];
    if (/^\d+$/.test(cand)) {
      queriesToTry.push(
        query(collection(db, "users"), where("lrn", "==", Number(cand)), limit(3))
      );
    }
    for (const q of queriesToTry) {
      try {
        const uSnap = await getDocs(q);
        for (const uDoc of uSnap.docs) {
          const u = uDoc.data();
          const rec = await tryProfileByUid(uDoc.id, u.name || u.fullName || "");
          if (rec) return rec;
        }
      } catch (_) {
        break;
      }
    }
  }

  const email = String(studentObj?.email || "").trim().toLowerCase();
  if (email) {
    try {
      const uSnap = await getDocs(query(collection(db, "users"), where("email", "==", email), limit(2)));
      for (const uDoc of uSnap.docs) {
        const u = uDoc.data();
        const rec = await tryProfileByUid(uDoc.id, u.name || u.fullName || "");
        if (rec) return rec;
      }
    } catch (_) {}
  }

  // Last-resort name match only when LRN is absent
  const fullName = studentObj?.fullName || "";
  if (!normLrn && fullName) {
    try {
      const target = normalizeName(fullName);
      const uSnap = await getDocs(collection(db, "users"));
      for (const uDoc of uSnap.docs) {
        const u = uDoc.data();
        if (normalizeName(u.name || u.fullName || "") === target) {
          const rec = await tryProfileByUid(uDoc.id, u.name || u.fullName || "");
          if (rec) return rec;
        }
      }
    } catch (_) {}
  }

  return null;
}

export async function getCareerMapByLRNs(lrns = []) {
  const map = new Map();
  const valid = [...new Set(lrns.map((v) => normalizeLrn(v) || String(v || "").trim()).filter(Boolean))];
  const limitCount = 6;
  let cursor = 0;

  const workers = Array.from({ length: Math.min(limitCount, valid.length) }, async () => {
    while (cursor < valid.length) {
      const lrn = valid[cursor++];
      const rec = await getCareerByLRN(lrn);
      if (rec) map.set(lrn, rec);
    }
  });

  await Promise.all(workers);
  return map;
}