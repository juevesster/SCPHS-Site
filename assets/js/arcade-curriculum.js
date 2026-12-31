<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Grade 7–12 Subject Arcade &amp; AI Buddy — SCPHS</title>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800&display=swap" rel="stylesheet">
  <style>
    :root {
      --primary: #4f46e5;
      --teal: #0f766e;
      --bg: linear-gradient(135deg, #e0e7ff 0%, #f3e8ff 100%);
      --glass: rgba(255, 255, 255, 0.82);
      --border: rgba(255, 255, 255, 0.75);
      --text: #1e1b4b;
      --muted: #64748b;
    }
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; font-family: 'Outfit', sans-serif; }
    body { background: var(--bg); color: var(--text); min-height: 100vh; padding-bottom: 48px; }
    .container { max-width: 1120px; margin: 0 auto; padding: 18px; }

    .header { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12px; padding: 10px 0 18px; }
    .header h1 { font-size: 1.5rem; font-weight: 800; color: var(--primary); }
    .header-actions { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    .btn-nav {
      background: var(--glass); border: 1px solid var(--border); min-height: 44px; padding: 0 15px;
      border-radius: 12px; display: inline-flex; align-items: center; gap: 8px;
      color: var(--primary); font-weight: 700; text-decoration: none; cursor: pointer;
    }
    .xp-pill {
      background: linear-gradient(135deg, #f59e0b, #d97706); color: #fff;
      padding: 8px 15px; border-radius: 999px; font-weight: 800; font-size: 0.88rem;
    }

    .grade-bar {
      display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
      background: var(--glass); border: 1px solid var(--border); border-radius: 18px;
      padding: 12px 16px; margin-bottom: 18px;
    }
    .grade-bar strong { color: var(--primary); font-size: 0.9rem; margin-right: 4px; }
    .grade-btn {
      border: 1px solid #c7d2fe; background: #fff; color: var(--primary);
      min-height: 38px; padding: 0 14px; border-radius: 999px; font-weight: 800; cursor: pointer;
    }
    .grade-btn.active { background: var(--primary); color: #fff; border-color: var(--primary); }

    .grid { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr); gap: 20px; }
    .card {
      background: var(--glass); border: 1px solid var(--border); border-radius: 22px;
      padding: 20px; box-shadow: 0 10px 26px rgba(0,0,0,0.04); margin-bottom: 18px;
    }
    .card-title { font-size: 1.1rem; font-weight: 800; display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }

    .subject-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 10px; }
    .subj-tile {
      background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 13px;
      text-align: left; cursor: pointer; transition: all 0.18s; display: flex; flex-direction: column; gap: 4px;
    }
    .subj-tile:hover, .subj-tile.active { border-color: var(--primary); box-shadow: 0 6px 16px rgba(79,70,229,0.12); transform: translateY(-1px); }
    .subj-tile strong { font-size: 0.95rem; color: var(--text); }
    .subj-tile span { font-size: 0.78rem; color: var(--muted); }
    .subj-acc { font-size: 0.74rem; font-weight: 800; color: var(--teal); margin-top: 2px; }

    .quiz-q { font-size: 1.05rem; font-weight: 700; margin-bottom: 12px; line-height: 1.45; }
    .choices { display: grid; gap: 8px; }
    .choice-btn {
      text-align: left; padding: 12px 14px; border-radius: 12px; border: 1px solid #cbd5e1;
      background: #fff; font-weight: 700; color: var(--text); cursor: pointer; min-height: 44px;
    }
    .choice-btn.ok { background: #dcfce7; border-color: #16a34a; color: #14532d; }
    .choice-btn.bad { background: #fee2e2; border-color: #dc2626; color: #7f1d1d; }
    .rationale { margin-top: 10px; font-size: 0.86rem; color: var(--teal); font-weight: 600; min-height: 22px; }

    .btn-primary {
      background: var(--primary); color: #fff; border: none; min-height: 42px; padding: 0 16px;
      border-radius: 12px; font-weight: 800; cursor: pointer; text-decoration: none;
      display: inline-flex; align-items: center; gap: 6px;
    }
    .ai-form { display: flex; gap: 8px; flex-wrap: wrap; }
    .ai-form input { flex: 1; min-width: 170px; min-height: 42px; padding: 0 12px; border-radius: 12px; border: 1px solid #cbd5e1; }
    .ai-reply { margin-top: 10px; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 12px; font-size: 0.88rem; display: none; white-space: pre-wrap; }

    @media (max-width: 860px) { .grid { grid-template-columns: 1fr; } }
  </style>
</head>
<body>
  <div class="container">
    <header class="header">
      <h1>🎮 SCPHS Grade 7–12 Arcade</h1>
      <div class="header-actions">
        <span class="xp-pill" id="xpBadge">⭐ 0 XP</span>
        <a class="btn-nav" id="btn3dLab" href="driving-3d.html?term=1&subject=automotive">🏎️ 3D Driving Lab</a>
        <a class="btn-nav" href="student.html">← Portal</a>
      </div>
    </header>

    <div class="grade-bar" id="gradeBar">
      <strong>Grade Level:</strong>
      <button type="button" class="grade-btn" data-grade="7">Grade 7</button>
      <button type="button" class="grade-btn" data-grade="8">Grade 8</button>
      <button type="button" class="grade-btn" data-grade="9">Grade 9</button>
      <button type="button" class="grade-btn" data-grade="10">Grade 10</button>
      <button type="button" class="grade-btn" data-grade="11">Grade 11</button>
      <button type="button" class="grade-btn" data-grade="12">Grade 12</button>
    </div>

    <div class="grid">
      <div>
        <section class="card">
          <div class="card-title">
            <span id="roomsHeading">Grade 7 Subjects (8 Rooms)</span>
            <span style="font-size:0.82rem; color:var(--muted);" id="termMeta">Term 1</span>
          </div>
          <div class="subject-grid" id="subjectGrid"></div>
        </section>

        <section class="card">
          <div class="card-title">
            <span id="quizHeading">Learning Sprint</span>
            <button type="button" class="btn-primary" id="btnNextQ">Next Question</button>
          </div>
          <div class="quiz-q" id="quizQuestion">Select a subject above to start.</div>
          <div class="choices" id="quizChoices"></div>
          <div class="rationale" id="quizRationale"></div>
        </section>
      </div>

      <div>
        <section class="card">
          <div class="card-title">
            <span>🤖 AI Study Buddy</span>
            <span style="font-size:0.78rem; color:var(--muted);" id="aiScopeBadge">Grade 7 • English</span>
          </div>
          <form class="ai-form" id="aiForm">
            <input type="text" id="aiInput" placeholder="Ask a hint or explanation..." />
            <button type="submit" class="btn-primary">Ask AI</button>
          </form>
          <div class="ai-reply" id="aiReply"></div>
        </section>
      </div>
    </div>
  </div>

  <script type="module">
    import { GRADE_LEVELS, GRADE_SUBJECT_ROOMS, QUESTION_BANK } from "./assets/js/arcade-curriculum.js";

    const params = new URLSearchParams(window.location.search);
    const ACTIVE_TERM = params.get("term") || "1";
    const CLASS_ID = params.get("classId") || "";
    const AI_PROXY_URL = ""; // Set to your server endpoint (Gemini primary, DeepSeek fallback)

    let currentGrade = GRADE_LEVELS.includes(params.get("grade")) ? params.get("grade") : "7";
    let currentRoom = null;
    let qIndex = 0;

    let xp = Number(localStorage.getItem("scphs_arcade_xp") || 0);
    const stats = JSON.parse(localStorage.getItem("scphs_arcade_subj_stats_v1") || "{}");

    function addXp(pts) {
      xp += pts;
      localStorage.setItem("scphs_arcade_xp", String(xp));
      document.getElementById("xpBadge").textContent = `⭐ ${xp} XP`;
    }
    addXp(0);

    document.getElementById("termMeta").textContent = `Term ${ACTIVE_TERM}`;
    const labLink = document.getElementById("btn3dLab");
    const labParams = new URLSearchParams({ term: String(ACTIVE_TERM), subject: "automotive", grade: currentGrade });
    if (CLASS_ID) labParams.set("classId", CLASS_ID);
    labLink.href = `driving-3d.html?${labParams.toString()}`;

    function renderRooms() {
      document.querySelectorAll(".grade-btn").forEach(b => b.classList.toggle("active", b.dataset.grade === currentGrade));
      const rooms = GRADE_SUBJECT_ROOMS[currentGrade] || GRADE_SUBJECT_ROOMS["7"];
      document.getElementById("roomsHeading").textContent = `Grade ${currentGrade} Subjects (${rooms.length} Rooms)`;

      const grid = document.getElementById("subjectGrid");
      grid.innerHTML = rooms.map(r => {
        const st = stats[r.id] || { right: 0, total: 0 };
        const acc = st.total ? `${Math.round((st.right / st.total) * 100)}% mastery` : "Ready to play";
        const active = currentRoom?.id === r.id ? "active" : "";
        return `
          <button type="button" class="subj-tile ${active}" data-room="${r.id}">
            <strong>${r.icon} ${r.subject}</strong>
            <span>${r.topic}</span>
            <div class="subj-acc">${acc}</div>
          </button>
        `;
      }).join("");

      if (!currentRoom || !rooms.some(r => r.id === currentRoom.id)) {
        selectRoom(rooms[0]);
      }
    }

    function selectRoom(room) {
      currentRoom = room;
      qIndex = 0;
      document.querySelectorAll(".subj-tile").forEach(t => t.classList.toggle("active", t.dataset.room === room.id));
      document.getElementById("quizHeading").textContent = `${room.icon} ${room.subject} Sprint`;
      document.getElementById("aiScopeBadge").textContent = `Grade ${currentGrade} • ${room.subject}`;
      renderQuestion();
    }

    function renderQuestion() {
      const pool = QUESTION_BANK[currentRoom.id] || QUESTION_BANK.math7;
      const item = pool[qIndex % pool.length];
      document.getElementById("quizQuestion").textContent = item.q;
      document.getElementById("quizRationale").textContent = "";

      const choicesEl = document.getElementById("quizChoices");
      choicesEl.innerHTML = item.choices.map((c, idx) =>
        `<button type="button" class="choice-btn" data-idx="${idx}">${c}</button>`
      ).join("");

      choicesEl.querySelectorAll(".choice-btn").forEach(btn => {
        btn.addEventListener("click", () => {
          const picked = Number(btn.dataset.idx);
          const isRight = picked === item.ans;
          btn.classList.add(isRight ? "ok" : "bad");
          choicesEl.querySelectorAll(".choice-btn").forEach(b => (b.disabled = true));

          const st = stats[currentRoom.id] || { right: 0, total: 0 };
          st.total += 1;
          if (isRight) {
            st.right += 1;
            addXp(10);
          }
          stats[currentRoom.id] = st;
          localStorage.setItem("scphs_arcade_subj_stats_v1", JSON.stringify(stats));
          document.getElementById("quizRationale").textContent =
            (isRight ? "✅ +10 XP! " : "💡 Review: ") + item.why;
          renderRooms();
        });
      });
    }

    document.getElementById("gradeBar").addEventListener("click", (e) => {
      const btn = e.target.closest(".grade-btn[data-grade]");
      if (!btn) return;
      currentGrade = btn.dataset.grade;
      currentRoom = null;
      renderRooms();
    });

    document.getElementById("subjectGrid").addEventListener("click", (e) => {
      const tile = e.target.closest(".subj-tile[data-room]");
      if (!tile) return;
      const rooms = GRADE_SUBJECT_ROOMS[currentGrade] || [];
      const room = rooms.find(r => r.id === tile.dataset.room);
      if (room) selectRoom(room);
    });

    document.getElementById("btnNextQ").addEventListener("click", () => {
      qIndex += 1;
      renderQuestion();
    });

    document.getElementById("aiForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const input = document.getElementById("aiInput");
      const reply = document.getElementById("aiReply");
      const question = input.value.trim();
      if (!question) return;
      reply.style.display = "block";
      reply.textContent = "Thinking...";

      if (!AI_PROXY_URL) {
        reply.textContent = `Ready for Grade ${currentGrade} ${currentRoom?.subject || "General"} — connect AI_PROXY_URL to your server endpoint to enable live AI replies.`;
        return;
      }

      try {
        const res = await fetch(AI_PROXY_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            grade: currentGrade,
            subject: currentRoom?.subject || "General",
            term: ACTIVE_TERM,
            classId: CLASS_ID,
            question
          })
        });
        const data = await res.json();
        reply.textContent = data.answer || "No response returned.";
        addXp(5);
      } catch {
        reply.textContent = "Could not reach the AI Study Buddy right now.";
      }
    });

    renderRooms();
  </script>
</body>
</html>