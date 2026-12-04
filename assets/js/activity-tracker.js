// assets/js/activity-tracker.js — Lightweight Portal Module & Action Tracker
import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  collection, addDoc, doc, updateDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const PRESENCE_THROTTLE_MS = 5 * 60 * 1000; // Update user lastActiveAt at most every 5 mins

function waitForUser() {
  return new Promise((resolve) => {
    if (auth.currentUser) return resolve(auth.currentUser);
    const unsub = onAuthStateChanged(auth, (user) => {
      unsub();
      resolve(user || null);
    });
  });
}

async function touchUserPresence(uid, moduleName) {
  const key = `scphs_presence_${uid}`;
  const last = Number(sessionStorage.getItem(key) || 0);
  if (Date.now() - last < PRESENCE_THROTTLE_MS) return;

  try {
    await updateDoc(doc(db, "users", uid), {
      lastActiveAt: serverTimestamp(),
      lastModule: moduleName,
    });
    sessionStorage.setItem(key, String(Date.now()));
  } catch (err) {
    console.warn("[activity-tracker] Presence update skipped:", err);
  }
}

/**
 * Call once at the top of any portal page/module (e.g., trackModuleOpen("Exam Creator")).
 * Debounced per browser session so page refreshes do not create duplicate entries.
 */
export async function trackModuleOpen(moduleName, meta = {}) {
  const user = await waitForUser();
  if (!user?.uid) return;

  const cleanModule = String(moduleName || document.title || location.pathname).trim();
  const sessionKey = `scphs_mod_${user.uid}_${cleanModule}`;

  await touchUserPresence(user.uid, cleanModule);

  if (sessionStorage.getItem(sessionKey)) return;

  try {
    await addDoc(collection(db, "activity_logs"), {
      uid: user.uid,
      email: (user.email || "").toLowerCase(),
      displayName: user.displayName || "",
      module: cleanModule,
      action: "open_module",
      detail: meta.detail ? String(meta.detail).slice(0, 200) : "",
      path: location.pathname,
      createdAt: serverTimestamp(),
    });
    sessionStorage.setItem(sessionKey, "1");
  } catch (err) {
    console.warn("[activity-tracker] Module open log skipped:", err);
  }
}

/**
 * Call on high-value user actions (e.g., publishing an exam, scanning SF10, posting a memo).
 */
export async function logPortalActivity(moduleName, action, detail = "") {
  const user = await waitForUser();
  if (!user?.uid) return;

  const cleanModule = String(moduleName || "Portal").trim();
  await touchUserPresence(user.uid, cleanModule);

  try {
    await addDoc(collection(db, "activity_logs"), {
      uid: user.uid,
      email: (user.email || "").toLowerCase(),
      displayName: user.displayName || "",
      module: cleanModule,
      action: String(action || "action").trim(),
      detail: String(detail || "").slice(0, 240),
      path: location.pathname,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn("[activity-tracker] Action log skipped:", err);
  }
}