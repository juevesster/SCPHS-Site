// ============================================================
// program-parser.js — v5 (table-scoped, colspan/rowspan-aware, time-anchored, multi-entry cell splits)
// ============================================================

(function () {
  "use strict";

  async function ensureSheetJS() {
    if (window.XLSX) return;
    await loadScript("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js");
  }
  async function ensureMammoth() {
    if (window.mammoth) return;
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.6.0/mammoth.browser.min.js");
  }
  async function ensurePdfJs() {
    if (window.pdfjsLib) return;
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js");
    if (window.pdfjsLib) {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
    }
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

  // ------------------------------------------------------------
  // MAIN ENTRY
  // ------------------------------------------------------------
  async function parse(source, opts = {}) {
    const diag = {
      fileType: null,
      extractMethod: null,
      rowsFound: 0,
      headerRowIdx: -1,
      timeColIdx: -1,
      dayColumns: {},
      first5Rows: [],
      error: null,
    };

    if (source instanceof File) {
      const name = (source.name || "").toLowerCase();
      diag.fileType = name;

      if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
        diag.extractMethod = "excel";
        const rows = await extractExcelRows(source);
        diag.rowsFound = rows.length;
        diag.first5Rows = rows.slice(0, 5);
        const result = parseRows(rows, opts);
        result.diagnostics = { ...diag, ...(result.diagnostics || {}) };
        return result;
      }

      if (name.endsWith(".docx")) {
        diag.extractMethod = "word-table";
        const rows = await extractWordTableRows(source);
        diag.rowsFound = rows ? rows.length : 0;
        diag.first5Rows = rows ? rows.slice(0, 5) : [];
        if (rows && rows.length) {
          const result = parseRows(rows, opts);
          result.diagnostics = { ...diag, ...(result.diagnostics || {}) };
          return result;
        }
        diag.extractMethod = "word-text-fallback";
        const text = await extractWordText(source);
        const result = parseText(text, opts);
        result.diagnostics = { ...diag, ...(result.diagnostics || {}) };
        return result;
      }

      if (name.endsWith(".pdf")) {
        diag.extractMethod = "pdf";
        const lines = await extractPdfLines(source);
        diag.rowsFound = lines.length;
        diag.first5Rows = lines.slice(0, 5).map(l => [l]);
        const result = parseLines(lines, opts);
        result.diagnostics = { ...diag, ...(result.diagnostics || {}) };
        return result;
      }

      if (name.endsWith(".csv") || name.endsWith(".txt")) {
        diag.extractMethod = "text";
        const text = await source.text();
        const result = parseText(text, opts);
        result.diagnostics = { ...diag, ...(result.diagnostics || {}) };
        return result;
      }

      diag.error = "Unsupported file type: " + name;
      throw new Error("Unsupported file type: " + name);
    }

    if (typeof source === "string") {
      diag.extractMethod = "paste";
      diag.fileType = "pasted-text";
      const result = parseText(source, opts);
      result.diagnostics = { ...diag, ...(result.diagnostics || {}) };
      return result;
    }

    throw new Error("Unknown source type");
  }

  // ------------------------------------------------------------
  // EXCEL (prefers the sheet containing Monday–Friday schedule)
  // ------------------------------------------------------------
  async function extractExcelRows(file) {
    await ensureSheetJS();
    const buf = await file.arrayBuffer();
    const wb = window.XLSX.read(buf, { type: "array" });

    const dayHeaderRx = /\b(MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|MON|TUE|WED|THU|FRI)\b/i;

    for (const sheetName of wb.SheetNames) {
      const sheet = wb.Sheets[sheetName];
      const rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1, blankrows: false });
      const cleanedRows = rows
        .map(row => row.map(c => c == null ? "" : String(c).replace(/\r\n/g, "\n").trim()))
        .filter(r => r.some(c => c));

      const hasScheduleHeader = cleanedRows.some(r =>
        r.filter(c => dayHeaderRx.test(c)).length >= 3
      );
      if (hasScheduleHeader) return cleanedRows;
    }

    // Fallback: first non-empty sheet
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    const rows = window.XLSX.utils.sheet_to_json(firstSheet, { header: 1, blankrows: false });
    return rows
      .map(row => row.map(c => c == null ? "" : String(c).replace(/\r\n/g, "\n").trim()))
      .filter(r => r.some(c => c));
  }

  // ------------------------------------------------------------
  // WORD → TABLE ROWS (expands colspan & rowspan accurately)
  // ------------------------------------------------------------
  async function extractWordTableRows(file) {
    await ensureMammoth();
    const buf = await file.arrayBuffer();
    const result = await window.mammoth.convertToHtml({ arrayBuffer: buf });
    const html = result.value || "";

    const doc = new DOMParser().parseFromString(html, "text/html");
    const tables = Array.from(doc.querySelectorAll("table"));
    if (!tables.length) return null;

    const dayHeaderRx = /\b(MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|MON|TUE|WED|THU|FRI)\b/i;

    // Pick the table that actually holds the Monday–Friday day headers (and most cells if multiple)
    let bestTable = null;
    let bestScore = -1;

    for (const tbl of tables) {
      const text = tbl.textContent || "";
      const dayMatches = (text.match(new RegExp(dayHeaderRx.source, "gi")) || []).length;
      const cellCount = tbl.querySelectorAll("td, th").length;
      const score = (dayMatches >= 3 ? 10000 : 0) + cellCount;
      if (score > bestScore) {
        bestScore = score;
        bestTable = tbl;
      }
    }

    if (!bestTable) return null;

    // Expand colspan and rowspan into a true 2D grid so column indices never shift
    const grid = [];
    const spanMap = {}; // "r,c" -> text

    const trs = Array.from(bestTable.querySelectorAll("tr"));
    trs.forEach((tr, rIdx) => {
      if (!grid[rIdx]) grid[rIdx] = [];
      let cIdx = 0;

      const cells = Array.from(tr.querySelectorAll("td, th"));
      for (const cell of cells) {
        while (spanMap[`${rIdx},${cIdx}`] !== undefined) {
          grid[rIdx][cIdx] = spanMap[`${rIdx},${cIdx}`];
          cIdx++;
        }

        const rawHtml = cell.innerHTML
          .replace(/<\/p>\s*<p[^>]*>/gi, "\n")
          .replace(/<br\s*\/?>/gi, "\n")
          .replace(/<[^>]+>/g, " ");

        const tmp = document.createElement("textarea");
        tmp.innerHTML = rawHtml;
        const text = tmp.value
          .replace(/\u00A0/g, " ")
          .replace(/\r\n/g, "\n")
          .replace(/[ \t]*\n[ \t]*/g, "\n")
          .replace(/[ \t]+/g, " ")
          .trim();

        const colspan = Math.max(1, parseInt(cell.getAttribute("colspan") || "1", 10));
        const rowspan = Math.max(1, parseInt(cell.getAttribute("rowspan") || "1", 10));

        for (let dr = 0; dr < rowspan; dr++) {
          for (let dc = 0; dc < colspan; dc++) {
            const rr = rIdx + dr;
            const cc = cIdx + dc;
            if (dr === 0 && dc === 0) {
              grid[rr][cc] = text;
            } else {
              // Keep merged horizontal break banners readable, avoid duplicating subject cells vertically
              spanMap[`${rr},${cc}`] = dr === 0 ? text : "";
            }
          }
        }

        cIdx += colspan;
      }

      while (spanMap[`${rIdx},${cIdx}`] !== undefined) {
        grid[rIdx][cIdx] = spanMap[`${rIdx},${cIdx}`];
        cIdx++;
      }
    });

    return grid.filter(r => r && r.some(c => c && c.trim()));
  }

  async function extractWordText(file) {
    await ensureMammoth();
    const buf = await file.arrayBuffer();
    const result = await window.mammoth.extractRawText({ arrayBuffer: buf });
    return result.value || "";
  }

  // ------------------------------------------------------------
  // PDF
  // ------------------------------------------------------------
  async function extractPdfLines(file) {
    await ensurePdfJs();
    const buf = await file.arrayBuffer();
    const pdf = await window.pdfjsLib.getDocument({ data: buf }).promise;
    const lines = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      let lastY = null, line = "";
      for (const item of content.items) {
        const y = Math.round(item.transform[5]);
        if (lastY !== null && Math.abs(y - lastY) > 3) {
          if (line.trim()) lines.push(line.trim());
          line = "";
        }
        line += item.str + " ";
        lastY = y;
      }
      if (line.trim()) lines.push(line.trim());
    }
    return lines.map(cleanLine).filter(Boolean);
  }

  function cleanLine(line) {
    return String(line || "").replace(/\u00A0/g, " ").replace(/[ \t]+/g, " ").trim();
  }

  // ============================================================
  // PARSE ROWS (Strictly anchored to each row's own time cell)
  // ============================================================
  function parseRows(rows, opts = {}) {
    const result = {
      classLabel: null, schoolYear: null, adviser: null,
      timeSlots: [], entries: [], warnings: [],
      stats: { linesRead: rows.length, daysFound: 0, slotsFound: 0, entriesFound: 0 },
    };

    const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
    const DAY_RE = [
      /\bMONDAY\b|\bMON\b/i,
      /\bTUESDAY\b|\bTUE\b/i,
      /\bWEDNESDAY\b|\bWED\b/i,
      /\bTHURSDAY\b|\bTHU\b/i,
      /\bFRIDAY\b|\bFRI\b/i,
    ];

    let headerRowIdx = -1;
    let dayColumnMap = {};

    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      let found = 0;
      const map = {};
      for (let c = 0; c < row.length; c++) {
        for (let d = 0; d < DAY_RE.length; d++) {
          if (DAY_RE[d].test(row[c]) && map[DAY_NAMES[d]] === undefined) {
            found++;
            map[DAY_NAMES[d]] = c;
          }
        }
      }
      if (found >= 3) {
        headerRowIdx = r;
        dayColumnMap = map;
        break;
      }
    }

    if (headerRowIdx === -1) {
      result.warnings.push("Could not find a header row with days (Monday-Friday).");
      return result;
    }

    result.stats.daysFound = Object.keys(dayColumnMap).length;

    const timeRxScan = /(\d{1,2}):(\d{2})\s*(?:AM|PM)?\s*[-–—]\s*(\d{1,2}):(\d{2})/i;
    let timeCol = -1;
    for (let r = headerRowIdx + 1; r < Math.min(rows.length, headerRowIdx + 6); r++) {
      const row = rows[r];
      for (let c = 0; c < row.length; c++) {
        if (timeRxScan.test(row[c] || "")) {
          timeCol = c;
          break;
        }
      }
      if (timeCol >= 0) break;
    }
    if (timeCol === -1) {
      const firstDayCol = Math.min(...Object.values(dayColumnMap));
      timeCol = Math.max(0, firstDayCol - 1);
    }

    const minColIdx = (rows[headerRowIdx] || []).findIndex(c =>
      /no\.?\s*of\s*min|minutes/i.test(c || "")
    );

    const timeRx = /(\d{1,2}):(\d{2})\s*(?:AM|PM)?\s*[-–—]\s*(\d{1,2}):(\d{2})\s*(?:AM|PM)?/i;
    const slotsSeen = new Map();

    for (let r = headerRowIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      if (!row || !row.length) continue;

      // Stop if we hit a summary table or signatory block below the schedule grid
      const rowJoined = row.join(" ");
      if (/^(prepared by|reviewed by|approved|subject\s+teacher\s+hrs|weekly\s+subject)/i.test(rowJoined.trim())) {
        break;
      }

      // Only read the time from the dedicated time column (or col 0 if timeCol is 0)
      const timeCell = String(row[timeCol] || "").trim();
      const timeMatch = timeCell.match(timeRx);
      if (!timeMatch) continue;

      const start = to24h(parseInt(timeMatch[1], 10), parseInt(timeMatch[2], 10), timeCell);
      const end = to24h(parseInt(timeMatch[3], 10), parseInt(timeMatch[4], 10), timeCell);
      const slotKey = `${start}-${end}`;

      if (!slotsSeen.has(slotKey)) {
        slotsSeen.set(slotKey, { start, end, label: guessSlotLabel(start, end) });
      }

      // Skip non-teaching time windows even if merged banner text sits in day columns
      if (isNonTeachingWindow(start, end)) continue;

      for (const [day, col] of Object.entries(dayColumnMap)) {
        const cell = row[col] || "";
        if (!cell || !cell.trim()) continue;
        if (col === minColIdx) continue;
        if (/^\d+\s*(min|minutes?|mins?)\b/i.test(cell.trim())) continue;

        const upper = cell.toUpperCase().trim();
        if (/^(FLAG|HEALTH BREAK|LUNCH BREAK|RECESS|CLASSROOM|ZONE|CLEANING)/i.test(upper)) continue;

        const parsedList = parseCellEntries(cell);
        for (const parsed of parsedList) {
          result.entries.push({
            day,
            slotStart: start,
            slotEnd: end,
            timeKey: slotKey,
            subject: parsed.subject,
            teacher: parsed.teacher,
            specialization: parsed.specialization,
          });
        }
      }
    }

    result.timeSlots = Array.from(slotsSeen.values()).sort((a, b) => a.start.localeCompare(b.start));
    result.stats.slotsFound = result.timeSlots.length;
    result.stats.entriesFound = result.entries.length;

    result.diagnostics = {
      headerRowIdx,
      timeColIdx: timeCol,
      dayColumns: dayColumnMap,
      minColIdx,
    };

    return result;
  }

  // ============================================================
  // PARSE TEXT LINES
  // ============================================================
  function parseText(text, opts = {}) {
    const lines = String(text).split(/\r?\n/).map(cleanLine).filter(Boolean);
    return parseLines(lines, opts);
  }

  function parseLines(lines, opts = {}) {
    const result = {
      classLabel: null, schoolYear: null, adviser: null,
      timeSlots: [], entries: [], warnings: [],
      stats: { linesRead: lines.length, daysFound: 0, slotsFound: 0, entriesFound: 0 },
    };

    const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
    const DAY_RE = [
      /\bMONDAY\b|\bMON\b/i,
      /\bTUESDAY\b|\bTUE\b/i,
      /\bWEDNESDAY\b|\bWED\b/i,
      /\bTHURSDAY\b|\bTHU\b/i,
      /\bFRIDAY\b|\bFRI\b/i,
    ];

    let dayRowIndex = -1, dayMap = {};
    for (let i = 0; i < lines.length; i++) {
      let count = 0;
      const map = {};
      for (let d = 0; d < DAY_RE.length; d++) {
        if (DAY_RE[d].test(lines[i])) { count++; map[DAY_NAMES[d]] = true; }
      }
      if (count >= 3) { dayRowIndex = i; dayMap = map; break; }
    }

    if (dayRowIndex === -1) {
      result.warnings.push("Could not find a header row with days.");
      return result;
    }

    result.stats.daysFound = Object.keys(dayMap).length;
    const timeRx = /(\d{1,2}):(\d{2})\s*(?:AM|PM)?\s*[-–—]\s*(\d{1,2}):(\d{2})\s*(?:AM|PM)?/i;
    const slotsSeen = new Map();

    for (let i = dayRowIndex + 1; i < lines.length; i++) {
      const line = lines[i];
      const timeMatch = line.match(timeRx);
      if (!timeMatch) continue;

      const start = to24h(parseInt(timeMatch[1], 10), parseInt(timeMatch[2], 10), line);
      const end = to24h(parseInt(timeMatch[3], 10), parseInt(timeMatch[4], 10), line);
      const slotKey = `${start}-${end}`;

      if (!slotsSeen.has(slotKey)) {
        slotsSeen.set(slotKey, { start, end, label: guessSlotLabel(start, end) });
      }

      if (isNonTeachingWindow(start, end)) continue;

      const rest = line.replace(timeRx, "").trim();
      const cells = rest.split(/\t|\s{3,}/).filter(c => c.trim());
      if (!cells.length) continue;

      const days = Object.keys(dayMap).filter(k => dayMap[k]);
      for (let d = 0; d < days.length; d++) {
        const cell = cells[d] || "";
        if (!cell.trim()) continue;
        const parsedList = parseCellEntries(cell);
        for (const parsed of parsedList) {
          result.entries.push({
            day: days[d],
            slotStart: start,
            slotEnd: end,
            timeKey: slotKey,
            subject: parsed.subject,
            teacher: parsed.teacher,
            specialization: parsed.specialization,
          });
        }
      }
    }

    result.timeSlots = Array.from(slotsSeen.values()).sort((a, b) => a.start.localeCompare(b.start));
    result.stats.slotsFound = result.timeSlots.length;
    result.stats.entriesFound = result.entries.length;
    return result;
  }

  function isNonTeachingWindow(start, end) {
    return (
      (start === "07:20" && end === "07:45") ||
      (start === "09:45" && end === "10:00") ||
      (start === "12:00" && end === "13:00")
    );
  }

  // Non-teacher phrases that appear inside schedule cells (activities, tracks, labels)
  const NON_TEACHER_PHRASE_RX = /^(?:expertise\s+session|collaborative\s+expertise(?:\s+session)?|sports\s+facilitators?|homeroom\s+guidance(?:\s+program)?|guidance\s+program|aral\s+program|health\s+break|lunch\s+break|flag\s+ceremony|cookery|dressmaking|electronics|carpentry|ict|automotive|welding|plumbing|masonry|afa|fcs|ia|tba|tbd|unassigned|none|n\/a|-+|–+|—+)$/i;

  function sanitizeTeacherCandidate(rawTeacher) {
    let t = String(rawTeacher || "")
      .replace(/^(Teacher|Tchr)[:\s]+/i, "")
      .replace(/^[\-\–\—:\/\(\)\[\]]+|[\-\–\—:\/\(\)\[\]]+$/g, "")
      .trim();

    if (!t) return "";
    if (NON_TEACHER_PHRASE_RX.test(t)) return "";
    if (t.split(/\s+/).length < 2) return "";
    return t;
  }

  // Supports 1 or multiple subject+teacher blocks inside a single cell (e.g., TLE Team Split + English)
  function parseCellEntries(cell) {
    const single = parseCellContent(cell);
    return single ? [single] : [];
  }

  function parseCellContent(cell) {
    if (!cell || !cell.trim()) return null;

    const rawLines = String(cell)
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
          "TLE Team Split",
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
          "HGP",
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
          const nameRx = /\s+\(?([A-Z][a-z]+(?:\s+[A-Z]\.?)+\s+[A-Z][a-z]+)\)?\s*$/;
          const m = s.match(nameRx);
          if (m) {
            subject = s.slice(0, m.index).trim();
            teacher = sanitizeTeacherCandidate(m[1]);
          } else {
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
    }

    subject = subject.replace(/^[●○•\-\*]\s*/, "").trim();

    let spec = "";
    const specMatch = subject.match(/(Cookery|Dressmaking|Electronics|Carpentry|ICT|Automotive|Welding|Plumbing|Masonry|AFA|FCS|IA)/i);
    if (specMatch) spec = specMatch[1];

    return { subject, teacher, specialization: spec };
  }

  function escapeRx(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function to24h(h, m, context) {
    const lower = context.toLowerCase();
    const isPm = /\bpm\b/.test(lower);
    const isAm = /\bam\b/.test(lower);

    let hours = h;

    if (isPm && hours < 12) {
      hours += 12;
    } else if (!isAm && !isPm) {
      if (hours >= 1 && hours <= 6) hours += 12;
    }

    return `${String(hours).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
  }

  function guessSlotLabel(start, end) {
    if (start === "07:20" && end === "07:45") return "Flag Ceremony";
    if (start === "09:45" && end === "10:00") return "Health Break";
    if (start === "12:00" && end === "13:00") return "Lunch Break";
    if (start === "16:00" && end === "17:00") return "Aral Program";
    return `${start} - ${end}`;
  }

  window.ProgramParser = { parse, parseRows, parseText, parseLines };
})();