// ============================================================
// schedule-presets.js — v2.1 (fixed duplicate-slot bug + template fallback)
// ============================================================

(function () {
  "use strict";

  function resolvePreset(presetName) {
    if (typeof window.ProgramTemplates?.getSlotPreset === "function") {
      const fromProg = window.ProgramTemplates.getSlotPreset(presetName);
      if (Array.isArray(fromProg) && fromProg.length) return fromProg;
    }
    const fromCfg = window.ScheduleConfigTemplates?.[presetName];
    return Array.isArray(fromCfg) ? fromCfg : null;
  }

  function normTime(t) {
    const raw = String(t || "").trim();
    const m = raw.match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return raw;
    return `${String(parseInt(m[1], 10)).padStart(2, "0")}:${m[2]}`;
  }

  function buildSlotKey(s) {
    return `${normTime(s?.start)}|${normTime(s?.end)}|${String(s?.type || "class").toLowerCase()}`;
  }

  /**
   * Ensure a preset exists. Matches by normalized start|end|type, not by ID.
   */
  async function ensurePreset(presetName, currentSlots, saveFn) {
    const preset = resolvePreset(presetName);
    if (!preset) return { added: 0, skipped: 0, error: "Unknown preset" };

    const baseList = Array.isArray(currentSlots) ? currentSlots : [];
    const existingKeys = new Set(baseList.map(buildSlotKey));

    const toAdd = preset
      .filter(s => !existingKeys.has(buildSlotKey(s)))
      .map((s, i) => ({
        ...s,
        id: s.id || `${String(presetName).toLowerCase()}-${Date.now()}-${i}`,
        start: normTime(s.start),
        end: normTime(s.end),
        orderIndex: Number(s.orderIndex ?? (baseList.length + i + 1)),
      }));

    if (!toAdd.length) {
      return { added: 0, skipped: preset.length };
    }

    const updated = [...baseList, ...toAdd].sort(
      (a, b) => (Number(a.orderIndex) || 0) - (Number(b.orderIndex) || 0)
    );

    if (typeof saveFn === "function") await saveFn(updated);

    return { added: toAdd.length, skipped: preset.length - toAdd.length };
  }

  function missingCount(presetName, currentSlots) {
    const preset = resolvePreset(presetName);
    if (!preset) return 0;
    const existingKeys = new Set((Array.isArray(currentSlots) ? currentSlots : []).map(buildSlotKey));
    return preset.filter(s => !existingKeys.has(buildSlotKey(s))).length;
  }

  window.SchedulePresets = { ensurePreset, missingCount };
})();