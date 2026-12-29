// assets/js/career-research-compare.js
const RIASEC_LABELS = {
  R: "Realistic (Hands-on / Tech-Pro)",
  I: "Investigative (Analytical / STEM)",
  A: "Artistic (Design / Creative)",
  S: "Social (Helping / Health / Ed)",
  E: "Enterprising (Business / Leadership)",
  C: "Conventional (Admin / Systems)"
};

const RIASEC_LETTERS = ["R", "I", "A", "S", "E", "C"];

function toNum(v) {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "string") {
    const cleaned = v.replace(/\/5\s*$/i, "").trim();
    if (!cleaned) return null;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : null;
  }
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmtSigned(n, digits = 2) {
  const num = toNum(n);
  if (num === null) return "—";
  return `${num > 0 ? "+" : ""}${num.toFixed(digits)}`;
}

function hasEntries(obj) {
  return Boolean(obj && typeof obj === "object" && Object.keys(obj).length > 0);
}

function normalizeRiasecMap(sourceObj) {
  if (!hasEntries(sourceObj)) return {};
  const out = {};
  for (const code of RIASEC_LETTERS) {
    const val = toNum(
      sourceObj[code] ??
      sourceObj[code.toLowerCase()] ??
      sourceObj[`riasec${code}`] ??
      sourceObj[`${code}_avg`]
    );
    if (val !== null) out[code] = val;
  }
  return out;
}

function extractInterpretationText(text) {
  if (typeof text !== "string") return "";
  return text.trim();
}

function inferMeansFromInterpretation(text, mode) {
  if (!text) return { confidence: null, awareness: null };
  const suffix = mode === "post" ? "POST" : "PRE";
  const regex = new RegExp(`Likert\\s+${suffix}`, "i");
  if (!regex.test(text)) return { confidence: null, awareness: null };

  const confMatch = text.match(/Confidence:\s*([0-5](?:\.\d+)?)\s*\/\s*5/i);
  const awareMatch = text.match(/Awareness:\s*([0-5](?:\.\d+)?)\s*\/\s*5/i);
  return {
    confidence: confMatch ? toNum(confMatch[1]) : null,
    awareness: awareMatch ? toNum(awareMatch[1]) : null
  };
}

