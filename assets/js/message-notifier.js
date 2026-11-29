// assets/js/message-notifier.js
import { auth, db } from "./firebase-config.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import {
  collection, query, orderBy, limit, onSnapshot, doc, updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

function injectStyles() {
  if (document.getElementById("scphs-msg-notifier-css")) return;
  const style = document.createElement("style");
  style.id = "scphs-msg-notifier-css";
  style.textContent = `
    .msg-fab {
      position: fixed; bottom: 24px; left: 24px; z-index: 9990;
      background: #0f4c81; color: #fff; border: none; border-radius: 999px;
      padding: 12px 18px; font-weight: 700; font-size: 0.9rem; cursor: pointer;
      box-shadow: 0 8px 20px rgba(15, 76, 129, 0.28); display: flex; align-items: center; gap: 8px;
    }
    .msg-fab:hover { background: #0a365d; }
    .msg-badge {
      background: #dc2626; color: #fff; border-radius: 999px;
      padding: 2px 8px; font-size: 0.76rem; font-weight: 800;
    }
    .msg-toast {
      position: fixed; bottom: 80px; left: 24px; z-index: 9995; width: 340px; max-width: calc(100vw - 48px);
      background: #fff; border-left: 5px solid #2563eb; border-radius: 12px;
      box-shadow: 0 12px 28px rgba(15, 23, 42, 0.18); padding: 14px 16px;
      animation: msgSlideUp 0.25s ease-out;
    }
    @keyframes msgSlideUp { from { transform: translateY(16px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
    .msg-modal {
      border: none; border-radius: 14px; padding: 0; width: 92%; max-width: 720px; max-height: 85vh;
      box-shadow: 0 20px 40px rgba(15, 23, 42, 0.3); overflow: hidden;
    }
    .msg-modal::backdrop { background: rgba(15, 23, 42, 0.55); }
    .msg-modal-head {
      background: #0f4c81; color: #fff; padding: 16px 20px;
      display: flex; justify-content: space-between; align-items: center;
    }
    .msg-modal-body { padding: 18px 20px; overflow-y: auto; max-height: 68vh; background: #f8fafc; }
    .msg-item {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px 16px; margin-bottom: 12px;
    }
    .msg-item.unread { border-left: 4px solid #2563eb; background: #eff6ff; }
  `;
  document.head.appendChild(style);
}

onAuthStateChanged(auth, (user) => {
  if (!user) return; // Only show inbox & popups to logged-in staff
  injectStyles();

  const fab = document.createElement("button");
  fab.className = "msg-fab";
  fab.innerHTML = `✉️ School Inbox <span class="msg-badge" id="msg-unread-count" style="display:none;">0</span>`;
  document.body.appendChild(fab);

  const dialog = document.createElement("dialog");
  dialog.className = "msg-modal";
  dialog.innerHTML = `
    <div class="msg-modal-head">
      <strong style="font-size:1.05rem;">📬 School &amp; Guidance Messages</strong>
      <button type="button" id="msg-close-btn" style="background:none;border:none;color:#fff;font-size:1.4rem;cursor:pointer;">×</button>
    </div>
    <div class="msg-modal-body" id="msg-list-container">Loading messages...</div>
  `;
  document.body.appendChild(dialog);

  fab.addEventListener("click", () => dialog.showModal());
  dialog.querySelector("#msg-close-btn").addEventListener("click", () => dialog.close());

  let initialLoadDone = false;
  const knownIds = new Set();

  const q = query(collection(db, "school_messages"), orderBy("createdAt", "desc"), limit(30));
  onSnapshot(q, (snap) => {
    const messages = [];
    let unreadCount = 0;

    snap.forEach((docSnap) => {
      const data = docSnap.data();
      messages.push({ id: docSnap.id, ...data });
      if (data.status === "unread") unreadCount++;

      // Pop up toast for brand-new unread messages arriving after page load
      if (initialLoadDone && !knownIds.has(docSnap.id) && data.status === "unread") {
        showPopupToast(docSnap.id, data, dialog);
      }
      knownIds.add(docSnap.id);
    });

    initialLoadDone = true;

    const badge = document.getElementById("msg-unread-count");
    if (unreadCount > 0) {
      badge.textContent = unreadCount;
      badge.style.display = "inline-block";
    } else {
      badge.style.display = "none";
    }

    renderInboxList(messages);
  });
});

