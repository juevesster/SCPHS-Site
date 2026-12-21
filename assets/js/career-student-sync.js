import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const LOCAL_KEY = "scphs_career_action_plan_v1";

export async function loadStudentCareerRecord(db, user) {
  let localData = {};
  try { localData = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}"); } catch {}

  if (!user || !db) return localData;

  const ref = doc(db, "career_student_profiles", user.uid);
  const snap = await getDoc(ref);
  const cloudData = snap.exists() ? snap.data() : {};

  const merged = {
    ...localData,
    ...cloudData,
    uid: user.uid,
    email: user.email || cloudData.email || ""
  };
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(merged)); } catch {}
  return merged;
}

// Inside career-student-sync.js (merge into existing docRef)
window.SCPHS_CAREER_SYNC = {
  ...(window.SCPHS_CAREER_SYNC || {}),
  async saveLikertAttempt(mode, payload) {
    const field = mode === "post" ? "likertPostTest" : "likertPreTest";
    await setDoc(
      docRef,
      { careerCheck: { [field]: payload } },
      { merge: true }
    );
  }
};

export async function saveStudentCareerRecord(db, user, patch) {
  let current = {};
  try { current = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}"); } catch {}

  const next = {
    ...current,
    ...patch,
    updatedAtClient: new Date().toISOString()
  };
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(next)); } catch {}

  if (!user || !db) return next;

  const ref = doc(db, "career_student_profiles", user.uid);
  await setDoc(ref, {
    ...patch,
    uid: user.uid,
    email: user.email || "",
    updatedAt: serverTimestamp()
  }, { merge: true });

  return next;
}