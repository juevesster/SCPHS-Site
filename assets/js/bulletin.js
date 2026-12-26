// assets/js/bulletin.js — Firestore-backed bulletin board store.
// Auth is handled by memo-guard.js (in bulletin.html).

import { auth, db } from "./firebase-config.js";
import {
  collection, doc, getDocs, addDoc, updateDoc, deleteDoc,
  query, orderBy, where, limit, serverTimestamp, writeBatch, increment, onSnapshot
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

const COLLECTION = "bulletins";

function requireUser() {
  const u = auth.currentUser;
  if (!u) throw new Error("Please sign in to post.");
  return u;
}

function escapeHTML(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
}

function formatDate(iso) {
  try {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleString();
  } catch {
    return "";
  }
}

function truncate(s, n) {
  const str = String(s || "");
  return str.length > n ? str.slice(0, n - 1) + "…" : str;
}

function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function sanitizeUrl(url) {
  const raw = String(url || "").trim();
  if (!raw) return "";
  try {
    const parsed = new URL(raw);
    return (parsed.protocol === "https:" || parsed.protocol === "http:") ? parsed.toString() : "";
  } catch {
    return "";
  }
}

function docToObj(snap) {
  const d = snap.data() || {};
  return {
    id: snap.id,
    text: d.text || "",
    category: d.category || "Announcements",
    image: d.image || null,
    sourceUrl: sanitizeUrl(d.sourceUrl || ""),
    source: d.source === "facebook" ? "facebook" : "manual",
    externalId: d.externalId || "",
    author: d.author || "",
    authorUid: d.authorUid || "",
    likes: d.likes || 0,
    dateISO: d.dateISO || (d.createdAt?.toDate?.().toISOString?.()) || "",
    createdAt: d.createdAt?.toMillis?.() ?? 0,
  };
}

function buildFeedQuery() {
  return query(collection(db, COLLECTION), orderBy("createdAt", "desc"));
}

async function list() {
  const snap = await getDocs(buildFeedQuery());
  return snap.docs.map(docToObj);
}

function subscribe(onData, onError) {
  return onSnapshot(
    buildFeedQuery(),
    (snap) => {
      onData(snap.docs.map(docToObj));
    },
    (err) => {
      if (typeof onError === "function") onError(err);
      else console.error("[bulletin] onSnapshot error:", err);
    }
  );
}

async function add({ text, category, image, sourceUrl = "", source = "manual", externalId = "" }) {
  const u = requireUser();
  const clean = String(text || "").trim();
  if (!clean) throw new Error("Write something first.");

  const safeSourceUrl = sanitizeUrl(sourceUrl);
  const cleanExtId = String(externalId || "").trim();

  if (cleanExtId) {
    const dupQuery = query(
      collection(db, COLLECTION),
      where("externalId", "==", cleanExtId),
      limit(1)
    );
    const existing = await getDocs(dupQuery);
    if (!existing.empty) return existing.docs[0].id;
  }

  const ref = await addDoc(collection(db, COLLECTION), {
    text: clean,
    category: category || "Announcements",
    image: image || null,
    sourceUrl: safeSourceUrl,
    source: source === "facebook" || safeSourceUrl ? "facebook" : "manual",
    externalId: cleanExtId,
    author: u.displayName || u.email || "user",
    authorUid: u.uid,
    likes: 0,
    dateISO: new Date().toISOString(),
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

async function updatePost(id, { text, category, sourceUrl }) {
  requireUser();
  const clean = String(text || "").trim();
  if (!clean) throw new Error("Text cannot be empty.");

  const patch = {
    text: clean,
    category: category || "Announcements",
    updatedAt: serverTimestamp(),
  };
  if (sourceUrl !== undefined) {
    const safeUrl = sanitizeUrl(sourceUrl);
    patch.sourceUrl = safeUrl;
    patch.source = safeUrl ? "facebook" : "manual";
  }
  await updateDoc(doc(db, COLLECTION, id), patch);
}

async function remove(id) {
  requireUser();
  await deleteDoc(doc(db, COLLECTION, id));
}

async function removeAll() {
  requireUser();
  const snap = await getDocs(collection(db, COLLECTION));
  if (snap.empty) return 0;
  const batch = writeBatch(db);
  snap.docs.forEach(d => batch.delete(d.ref));
  await batch.commit();
  return snap.size;
}

async function like(id) {
  await updateDoc(doc(db, COLLECTION, id), { likes: increment(1) });
}

window.Bulletin = {
  list, subscribe, add, updatePost, remove, removeAll, like,
  escapeHTML, formatDate, truncate, fileToDataURL, sanitizeUrl,
};