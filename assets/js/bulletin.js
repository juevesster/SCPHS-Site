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

function extractExternalId(url) {
  if (!url) return "";
  try {
    const u = new URL(url);
    const story = u.searchParams.get("story_fbid");
    if (story) return story.trim();
    const fbid = u.searchParams.get("fbid");
    if (fbid) return fbid.trim();
    const match = u.pathname.match(/\/(posts|videos|reel|reels|photos)\/([^/?#]+)/i);
    return match ? match[2] : "";
  } catch {
    return "";
  }
}

function parseFacebookInput(raw, fallbackHeight = 734) {
  const input = String(raw || "").trim();
  const safeFallbackH = Math.min(1400, Math.max(360, Number(fallbackHeight) || 734));
  if (!input) {
    return { sourceUrl: "", embedSrc: "", embedHeight: safeFallbackH, externalId: "" };
  }

  const srcMatch = input.match(/src=["']([^"']*facebook\.com\/plugins\/post\.php[^"']*)["']/i);
  const heightMatch = input.match(/\bheight=["']?(\d{3,4})["']?/i);
  const candidate = srcMatch ? srcMatch[1] : input;
  const embedHeight = heightMatch
    ? Math.min(1400, Math.max(360, Number(heightMatch[1])))
    : safeFallbackH;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { sourceUrl: "", embedSrc: "", embedHeight, externalId: "" };
    }

    if (parsed.pathname.endsWith("/plugins/post.php")) {
      const innerHref = sanitizeUrl(parsed.searchParams.get("href") || "");
      // Enforce width=500 max per Meta plugin spec while preserving show_text
      const params = new URLSearchParams(parsed.searchParams);
      if (!params.get("href") && innerHref) params.set("href", innerHref);
      const w = Number(params.get("width") || 500);
      params.set("width", String(Math.min(500, Math.max(350, Number.isFinite(w) ? w : 500))));
      if (!params.has("show_text")) params.set("show_text", "true");
      const embedSrc = `https://www.facebook.com/plugins/post.php?${params.toString()}`;
      const sourceUrl = innerHref || embedSrc;
      return {
        sourceUrl,
        embedSrc,
        embedHeight,
        externalId: extractExternalId(sourceUrl),
      };
    }

    const sourceUrl = sanitizeUrl(parsed.toString());
    const embedSrc = sourceUrl
      ? `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(sourceUrl)}&show_text=true&width=500`
      : "";
    return {
      sourceUrl,
      embedSrc,
      embedHeight,
      externalId: extractExternalId(sourceUrl),
    };
  } catch {
    return { sourceUrl: "", embedSrc: "", embedHeight, externalId: "" };
  }
}

function docToObj(snap) {
  const d = snap.data() || {};
  const parsed = parseFacebookInput(d.embedSrc || d.sourceUrl || "", d.embedHeight || 734);
  const sourceUrl = sanitizeUrl(d.sourceUrl || "") || parsed.sourceUrl;
  const embedSrc = sanitizeUrl(d.embedSrc || "") || parsed.embedSrc;
  const embedHeight = Math.min(1400, Math.max(360, Number(d.embedHeight) || parsed.embedHeight || 734));

  return {
    id: snap.id,
    text: d.text || "",
    category: d.category || "Announcements",
    image: d.image || null,
    sourceUrl,
    embedSrc,
    embedHeight,
    source: d.source === "facebook" || !!embedSrc || !!sourceUrl ? "facebook" : "manual",
    externalId: d.externalId || parsed.externalId || "",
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
    (snap) => onData(snap.docs.map(docToObj)),
    (err) => {
      if (typeof onError === "function") onError(err);
      else console.error("[bulletin] onSnapshot error:", err);
    }
  );
}

async function add({
  text,
  category,
  image,
  sourceUrl = "",
  embedSrc = "",
  embedHeight = 734,
  source = "manual",
  externalId = "",
}) {
  const u = requireUser();
  const rawEmbedInput = embedSrc || sourceUrl;
  const parsed = parseFacebookInput(rawEmbedInput, embedHeight);
  const cleanText = String(text || "").trim() || (parsed.sourceUrl ? "Facebook Event / Announcement" : "");
  if (!cleanText) throw new Error("Write something or paste a Facebook embed/link first.");

  const safeSourceUrl = sanitizeUrl(sourceUrl) || parsed.sourceUrl;
  const safeEmbedSrc = sanitizeUrl(embedSrc) || parsed.embedSrc;
  const cleanExtId = String(externalId || parsed.externalId || "").trim();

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
    text: cleanText,
    category: category || "Announcements",
    image: image || null,
    sourceUrl: safeSourceUrl,
    embedSrc: safeEmbedSrc,
    embedHeight: parsed.embedHeight,
    source: source === "facebook" || !!safeEmbedSrc || !!safeSourceUrl ? "facebook" : "manual",
    externalId: cleanExtId,
    author: u.displayName || u.email || "user",
    authorUid: u.uid,
    likes: 0,
    dateISO: new Date().toISOString(),
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

async function updatePost(id, { text, category, sourceUrl, embedSrc, embedHeight }) {
  requireUser();
  const clean = String(text || "").trim();
  if (!clean) throw new Error("Text cannot be empty.");

  const patch = {
    text: clean,
    category: category || "Announcements",
    updatedAt: serverTimestamp(),
  };

  if (sourceUrl !== undefined || embedSrc !== undefined) {
    const parsed = parseFacebookInput(embedSrc || sourceUrl || "", embedHeight || 734);
    const safeSourceUrl = sanitizeUrl(sourceUrl) || parsed.sourceUrl;
    const safeEmbedSrc = sanitizeUrl(embedSrc) || parsed.embedSrc;
    patch.sourceUrl = safeSourceUrl;
    patch.embedSrc = safeEmbedSrc;
    patch.embedHeight = parsed.embedHeight;
    patch.source = safeEmbedSrc || safeSourceUrl ? "facebook" : "manual";
    if (parsed.externalId) patch.externalId = parsed.externalId;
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
  escapeHTML, formatDate, truncate, fileToDataURL, sanitizeUrl, parseFacebookInput,
};