function showPopupToast(id, data, dialog) {
  const toast = document.createElement("div");
  toast.className = "msg-toast";
  toast.innerHTML = `
    <div style="font-size:0.75rem; font-weight:800; color:#2563eb; text-transform:uppercase;">New Message Received</div>
    <div style="font-weight:700; color:#0f172a; margin:4px 0;">${escapeHtml(data.senderName)} • ${escapeHtml(data.topic || "Inquiry")}</div>
    <div style="font-size:0.84rem; color:#475569; margin-bottom:10px;">${escapeHtml((data.message || "").slice(0, 90))}...</div>
    <div style="display:flex; gap:8px;">
      <button type="button" class="toast-open" style="background:#0f4c81;color:#fff;border:none;border-radius:6px;padding:6px 12px;font-size:0.8rem;font-weight:600;cursor:pointer;">Open Inbox</button>
      <button type="button" class="toast-dismiss" style="background:#f1f5f9;color:#475569;border:none;border-radius:6px;padding:6px 10px;font-size:0.8rem;cursor:pointer;">Dismiss</button>
    </div>
  `;
  document.body.appendChild(toast);

  toast.querySelector(".toast-open").addEventListener("click", () => {
    toast.remove();
    dialog.showModal();
  });
  toast.querySelector(".toast-dismiss").addEventListener("click", () => toast.remove());
  setTimeout(() => toast.remove(), 12000);
}

function renderInboxList(messages) {
  const container = document.getElementById("msg-list-container");
  if (!messages.length) {
    container.innerHTML = `<p style="text-align:center; color:#64748b;">No messages received yet.</p>`;
    return;
  }

  container.innerHTML = messages.map((m) => {
    const dateStr = m.createdAt?.toDate ? m.createdAt.toDate().toLocaleString() : "Just now";
    const isUnread = m.status === "unread";
    return `
      <div class="msg-item ${isUnread ? "unread" : ""}">
        <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:6px;">
          <div>
            <strong>${escapeHtml(m.senderName)}</strong>
            <span style="font-size:0.82rem; color:#475569;">(${escapeHtml(m.senderEmail)} • ${escapeHtml(m.senderPhone || "No phone")})</span>
          </div>
          <span style="font-size:0.78rem; color:#64748b;">${dateStr}</span>
        </div>
        <div style="font-size:0.8rem; font-weight:700; color:#0f4c81; margin-bottom:6px;">
          Topic: ${escapeHtml(m.topic || "General")} ${isUnread ? "• UNREAD" : ""}
        </div>
        <p style="margin:0 0 10px; font-size:0.9rem; white-space:pre-wrap; color:#1e293b;">${escapeHtml(m.message)}</p>
        <div style="display:flex; gap:8px; flex-wrap:wrap;">
          <a href="mailto:${encodeURIComponent(m.senderEmail)}?subject=${encodeURIComponent("Re: " + (m.topic || "SCPHS Inquiry"))}"
             style="background:#2563eb;color:#fff;text-decoration:none;padding:6px 12px;border-radius:6px;font-size:0.8rem;font-weight:600;">
            Reply via Email
          </a>
          ${isUnread ? `<button type="button" data-mark-read="${m.id}" style="background:#16a34a;color:#fff;border:none;padding:6px 12px;border-radius:6px;font-size:0.8rem;font-weight:600;cursor:pointer;">Mark as Read</button>` : ""}
        </div>
      </div>
    `;
  }).join("");

  container.querySelectorAll("[data-mark-read]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-mark-read");
      await updateDoc(doc(db, "school_messages", id), { status: "read" });
    });
  });
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}