import { describe, expect, it } from "vitest";
import gerais from "../examples/qa-populacao-gerais.json";
import informatica from "../examples/qa-populacao-informatica.json";
import especificos from "../examples/qa-populacao-especificos.json";
import edital from "../examples/guaratingueta-001-2026-coordenador-pedagogico.json";
import { parseLibraryBatch } from "../src/library-import";

const groups = [...gerais.groups, ...informatica.groups, ...especificos.groups];
describe("lotes QA de preenchimento do edital", () => {
  it("cobre todos os 175 assuntos e subassuntos sem IDs desconhecidos", () => {
    const expected = edital.items.filter(i => i.kind !== "discipline").map(i => i.id).sort();
    expect(groups.map(g => g.item_id).sort()).toEqual(expected);
    expect(new Set(groups.map(g => g.item_id)).size).toBe(175);
  });
  it.each(groups.map(g => [g.item_id, g] as const))("aceita o lote %s no importador real", (_, group) => {
    const entries = parseLibraryBatch(JSON.stringify({ schema_version: "1.0", type: "library_batch", materials: group.materials }));
    expect(entries).toHaveLength(6);
    expect(entries.filter(e => e.section === "Videoaulas")).toHaveLength(1);
    expect(new Set(entries.map(e => e.section)).size).toBe(6);
    expect(group.notes).toContain("gerado por IA");
  });
  it("reutiliza os mesmos IDs para uma mesma videoaula e declara os limites da pesquisa", () => {
    const ids = new Map<string, string>();
    for (const group of groups) {
      const video = group.materials.find(m => m.section === "Videoaulas")!;
      if (ids.has(video.url!)) expect(video.id).toBe(ids.get(video.url!));
      ids.set(video.url!, video.id);
      expect(video.body).toContain("não assistida integralmente");
      expect(group.coverage).toBeTruthy();
    }
    expect(ids.size).toBe(107);
  });
});

import activities from "../examples/qa-populacao-atividades.json";
import { importQuestions } from "../src/questions";
import { parseDeck } from "../src/flashcards";

describe("atividades limitadas do teste de preenchimento", () => {
  it("valida exatamente cinco questões e detecta a repetição do mesmo lote", () => {
    const ids = activities.questions.map((_, i) => "00000000-0000-4000-8000-" + String(i + 1).padStart(12, "0"));
    const questions = activities.questions.map(({ item_id, ...q }, i) => {
      expect(groups.some(g => g.item_id === item_id)).toBe(true);
      return { ...q, topic_id: ids[i] };
    });
    const raw = JSON.stringify({ schema_version: "1.0", type: "questions", questions });
    const first = importQuestions(raw, new Set(ids), []);
    expect(first).toHaveLength(5);
    expect(first.every(row => !row.duplicate && row.question.source === "ai_generated" && !row.question.reviewed)).toBe(true);
    expect(importQuestions(raw, new Set(ids), first.map(row => row.question)).every(row => row.duplicate)).toBe(true);
  });
  it("valida exatamente cinco cartões no parser real", () => {
    const deck = parseDeck(JSON.stringify(activities.flashcards.document));
    expect(deck.cards).toHaveLength(5);
    expect(groups.some(g => g.item_id === activities.flashcards.item_id)).toBe(true);
  });
});
