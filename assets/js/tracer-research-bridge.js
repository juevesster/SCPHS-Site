<script>
(() => {
  const WAVES_KEY = "scphs_tracer_waves_v1";
  const REF_YEAR = new Date().getFullYear();
  let WAVES = [];

  try { WAVES = JSON.parse(localStorage.getItem(WAVES_KEY) || "[]"); } catch { WAVES = []; }
  const saveWaves = () => localStorage.setItem(WAVES_KEY, JSON.stringify(WAVES));

  function yearsOut(batch) {
    const y = Number(batch);
    return Number.isFinite(y) && y > 1950 ? Math.max(0, REF_YEAR - y) : null;
  }

  function cohortBucket(batch) {
    const yrs = yearsOut(batch);
    if (yrs === null) return "Unspecified";
    if (yrs <= 1) return "0–1 yr (Immediate Exit)";
    if (yrs <= 2) return "1–2 yrs (Early Transition)";
    if (yrs <= 5) return "3–5 yrs (Consolidation)";
    return "5+ yrs (Established)";
  }

  function populateWaveAlumniSelect() {
    const sel = $("wv-alumni");
    if (!sel || !Array.isArray(window.ALUMNI)) return;
    const prev = sel.value;
    sel.innerHTML = `<option value="">Select graduate...</option>` +
      ALUMNI.slice().sort((a, b) => a.name.localeCompare(b.name))
        .map((a) => `<option value="${esc(a.id)}">${esc(a.name)} (Batch ${esc(a.batch)} • ${esc(a.track)})</option>`)
        .join("");
    if (prev) sel.value = prev;
  }

  function buildRecommendations(rows) {
    const recs = [];
    const total = rows.length || 1;
    const notAligned = rows.filter((a) => a.alignment === "Not Aligned").length;
    const partial = rows.filter((a) => a.alignment === "Partially Aligned").length;
    const seeking = rows.filter((a) => a.status === "Seeking Employment").length;
    const avgReadiness = WAVES.length
      ? (WAVES.reduce((s, w) => s + Number(w.readiness || 3), 0) / WAVES.length).toFixed(1)
      : "—";

    if ((notAligned + partial) / total >= 0.35) {
      recs.push({
        badge: "b-warn",
        title: "Strengthen Grade 10–11 Career Immersion & Bridge Electives",
        detail: `${notAligned + partial} of ${rows.length} tracked alumni are Partially or Not Aligned with their SHS track—add cross-track electives and alumni job shadowing.`
      });
    }
    if (seeking / total >= 0.15) {
      recs.push({
        badge: "b-danger",
        title: "Expand 1–2 Year Post-Exit Alumni Coaching",
        detail: `${seeking} alumni report seeking employment. Pair recent graduates with TESDA NC II assessment clinics and local LGU/PESO job referrals.`
      });
    }
    const gapText = WAVES.map((w) => (w.gaps || "").toLowerCase()).join(" ");
    if (/portfolio|coding|digital|cv|interview|english|nc\s*ii/.test(gapText)) {
      recs.push({
        badge: "b-teal",
        title: "Embed Practical Artifacts in Grade 12 Capstone",
        detail: "Wave notes highlight portfolio, certification, or interview gaps—require a resume/portfolio defense before graduation."
      });
    }
    if (!recs.length) {
      recs.push({
        badge: "b-ok",
        title: "Maintain Current Strand–Outcome Pipeline",
        detail: `Track alignment and engagement are strong (avg. wave readiness: ${avgReadiness}/5). Collect more 2-year and 5-year waves to validate retention.`
      });
    }

    $("research-recommendations").innerHTML = recs.map((r) => `
      <div style="padding:10px 12px; border:1px solid var(--border); border-radius:8px; background:#f8fafc; margin-bottom:8px;">
        <span class="badge ${r.badge}">${esc(r.title)}</span>
        <div style="font-size:0.82rem; color:#334155; margin-top:5px;">${esc(r.detail)}</div>
      </div>
    `).join("");
  }

  function renderResearch() {
    if (!$("cohort-matrix-tbody") || !Array.isArray(window.ALUMNI)) return;
    populateWaveAlumniSelect();

    const buckets = [
      "0–1 yr (Immediate Exit)",
      "1–2 yrs (Early Transition)",
      "3–5 yrs (Consolidation)",
      "5+ yrs (Established)"
    ];

    const earlyCount = ALUMNI.filter((a) => cohortBucket(a.batch) === "1–2 yrs (Early Transition)").length;
    const midCount = ALUMNI.filter((a) => cohortBucket(a.batch) === "3–5 yrs (Consolidation)").length;
    const avgReadiness = WAVES.length
      ? (WAVES.reduce((s, w) => s + Number(w.readiness || 3), 0) / WAVES.length).toFixed(2)
      : "0.00";

    $("research-kpi-row").innerHTML = `
      <div class="kpi"><div class="kpi-label">1–2 Yr Transition Cohort</div><div class="kpi-val">${earlyCount}</div><div class="kpi-sub">Early post-SHS retention</div></div>
      <div class="kpi teal"><div class="kpi-label">3–5 Yr Consolidation</div><div class="kpi-val">${midCount}</div><div class="kpi-sub">Career/degree stabilization</div></div>
      <div class="kpi ok"><div class="kpi-label">Logged Research Waves</div><div class="kpi-val">${WAVES.length}</div><div class="kpi-sub">Multi-year check-ins</div></div>
      <div class="kpi warn"><div class="kpi-label">Mean Readiness Score</div><div class="kpi-val">${avgReadiness}</div><div class="kpi-sub">Scale: 1.00 – 5.00</div></div>
    `;

    $("cohort-matrix-tbody").innerHTML = buckets.map((b) => {
      const group = ALUMNI.filter((a) => cohortBucket(a.batch) === b);
      const n = group.length;
      if (!n) {
        return `<tr><td><strong>${esc(b)}</strong></td><td class="num">0</td><td class="num">—</td><td class="num">—</td><td class="num">—</td><td>—</td></tr>`;
      }
      const engaged = group.filter((a) => !["Seeking Employment", "Graduating / Pending Tracer Update"].includes(a.status)).length;
      const aligned = group.filter((a) => a.alignment === "Aligned").length;
      const groupWaves = WAVES.filter((w) => group.some((a) => a.id === w.alumniId));
      const meanR = groupWaves.length
        ? (groupWaves.reduce((s, w) => s + Number(w.readiness || 3), 0) / groupWaves.length).toFixed(1)
        : "—";
      const counts = new Map();
      group.forEach((a) => counts.set(a.status, (counts.get(a.status) || 0) + 1));
      const topPath = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || "—";

      return `<tr>
        <td><strong>${esc(b)}</strong></td>
        <td class="num">${n}</td>
        <td class="num">${((engaged / n) * 100).toFixed(1)}%</td>
        <td class="num">${((aligned / n) * 100).toFixed(1)}%</td>
        <td class="num">${meanR}</td>
        <td><span class="badge b-info">${esc(topPath)}</span></td>
      </tr>`;
    }).join("");

    buildRecommendations(ALUMNI);

    const wtb = $("waves-tbody");
    if (!WAVES.length) {
      wtb.innerHTML = `<tr><td colspan="8" class="empty-state">No longitudinal waves logged yet. Use the form above to record a 1-year, 2-year, or 3–5 year check-in.</td></tr>`;
      return;
    }
    wtb.innerHTML = WAVES.slice().reverse().map((w) => {
      const yrs = yearsOut(w.batch);
      return `<tr>
        <td><strong>${esc(w.name)}</strong></td>
        <td>${esc(w.batch)} ${yrs !== null ? `(${yrs}y)` : ""}</td>
        <td><span class="badge b-teal">${esc(w.wave)}</span></td>
        <td>${esc(w.outcome)}</td>
        <td>${esc(w.alignment)}</td>
        <td>${esc(w.timeToPath)}</td>
        <td class="num">${esc(w.readiness)}/5</td>
        <td>${esc(w.gaps || "—")}</td>
      </tr>`;
    }).join("");
  }

  $("wave-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = $("wv-alumni").value;
    const alum = ALUMNI.find((a) => a.id === id);
    if (!alum) return;

    const waveEntry = {
      id: "wv_" + Date.now(),
      alumniId: alum.id,
      name: alum.name,
      lrn: alum.lrn || "",
      batch: alum.batch,
      track: alum.track,
      wave: $("wv-wave").value,
      timeToPath: $("wv-timeto").value,
      readiness: Number($("wv-readiness").value || 3),
      outcome: $("wv-outcome").value,
      alignment: $("wv-align").value,
      gaps: $("wv-gaps").value.trim(),
      recordedAt: new Date().toISOString().slice(0, 10)
    };
    WAVES.push(waveEntry);
    saveWaves();

    // Sync latest wave snapshot back onto the alumni record + revision log
    alum.status = waveEntry.outcome;
    alum.alignment = waveEntry.alignment;
    alum.updatedAt = waveEntry.recordedAt;
    alum.history = [...(alum.history || []), {
      timestamp: new Date().toISOString(),
      action: `Research ${waveEntry.wave}`,
      snapshot: { status: waveEntry.outcome, alignment: waveEntry.alignment, readiness: waveEntry.readiness }
    }];
    saveAlumni();
    renderAll();
    renderResearch();
    $("wave-form").reset();
    toast("✓ Longitudinal wave saved & synced to graduate profile!");
  });

  $("btn-export-research-csv")?.addEventListener("click", () => {
    if (!WAVES.length) return toast("No longitudinal waves to export.");
    const ws = XLSX.utils.json_to_sheet(WAVES);
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "SCPHS_Tracer_Longitudinal_Waves.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast("✓ Exported longitudinal waves CSV.");
  });

  $("btn-refresh-research")?.addEventListener("click", renderResearch);
  document.querySelector('[data-tab="tab-research"]')?.addEventListener("click", renderResearch);
  renderResearch();
})();
</script>