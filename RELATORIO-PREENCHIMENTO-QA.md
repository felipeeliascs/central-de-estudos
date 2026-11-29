# Preenchimento da cópia de validação — 29/11/2026

## Escopo e resultado observado
Foi usada a conta administrativa já autenticada, pela interface publicada. Destino exclusivo: **[VALIDAÇÃO RESTRITA] Guaratinguetá — prompts e JSON**, identificador externo `qa-guaratingueta-prompts-20261128`. O concurso oficial compartilhado não foi alterado.

- **175 lotes** tiveram a mensagem “Lote aplicado. Materiais e vínculos atualizados sem alterar o progresso.” conferida no navegador.
- Cada lote continha uma entrada de Videoaulas, Teoria e resumos, Bibliografia, Legislação, Mapas mentais e Questões externas: **1.050 entradas de vínculo**, com reutilização explícita dos materiais existentes quando o título/ID correspondiam.
- **175 conteúdos** possuem anotações: 174 textos de apoio foram salvos em campos vazios e uma anotação anterior, em inclusão/direitos humanos, foi preservada. As primeiras 17 anotações foram novamente abertas e conferidas; cinco amostras de outras disciplinas corresponderam integralmente ao texto preparado.
- **Cinco novas questões** originais de IA foram cadastradas nos destinos Pronome, Porcentagem, Fórmulas/funções/macros, Avaliação e Gestão democrática. A repetição da prévia marcou as cinco como “Duplicata ignorada” e deixou a confirmação desabilitada.
- **Cinco novos flashcards** foram importados no programa de Conhecimentos Específicos. Seus cinco enunciados foram exibidos após a confirmação. Os dois baralhos QA anteriores foram arquivados de forma reversível; a opção “Exibir arquivados” mostrou ambos com “Restaurar”.
- As **52 questões anteriores e a tentativa de 50 questões foram preservadas**. O limite de cinco refere-se ao novo lote, e não a uma exclusão do banco anterior. O módulo atual não oferece arquivamento de questões pela interface.
- Nenhuma revisão, sessão ou etapa de progresso foi marcada como concluída apenas por receber materiais.

## Conteúdo e limites
Há uma videoaula selecionada por conteúdo, com **107 URLs distintas**, compartilhadas pelos vínculos quando a mesma aula atende a mais de um item. Subassuntos também podem exibir aulas herdadas do assunto superior. Metadados foram pesquisados; as 107 aulas não foram assistidas integralmente. A indicação de cobertura parcial/introdutória foi mantida. Isto não certifica cobertura integral do edital nem disponibilidade futura dos vídeos.

Resumos, mapas textuais e notas são sínteses introdutórias originais de IA, identificadas como tais. Não são transcrições das aulas ou reprodução das obras. As 75 referências exigidas já cadastradas foram mantidas. Leituras complementares não são apresentadas como exigências do edital. LDB/BNCC são referências educacionais gerais: não representam legislação específica para toda operação matemática ou recurso de software.

“Questões externas” contém links identificados como **buscas**, sem promessa de resultados ou gratuidade. Além desses links, somente cinco questões internas foram geradas nesta etapa.

Não houve criação de percentuais de incidência histórica: continua necessária uma amostra documental real de provas/questões. Os registros fictícios anteriores de QA não são evidência da frequência na VUNESP.

## Contratos e arquitetura
Os três arquivos `qa-populacao-*.json` de materiais são **manifestos de QA**, não novos contratos aceitos pelo aplicativo. Cada `groups[].materials` foi encapsulado no contrato existente `library_batch 1.0`, com destino escolhido no seletor da interface. As atividades também possuem um manifesto, e os IDs externos foram mapeados aos UUIDs reais mostrados no sistema antes da importação.

Foi mantido o acervo central e seus vínculos; não foi criado armazenamento paralelo, acesso direto a APIs de IA ou alteração de permissões. Nenhuma migração SQL é necessária. Os materiais gravados são privados da conta e estão vinculados à cópia restrita. Não exigem publicação no Pages para aparecer nessa conta.

## Verificações
- Parser real da Biblioteca aplicado aos 175 lotes nos testes automatizados; cobertura dos 175 IDs do edital, seis seções e um vídeo por lote.
- Parsers reais de questões e flashcards; limite de cinco e duplicação de questões.
- Navegador de produção: prévias, decisões de duplicidade e confirmação dos 175 lotes; salvamento de anotações; importação de atividades e arquivamento reversível dos baralhos QA.
- Amostras nas quatro disciplinas: as seis seções continham materiais. Em subassuntos, a herança de materiais do assunto superior também foi observada. A bibliografia original permaneceu visível.
- GitHub Actions: lint, testes, build e navegador/responsividade. Resultado final e link no corpo do PR.

## Limitações identificadas
O acervo grande torna a Biblioteca e a atualização após salvar mais lentas. Durante as importações foi usada uma busca sem resultados para evitar renderizar todos os seletores de vínculo simultaneamente. Também foram observados avisos de possíveis duplicidades por descrições genéricas idênticas em links distintos; as decisões foram explícitas e não houve unificação automática. Para próximos lotes, convém descrever o assunto e a finalidade em cada entrada.

A reimportação de baralhos pode criar outro baralho; esta etapa importou o novo lote uma única vez. A proteção de duplicatas das questões e as decisões explícitas da Biblioteca não devem ser atribuídas ao importador de baralhos. Não há garantia de ausência de todo erro futuro, nem de funcionamento de links externos além das verificações realizadas.
