// ============================================================
// bulk-tools.js
// Full refactor of SCPHS Bulk Tools:
//   1. Word (.docx) → Excel (.xlsx) converter
//   2. Multi-class Excel import
//   3. Bulk Copy Terms
//   4. Term 3 Builder & DepEd DO 005, s. 2024 Auto-Assign + Preview Export
// ============================================================

(function () {
  "use strict";

  const $ = id => document.getElementById(id);
  const esc = s =>
    String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const NON_TEACHER_PHRASE_RX = /^(?:expertise\s+session|collaborative\s+expertise(?:\s+session)?|sports\s+facilitators?|homeroom\s+guidance(?:\s+program)?|guidance\s+program|aral\s+program|health\s+break|lunch\s+break|flag\s+ceremony|cookery|dressmaking|electronics|carpentry|ict|automotive|welding|plumbing|masonry|afa|fcs|ia|tba|tbd|unassigned|none|n\/a|-+|–+|—+)$/i;

  function sanitizeTeacherCandidate(rawTeacher) {
    const t = String(rawTeacher || "")
      .replace(/^(Teacher|Tchr)[:\s]+/i, "")
      .replace(/^[\-\–\—:\/\(\)\[\]]+|[\-\–\—:\/\(\)\[\]]+$/g, "")
      .trim();

    if (!t) return "";
    if (NON_TEACHER_PHRASE_RX.test(t)) return "";
    if (t.split(/\s+/).length < 2) return "";
    return t;
  }

  function escapeRx(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  // ============================================================
  // LIBRARY LOADERS
  // ============================================================
  async function ensureSheetJS() {
    if (window.XLSX) return;
    await loadScript("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js");
  }

  async function ensureMammoth() {
    if (window.mammoth) return;
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js");
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = () => reject(new Error("Failed to load: " + src));
      document.head.appendChild(s);
    });
  }

  // ============================================================
  // MAIN ENTRY
  // ============================================================
  function init() {
    const main = $("bkMain");
    if (!main) return;

    const classes = window.bkClasses || [];
    const teachers = window.bkTeachers || window.bkUsers || [];

    main.innerHTML = `
      <div class="bk-status-strip">
        <div class="bk-status-pills">
          <span class="bk-pill">🏫 ${classes.length} Classes</span>
          <span class="bk-pill">👩‍🏫 ${teachers.length} Teachers</span>
        </div>
        <span>DepEd DO No. 005, s. 2024 &amp; DO No. 009 / 17, s. 2026</span>
      </div>

      <div class="bk-tabs">
        <button class="bk-tab active" data-tab="word-to-excel">
          <span class="ico">📄</span> Word → Excel
        </button>
        <button class="bk-tab" data-tab="bulk-import">
          <span class="ico">📤</span> Multi-Class Import
        </button>
        <button class="bk-tab" data-tab="bulk-copy">
          <span class="ico">📋</span> Bulk Copy Terms
        </button>
        <button class="bk-tab" data-tab="term3-builder">
          <span class="ico">✨</span> Term 3 Builder
        </button>
      </div>

      <div id="tabContent"></div>
    `;

    document.querySelectorAll(".bk-tab").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".bk-tab").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        renderTab(btn.dataset.tab);
      });
    });

    renderTab("word-to-excel");
  }

  function renderTab(tab) {
    const host = $("tabContent");
    if (!host) return;

    if (tab === "word-to-excel") renderWordToExcel(host);
    else if (tab === "bulk-import") renderBulkImport(host);
    else if (tab === "bulk-copy") renderBulkCopy(host);
    else if (tab === "term3-builder") renderTerm3Builder(host);
  }

  // ============================================================
  // TAB 1 — WORD → EXCEL CONVERTER
  // ============================================================
  function renderWordToExcel(host) {
    host.innerHTML = `
      <div class="bk-card">
        <h2>📄 Word → Excel Converter</h2>
        <p class="sub">
          Drop Word (.docx) class program files to bundle them into a single Excel workbook
          with one sheet per class for <strong>Multi-Class Import</strong>.
        </p>

        <div class="bk-info">
          <strong>💡 How it works:</strong>
          <ol>
            <li>Drop one or more <code>.docx</code> files below</li>
            <li>System extracts the primary schedule table from each document</li>
            <li>Combines valid sheets into one downloadable <code>.xlsx</code> workbook</li>
          </ol>
        </div>

        <div class="bk-drop" id="w2eDrop">
          <div class="bk-drop-icon">📄</div>
          <div class="bk-drop-title">Drop .docx files here</div>
          <div class="bk-drop-sub">or click to browse · multiple files supported</div>
          <input type="file" id="w2eInput" accept=".docx" multiple style="display:none;" />
        </div>

        <div id="w2eFileList" style="display:none;"></div>

        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px;">
          <button class="bk-btn success" id="w2eConvertBtn" disabled>🔄 Convert to Excel</button>
          <button class="bk-btn outline" id="w2eClearBtn">Clear Files</button>
        </div>

        <div id="w2eStatus"></div>
      </div>
    `;

    const dropZone = $("w2eDrop");
    const fileInput = $("w2eInput");
    const listHost = $("w2eFileList");
    const convertBtn = $("w2eConvertBtn");
    const clearBtn = $("w2eClearBtn");
    const status = $("w2eStatus");

    let files = [];

    function renderFileList() {
      if (!files.length) {
        listHost.style.display = "none";
        convertBtn.disabled = true;
        return;
      }
      listHost.style.display = "block";
      listHost.innerHTML = `
        <div class="bk-file-list">
          ${files.map(f => `
            <div class="bk-file-item">
              <span class="bk-file-name">📄 ${esc(f.name)}</span>
              <span style="color:#6b7280;font-size:11px;">${(f.size / 1024).toFixed(1)} KB</span>
            </div>
          `).join("")}
        </div>
        <div style="font-size:12px;color:#6b7280;margin-bottom:12px;">
          <strong>${files.length}</strong> file${files.length > 1 ? "s" : ""} ready to convert
        </div>
      `;
      convertBtn.disabled = false;
    }

    dropZone.addEventListener("click", () => fileInput.click());
    dropZone.addEventListener("dragover", e => { e.preventDefault(); dropZone.classList.add("dragover"); });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
    dropZone.addEventListener("drop", e => {
      e.preventDefault();
      dropZone.classList.remove("dragover");
      const dropped = Array.from(e.dataTransfer.files).filter(f => f.name.toLowerCase().endsWith(".docx"));
      files.push(...dropped);
      renderFileList();
    });

    fileInput.addEventListener("change", e => {
      const selected = Array.from(e.target.files).filter(f => f.name.toLowerCase().endsWith(".docx"));
      files.push(...selected);
      renderFileList();
      fileInput.value = "";
    });

    clearBtn.addEventListener("click", () => {
      files = [];
      renderFileList();
      status.innerHTML = "";
    });

    convertBtn.addEventListener("click", async () => {
      if (!files.length) return;
      convertBtn.disabled = true;
      convertBtn.textContent = "Converting…";
      status.innerHTML = `<div class="bk-info">📄 Reading ${files.length} Word file${files.length > 1 ? "s" : ""}…</div>`;

      try {
        await ensureSheetJS();
        await ensureMammoth();

        const wb = window.XLSX.utils.book_new();
        let successful = 0;
        let failed = 0;

        for (const file of files) {
          try {
            const rows = await extractWordTable(file);
            if (!rows?.length) throw new Error("No table found");
            const sheet = window.XLSX.utils.aoa_to_sheet(rows);
            const safeName = makeUniqueSheetName(wb.SheetNames, guessClassFromFilename(file.name));
            window.XLSX.utils.book_append_sheet(wb, sheet, safeName);
            successful++;
          } catch (err) {
            console.error("Failed to convert:", file.name, err);
            failed++;
          }
        }

        if (!successful) throw new Error("No files could be converted");

        const filename = `SCPHS-Programs-${new Date().toISOString().slice(0, 10)}.xlsx`;
        window.XLSX.writeFile(wb, filename);

        status.innerHTML = `
          <div class="bk-success">
            ✅ Converted <strong>${successful}</strong> file${successful > 1 ? "s" : ""}!
            ${failed ? `<br>⚠️ ${failed} file${failed > 1 ? "s" : ""} skipped` : ""}
            <br><br>
            📥 Downloaded: <strong>${esc(filename)}</strong>
          </div>
        `;
      } catch (err) {
        console.error(err);
        status.innerHTML = `<div class="bk-error">⚠️ ${esc(err.message || "Conversion failed")}</div>`;
      } finally {
        convertBtn.disabled = false;
        convertBtn.textContent = "🔄 Convert to Excel";
      }
    });
  }

  async function extractWordTable(file) {
    const buf = await file.arrayBuffer();
    const { value: html = "" } = await window.mammoth.convertToHtml({ arrayBuffer: buf });
    const tables = html.match(/<table[\s\S]*?<\/table>/gi) || [];
    if (!tables.length) return null;

    let biggest = "";
    let maxCells = 0;
    for (const t of tables) {
      const cellCount = (t.match(/<td|<th/gi) || []).length;
      if (cellCount > maxCells) {
        maxCells = cellCount;
        biggest = t;
      }
    }

    const rows = [];
    const trMatches = biggest.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    for (const tr of trMatches) {
      const cells = [];
      const cellMatches = tr.match(/<t[dh][\s\S]*?<\/t[dh]>/gi) || [];
      for (const cell of cellMatches) {
        const content = cell
          .replace(/<\/t[dh]>/i, "")
          .replace(/<t[dh][^>]*>/i, "")
          .replace(/<\/p>\s*<p[^>]*>/gi, "\n")
          .replace(/<br\s*\/?>/gi, "\n")
          .replace(/<[^>]+>/g, " ")
          .replace(/&nbsp;/g, " ")
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
          .replace(/\r\n/g, "\n")
          .replace(/[ \t]*\n[ \t]*/g, "\n")
          .replace(/[ \t]+/g, " ")
          .trim();
        cells.push(content);
      }
      if (cells.length) rows.push(cells);
    }
    return rows;
  }

  function guessClassFromFilename(name) {
    let base = name.replace(/\.docx?$/i, "").trim();
    base = base.replace(/^(SCPHS[-_ ]?)/i, "");
    base = base.replace(/[-_ ](class[-_ ]?program|program|bow|sy\d{4}[-_ ]?\d{4})$/i, "").trim();
    return (base || "Sheet").slice(0, 31);
  }

  function makeUniqueSheetName(existing, wanted) {
    if (!existing.includes(wanted)) return wanted;
    let i = 2;
    let candidate = `${wanted.slice(0, 26)} (${i})`;
    while (existing.includes(candidate)) {
      i++;
      candidate = `${wanted.slice(0, 26)} (${i})`;
    }
    return candidate;
  }

  // ============================================================
  // TAB 2 — MULTI-CLASS IMPORT
  // ============================================================
  function renderBulkImport(host) {
    const classes = window.bkClasses || [];

    host.innerHTML = `
      <div class="bk-card">
        <h2>📤 Multi-Class Import</h2>
        <p class="sub">
          Upload a multi-sheet <code>.xlsx</code> workbook to import schedules into multiple classes at once.
          Subject codes and teacher profiles are resolved automatically against Firestore catalogs.
        </p>

        <div class="bk-field">
          <label>Target Term</label>
          <select id="biTerm">
            <option value="1" selected>Term 1</option>
            <option value="2">Term 2</option>
            <option value="3">Term 3</option>
          </select>
        </div>

        <div class="bk-drop" id="biDrop">
          <div class="bk-drop-icon">📊</div>
          <div class="bk-drop-title">Drop one .xlsx file here</div>
          <div class="bk-drop-sub">or click to browse · multi-sheet workbook required</div>
          <input type="file" id="biInput" accept=".xlsx,.xls" style="display:none;" />
        </div>

        <div id="biPreview"></div>

        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;">
          <button class="bk-btn primary" id="biParseBtn" disabled>🔍 Parse Workbook</button>
          <button class="bk-btn success" id="biImportBtn" style="display:none;">✅ Import All</button>
        </div>

        <div id="biStatus"></div>
      </div>
    `;

    const dropZone = $("biDrop");
    const fileInput = $("biInput");
    const parseBtn = $("biParseBtn");
    const importBtn = $("biImportBtn");
    const preview = $("biPreview");
    const status = $("biStatus");

    let pendingFile = null;
    let parsedSheets = null;

    function setPendingFile(file) {
      pendingFile = file;
      parseBtn.disabled = false;
      dropZone.querySelector(".bk-drop-title").textContent = `📊 ${file.name}`;
      dropZone.querySelector(".bk-drop-sub").textContent = `${(file.size / 1024).toFixed(1)} KB · click Parse Workbook`;
      preview.innerHTML = "";
      importBtn.style.display = "none";
    }

    dropZone.addEventListener("click", () => fileInput.click());
    dropZone.addEventListener("dragover", e => { e.preventDefault(); dropZone.classList.add("dragover"); });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
    dropZone.addEventListener("drop", e => {
      e.preventDefault();
      dropZone.classList.remove("dragover");
      const f = Array.from(e.dataTransfer.files).find(file => /\.(xlsx|xls)$/i.test(file.name));
      if (f) setPendingFile(f);
    });
    fileInput.addEventListener("change", e => {
      const f = e.target.files[0];
      if (f) setPendingFile(f);
    });

    parseBtn.addEventListener("click", async () => {
      if (!pendingFile) return;
      parseBtn.disabled = true;
      parseBtn.textContent = "Parsing…";
      status.innerHTML = "";

      try {
        await ensureSheetJS();
        const buf = await pendingFile.arrayBuffer();
        const wb = window.XLSX.read(buf, { type: "array" });

        parsedSheets = wb.SheetNames.map(name => {
          const sheet = wb.Sheets[name];
          const rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false })
            .map(row => row.map(c => (c == null ? "" : String(c).replace(/\r\n/g, "\n").trim())));
          const matched = matchSheetToClass(name, classes);
          const { entries, warnings } = extractEntriesFromRows(rows);
          return {
            sheetName: name,
            classId: matched?.classId || null,
            className: matched?.className || null,
            entries,
            warnings,
          };
        });

        const totalEntries = parsedSheets.reduce((sum, s) => sum + s.entries.length, 0);
        const matchedCount = parsedSheets.filter(s => s.classId).length;

        preview.innerHTML = `
          <div class="bk-success" style="margin-top:16px;">
            ✅ Parsed <strong>${parsedSheets.length}</strong> sheet${parsedSheets.length > 1 ? "s" : ""},
            <strong>${totalEntries}</strong> total entries · <strong>${matchedCount}</strong> matched to classes.
          </div>

          <div style="overflow-x:auto;margin-top:14px;">
            <table class="bk-preview-table">
              <thead>
                <tr>
                  <th>Sheet Name</th>
                  <th>Matched Class</th>
                  <th>Entries</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                ${parsedSheets.map(s => `
                  <tr>
                    <td><strong>${esc(s.sheetName)}</strong></td>
                    <td>${s.className ? `✅ ${esc(s.className)}` : `<span style="color:#dc2626;">❌ no match</span>`}</td>
                    <td>${s.entries.length}</td>
                    <td>
                      ${!s.entries.length ? `<span style="color:#dc2626;">⚠️ no entries</span>`
                        : !s.classId ? `<span style="color:#dc2626;">⚠️ unmapped</span>`
                        : `<span style="color:#059669;">✅ ready</span>`}
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        `;

        importBtn.style.display = parsedSheets.some(s => s.classId && s.entries.length) ? "inline-flex" : "none";
      } catch (err) {
        console.error(err);
        status.innerHTML = `<div class="bk-error">⚠️ ${esc(err.message || "Parse failed")}</div>`;
      } finally {
        parseBtn.disabled = false;
        parseBtn.textContent = "🔍 Parse Workbook";
      }
    });

    importBtn.addEventListener("click", async () => {
      if (!parsedSheets) return;
      const ready = parsedSheets.filter(s => s.classId && s.entries.length);
      if (!ready.length) {
        window.bkToast("⚠️ No sheets ready to import", "error");
        return;
      }

      const term = parseInt($("biTerm").value, 10);
      const totalEntries = ready.reduce((sum, s) => sum + s.entries.length, 0);
      if (!confirm(`Import ${totalEntries} entries across ${ready.length} classes into Term ${term}?`)) return;

      importBtn.disabled = true;
      importBtn.textContent = "Importing…";

      try {
        const result = await window.BulkImport.importSheets(ready, term, (cur, tot, label) => {
          status.innerHTML = `<div class="bk-info">⏳ Importing ${cur} of ${tot}: <strong>${esc(label)}</strong></div>`;
        });

        await window.bkRefreshClasses?.();

        status.innerHTML = `
          <div class="bk-success">
            ✅ <strong>Import complete!</strong><br>
            📚 Classes imported: <strong>${result.classesImported}</strong><br>
            ✅ Inserted: <strong>${result.inserted}</strong> · ⏭️ Skipped: <strong>${result.skipped}</strong>
            ${result.errors ? `<br>❌ Errors: <strong>${result.errors}</strong>` : ""}
          </div>
        `;
        window.bkToast(`✓ Imported ${result.inserted} entries`, "success");
      } catch (err) {
        console.error(err);
        status.innerHTML = `<div class="bk-error">⚠️ ${esc(err.message || "Import failed")}</div>`;
      } finally {
        importBtn.disabled = false;
        importBtn.textContent = "✅ Import All";
      }
    });
  }

  function matchSheetToClass(sheetName, classes) {
    if (!classes?.length) return null;
    const norm = s => String(s || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    const target = norm(sheetName);

    for (const cls of classes) {
      if (norm(cls.classLabel) === target) return { classId: cls.id, className: cls.classLabel };
    }

    const compactTarget = target.replace(/grade(\d+)/g, "g$1");
    for (const cls of classes) {
      const compactLabel = norm(cls.classLabel).replace(/grade(\d+)/g, "g$1");
      if (
        compactLabel === compactTarget ||
        compactTarget.includes(compactLabel) ||
        compactLabel.includes(compactTarget)
      ) {
        return { classId: cls.id, className: cls.classLabel };
      }
    }

    const sheetWords = String(sheetName).toLowerCase().split(/[\s\-_]+/).filter(Boolean);
    let best = null;
    for (const cls of classes) {
      const labelWords = String(cls.classLabel || "").toLowerCase().split(/[\s\-_]+/).filter(Boolean);
      const matches = sheetWords.filter(w => labelWords.some(lw => lw.includes(w) || w.includes(lw)));
      const score = matches.length / Math.max(sheetWords.length, labelWords.length);
      if (!best || score > best.score) best = { classId: cls.id, className: cls.classLabel, score };
    }
    return best && best.score >= 0.5 ? best : null;
  }

  function extractEntriesFromRows(rows) {
    const entries = [];
    const warnings = [];
    const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
    const DAY_RE = [
      /\bMONDAY\b|\bMON\b/i,
      /\bTUESDAY\b|\bTUE\b/i,
      /\bWEDNESDAY\b|\bWED\b/i,
      /\bTHURSDAY\b|\bTHU\b/i,
      /\bFRIDAY\b|\bFRI\b/i,
    ];

    let headerRowIdx = -1;
    let dayColMap = {};

    for (let r = 0; r < rows.length; r++) {
      const map = {};
      let found = 0;
      for (let c = 0; c < rows[r].length; c++) {
        for (let d = 0; d < DAY_RE.length; d++) {
          if (DAY_RE[d].test(rows[r][c])) {
            found++;
            map[DAY_NAMES[d]] = c;
          }
        }
      }
      if (found >= 3) {
        headerRowIdx = r;
        dayColMap = map;
        break;
      }
    }

    if (headerRowIdx === -1) {
      warnings.push("No header row with days (Monday-Friday) found.");
      return { entries, warnings };
    }

    const timeRx = /(\d{1,2}):(\d{2})\s*(?:AM|PM)?\s*[-–—]\s*(\d{1,2}):(\d{2})/i;
    let timeCol = -1;
    for (let r = headerRowIdx + 1; r < Math.min(rows.length, headerRowIdx + 5); r++) {
      for (let c = 0; c < rows[r].length; c++) {
        if (timeRx.test(rows[r][c])) {
          timeCol = c;
          break;
        }
      }
      if (timeCol >= 0) break;
    }
    if (timeCol === -1) {
      timeCol = Math.max(0, Math.min(...Object.values(dayColMap)) - 1);
    }

    const minColIdx = (rows[headerRowIdx] || []).findIndex(c => /no\.?\s*of\s*min|minutes/i.test(c || ""));

    for (let r = headerRowIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row?.length) continue;

      const timeCell = row[timeCol] || row[0] || "";
      const tMatch = timeCell.match(timeRx);
      if (!tMatch) continue;

      const start = to24h(parseInt(tMatch[1], 10), parseInt(tMatch[2], 10), timeCell);
      const end = to24h(parseInt(tMatch[3], 10), parseInt(tMatch[4], 10), timeCell);

      for (const [day, col] of Object.entries(dayColMap)) {
        if (col === minColIdx) continue;
        const cell = row[col] || "";
        if (!cell.trim()) continue;
        if (/^\d+\s*(min|minutes?|mins?)\b/i.test(cell.trim())) continue;
        if (/^(FLAG|HEALTH BREAK|LUNCH BREAK|RECESS|CLASSROOM|ZONE|CLEANING)/i.test(cell.trim())) continue;

        const parsed = parseCell(cell);
        if (parsed) {
          entries.push({
            day,
            slotStart: start,
            slotEnd: end,
            subject: parsed.subject,
            teacher: parsed.teacher,
            specialization: parsed.spec,
          });
        }
      }
    }

    return { entries, warnings };
  }

  function parseCell(cell) {
    const rawLines = String(cell || "")
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map(line => line.replace(/[ \t]+/g, " ").trim())
      .filter(Boolean);

    if (!rawLines.length) return null;
    const joined = rawLines.join(" ");
    if (/^(FLAG|HEALTH BREAK|LUNCH|RECESS|CLASSROOM|ZONE|CLEANING)/i.test(joined)) return null;

    let subject = "";
    let teacher = "";

    if (rawLines.length >= 2) {
      subject = rawLines[0];
      const rest = rawLines.slice(1).join(" ").trim();
      if (NON_TEACHER_PHRASE_RX.test(rest)) {
        subject = `${subject} — ${rest}`;
        teacher = "";
      } else {
        teacher = sanitizeTeacherCandidate(rest);
        if (!teacher && rest) {
          subject = `${subject} (${rest})`;
        }
      }
    } else {
      const s = rawLines[0];
      if (/^(Collaborative\s+Expertise\s+Session|Homeroom\s+Guidance\s+Program|ARAL\s+Program|Sports\s+Facilitators?|Scouting|Scouts)$/i.test(s)) {
        subject = s;
        teacher = "";
      } else {
        const KNOWN_SUBJECTS = [
          "Collaborative Expertise Session",
          "Homeroom Guidance Program",
          "Edukasyon sa Pagpapakatao",
          "Araling Panlipunan",
          "Physical Education",
          "Sports Facilitators",
          "Values Education",
          "Journalism/DFOT",
          "ARAL Program",
          "Mathematics",
          "Filipino",
          "English",
          "Science",
          "Journalism",
          "Makabayan",
          "Scouting",
          "Reading",
          "Writing",
          "Health",
          "MAPEH",
          "Music",
          "Arts",
          "SPORTS",
          "Sports",
          "Scouts",
          "DFOT",
          "ARAL",
          "TLE",
          "ESP",
          "AP",
        ];

        let matched = false;
        for (const subj of KNOWN_SUBJECTS) {
          const re = new RegExp(
            "^(" + escapeRx(subj) + "(?:\\s*[-–—\\/]\\s*(?:Cookery|Dressmaking|Electronics|Carpentry|ICT|Automotive|Welding|Plumbing|Masonry|AFA|FCS|IA)|\\s*\\([^)]+\\))?)(?:\\s+(.+))?$",
            "i"
          );
          const m = s.match(re);
          if (m) {
            subject = m[1].trim();
            teacher = sanitizeTeacherCandidate(m[2] || "");
            matched = true;
            break;
          }
        }

        if (!matched) {
          const parts = s.split(/\s{2,}/).map(x => x.trim()).filter(Boolean);
          if (parts.length >= 2) {
            subject = parts[0];
            teacher = sanitizeTeacherCandidate(parts.slice(1).join(" "));
          } else {
            subject = s;
          }
        }
      }
    }

    subject = subject.replace(/^[●○•\-\*]\s*/, "").trim();

    const specMatch = subject.match(
      /(Cookery|Dressmaking|Electronics|Carpentry|ICT|Automotive|Welding|Plumbing|Masonry|AFA|FCS|IA)/i
    );
    return { subject, teacher, spec: specMatch ? specMatch[1] : "" };
  }

  function to24h(h, m, context) {
    const lower = String(context || "").toLowerCase();
    const isPm = /\bpm\b/.test(lower);
    const isAm = /\bam\b/.test(lower);
    let hours = h;
    if (isPm && hours < 12) hours += 12;
    if (!isAm && !isPm && hours >= 1 && hours <= 6) hours += 12;
    return `${String(hours).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  // ============================================================
  // TAB 3 — BULK COPY TERMS
  // ============================================================
  function renderBulkCopy(host) {
    const classes = window.bkClasses || [];
    const byGrade = {};
    classes.forEach(c => {
      const g = c.gradeLevel || "Other";
      if (!byGrade[g]) byGrade[g] = [];
      byGrade[g].push(c);
    });

    host.innerHTML = `
      <div class="bk-card">
        <h2>📋 Bulk Copy Terms</h2>
        <p class="sub">
          Copy schedule entries from one term to another across multiple classes while skipping duplicates.
        </p>

        <div class="bk-field">
          <label>Copy FROM</label>
          <select id="bcFrom">
            <option value="1" selected>Term 1</option>
            <option value="2">Term 2</option>
            <option value="3">Term 3</option>
          </select>
        </div>

        <div class="bk-field">
          <label>Copy TO</label>
          <div class="bk-checkbox-group">
            <label><input type="checkbox" id="bcTo2" /> Term 2</label>
            <label><input type="checkbox" id="bcTo3" /> Term 3</label>
          </div>
        </div>

        <div class="bk-field">
          <label>Scope</label>
          <select id="bcScope">
            <option value="all" selected>All classes (${classes.length})</option>
            ${Object.entries(byGrade).sort().map(([g, list]) =>
              `<option value="grade:${esc(g)}">${esc(g)} only (${list.length} classes)</option>`
            ).join("")}
            <option value="custom">Custom selection</option>
          </select>
        </div>

        <div id="bcCustomScope" class="bk-field" style="display:none;">
          <label>Pick Classes</label>
          <div style="max-height:220px;overflow-y:auto;border:1px solid #e5e7eb;border-radius:8px;padding:10px;">
            ${classes.map(c => `
              <label style="display:flex;align-items:center;gap:8px;padding:6px;font-size:13px;cursor:pointer;">
                <input type="checkbox" class="bcClassPick" value="${esc(c.id)}" />
                ${esc(c.classLabel)}
              </label>
            `).join("")}
          </div>
        </div>

        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;">
          <button class="bk-btn warning" id="bcRunBtn">📋 Run Bulk Copy</button>
        </div>

        <div id="bcStatus"></div>
      </div>
    `;

    $("bcScope").addEventListener("change", e => {
      $("bcCustomScope").style.display = e.target.value === "custom" ? "block" : "none";
    });

    $("bcRunBtn").addEventListener("click", async () => {
      const fromTerm = parseInt($("bcFrom").value, 10);
      const toTerms = [];
      if ($("bcTo2").checked) toTerms.push(2);
      if ($("bcTo3").checked) toTerms.push(3);

      if (!toTerms.length) {
        window.bkToast("⚠️ Pick at least one destination term", "error");
        return;
      }
      if (toTerms.includes(fromTerm)) {
        window.bkToast("⚠️ Cannot copy a term into itself", "error");
        return;
      }

      const scope = $("bcScope").value;
      let targetClasses = classes;
      if (scope.startsWith("grade:")) {
        const g = scope.slice(6);
        targetClasses = classes.filter(c => (c.gradeLevel || "Other") === g);
      } else if (scope === "custom") {
        const pickedIds = new Set(Array.from(document.querySelectorAll(".bcClassPick:checked")).map(cb => cb.value));
        targetClasses = classes.filter(c => pickedIds.has(c.id));
      }

      if (!targetClasses.length) {
        window.bkToast("⚠️ No classes selected", "error");
        return;
      }

      if (!confirm(`Copy Term ${fromTerm} → ${toTerms.map(t => `Term ${t}`).join(" & ")} for ${targetClasses.length} classes?`)) return;

      const btn = $("bcRunBtn");
      const status = $("bcStatus");
      btn.disabled = true;
      btn.textContent = "Copying…";

      try {
        const result = await window.BulkImport.bulkCopyTerms(targetClasses, fromTerm, toTerms, (cur, tot, label, stats) => {
          status.innerHTML = `
            <div class="bk-info">
              ⏳ Class <strong>${cur}</strong> of <strong>${tot}</strong>: ${esc(label)}<br>
              <span style="font-size:12px;">✅ Copied: <strong>${stats.copied}</strong> · ⏭️ Skipped: <strong>${stats.skipped}</strong></span>
            </div>
          `;
        });

        status.innerHTML = `
          <div class="bk-success">
            ✅ <strong>Bulk Copy Complete!</strong><br>
            📚 Classes processed: <strong>${result.classesProcessed}</strong><br>
            ✅ Copied: <strong>${result.totalCopied}</strong> · ⏭️ Skipped: <strong>${result.totalSkipped}</strong>
          </div>
        `;
        window.bkToast(`✓ Copied ${result.totalCopied} entries`, "success");
      } catch (err) {
        console.error(err);
        status.innerHTML = `<div class="bk-error">⚠️ ${esc(err.message || "Copy failed")}</div>`;
      } finally {
        btn.disabled = false;
        btn.textContent = "📋 Run Bulk Copy";
      }
    });
  }

  // ============================================================
  // TAB 4 — TERM 3 BUILDER & DE-CONFLICTED AUTO-ASSIGN
  // ============================================================
  function renderTerm3Builder(host) {
    const classes = window.bkClasses || [];
    const grades = Array.from(new Set(classes.map(c => c.gradeLevel || "Other"))).sort();

    host.innerHTML = `
      <div class="bk-card">
        <h2>✨ Term 3 Builder &amp; Load-Balanced Auto-Assign</h2>
        <p class="sub">
          Generates <strong>Term 3</strong> from <strong>Term 2</strong> while honoring existing JHS/SHS
          Term 3 commitments, cross-level teacher availability, and <strong>DepEd DO 005, s. 2024</strong>
          workload rules (30.00 hrs/week ordinary cap; 5.00 hrs/week adviser credit).
        </p>

        <div class="bk-info">
          <strong>💡 How cross-level balancing works:</strong>
          <ol>
            <li>Reads existing Term 3 schedules first so finalized JHS/SHS slots stay locked.</li>
            <li>Carries Term 2 entries forward unless listed in <em>Subject Replacements</em> or the teacher is already busy / at cap in that slot.</li>
            <li>Assigns qualified teachers (<code>subjectCodes</code> / <code>specializations</code> &amp; level) with the lowest current combined load (teaching + adviser credit).</li>
          </ol>
        </div>

        <div class="bk-field">
          <label>Target Grade Scope to Generate</label>
          <select id="t3GradeScope">
            <option value="all" selected>All classes without Term 3 (${classes.length} total)</option>
            ${grades.map(g => `<option value="grade:${esc(g)}">${esc(g)} only</option>`).join("")}
          </select>
        </div>

        <div class="bk-field">
          <label>Subject Code Replacements (Optional — One Per Line)</label>
          <textarea id="t3Replacements" rows="4"
            style="width:100%;max-width:480px;padding:10px 12px;border:1px solid #d1d5db;border-radius:8px;font-family:ui-monospace,monospace;font-size:13px;"
            placeholder="OLD_CODE:NEW_CODE&#10;e.g. SHS_T2_SUBJ:SHS_T3_SUBJ"></textarea>
          <div class="hint">Format: <code>OldSubjectCode:NewSubjectCode</code>. Changed subjects pick a fresh qualified, free teacher.</div>
        </div>

        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;">
          <button class="bk-btn primary" id="t3PreviewBtn">🔍 Preview Plan &amp; Teacher Loads</button>
          <button class="bk-btn outline" id="t3ExportBtn" style="display:none;">📥 Export Preview (.xlsx)</button>
          <button class="bk-btn success" id="t3CommitBtn" style="display:none;">💾 Save Previewed Term 3</button>
        </div>

        <div id="t3Status" style="margin-top:16px;"></div>
        <div id="t3PreviewArea" style="margin-top:16px;"></div>
      </div>
    `;

    let latestPreview = null;

    function parseReplacements() {
      const raw = ($("t3Replacements")?.value || "").split("\n");
      const flat = {};
      for (const line of raw) {
        const [fromCode, toCode] = line.split(":").map(s => (s || "").trim());
        if (fromCode && toCode) flat[fromCode] = toCode;
      }
      const byClass = {};
      if (Object.keys(flat).length) {
        classes.forEach(c => { byClass[c.id] = { ...flat }; });
      }
      return byClass;
    }

    function getTargetClassIds() {
      const val = $("t3GradeScope")?.value || "all";
      if (!val.startsWith("grade:")) return null;
      const g = val.slice(6);
      return classes.filter(c => (c.gradeLevel || "Other") === g).map(c => c.id);
    }

    $("t3PreviewBtn").addEventListener("click", async () => {
      const btn = $("t3PreviewBtn");
      const status = $("t3Status");
      const previewArea = $("t3PreviewArea");
      btn.disabled = true;
      btn.textContent = "Simulating…";
      previewArea.innerHTML = "";
      $("t3CommitBtn").style.display = "none";
      $("t3ExportBtn").style.display = "none";
      latestPreview = null;

      try {
        const res = await window.BulkImport.generateTerm3Balanced(
          classes,
          getTargetClassIds(),
          parseReplacements(),
          {
            dryRun: true,
            onProgress: (cur, tot, msg) => {
              status.innerHTML = `<div class="bk-info">⏳ ${cur}/${tot}: ${esc(msg)}</div>`;
            },
          }
        );

        latestPreview = res;
        const assigned = res.plan.filter(p => p.source !== "unassigned").length;
        const unassigned = res.plan.filter(p => p.source === "unassigned").length;

        status.innerHTML = `
          <div class="bk-success">
            ✅ <strong>Preview Ready:</strong> <strong>${res.plan.length}</strong> Term 3 entries
            (<strong>${assigned}</strong> assigned · <strong style="color:#b45309;">${unassigned}</strong> unassigned for manual edit).
          </div>
        `;

        const sorted = [...res.teacherSummary].sort((a, b) => b.totalHrs - a.totalHrs);
        previewArea.innerHTML = `
          <h3>📊 Cross-Level Teacher Load Summary (DepEd DO 005, s. 2024)</h3>
          <div style="overflow-x:auto;">
            <table class="bk-preview-table">
              <thead>
                <tr>
                  <th>Teacher</th>
                  <th>Role</th>
                  <th>Teaching Hrs</th>
                  <th>Advisory Credit</th>
                  <th>Total Load</th>
                  <th>Cap Status</th>
                </tr>
              </thead>
              <tbody>
                ${sorted.map(t => {
                  const over = t.totalHrs > 30;
                  const near = !over && t.totalHrs >= 28;
                  const capBadge = over
                    ? `<span style="color:#dc2626;font-weight:700;">⚠️ Over 30.00h</span>`
                    : near
                    ? `<span style="color:#d97706;font-weight:700;">Near 30.00h</span>`
                    : `<span style="color:#059669;font-weight:700;">✅ Within 30.00h</span>`;
                  return `
                    <tr>
                      <td><strong>${esc(t.name)}</strong></td>
                      <td>${t.isAdviser ? "📋 Class Adviser" : "👤 Non-Adviser"}</td>
                      <td>${t.teachingHrs.toFixed(2)}h</td>
                      <td>${t.advisoryHrs.toFixed(2)}h</td>
                      <td><strong>${t.totalHrs.toFixed(2)}h</strong></td>
                      <td>${capBadge}</td>
                    </tr>
                  `;
                }).join("")}
              </tbody>
            </table>
          </div>
        `;

        if (res.plan.length > 0) {
          $("t3CommitBtn").style.display = "inline-flex";
          $("t3ExportBtn").style.display = "inline-flex";
        }
      } catch (err) {
        console.error(err);
        status.innerHTML = `<div class="bk-error">⚠️ ${esc(err.message || "Preview failed")}</div>`;
      } finally {
        btn.disabled = false;
        btn.textContent = "🔍 Preview Plan & Teacher Loads";
      }
    });

    $("t3ExportBtn").addEventListener("click", async () => {
      if (!latestPreview?.plan?.length) return;
      try {
        await ensureSheetJS();
        const wb = window.XLSX.utils.book_new();

        const sortedLoads = [...(latestPreview.teacherSummary || [])].sort((a, b) => b.totalHrs - a.totalHrs);
        const loadRows = [
          ["Teacher", "Role", "Teaching Hrs", "Adviser Credit Hrs", "Total Load Hrs", "Status"],
          ...sortedLoads.map(t => [
            t.name,
            t.isAdviser ? "Class Adviser" : "Non-Adviser",
            t.teachingHrs,
            t.advisoryHrs,
            t.totalHrs,
            t.totalHrs > 30 ? "Over 30.00h" : t.totalHrs >= 28 ? "Near 30.00h" : "Within 30.00h",
          ]),
        ];
        window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(loadRows), "Teacher Loads");

        const planRows = [
          ["Class", "Day", "Time Slot ID", "Subject Code", "Subject Name", "Teacher", "Specialization", "Assignment Source"],
          ...latestPreview.plan.map(p => [
            p.classLabel || p.classId,
            p.day,
            p.timeSlotId,
            p.subject,
            p.subjectName,
            p.teacherName || "UNASSIGNED",
            p.specialization || "",
            p.source || "",
          ]),
        ];
        window.XLSX.utils.book_append_sheet(wb, window.XLSX.utils.aoa_to_sheet(planRows), "Proposed Term 3");

        const filename = `SCPHS-Term3-Preview-${new Date().toISOString().slice(0, 10)}.xlsx`;
        window.XLSX.writeFile(wb, filename);
        window.bkToast(`✓ Exported ${filename}`, "success");
      } catch (err) {
        console.error(err);
        window.bkToast("⚠️ Export failed: " + (err.message || err), "error");
      }
    });

    $("t3CommitBtn").addEventListener("click", async () => {
      if (!latestPreview?.plan?.length) return;
      if (!confirm(`Save ${latestPreview.plan.length} previewed Term 3 entries to Firestore?`)) return;

      const btn = $("t3CommitBtn");
      const status = $("t3Status");
      btn.disabled = true;
      btn.textContent = "Saving…";

      try {
        const res = await window.BulkImport.generateTerm3Balanced(
          classes,
          null,
          {},
          {
            dryRun: false,
            prebuiltPlan: latestPreview.plan,
            onProgress: (cur, tot, msg) => {
              status.innerHTML = `<div class="bk-info">⏳ ${cur}/${tot}: ${esc(msg)}</div>`;
            },
          }
        );

        await window.bkRefreshClasses?.();

        status.innerHTML = `
          <div class="bk-success">
            ✅ <strong>Term 3 Saved!</strong> Wrote <strong>${res.saved}</strong> entries${res.errors ? ` (${res.errors} errors)` : ""}.
            Fine-tune any remaining slots in <code>program.html</code> and run <strong>Workload &amp; Conflicts</strong> in Manage Users or Admin Center.
          </div>
        `;
        window.bkToast(`✓ Saved ${res.saved} Term 3 entries`, "success");
        btn.style.display = "none";
        $("t3ExportBtn").style.display = "none";
        latestPreview = null;
      } catch (err) {
        console.error(err);
        status.innerHTML = `<div class="bk-error">⚠️ ${esc(err.message || "Save failed")}</div>`;
      } finally {
        btn.disabled = false;
        btn.textContent = "💾 Save Previewed Term 3";
      }
    });
  }

  // ============================================================
  // PUBLIC API
  // ============================================================
  window.BulkTools = { init, renderTab };
})();