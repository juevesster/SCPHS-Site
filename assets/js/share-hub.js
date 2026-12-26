// share-hub.js — Share SCPHS bulletin posts to FB, Messenger, WhatsApp, TikTok, and X
(function () {
  "use strict";

  const STYLE_ID = "scphs-share-style";
  const MODAL_ID = "scphs-share-backdrop";
  let prevBodyOverflow = "";

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = `
      #${MODAL_ID} {
        position: fixed; inset: 0; z-index: 10050;
        background: rgba(15, 23, 42, 0.58);
        display: none; align-items: center; justify-content: center;
        padding: 16px; overflow: hidden;
      }
      #${MODAL_ID}.is-open { display: flex; }
      .scphs-share-box {
        width: 100%; max-width: 400px; background: #fff; color: #0f172a;
        border-radius: 16px; overflow: hidden; border: 1px solid #e2e8f0;
        box-shadow: 0 24px 60px rgba(15, 23, 42, 0.32);
      }
      .scphs-share-top {
        display: flex; align-items: center; justify-content: space-between;
        padding: 13px 16px; background: #1877f2; color: #fff;
      }
      .scphs-share-top h4 { margin: 0; font-size: 15px; font-weight: 800; }
      .scphs-share-x {
        background: rgba(255,255,255,0.2); border: none; color: #fff;
        width: 30px; height: 30px; border-radius: 8px; cursor: pointer; font-size: 18px;
      }
      .scphs-share-inner { padding: 14px 16px 16px; }
      .scphs-share-caption {
        font-size: 12.5px; color: #475569; background: #f8fafc;
        border: 1px solid #e2e8f0; border-radius: 10px; padding: 9px 11px;
        margin-bottom: 12px; word-break: break-word; white-space: pre-line;
      }
      .scphs-share-list {
        display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px;
      }
      .scphs-share-item {
        display: flex; align-items: center; gap: 9px; min-height: 46px;
        padding: 9px 12px; border-radius: 10px; border: 1px solid #cbd5e1;
        background: #fff; color: #0f172a; font-size: 13px; font-weight: 700;
        text-decoration: none; cursor: pointer;
        transition: background 0.15s ease, border-color 0.15s ease;
      }
      .scphs-share-item:hover { background: #eff6ff; border-color: #1877f2; }
      .scphs-share-item:focus,
      .scphs-share-x:focus { outline: none; }
      .scphs-share-item:focus-visible,
      .scphs-share-x:focus-visible {
        outline: 2px solid #0f4c81;
        outline-offset: 2px;
      }
      .scphs-share-status { margin-top: 10px; font-size: 12px; color: #0f4c81; min-height: 16px; }
    `;
    document.head.appendChild(style);
  }

  function absUrl(raw) {
    try { return new URL(raw || location.href, location.href).href; }
    catch { return location.href; }
  }

  function ensureBackdrop() {
    injectStyles();
    let el = document.getElementById(MODAL_ID);
    if (el) return el;

    el = document.createElement("div");
    el.id = MODAL_ID;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.innerHTML = `
      <div class="scphs-share-box">
        <div class="scphs-share-top">
          <h4>Share Post</h4>
          <button type="button" class="scphs-share-x" aria-label="Close">×</button>
        </div>
        <div class="scphs-share-inner">
          <div class="scphs-share-caption" id="scphsShareCaption"></div>
          <div class="scphs-share-list" id="scphsShareList"></div>
          <div class="scphs-share-status" id="scphsShareStatus" aria-live="polite"></div>
        </div>
      </div>
    `;
    document.body.appendChild(el);

    const close = () => {
      el.classList.remove("is-open");
      document.body.style.overflow = prevBodyOverflow;
    };
    el.querySelector(".scphs-share-x").addEventListener("click", close);
    el.addEventListener("click", (e) => { if (e.target === el) close(); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && el.classList.contains("is-open")) close();
    });
    return el;
  }

  function open(payload = {}) {
    const title = String(payload.title || "SCPHS Bulletin")
      .replace(/^#+\s*/, "")
      .trim();
    const url = absUrl(payload.url);
    const encUrl = encodeURIComponent(url);
    const shareMessage = `📢 ${title}\n${url}`;
    const encText = encodeURIComponent(shareMessage);
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");

    const messengerUrl = isMobile
      ? `fb-messenger://share/?link=${encUrl}`
      : `https://www.facebook.com/dialog/send?link=${encUrl}&app_id=966242223397117&redirect_uri=${encUrl}`;

    const el = ensureBackdrop();
    el.querySelector("#scphsShareCaption").textContent = shareMessage;
    const status = el.querySelector("#scphsShareStatus");
    status.textContent = "";

    const options = [
      { label: "Facebook", ico: "📘", href: `https://www.facebook.com/sharer/sharer.php?u=${encUrl}` },
      { label: "Messenger", ico: "💬", href: messengerUrl },
      { label: "WhatsApp", ico: "🟢", href: `https://api.whatsapp.com/send?text=${encText}` },
      { label: "X / Twitter", ico: "𝕏", href: `https://twitter.com/intent/tweet?text=${encodeURIComponent(`📢 ${title}`)}&url=${encUrl}` },
      { label: "TikTok", ico: "🎵", action: "tiktok" },
      { label: "Copy Link", ico: "🔗", action: "copy" }
    ];

    const list = el.querySelector("#scphsShareList");
    list.innerHTML = options.map((o) => o.href
      ? `<a class="scphs-share-item" href="${o.href}" target="_blank" rel="noopener noreferrer"><span>${o.ico}</span><span>${o.label}</span></a>`
      : `<button type="button" class="scphs-share-item" data-act="${o.action}"><span>${o.ico}</span><span>${o.label}</span></button>`
    ).join("");

    list.querySelectorAll("[data-act]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const act = btn.dataset.act;
        if (act === "copy") {
          try {
            await navigator.clipboard.writeText(shareMessage);
            status.textContent = "Headline & link copied! Paste it anywhere.";
          } catch {
            status.textContent = "Copy the text shown above.";
          }
        } else if (act === "tiktok") {
          if (navigator.share && isMobile) {
            try {
              await navigator.share({ title, text: shareMessage, url });
              return;
            } catch {}
          }
          try { await navigator.clipboard.writeText(shareMessage); } catch {}
          status.textContent = "Headline & link copied for TikTok. Opening TikTok…";
          window.open("https://www.tiktok.com/", "_blank", "noopener,noreferrer");
        }
      });
    });

    prevBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.classList.add("is-open");
  }

  window.SCPHSShare = { open };
})();