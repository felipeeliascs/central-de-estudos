import {expect,it} from "vitest";
import {templates,buildPrompt,mockBatches,libraryPromptIds,type Context} from "../src/prompts";
import {parseContest} from "../src/contest-schema";
import {parseImportJson} from "../src/import-json";
import {parseLibraryBatch} from "../src/library-import";
import {parseDeck} from "../src/flashcards";
import {importQuestions} from "../src/questions";
import {previewVideoBatch} from "../src/video-batch";
import {previewIncidenceBatch} from "../src/incidence-import";
import {parseTrail} from "../src/trails";
import original from "../examples/guaratingueta-001-2026-coordenador-pedagogico.json";

// Synthetic responses exercise contracts; they are not official study content
// and do not claim to simulate every future response of an external model.
const doc=parseContest(JSON.stringify(original));
const uuid=(i:number)=>"00000000-0000-4000-8000-"+String(i).padStart(12,"0");
const eligible=doc.items.filter(i=>i.kind==="topic"||i.kind==="subtopic");
const itemMap=Object.fromEntries(eligible.map((i,index)=>[i.id,uuid(index+1)]));
function discipline(id:string):string {
 const node=doc.items.find(i=>i.id===id)!;
 return node.kind==="discipline"?node.id:discipline(node.parent!);
}
const questionTopics=eligible.map(i=>({topic_id:itemMap[i.id],name:i.name,discipline_id:discipline(i.id),discipline_name:doc.items.find(d=>d.id===discipline(i.id))!.name}));
const topic=eligible.find(i=>i.id==="ce-01")!;
const context:Context={contest:doc.name,board:doc.board!,role:doc.role!,discipline:"Conhecimentos Específicos",topic:topic.name,topicId:itemMap[topic.id],author:"Autoria fictícia QA",work:"Documento fictício fornecido",quantity:2,difficulty:"Média",existing:JSON.stringify(doc),performance:'{"origem":"QA fictício","questoes":10,"acertos":7,"erros":3}',trailContest:uuid(999),trailTopics:[{topic_id:itemMap[topic.id],name:topic.name,parent_id:null}],questionTopics};
const allowed=new Set(Object.values(itemMap));
const source="https://example.org/qa/corpus-ficticio";
const card=(title:string)=>({schema_version:"1.0",type:"flashcard_deck",deck:{title},cards:[{front:"Frente fictícia: aspas \"e acentuação\"?",back:"Verso fictício.\nSegunda linha."}]});
const q=(id:string,index:number)=>({topic_id:id,statement:"Questão fictícia "+index+": qual alternativa?",options:["Opção A","Opção B"],answer:0,explanation:"Explicação de QA, sem valor pedagógico.",source:"ai_generated",difficulty:"medium",reviewed:false});
function response(id:string):unknown {
 if(id==="edital") return doc;
 if(id==="retificacao") return {...doc,notice:{...doc.notice,version:doc.notice.version+1},resources:[...doc.resources,{id:"qa-retificacao-contrato",item:topic.id,kind:"material",title:"QA retificação fictícia",text:"Documento fictício de retificação fornecido para este teste."}]};
 if(id==="videos") return {schema_version:"1.0",type:"video_batch",contest_id:doc.id,resources:[{id:"qa-video-contrato",item:topic.id,kind:"video",title:"Vídeo fictício de contrato",url:"https://www.youtube.com/watch?v=abcdefghijk"}]};
 if(libraryPromptIds.includes(id)) return {schema_version:"1.0",type:"library_batch",materials:[{id:"qa-"+id,title:"QA "+id,section:id==="mapas"?"Mapas mentais":id==="legislacao"?"Legislação":"Teoria e resumos",kind:"text",body:"Conteúdo inteiramente fictício: \"aspas\".\n  Ramo de mapa ou resumo.\nNão usar como fonte real."}]};
 if(id==="cartoes"||id==="erros") return card("QA "+id);
 if(id==="questoes") return {schema_version:"1.0",type:"questions",questions:[q(itemMap[topic.id],1),q(itemMap[topic.id],2)]};
 if(id==="simulados") return {schema_version:"1.0",type:"questions",questions:mockBatches(context)[0].groups.flatMap(g=>Array.from({length:g.count},(_,index)=>q(questionTopics.find(t=>t.discipline_id===g.discipline_id)!.topic_id,1000+questionTopics.findIndex(t=>t.discipline_id===g.discipline_id)*100+index)))};
 if(id==="incidencia-json") return {schema_version:"1.0",type:"incidence_batch",contest_id:doc.id,board:doc.board,measure:"exams",period_start:"2026-01-01",period_end:"2026-11-28",sample:2,entries:[{item:topic.id,occurrences:1,source_url:source}],unavailable:[{item:eligible.find(i=>i.id!==topic.id)!.id,reason:"Corpus fictício sem evidência para este conteúdo."}]};
 if(id==="trilhas") return {schema_version:"1.0",type:"study_trail",contest_id:uuid(999),topics:[{topic_id:itemMap[topic.id],requires:[],minutes:30,estimated_priority:"medium"}]};
 if(id==="desempenho") return "QA fictício: 7/10 = 70% de acertos, 3 erros. Amostra insuficiente para tendência ou domínio.";
 if(id==="incidencia") return "Sem corpus oficial: solicitar provas, gabaritos, banca, período e unidade antes de calcular incidência.";
 throw new Error("Modelo sem resposta de teste: "+id);
}
function accept(id:string,raw:string) {
 if(id==="edital"||id==="retificacao") {
  const imported=parseContest(raw);
  expect(imported.items.map(i=>i.id)).toEqual(doc.items.map(i=>i.id));
  for(const resource of doc.resources) expect(imported.resources).toContainEqual(resource);
  return imported;
 }
 if(id==="videos") {const result=previewVideoBatch(raw,doc);expect(result.valid).toBe(true);return result;}
 if(libraryPromptIds.includes(id)) {const result=parseLibraryBatch(raw);expect(result).toHaveLength(1);return result;}
 if(id==="cartoes"||id==="erros") {const result=parseDeck(raw);expect(result.cards).toHaveLength(1);return result;}
 if(id==="questoes"||id==="simulados") {const result=importQuestions(raw,allowed,[]);expect(result).toHaveLength(id==="simulados"?30:2);return result;}
 if(id==="trilhas") {const result=parseTrail(raw,uuid(999),allowed);expect(result).toHaveLength(1);return result;}
 const result=previewIncidenceBatch(raw,{target:uuid(999),doc,itemMap,expected:[]});
 expect(result.valid).toBe(true);expect(result.changes).toBe(1);return result;
}
it.each(templates)("resposta do modelo $id passa no contrato correto e recusa transporte ambíguo",(template)=>{
 const prompt=buildPrompt(template,context);
 expect(prompt).toContain(doc.name);
 const output=response(template.id);
 if(typeof output==="string") {
  expect(template.target).toBe("none");
  expect(()=>JSON.parse(output)).toThrow();
  expect(output).not.toContain("probabilidade de aprovação:");
  return;
 }
 const raw=JSON.stringify(output,null,2);
 expect(parseImportJson(raw)).toEqual(output);
 accept(template.id,raw);
 accept(template.id,"\uFEFF"+raw.replaceAll("\n","\r\n"));
 expect(()=>parseImportJson('{"schema_version":"1.0","schema_version":"2.0",'+raw.trim().slice(1))).toThrow(/campo repetido/);
 expect(()=>parseImportJson(raw+raw)).toThrow(/sintaxe JSON/);
});
