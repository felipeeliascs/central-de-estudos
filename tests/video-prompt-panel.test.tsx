import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PromptPanel } from "../src/PromptPanel";
import { videoBase } from "./video-fixture";
vi.mock("../src/repository",()=>({supabase:null}));
afterEach(()=>{cleanup();vi.restoreAllMocks();});
it("permite alternar cobertura completa sem quantidade fixa e copiar todos os IDs",async()=>{
 const user=userEvent.setup();
 const copy=vi.spyOn(navigator.clipboard,"writeText");
 render(<PromptPanel nodes={[]} user="teste" demo close={()=>{}} openImporter={()=>{}} />);
 await user.selectOptions(screen.getByLabelText("Modelo"),"videos");
 expect(screen.getByText(/Corrija o contexto antes de copiar/)).toBeTruthy();
 const field=screen.getByLabelText("JSON atual do concurso");
 await user.click(field); await user.paste(JSON.stringify(videoBase));
 await user.selectOptions(screen.getByLabelText("Cobertura das videoaulas"),"complete");
 expect(screen.queryByLabelText("Quantidade")).toBeNull();
 await user.click(screen.getByText("Prévia do prompt"));
 expect(screen.getByText(/31 IDs elegíveis/).textContent).not.toContain('"quantidade"');
 await user.click(screen.getByRole("button",{name:"Copiar prompt"}));
 await screen.findByText("Prompt copiado.");
 expect(copy).toHaveBeenCalledOnce();
 const text=copy.mock.calls[0][0];
 expect(text).toContain('"item": "gestao.10"');
 expect(text).toContain('"item": "sub.17"');
 expect(text).toContain('contest_id: "'+videoBase.id+'"');
 await user.selectOptions(screen.getByLabelText("Cobertura das videoaulas"),"fixed");
 expect(screen.getByLabelText("Quantidade")).toBeTruthy();
});

import {incidenceDoc} from "./incidence-fixture";
it("copia prompt de incidência sem quantidade fixa e oferece atalho do importador",async()=>{
 const user=userEvent.setup();const copy=vi.spyOn(navigator.clipboard,"writeText");const open=vi.fn();
 render(<PromptPanel nodes={[]} user="teste" demo close={()=>{}} openImporter={()=>{}} openIncidence={open}/>);
 await user.selectOptions(screen.getByLabelText("Modelo"),"incidencia-json");
 await user.selectOptions(screen.getByLabelText("Unidade para calcular incidência"),"questions");
 await user.click(screen.getByLabelText("JSON atual do concurso"));await user.paste(JSON.stringify(incidenceDoc));
 expect(screen.queryByLabelText("Quantidade")).toBeNull();
 await user.click(screen.getByRole("button",{name:"Copiar prompt"}));
 await screen.findByText("Prompt copiado.");
 expect(copy.mock.calls[0][0]).toContain('measure: "questions"');
 expect(copy.mock.calls[0][0]).not.toContain('"quantidade"');
 expect(copy.mock.calls[0][0]).toContain('"item": "sub.17"');
 await user.click(screen.getByRole("button",{name:"Abrir importador de incidência"}));
 expect(open).toHaveBeenCalledOnce();
});

it("encaminha legislação, resumos e mapas ao acervo centralizado", async () => {
 const user=userEvent.setup(); const openLibrary=vi.fn();
 render(<PromptPanel nodes={[]} user="teste" demo close={()=>{}} openImporter={()=>{}} openLibrary={openLibrary}/>);
 for(const model of ["legislacao","resumos","mapas"]) {
  await user.selectOptions(screen.getByLabelText("Modelo"),model);
  await user.click(screen.getByRole("button",{name:"Abrir importador da Biblioteca"}));
  expect(screen.queryByText(/A resposta é textual/)).toBeNull();
 }
 expect(openLibrary).toHaveBeenCalledTimes(3);
});