function normalizeAttempt(record, mode, localLikert = {}) {
  if (!record && !localLikert) return null;

  const isPost = mode === "post";
  const direct = isPost
    ? (record?.postTestSummary || record?.postTest || record?.post || null)
    : (record?.preTestSummary || record?.preTest || record?.pre || null);

  const raw =
    (isPost
      ? (record?.likertPostTest || record?.careerCheck?.likertPostTest || record?.postTestAttempt)
      : (record?.likertPreTest || record?.careerCheck?.likertPreTest || record?.preTestAttempt)) ||
    localLikert?.[mode] ||
    null;

  const scores = (raw && typeof raw === "object" && (raw.scores || raw.summary || raw)) || {};
  const nestedScores = scores.scores && typeof scores.scores === "object" ? scores.scores : scores;

  const riasecAvg = (() => {
    const candidates = [
      direct?.riasecAvg,
      direct?.riasecScores,
      nestedScores?.riasecAvg,
      nestedScores?.riasecScores,
      scores?.riasecAvg,
      record?.riasecScores
    ];
    for (const cand of candidates) {
      const normalized = normalizeRiasecMap(cand);
      if (Object.keys(normalized).length > 0) return normalized;
    }
    return {};
  })();

  const inferred = inferMeansFromInterpretation(
    extractInterpretationText(
      direct?.interpretation ||
      raw?.interpretation ||
      raw?.summary ||
      record?.careerInterpretation ||
      ""
    ),
    mode
  );

  const confidenceMean = toNum(
    direct?.confidenceMean ??
    direct?.confidenceAvg ??
    direct?.confidenceScore ??
    direct?.confidence ??
    nestedScores?.confidenceMean ??
    nestedScores?.confidenceAvg ??
    nestedScores?.confidenceScore ??
    nestedScores?.confidence ??
    scores?.confidenceMean ??
    scores?.confidence ??
    inferred.confidence
  );

  const awarenessMean = toNum(
    direct?.awarenessMean ??
    direct?.awarenessAvg ??
    direct?.awarenessScore ??
    direct?.awareness ??
    nestedScores?.awarenessMean ??
    nestedScores?.awarenessAvg ??
    nestedScores?.awarenessScore ??
    nestedScores?.awareness ??
    scores?.awarenessMean ??
    scores?.awareness ??
    inferred.awareness
  );

  const skillsMean = toNum(
    direct?.skillsMean ??
    direct?.aptitudeMean ??
    nestedScores?.skillsMean ??
    nestedScores?.aptitudeMean ??
    scores?.skillsMean
  );

  const valuesMean = toNum(
    direct?.valuesMean ??
    direct?.careerValuesMean ??
    nestedScores?.valuesMean ??
    nestedScores?.careerValuesMean ??
    scores?.valuesMean
  );

  const riasecTop = String(
    direct?.topTwoRiasec ||
    direct?.riasecTop ||
    nestedScores?.topTwoRiasec ||
    nestedScores?.riasecTop ||
    scores?.topTwoRiasec ||
    (isPost ? record?.riasecTop : "") ||
    ""
  ).toUpperCase().replace(/[^A-Z]/g, "").trim();

  const confLabel =
    direct?.confidenceInterpretation ||
    nestedScores?.confidenceInterpretation ||
    scores?.confidenceInterpretation ||
    "";

  const awareStatus =
    direct?.awarenessStatus ||
    nestedScores?.awarenessStatus ||
    scores?.awarenessStatus ||
    "";

  if (
    !direct &&
    !raw &&
    confidenceMean === null &&
    awarenessMean === null &&
    Object.keys(riasecAvg).length === 0
  ) {
    return null;
  }

  const parts = [];
  if (riasecTop) parts.push(`Top RIASEC ${riasecTop}`);
  if (confidenceMean !== null) {
    parts.push(`Confidence ${confidenceMean.toFixed(2)}/5${confLabel ? ` (${confLabel})` : ""}`);
  }
  if (awarenessMean !== null) {
    parts.push(`Awareness ${awarenessMean.toFixed(2)}/5${awareStatus ? ` (${awareStatus})` : ""}`);
  }
  if (skillsMean !== null) parts.push(`Skills ${skillsMean.toFixed(2)}/5`);
  if (valuesMean !== null) parts.push(`Values ${valuesMean.toFixed(2)}/5`);

  const interpretation =
    extractInterpretationText(direct?.interpretation) ||
    extractInterpretationText(raw?.interpretation) ||
    extractInterpretationText(raw?.summary) ||
    (parts.length
      ? `${isPost ? "Post-Test" : "Pre-Test"} profile: ${parts.join(" • ")}.`
      : "Attempt recorded without narrative interpretation.");

  return {
    mode,
    riasecTop,
    riasecAvg,
    confidenceMean,
    awarenessMean,
    skillsMean,
    valuesMean,
    confLabel,
    awareStatus,
    interpretation,
    savedAt: direct?.savedAt || raw?.updatedAt || ""
  };
}

