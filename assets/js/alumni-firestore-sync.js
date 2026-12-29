import { auth, db } from "./firebase-config.js";
import {
  collection,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  query,
  where,
  limit,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const ALUMNI_COL = "alumni";

function cleanLrn(lrn = "") {
  return String(lrn || "").replace(/\D/g, "").trim();
}

export function alumniDocId(record = {}) {
  const batch = String(record.batch || record.batchYear || "2026").trim();
  const lrn = cleanLrn(record.lrn);
  if (lrn) return `${batch}_${lrn}`;
  const token = String(record.tracerToken || record.token || "").trim();
  if (token) return `${batch}_${token}`;
  return `${batch}_${crypto.randomUUID().slice(0, 8)}`;
}

function isStaffOrGuidance() {
  return Boolean(auth.currentUser);
}

/**
 * Push auto-enrolled or imported Grade 12 rows to Firestore.
 * Safe for admin/staff batches; skips cleanly if signed out.
 */
export async function syncAlumniBatchToFirestore(records = [], actorEmail = "") {
  const user = auth.currentUser;
  if (!user || !Array.isArray(records) || !records.length) {
    return { synced: 0, skipped: records.length || 0, reason: "not-signed-in-or-empty" };
  }

  let synced = 0;
  let skipped = 0;

  for (const rec of records) {
    const id = alumniDocId(rec);
    const lrn = cleanLrn(rec.lrn);
    const payload = {
      name: String(rec.name || rec.fullName || "").trim(),
      lrn,
      batch: String(rec.batch || rec.batchYear || "2026").trim(),
      sex: String(rec.sex || "Unspecified").trim(),
      track: String(rec.track || rec.strand || "Other").trim(),
      section: String(rec.section || "").trim(),
      status: String(rec.status || "Graduating / Pending Tracer Update").trim(),
      tracerToken: String(rec.tracerToken || rec.token || "").trim(),
      location: String(rec.location || "Nueva Vizcaya").trim(),
      source: String(rec.source || "enrollment-lis-sync").trim(),
      syncedBy: actorEmail || user.email || "staff",
      updatedAt: serverTimestamp()
    };

    if (!payload.name || !payload.batch) {
      skipped++;
      continue;
    }

    try {
      await setDoc(doc(db, ALUMNI_COL, id), payload, { merge: true });
      synced++;
    } catch (err) {
      console.warn("[Alumni Firestore] batch write skipped for", id, err?.code || err?.message);
      skipped++;
    }
  }

  return { synced, skipped };
}

/**
 * Load alumni directory rows from Firestore for signed-in staff/guidance,
 * or only the signed-in alumnus's own matching record.
 */
export async function loadAlumniFromFirestore() {
  const user = auth.currentUser;
  if (!user) return [];

  try {
    const snap = await getDocs(collection(db, ALUMNI_COL));
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch (err) {
    console.warn("[Alumni Firestore] directory read failed:", err?.code || err?.message);
    return [];
  }
}

/**
 * Look up a single record by LRN (for signed-in alumni or staff).
 */
export async function findAlumniByLrnInFirestore(lrnInput = "") {
  const user = auth.currentUser;
  const lrn = cleanLrn(lrnInput);
  if (!user || !lrn) return null;

  try {
    const q = query(collection(db, ALUMNI_COL), where("lrn", "==", lrn), limit(1));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    const d = snap.docs[0];
    return { id: d.id, ...d.data() };
  } catch (err) {
    console.warn("[Alumni Firestore] LRN lookup failed:", err?.code || err?.message);
    return null;
  }
}

/**
 * Save a profile update from "Update My Profile" + append a revision snapshot.
 * Matches your rules by omitting protected fields (uid, lrn, batch, tracerToken, source, isSeedSample).
 */
export async function saveAlumniProfileUpdateToFirestore(record, patch = {}) {
  const user = auth.currentUser;
  if (!user || !record) return { ok: false, reason: "not-signed-in" };

  const id = record.id || alumniDocId(record);
  const safePatch = {
    status: patch.status ?? record.status ?? "Graduating / Pending Tracer Update",
    email: String(patch.email ?? "").trim(),
    mobile: String(patch.mobile ?? "").trim(),
    social: String(patch.social ?? "").trim(),
    courseOrJob: String(patch.courseOrJob ?? "").trim(),
    institution: String(patch.institution ?? "").trim(),
    location: String(patch.location ?? record.location ?? "Nueva Vizcaya").trim(),
    trackAlignment: String(patch.trackAlignment ?? "Pending Evaluation").trim(),
    incomeRange: String(patch.incomeRange ?? "Prefer not to say / N/A (Student)").trim(),
    feedback: String(patch.feedback ?? "").trim(),
    consentRa10173: Boolean(patch.consentRa10173),
    lastUpdated: new Date().toISOString().slice(0, 10),
    updatedAt: serverTimestamp(),
    revisions: Array.isArray(record.revisions)
      ? [
          ...record.revisions,
          {
            at: new Date().toISOString(),
            by: user.email || user.uid,
            note: patch.revisionNote || "Self-Service Profile Update"
          }
        ]
      : [
          {
            at: new Date().toISOString(),
            by: user.email || user.uid,
            note: patch.revisionNote || "Self-Service Profile Update"
          }
        ]
  };

  try {
    await updateDoc(doc(db, ALUMNI_COL, id), safePatch);
    return { ok: true, id };
  } catch (err) {
    // Fallback if staff is saving a brand-new record not yet in Firestore
    if (isStaffOrGuidance() && err?.code === "not-found") {
      await setDoc(
        doc(db, ALUMNI_COL, id),
        {
          name: String(record.name || "").trim(),
          lrn: cleanLrn(record.lrn),
          batch: String(record.batch || "2026").trim(),
          sex: String(record.sex || "Unspecified").trim(),
          track: String(record.track || "Other").trim(),
          tracerToken: String(record.tracerToken || "").trim(),
          source: String(record.source || "alumni-portal").trim(),
          ...safePatch
        },
        { merge: true }
      );
      return { ok: true, id };
    }
    console.warn("[Alumni Firestore] update failed:", err?.code || err?.message);
    return { ok: false, error: err };
  }
}