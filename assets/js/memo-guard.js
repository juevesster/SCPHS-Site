// memo-guard.js — Firebase-backed admin gate for the memo / bulletin pages.
// - Not signed in → redirect to login.html?next=… (unless allowGuest: true)
// - Signed in but not admin → show denied / student UI
// - Signed in as admin → show admin UI

import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { doc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// ------------------------------------------------------------
// Admin policy — who counts as admin?
// ------------------------------------------------------------
const ADMIN_EMAILS = [
  "ricardo.jueves@deped.gov.ph",
  "juevesster@gmail.com",
  // Add more admin emails here:
  "arman.puyao@deped.gov.ph",
  "puyaoarman@gmail.com",
  "shereen.paraguas@deped.gov.ph",
  "darna.bugnay@deped.gov.ph",
  // "principal.scphs@deped.gov.ph",
];

function isAdminEmail(email) {
  if (!email) return false;
  const e = email.toLowerCase().trim();
  return ADMIN_EMAILS.includes(e);
}

// ------------------------------------------------------------
// Public API
// ------------------------------------------------------------
export function initMemoGuard({ onLoading, onAdmin, onDenied, allowGuest = false } = {}) {
  onLoading?.();

  onAuthStateChanged(auth, async (user) => {
    // 1) Not signed in
    if (!user) {
      if (allowGuest) {
        onDenied?.(null, "guest");
        return;
      }
      const next = encodeURIComponent(location.pathname + location.search);
      location.replace("login.html?next=" + next);
      return;
    }

    // 2) Signed in — read role from Firestore (best-effort)
    let role = "student";
    try {
      const snap = await getDoc(doc(db, "users", user.uid));
      if (snap.exists()) {
        const data = snap.data() || {};
        role = data.primaryRole || data.role || "student";
      }
    } catch (e) {
      console.warn("[memo-guard] role lookup failed:", e?.code || e?.message);
    }

    // 3) Decide
    const ok = role === "admin" || isAdminEmail(user.email);
    if (ok) onAdmin?.(user);
    else    onDenied?.(user, role);
  });
}

export async function memoSignOut() {
  try { await signOut(auth); } catch (e) { console.warn("[memo-guard] signOut failed:", e); }
}

export function isAdminEmailCheck(email) {
  return isAdminEmail(email);
}