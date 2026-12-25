import { auth, db } from "./firebase-config.js";
import {
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const CACHE_KEY = "scphs_curriculum_hybrid_v1";

const ALLOWED_CURRICULA = new Set(["MATATAG", "Strengthened-SHS", "K-12"]);
const ALLOWED_TYPES = new Set([
  "core",
  "tle",
  "techpro",
  "elective",
  "shs-core",
  "shs-elective",
  "hgp",
  "aral"
]);
const ADMIN_ROLES = new Set(["admin", "superadmin", "registrar"]);

export function normalizeSubjectCode(rawCode) {
  return String(rawCode || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function clearSubjectsCache() {
  try {
    sessionStorage.removeItem(CACHE_KEY);
  } catch {}
}

async function assertAdminUser() {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sign in required before modifying SCPHS curriculum subjects.");
  }

  const tokenResult = await user.getIdTokenResult();
  const claimRole = String(tokenResult.claims?.role || "").toLowerCase();
  if (tokenResult.claims?.admin === true || ADMIN_ROLES.has(claimRole)) {
    return user;
  }

  const userSnap = await getDoc(doc(db, "users", user.uid));
  const docRole = String(userSnap.data()?.role || "").toLowerCase();
  if (!ADMIN_ROLES.has(docRole)) {
    throw new Error("Permission denied: admin, superadmin, or registrar role required.");
  }
  return user;
}

/**
 * Create or update a subject in Firestore `subjects/{code}` (matches firestore.rules).
 */
export async function upsertSubject(input) {
  const adminUser = await assertAdminUser();

  const code = normalizeSubjectCode(input?.code);
  if (!/^[A-Z0-9_-]{2,40}$/.test(code)) {
    throw new Error("Subject code must be 2–40 characters (A–Z, 0–9, -, _).");
  }

  const displayName = String(input?.displayName || "").trim();
  const family = String(input?.family || "").trim();
  const rawLevel = input?.level;
  const level = rawLevel === "K" || String(rawLevel).toUpperCase() === "K"
    ? "K"
    : String(rawLevel ?? "").trim();
  const curriculum = String(input?.curriculum || "").trim();
  const type = String(input?.type || "").trim();
  const quarters = String(input?.quarters || "Q1–Q4").trim().slice(0, 60);
  const description = String(input?.description || "").trim().slice(0, 1000);
  const active = input?.active !== false;

  if (displayName.length < 2 || displayName.length > 160) {
    throw new Error("Display name must be 2–160 characters.");
  }
  if (family.length < 2 || family.length > 80) {
    throw new Error("Learning area / family must be 2–80 characters.");
  }
  if (!level) {
    throw new Error("Grade level is required (e.g., K, 7, 8, 9, 10, 11, 12).");
  }
  if (!ALLOWED_CURRICULA.has(curriculum)) {
    throw new Error(`Invalid curriculum "${curriculum}".`);
  }
  if (!ALLOWED_TYPES.has(type)) {
    throw new Error(`Invalid subject type "${type}".`);
  }

  const ref = doc(db, "subjects", code);
  const existing = await getDoc(ref);
  const isUpdate = existing.exists();

  const payload = {
    code,
    displayName,
    family,
    level,
    curriculum,
    type,
    quarters,
    description,
    active,
    updatedAt: serverTimestamp(),
    updatedBy: adminUser.uid,
    ...(isUpdate ? {} : { createdAt: serverTimestamp(), createdBy: adminUser.uid })
  };

  await setDoc(ref, payload, { merge: true });
  clearSubjectsCache();

  return {
    ok: true,
    code,
    mode: isUpdate ? "updated" : "created"
  };
}

/**
 * Optional hard-delete helper for admins (prefer active: false for soft-archive).
 */
export async function deleteSubject(rawCode) {
  await assertAdminUser();
  const code = normalizeSubjectCode(rawCode);
  if (!code) throw new Error("Missing subject code.");
  await deleteDoc(doc(db, "subjects", code));
  clearSubjectsCache();
  return { ok: true, code };
}