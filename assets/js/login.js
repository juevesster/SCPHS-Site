// login.js — SCPHS Portal authentication handlers
// Handles: tab switching, sign-in, sign-up, password reset,
// password visibility, password strength, login activity logging,
// and QR attendance redirect/context handoff.

import { auth, db } from "./firebase-config.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  doc, setDoc, addDoc, collection, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

/* ---------- DOM ---------- */
const $ = (id) => document.getElementById(id);

const tabLogin    = $("tabLogin");
const tabSignup   = $("tabSignup");
const formLogin   = $("formLogin");
const formSignup  = $("formSignup");
const authMsg     = $("authMsg");

const btnLogin    = $("btnLogin");
const btnSignup   = $("btnSignup");

const loginEmail    = $("loginEmail");
const loginPassword = $("loginPassword");

const signupName     = $("signupName");
const signupEmail    = $("signupEmail");
const signupPassword = $("signupPassword");
const signupLrn      = $("signupLrn");
const signupLrnField = $("signupLrnField");

const linkForgot = $("linkForgot");

const pwMeter = $("pwMeter");
const pwLabel = $("pwLabel");

const ATTENDANCE_NEXT_KEY = "scphs_attendance_next";
const ATTENDANCE_CTX_KEY  = "scphs_attendance_qr_ctx";

/* ---------- Helpers ---------- */
function showMsg(text, type = "error") {
  if (!authMsg) return;
  const icon = type === "success" ? "✓" : "!";
  authMsg.innerHTML = `<span class="banner-icon">${icon}</span>${text}`;
  authMsg.className = "auth-msg " + type;
  authMsg.scrollIntoView({ behavior: "smooth", block: "nearest" });
}
function clearMsg() {
  if (!authMsg) return;
  authMsg.textContent = "";
  authMsg.className = "auth-msg";
}
function setLoading(btn, loading, labelNormal) {
  if (!btn) return;
  btn.disabled = loading;
  btn.innerHTML = loading
    ? '<span class="btn-spinner"></span>Please wait…'
    : labelNormal;
}

/* ---------- Tabs ---------- */
tabLogin?.addEventListener("click", () => {
  tabLogin.classList.add("active");
  tabLogin.setAttribute("aria-selected", "true");
  tabSignup.classList.remove("active");
  tabSignup.setAttribute("aria-selected", "false");
  formLogin.style.display = "block";
  formSignup.style.display = "none";
  clearMsg();
});

tabSignup?.addEventListener("click", () => {
  tabSignup.classList.add("active");
  tabSignup.setAttribute("aria-selected", "true");
  tabLogin.classList.remove("active");
  tabLogin.setAttribute("aria-selected", "false");
  formSignup.style.display = "block";
  formLogin.style.display = "none";
  clearMsg();
});

/* ---------- Role picker ---------- */
document.querySelectorAll(".role-option").forEach(opt => {
  opt.addEventListener("click", () => {
    document.querySelectorAll(".role-option").forEach(o => o.classList.remove("selected"));
    opt.classList.add("selected");
    const input = opt.querySelector('input[type="radio"]');
    if (input) input.checked = true;

    if (input && input.value === "student") {
      if (signupLrnField) signupLrnField.style.display = "block";
    } else {
      if (signupLrnField) signupLrnField.style.display = "none";
      if (signupLrn) signupLrn.value = "";
    }
  });
});

/* ---------- Password visibility toggle ---------- */
document.querySelectorAll(".toggle-pw").forEach(btn => {
  btn.addEventListener("click", () => {
    const targetId = btn.dataset.target;
    const input = document.getElementById(targetId);
    if (!input) return;
    const isPw = input.type === "password";
    input.type = isPw ? "text" : "password";
    btn.textContent = isPw ? "🙈" : "👁";
    btn.setAttribute("aria-label", isPw ? "Hide password" : "Show password");
  });
});