export function buildCareerResearchComparison(record = {}, localLikert = {}) {
  const pre = normalizeAttempt(record, "pre", localLikert);
  const post = normalizeAttempt(record, "post", localLikert);

  const delta = {
    confidence: (pre?.confidenceMean !== null && post?.confidenceMean !== null)
      ? post.confidenceMean - pre.confidenceMean : null,
    awareness: (pre?.awarenessMean !== null && post?.awarenessMean !== null)
      ? post.awarenessMean - pre.awarenessMean : null,
    skills: (pre?.skillsMean !== null && post?.skillsMean !== null)
      ? post.skillsMean - pre.skillsMean : null,
    values: (pre?.valuesMean !== null && post?.valuesMean !== null)
      ? post.valuesMean - pre.valuesMean : null
  };

  const riasecDeltas = RIASEC_LETTERS.map((code) => {
    const preVal = toNum(pre?.riasecAvg?.[code]);
    const postVal = toNum(post?.riasecAvg?.[code]);
    return {
      code,
      label: RIASEC_LABELS[code],
      pre: preVal,
      post: postVal,
      delta: (preVal !== null && postVal !== null) ? postVal - preVal : null
    };
  });

  const preSet = new Set((pre?.riasecTop || "").split("").filter(Boolean));
  const postSet = new Set((post?.riasecTop || "").split("").filter(Boolean));
  const union = new Set([...preSet, ...postSet]);
  const intersection = [...preSet].filter((c) => postSet.has(c));
  const jaccard = union.size ? intersection.length / union.size : null;

  let stabilityStatus = "Incomplete Pair";
  if (pre && post) {
    if (pre.riasecTop && pre.riasecTop === post.riasecTop) {
      stabilityStatus = `Stable (${pre.riasecTop})`;
    } else if (intersection.length > 0) {
      stabilityStatus = `Partial Shift (${pre.riasecTop || "—"} → ${post.riasecTop || "—"})`;
    } else {
      stabilityStatus = `Divergent Shift (${pre.riasecTop || "—"} → ${post.riasecTop || "—"})`;
    }
  }

  const topGainDomain = riasecDeltas
    .filter((d) => d.delta !== null)
    .sort((a, b) => b.delta - a.delta)[0] || null;

  const learnerName = record?.learnerName || record?.fullName || "Learner";
  const lrn = record?.lrn || "—";
  const track = record?.careerTrack || post?.riasecTop || pre?.riasecTop || "—";
  const goal = record?.careerGoal || record?.goal || "—";

  const narrative = (pre && post)
    ? [
        `For ${learnerName} (LRN ${lrn}), Pre-to-Post career readiness recorded Δ Confidence ${fmtSigned(delta.confidence)}`,
        delta.awareness !== null ? `and Δ Awareness ${fmtSigned(delta.awareness)}` : "",
        `with ${stabilityStatus}`,
        jaccard !== null ? `(RIASEC Jaccard similarity: ${(jaccard * 100).toFixed(0)}%)` : "",
        topGainDomain && topGainDomain.delta > 0
          ? `. Strongest interest gain appeared in ${topGainDomain.label} (${fmtSigned(topGainDomain.delta)}).`
          : ".",
        `Aligned goal: ${goal} (${track}).`
      ]
        .join(" ")
        .replace(/\s+([.,;:])/g, "$1")
        .replace(/\s{2,}/g, " ")
        .trim()
    : "Complete both Pre-Test (Week 1) and Post-Test (Week 6) to generate a paired longitudinal research interpretation.";

  const plainTextSummary = [
    "SCPHS Career Pre/Post Research Summary",
    `Learner: ${learnerName} | LRN: ${lrn}`,
    `Career Goal: ${goal} | Track: ${track}`,
    `Pre-Test (Wk 1): ${pre ? `${pre.riasecTop || "—"} | Conf ${pre.confidenceMean !== null ? pre.confidenceMean.toFixed(2) : "—"}/5 | Aware ${pre.awarenessMean !== null ? pre.awarenessMean.toFixed(2) : "—"}/5` : "Pending"}`,
    `Post-Test (Wk 6): ${post ? `${post.riasecTop || "—"} | Conf ${post.confidenceMean !== null ? post.confidenceMean.toFixed(2) : "—"}/5 | Aware ${post.awarenessMean !== null ? post.awarenessMean.toFixed(2) : "—"}/5` : "Pending"}`,
    `Deltas: Conf ${fmtSigned(delta.confidence)} | Aware ${fmtSigned(delta.awareness)} | Stability: ${stabilityStatus}`,
    `Narrative: ${narrative}`
  ].join("\n");

  return {
    pre,
    post,
    delta,
    riasecDeltas,
    jaccard,
    stabilityStatus,
    topGainDomain,
    narrative,
    plainTextSummary
  };
}

