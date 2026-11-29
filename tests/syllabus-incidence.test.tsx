import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
const { read } = vi.hoisted(() => ({ read: vi.fn() }));
vi.mock("../src/productivity-data", () => ({ readHistoricalIncidence: read }));
import { SyllabusIncidence } from "../src/SyllabusIncidence";
import type { Node } from "../src/domain";
const nodes: Node[] = [{ id: "t", parent_id: null, kind: "topic", name: "Assunto fictício", board: "Banca", owner_id: "a", position: 0 }];
afterEach(cleanup);
const show = () => {
 const result=render(<SyllabusIncidence nodes={nodes} root="t" user="a" demo={false} />);
 fireEvent.click(screen.getByRole("button",{name:/Incidência Histórica/}));
 return result;
};
it("mostra ausência de evidência para assunto sem amostra", async () => {
  read.mockResolvedValue([]);
  show();
  await screen.findByText(/Sem dados de incidência/);
  expect(screen.queryByRole("link")).toBeNull();
});
it("exibe denominador, banca, período e fonte sem confundir com probabilidade", async () => {
  read.mockResolvedValue([{ topic_id: "t", board: "Banca fictícia", sample: 20, occurrences: 5, source_url: "https://example.org/provas", period_start: "2020-01-01", period_end: "2025-12-31", measure: "questions" }]);
  show();
  await screen.findByText(/25% das questões [(]5.20 questões[)]/);
  expect(screen.getByText(/25% das questões [(]5.20 questões[)]/).textContent).toContain("5/20 questões");
  expect(screen.getByText(/25% das questões [(]5.20 questões[)]/).textContent).toContain("2020-01-01 a 2025-12-31");
  expect(screen.getByRole("link", { name: "Fonte da amostra" }).getAttribute("href")).toBe("https://example.org/provas");
  expect(screen.getByText(/Não representa probabilidade/)).toBeTruthy();
});
it("diferencia falha de consulta de ausência de dados", async () => {
  read.mockRejectedValue(new Error("Indisponível"));
  show();
  await screen.findByRole("alert");
  expect(screen.queryByText(/Sem dados de incidência/)).toBeNull();
});

it("recolhe a incidência por padrão e permite exibir e esconder sem perder a evidência",async()=>{
 read.mockResolvedValue([{topic_id:"t",board:"Banca",sample:10,occurrences:3,source_url:"https://example.org/provas",period_start:"2020-01-01",period_end:"2025-12-31",measure:"exams"}]);
 render(<SyllabusIncidence nodes={nodes} root="t" user="a" demo={false}/>);
 const button=screen.getByRole("button",{name:/Incidência Histórica/});
 expect(button.getAttribute("aria-expanded")).toBe("false");
 expect(screen.queryByRole("link")).toBeNull();
 fireEvent.click(button);
 await screen.findByRole("link",{name:"Fonte da amostra"});
 expect(button.getAttribute("aria-expanded")).toBe("true");
 fireEvent.click(button);
 expect(button.getAttribute("aria-expanded")).toBe("false");
 expect(screen.queryByRole("link")).toBeNull();
 expect(document.getElementById(button.getAttribute("aria-controls")!)?.hidden).toBe(true);
 fireEvent.click(button);
 expect(screen.getByText(/30% das provas [(]3.10 provas[)]/)).toBeTruthy();
});

it("mostra percentual recolhido e distingue os dados simulados da validação",async()=>{
 read.mockResolvedValue([{topic_id:"t",board:"VUNESP",sample:2,occurrences:1,source_url:"https://github.com/felipeeliascs/central-de-estudos/blob/main/tests/fixtures/prompt-audit-corpus.json",period_start:"2026-11-27",period_end:"2026-11-28",measure:"exams"}]);
 render(<SyllabusIncidence nodes={nodes} root="t" user="a" demo={false}/>);
 const heading = await screen.findByRole("button",{name:"Incidência Histórica 50% Exibir"});
 expect(heading.textContent).toBe("Incidência Histórica50%Exibir");
 expect(heading.querySelector(".collapsible-description")).toBeNull();
 fireEvent.click(screen.getByRole("button",{name:/Incidência Histórica/}));
 expect(screen.getAllByText("50%",{exact:true})).toHaveLength(2);
 expect(screen.getByText(/simulação: maior incidência 50% das provas/)).toBeTruthy();
 expect(screen.getByText(/Simulação — frequência observada em provas/)).toBeTruthy();
});