/* ---------- Password strength meter ---------- */
signupPassword?.addEventListener("input", () => {
  const pw = signupPassword.value;
  if (!pw) {
    pwMeter.classList.remove("show");
    return;
  }
  pwMeter.classList.add("show");

  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  const bars = pwMeter.querySelectorAll(".pw-meter-bar span");
  bars.forEach(b => b.className = "");

  if (score <= 1) {
    bars.forEach(b => b.classList.add("weak"));
    pwLabel.textContent = "Weak password";
    pwLabel.style.color = "#ef4444";
  } else if (score === 2) {
    bars[0].classList.add("fair");
    bars[1].classList.add("fair");
    pwLabel.textContent = "Fair password";
    pwLabel.style.color = "#f59e0b";
  } else if (score === 3) {
    bars[0].classList.add("good");
    bars[1].classList.add("good");
    bars[2].classList.add("good");
    pwLabel.textContent = "Good password";
    pwLabel.style.color = "#10b981";
  } else {
    bars.forEach(b => b.classList.add("good"));
    pwLabel.textContent = "Strong password";
    pwLabel.style.color = "#10b981";
  }
});

/* ---------- Next URL & QR Attendance Handoff ---------- */
function isSafeLocalTarget(target) {
  return typeof target === "string" &&
    target.length > 0 &&
    !target.startsWith("http://") &&
    !target.startsWith("https://") &&
    !target.startsWith("//") &&
    !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(target);
}

function captureAttendanceQueryContext() {
  const params = new URLSearchParams(location.search);
  const next = (params.get("next") || "").trim();
  const token = (params.get("token") || "").trim();
  const mode = (params.get("mode") || "").trim();
  const dir = (params.get("dir") || "").trim();
  const classId = (params.get("classId") || "").trim();

  let target = "";
  if (isSafeLocalTarget(next)) {
    target = next;
    sessionStorage.setItem(ATTENDANCE_NEXT_KEY, next);
  } else if (token || mode === "flag" || mode === "class") {
    const u = new URLSearchParams();
    u.set("mode", mode === "class" ? "class" : "flag");
    if (dir) u.set("dir", dir);
    if (classId) u.set("classId", classId);
    if (token) u.set("token", token);
    target = `student-attendance.html?${u.toString()}`;
    sessionStorage.setItem(ATTENDANCE_NEXT_KEY, target);
  }

  if (token || mode || dir || classId) {
    sessionStorage.setItem(ATTENDANCE_CTX_KEY, JSON.stringify({
      token, mode, dir, classId, capturedAt: Date.now()
    }));
  }

  const activeTarget = target || sessionStorage.getItem(ATTENDANCE_NEXT_KEY) || "";
  if (activeTarget && activeTarget.includes("student-attendance.html") && authMsg && !authMsg.textContent.trim()) {
    showMsg("Sign in to continue to your QR Attendance Kiosk.", "success");
  }
}

function getNextUrl() {
  const params = new URLSearchParams(location.search);
  const next = (params.get("next") || "").trim();
  if (isSafeLocalTarget(next)) return next;

  const saved = sessionStorage.getItem(ATTENDANCE_NEXT_KEY);
  if (isSafeLocalTarget(saved)) return saved;

  return "index.html";
}

function consumeAttendanceNext() {
  sessionStorage.removeItem(ATTENDANCE_NEXT_KEY);
}

captureAttendanceQueryContext();

/* ---------- Login Audit Helper ---------- */
async function recordLoginEvent(user) {
  if (!user?.uid) return;
  const sessionKey = `scphs_login_logged_${user.uid}`;
  if (sessionStorage.getItem(sessionKey)) return;

  let qrCtx = null;
  try { qrCtx = JSON.parse(sessionStorage.getItem(ATTENDANCE_CTX_KEY) || "null"); } catch (_) {}

  try {
    await addDoc(collection(db, "login_logs"), {
      uid: user.uid,
      email: (user.email || "").trim().toLowerCase(),
      displayName: user.displayName || "",
      nextUrl: getNextUrl(),
      attendanceQrContext: qrCtx,
      userAgent: (navigator.userAgent || "").slice(0, 300),
      loggedInAt: serverTimestamp(),
    });
    sessionStorage.setItem(sessionKey, "1");
  } catch (err) {
    console.warn("[login] Login audit log skipped:", err);
  }
}