export function renderEnrollmentResearchPanel(containerEl, record = {}, localLikert = {}) {
  if (!containerEl) return null;
  const cmp = buildCareerResearchComparison(record, localLikert);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));

  const renderCard = (title, item) => item
    ? `<div class="res-card">
         <div class="res-card-head"><strong>${title}</strong><span>RIASEC ${esc(item.riasecTop || "—")}</span></div>
         <div class="res-metrics">
           <span>Conf: <b>${item.confidenceMean !== null ? `${item.confidenceMean.toFixed(2)}/5` : "—"}</b></span>
           <span>Aware: <b>${item.awarenessMean !== null ? `${item.awarenessMean.toFixed(2)}/5` : "—"}</b></span>
           ${item.skillsMean !== null ? `<span>Skills: <b>${item.skillsMean.toFixed(2)}/5</b></span>` : ""}
           ${item.valuesMean !== null ? `<span>Values: <b>${item.valuesMean.toFixed(2)}/5</b></span>` : ""}
         </div>
         <div class="res-interp">${esc(item.interpretation)}</div>
       </div>`
    : `<div class="res-card res-pending">
         <div class="res-card-head"><strong>${title}</strong><span>Pending</span></div>
         <div class="res-interp">No attempt recorded yet.</div>
       </div>`;

  const riasecRows = cmp.riasecDeltas
    .filter((d) => d.pre !== null || d.post !== null)
    .map((d) => `
      <tr>
        <td><b>${d.code}</b> — ${esc(d.label.split(" (")[0])}</td>
        <td>${d.pre !== null ? d.pre.toFixed(2) : "—"}</td>
        <td>${d.post !== null ? d.post.toFixed(2) : "—"}</td>
        <td class="${d.delta > 0 ? "pos" : d.delta < 0 ? "neg" : ""}">${fmtSigned(d.delta)}</td>
      </tr>
    `).join("");

  containerEl.innerHTML = `
    <div class="res-grid">
      ${renderCard("Pre-Test (Week 1)", cmp.pre)}
      ${renderCard("Post-Test (Week 6)", cmp.post)}
    </div>
    <div class="res-kpi-strip">
      <span>Δ Confidence: <b>${fmtSigned(cmp.delta.confidence)}</b></span>
      <span>Δ Awareness: <b>${fmtSigned(cmp.delta.awareness)}</b></span>
      <span>Stability: <b>${esc(cmp.stabilityStatus)}</b></span>
      <span>Overlap: <b>${cmp.jaccard !== null ? `${(cmp.jaccard * 100).toFixed(0)}%` : "—"}</b></span>
    </div>
    ${riasecRows ? `
      <div class="res-table-wrap">
        <table class="res-table">
          <thead><tr><th>RIASEC Dimension</th><th>Pre</th><th>Post</th><th>Δ</th></tr></thead>
          <tbody>${riasecRows}</tbody>
        </table>
      </div>
    ` : ""}
    <div class="res-narrative">
      <div><strong>Research Interpretation:</strong> ${esc(cmp.narrative)}</div>
      <button type="button" class="btn-mini" data-copy-research="1">📋 Copy Research Summary</button>
    </div>
  `;

  const copyBtn = containerEl.querySelector("[data-copy-research]");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(cmp.plainTextSummary);
        const prev = copyBtn.textContent;
        copyBtn.textContent = "✅ Copied!";
        setTimeout(() => { copyBtn.textContent = prev; }, 1600);
      } catch (_) {
        prompt("Copy research summary:", cmp.plainTextSummary);
      }
    });
  }

  return cmp;
}