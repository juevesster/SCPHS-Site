// assets/js/career-research-compare.js
const RIASEC_LABELS = {
  R: "Realistic (Hands-on / Tech-Pro)",
  I: "Investigative (Analytical / STEM)",
  A: "Artistic (Design / Creative)",
  S: "Social (Helping / Health / Ed)",
  E: "Enterprising (Business / Leadership)",
  C: "Conventional (Admin / Systems)"
};

function toNum(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function fmtSigned(n, digits = 2) {
  const num = toNum(n);
  if (num === null) return "—";
  return `${num > 0 ? "+" : ""}${num.toFixed(digits)}`;
}

function normalizeAttempt(record, mode, localLikert = {}) {
  if (!record && !localLikert) return null;

  const direct = mode === "post" ? record?.postTestSummary : record?.preTestSummary;
  const raw =
    (mode === "post"
      ? (record?.likertPostTest || record?.careerCheck?.likertPostTest)
      : (record?.likertPreTest || record?.careerCheck?.likertPreTest)) ||
    localLikert?.[mode] ||
    null;

  const scores = raw?.scores || {};
  const riasecAvg =
    (direct?.riasecAvg && Object.keys(direct.riasecAvg).length ? direct.riasecAvg : null) ||
    (scores.riasecAvg && Object.keys(scores.riasecAvg).length ? scores.riasecAvg : null) ||
    (record?.riasecScores && Object.keys(record.riasecScores).length ? record.riasecScores : null) ||
    {};

  const confidenceMean = toNum(direct?.confidenceMean ?? scores.confidenceMean);
  const awarenessMean = toNum(direct?.awarenessMean ?? scores.awarenessMean);
  const skillsMean = toNum(direct?.skillsMean ?? scores.skillsMean ?? scores.aptitudeMean);
  const valuesMean = toNum(direct?.valuesMean ?? scores.valuesMean ?? scores.careerValuesMean);

  const riasecTop = String(
    direct?.topTwoRiasec ||
    scores.topTwoRiasec ||
    (mode === "post" ? record?.riasecTop : "") ||
    ""
  ).toUpperCase().trim();

  const confLabel = direct?.confidenceInterpretation || scores.confidenceInterpretation || "";
  const awareStatus = direct?.awarenessStatus || scores.awarenessStatus || "";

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
    direct?.interpretation ||
    raw?.interpretation ||
    raw?.summary ||
    (parts.length
      ? `${mode === "post" ? "Post-Test" : "Pre-Test"} profile: ${parts.join(" • ")}.`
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

  const letters = ["R", "I", "A", "S", "E", "C"];
  const riasecDeltas = letters.map((code) => {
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
        `with ${stabilityStatus.toLowerCase()}`,
        jaccard !== null ? `(RIASEC Jaccard similarity: ${(jaccard * 100).toFixed(0)}%)` : "",
        topGainDomain && topGainDomain.delta > 0
          ? `. Strongest interest gain appeared in ${topGainDomain.label} (${fmtSigned(topGainDomain.delta)}).`
          : ".",
        ` Aligned goal: ${goal} (${track}).`
      ].join("")
    : "Complete both Pre-Test (Week 1) and Post-Test (Week 6) to generate a paired longitudinal research interpretation.";

  const plainTextSummary = [
    `SCPHS Career Pre/Post Research Summary`,
    `Learner: ${learnerName} | LRN: ${lrn}`,
    `Career Goal: ${goal} | Track: ${track}`,
    `Pre-Test (Wk 1): ${pre ? `${pre.riasecTop || "—"} | Conf ${pre.confidenceMean ?? "—"}/5 | Aware ${pre.awarenessMean ?? "—"}/5` : "Pending"}`,
    `Post-Test (Wk 6): ${post ? `${post.riasecTop || "—"} | Conf ${post.confidenceMean ?? "—"}/5 | Aware ${post.awarenessMean ?? "—"}/5` : "Pending"}`,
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