/* ---------- LOGIN ---------- */
formLogin?.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMsg();
  setLoading(btnLogin, true, "Sign In");

  try {
    const cred = await signInWithEmailAndPassword(
      auth,
      loginEmail.value.trim(),
      loginPassword.value
    );
    await recordLoginEvent(cred.user);
    const dest = getNextUrl();
    consumeAttendanceNext();
    showMsg("Signed in successfully. Redirecting…", "success");
    setTimeout(() => location.replace(dest), 400);
  } catch (err) {
    console.error(err);
    let msg = "Login failed. Please try again.";
    if (err.code === "auth/user-not-found")        msg = "No account found with that email.";
    if (err.code === "auth/wrong-password")        msg = "Incorrect password. Please try again.";
    if (err.code === "auth/invalid-email")         msg = "That email address is not valid.";
    if (err.code === "auth/invalid-credential")    msg = "Invalid email or password.";
    if (err.code === "auth/too-many-requests")     msg = "Too many attempts. Please wait a few minutes.";
    if (err.code === "auth/network-request-failed") msg = "Network error. Check your connection.";
    showMsg(msg, "error");
    setLoading(btnLogin, false, "Sign In");
  }
});

/* ---------- SIGNUP ---------- */
formSignup?.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearMsg();
  setLoading(btnSignup, true, "Create Account");

  try {
    const name     = signupName.value.trim();
    const email    = signupEmail.value.trim();
    const password = signupPassword.value;
    const role     = document.querySelector('input[name="role"]:checked')?.value || "student";
    const lrn      = signupLrn ? signupLrn.value.trim() : "";

    if (!name) {
      showMsg("Please enter your full name.", "error");
      setLoading(btnSignup, false, "Create Account");
      return;
    }

    if (role === "student" && !lrn) {
      showMsg("Please enter your LRN to link your account to your class.", "error");
      setLoading(btnSignup, false, "Create Account");
      return;
    }

    if (password.length < 8) {
      showMsg("Password must be at least 8 characters.", "error");
      setLoading(btnSignup, false, "Create Account");
      return;
    }

    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });

    // SECURITY: New accounts are restricted to "student" or "parent".
    // Teacher/admin roles are granted manually by admins via the pending queue.
    const isParent = role === "parent";
    const assignedRole = isParent ? "parent" : "student";
    const needsApproval = !isParent;

    await setDoc(doc(db, "users", cred.user.uid), {
      name,
      email,
      lrn: isParent ? null : lrn,
      primaryRole: assignedRole,
      requestedRole: role,
      pendingApproval: needsApproval,
      requestingAccess: needsApproval,
      createdAt: serverTimestamp(),
    }, { merge: true });

    const next = encodeURIComponent(getNextUrl());
    showMsg("Account created! Taking you to a quick setup…", "success");
    setTimeout(() => { location.href = `welcome.html?next=${next}`; }, 700);
  } catch (err) {
    console.error(err);
    let msg = "Sign up failed. Please try again.";
    if (err.code === "auth/email-already-in-use")   msg = "That email is already registered. Try signing in.";
    if (err.code === "auth/weak-password")          msg = "Password is too weak. Use at least 8 characters.";
    if (err.code === "auth/invalid-email")          msg = "That email address is not valid.";
    if (err.code === "auth/network-request-failed") msg = "Network error. Check your connection.";
    if (err.code === "permission-denied")           msg = "Account created but profile save failed. Contact admin.";
    showMsg(msg, "error");
    setLoading(btnSignup, false, "Create Account");
  }
});

/* ---------- FORGOT PASSWORD ---------- */
linkForgot?.addEventListener("click", async (e) => {
  e.preventDefault();
  clearMsg();

  const email = loginEmail.value.trim();
  if (!email) {
    showMsg("Enter your email address above, then click 'Forgot your password?'", "error");
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);
    showMsg("Password reset email sent. Check your inbox (and spam folder).", "success");
  } catch (err) {
    console.error(err);
    let msg = "Could not send reset email.";
    if (err.code === "auth/user-not-found") msg = "No account found with that email.";
    if (err.code === "auth/invalid-email")  msg = "That email address is not valid.";
    showMsg(msg, "error");
  }
});