import { ChartNoAxesCombined } from "lucide-react";
import { CollapsibleSection } from "./CollapsibleSection";
import { useEffect, useState } from "react";
import { descendants, type Node } from "./domain";
import { readHistoricalIncidence, type Incidence } from "./productivity-data";
import { incidenceSummary, incidencePercentage, simulatedIncidence } from "./incidence";

export function SyllabusIncidence({ nodes, root, user, demo }: { nodes: Node[]; root: string; user: string; demo: boolean }) {
  const [rows, setRows] = useState<Incidence[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let active = true;
    setRows(null); setError(false);
    readHistoricalIncidence(user, demo).then(value => { if (active) setRows(value); })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [user, demo]);
  const ids = new Set([root, ...descendants(nodes, root).map(node => node.id)]);
  const topics = nodes.filter(n => (n.kind === "topic" || n.kind === "subtopic") &&
    ids.has(n.id));
  if (!topics.length) return null;
  const summaries = (["exams", "questions"] as const).flatMap(measure => {
    const matches = (rows ?? []).filter(r => ids.has(r.topic_id) && r.measure === measure && incidencePercentage(r) !== null);
    if (!matches.length) return [];
    const highest = matches.reduce((a,b) => incidencePercentage(a)! >= incidencePercentage(b)! ? a : b);
    return [(simulatedIncidence(highest) ? "simulação: " : "") +
      "maior incidência " + incidencePercentage(highest)!.toLocaleString("pt-BR", { maximumFractionDigits: 1 }) +
      "% das " + (measure === "exams" ? "provas" : "questões")];
  });
  return <CollapsibleSection title="Incidência histórica" description="Consulte a frequência documentada dos assuntos deste edital." meta={[`${topics.length} ${topics.length === 1 ? "assunto" : "assuntos"}`, ...summaries].join(" · ")} icon={<ChartNoAxesCombined size={21} />}>
    <p>Frequência observada na amostra documentada. Não representa probabilidade da próxima prova. A prioridade estimada do planejamento é separada.</p>
    {error ? <p role="alert">Não foi possível consultar incidência. Tente recarregar os dados.</p> : rows === null ?
      <p role="status">Consultando incidência…</p> : <ul className="incidence-cards">{topics.map(topic => {
        const evidence = rows.filter(r => r.topic_id === topic.id && incidenceSummary(r));
        return <li className="incidence-card" key={topic.id}><strong>{topic.name}</strong> · {evidence.length ? <ul>{evidence.map(r =>
          <li key={r.board}><div className="incidence-rate"><strong>{incidencePercentage(r)!.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%</strong><span>{simulatedIncidence(r) ? "Simulação — " : ""}frequência observada em {r.measure === "exams" ? "provas" : "questões"}</span></div>{incidenceSummary(r)} · <a href={r.source_url} target="_blank" rel="noreferrer">Fonte da amostra</a></li>)}</ul> : "Sem dados de incidência"}</li>;
      })}</ul>}
  </CollapsibleSection>;
}
