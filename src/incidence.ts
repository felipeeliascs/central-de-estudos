import { safeUrl } from "./domain";
import type { Incidence } from "./productivity-data";
export function incidenceSummary(value: Incidence): string | null {
  if (!["exams", "questions"].includes(value.measure ?? "") || !value.board.trim() ||
      !Number.isInteger(value.sample) || value.sample < 1 || !Number.isInteger(value.occurrences) ||
      value.occurrences < 0 || value.occurrences > value.sample ||
      !value.period_start || !value.period_end || value.period_end < value.period_start) return null;
  for (const day of [value.period_start, value.period_end]) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day + "T00:00:00Z")) ||
        new Date(day + "T00:00:00Z").toISOString().slice(0, 10) !== day) return null;
  }
  try { safeUrl(value.source_url); } catch { return null; }
  const unit = value.measure === "exams" ? "provas" : "questões";
  return formatPercent(100 * value.occurrences / value.sample) +
    " das " + unit + " (" + value.occurrences + "/" + value.sample + " " + unit + ") · " +
    value.board + " · " + value.period_start + " a " + value.period_end;
}

export function incidencePercentage(value: Incidence): number | null {
  return incidenceSummary(value) ? 100 * value.occurrences / value.sample : null;
}
export function simulatedIncidence(value: Incidence): boolean {
  return /\/tests\/fixtures\/prompt-audit-corpus\.json(?:[?#]|$)/.test(value.source_url);
}

function formatPercent(value: number): string {
  if (value > 0 && value < .1) return "<0,1%";
  if (value < 100 && value > 99.9) return ">99,9%";
  return value.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
}
export function incidencePercentLabel(value: Incidence): string | null {
  const percent = incidencePercentage(value);
  return percent === null ? null : formatPercent(percent);
}
