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
