import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const LOCAL_KEY = "scphs_career_action_plan_v1";

function normalizeLrn(val) {
  return String(val || "").replace(/\D/g, "").trim();
}

async function resolveStudentLrn(db, user, cloudData = {}, patch = {}) {
  const fromPatch = normalizeLrn(patch.lrn);
  if (fromPatch) return fromPatch;

  const fromCloud = normalizeLrn(cloudData.lrn);
  if (fromCloud) return fromCloud;

  try {
    const fromStorage = normalizeLrn(localStorage.getItem("scphs_lrn"));
    if (fromStorage) return fromStorage;
  } catch {}

  if (user?.uid && db) {
    try {
      const userSnap = await getDoc(doc(db, "users", user.uid));
      if (userSnap.exists()) {
        const fromUserDoc = normalizeLrn(userSnap.data()?.lrn);
        if (fromUserDoc) {
          try { localStorage.setItem("scphs_lrn", fromUserDoc); } catch {}
          return fromUserDoc;
        }
      }
    } catch {}
  }

  return "";
}

export async function loadStudentCareerRecord(db, user) {
  let localData = {};
  try { localData = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}"); } catch {}

  if (!user || !db) return localData;

  const ref = doc(db, "career_student_profiles", user.uid);
  const snap = await getDoc(ref);
  const cloudData = snap.exists() ? snap.data() : {};
  const resolvedLrn = await resolveStudentLrn(db, user, cloudData, localData);

  const merged = {
    ...localData,
    ...cloudData,
    ...(resolvedLrn ? { lrn: resolvedLrn } : {}),
    uid: user.uid,
    email: user.email || cloudData.email || ""
  };
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(merged)); } catch {}
  return merged;
}

export async function saveStudentCareerRecord(db, user, patch) {
  let current = {};
  try { current = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}"); } catch {}

  const resolvedLrn = await resolveStudentLrn(db, user, current, patch);
  const payload = {
    ...patch,
    ...(resolvedLrn ? { lrn: resolvedLrn } : {}),
    uid: user?.uid || current.uid || "",
    email: user?.email || current.email || ""
  };

  const next = {
    ...current,
    ...payload,
    updatedAtClient: new Date().toISOString()
  };
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(next)); } catch {}

  if (!user || !db) return next;

  const ref = doc(db, "career_student_profiles", user.uid);
  await setDoc(ref, {
    ...payload,
    uid: user.uid,
    email: user.email || "",
    updatedAt: serverTimestamp()
  }, { merge: true });

  return next;
}

export async function saveLikertAttempt(db, user, mode, payload) {
  const field = mode === "post" ? "likertPostTest" : "likertPreTest";
  return saveStudentCareerRecord(db, user, {
    [field]: payload,
    careerCheck: { [field]: payload }
  });
}