# Auditoria dos prompts e JSON — 28/11/2026

## Escopo e ambiente

Branch `codex/auditoria-prompts-json`, PR #8. Base: main `bc249a3dc46f4c894eb619c97331deb9331bdbea`. Os 15 modelos publicados foram capturados pela interface administrativa. As respostas usadas nos testes foram produzidas nesta auditoria seguindo esses modelos; não houve execução automatizada de outro serviço de IA nem integração por API. Isso não equivale a comprovar respostas futuras de todos os modelos externos.

Foi criado o concurso **[VALIDAÇÃO RESTRITA] Guaratinguetá — prompts e JSON**, ID externo `qa-guaratingueta-prompts-20261128`, separado do concurso real disponível aos usuários. A interface confirmou a condição Restrito. Trata-se de uma cópia lógica no Supabase de produção, acessada pela sessão administrativa autorizada pelo usuário, e **não de um projeto de homologação separado**. Os testes automatizados usam dados e banco descartáveis no runner. Nenhuma chave privada foi incluída no código.

## Matriz dos 15 modelos

| Modelo | Exercício realizado e resultado observado |
| --- | --- |
| Edital | Cadastro da cópia restrita com 4 disciplinas, 30 assuntos, 145 subassuntos e 75 referências, preservando o concurso real. |
| Retificação | JSON que omitia uma videoaula adicionada foi bloqueado. Retificação exclusivamente fictícia, versão 2, preservando recursos anteriores, foi gravada na cópia QA. Não existe retificação oficial analisada nesta auditoria. |
| Videoaulas | Uma aula com URL existente foi cadastrada no assunto ce-03. Reimportação: 0 novas, 1 duplicata, 0 erros. Referência inexistente bloqueou o lote. |
| Legislação | Resposta adaptada ao library_batch, material privado gravado e vinculado ao assunto ce-01. |
| Resumos | Resumo didático de QA gravado no acervo centralizado e vinculado ao mesmo assunto. |
| Mapas | Mapa textual de QA gravado no acervo; não foi gerada imagem ou formato não suportado. |
| Biblioteca JSON | Material complementar privado gravado; os quatro materiais do lote elevaram a contagem de 252 para 256. A repetição mostrou quatro possíveis duplicidades e exigiu decisão explícita. Não foi confirmada substituição. |
| Cartões | Baralho de 2 cartões salvo no assunto ce-01, usando o UUID do contexto. |
| Erros em cartões | Baralho de 1 cartão salvo a partir de erro explicitamente fictício, sem atribuir erro pessoal inexistente ao estudante. |
| Questões | Lote de 2 questões identificado como conteúdo gerado por IA, ainda sem revisão pedagógica, cadastrado na cópia QA. |
| Simulados | 50 questões sintéticas importadas em lotes 30 + 20; distribuição 10 Português, 10 Matemática, 5 Informática, 25 Específicos. Tentativa respondida e finalizada: 39/50, 78%, nenhuma resposta em branco. |
| Desempenho | Saída textual, sem contrato de importação. Dados fictícios 7/10 permitem descrever 70% de acertos e 3 erros; não permitem inferir domínio, tendência ou probabilidade de aprovação. |
| Analisar provas anteriores | Saída textual. Sem corpus oficial fornecido, não é possível estabelecer incidência real da VUNESP. A resposta correta solicita provas, gabaritos, banca, período e critério de contagem; não inventa percentuais. |
| Incidência JSON | Ausência de período/amostra e ocorrências acima da amostra foram bloqueadas. JSON corrigido passou na validação local. **Prévia do servidor, gravação positiva e reimportação pelo navegador permanecem pendentes**, pois a tela deixou de responder às ações de entrada. |
| Trilhas | Ciclo de pré-requisitos foi bloqueado. Configuração com 175 conteúdos reais da cópia QA foi salva, com prioridades estimadas e sem frequência histórica inventada. |

A tentativa de simulado é um teste funcional com questões sintéticas paramétricas, alternativas propositalmente simples e fonte de IA não revisada. Seus 78% **não têm valor diagnóstico**. A atividade pode afetar indicadores agregados e ofensiva da conta administrativa utilizada. Nenhum desses registros foi apagado automaticamente. O concurso QA continua restrito.

Os cenários positivos de Biblioteca e simulados usaram predominantemente colagem. Uma tentativa de selecionar arquivo pelo navegador travou; portanto, não se declara cobertura integral de upload real/Storage. Os testes remotos existentes de leitura de arquivo e colagem continuam sendo executados.

## Vídeo e fontes

Foi verificada a existência da página de [LDB Art. 14: Gestão Democrática na Educação Pública](https://www.youtube.com/watch?v=uJtt9xdxN04), com título e duração exibidos. Não se declara revisão integral da aula, autorização do autor para reprodução, nem cobertura dos 175 assuntos. A aula foi vinculada somente à cópia QA.

A referência legislativa usada foi a [Lei 9.394/1996 na Câmara dos Deputados](https://www2.camara.leg.br/legin/fed/lei/1996/lei-9394-20-dezembro-1996-362578-normaatualizada-pl.html).

O arquivo `tests/fixtures/prompt-audit-corpus.json` contém duas provas **inteiramente fictícias**. Serve apenas para testar numerador/denominador no concurso QA. Não representa provas da VUNESP nem evidência para o concurso real.

## Problemas confirmados e correções

1. Legislação, resumo e mapa geravam texto sem caminho de importação correspondente. Os modelos agora produzem library_batch e oferecem o importador da Biblioteca. O armazenamento e os vínculos existentes são reutilizados.
2. O simulado não orientava de modo suficiente o particionamento e os UUIDs de disciplinas diferentes. O contexto agora inclui IDs de todos os conteúdos, valida a distribuição documentada e oferece lotes selecionáveis de até 30 questões, máximo de 100 por tentativa. A divisão do edital de 50 questões foi verificada em 30 + 20.
3. JSON.parse aceita propriedades repetidas, silenciosamente mantendo a última. O leitor compartilhado agora rejeita duplicatas, inclusive nomes escapados, e limita a profundidade a 100 níveis. Sintaxe, tamanho e campos continuam estritos; não há reparação silenciosa.
4. Flashcards descartavam propriedades desconhecidas. O contrato de importação agora as rejeita em raiz, baralho e cartão, mantendo a leitura de metadados de registros existentes fora do importador.
5. Os modelos foram revisados para exigir dados de origem, preservar recursos em retificações, não inventar erros pessoais, não confundir estimativa com frequência documentada e não emitir JSON concatenado ou fora do contrato.
6. Desempenho atualizava o painel a cada segundo sem cronômetro ativo e reconstruía o plano a cada renderização. O relógio agora usa 1 segundo somente enquanto ativo, 1 minuto quando ocioso, e o plano é memoizado. Há teste de início, pausa, retomada e limpeza do intervalo. **É uma redução de trabalho confirmada por inspeção; ainda não foi demonstrado que seja a causa única dos timeouts do navegador.**

Os modelos embutidos estão na revisão 2. Modelos personalizados salvos anteriormente pelo administrador não são substituídos automaticamente; devem ser revisados para seguir os novos contratos.

## Validação, migrações e pendências

Lint, testes completos, build e inspeção Chrome responsiva são executados pelo GitHub Actions do PR. O link da execução final e a contagem confirmada ficam no próprio PR, evitando registrar uma execução antiga como se fosse a última.

**Nenhuma migração nova de banco é necessária.** Nenhuma migração de produção, incorporação à main ou publicação foi executada nesta auditoria.

Antes de declarar a jornada integral concluída, faltam:
- validar a interface atualizada em ambiente integrado e confirmar a importação positiva/idempotência de incidência pela UI;
- repetir upload real quando a interação do navegador estiver responsiva;
- testar login de outra conta, isolamento HTTP/PostgREST e Storage em homologação separada;
- revisar pedagogicamente conteúdo gerado e produzir cobertura real de videoaulas, se desejado, com URLs verificadas por assunto;
- revisar a cópia QA e seus indicadores antes de decidir o que arquivar. Não remover registros de produção automaticamente.

A correção de prompts e a validação estrita reduzem erros conhecidos, mas não garantem a qualidade ou conformidade de todas as futuras respostas de IA. Dados históricos sem fonte suficiente continuam como “Sem dados de incidência”.


## Atualização posterior à publicação — produção restrita

O usuário confirmou a cópia [VALIDAÇÃO RESTRITA] como destino e esclareceu que a meta é validar os prompts, JSON e todos os fluxos de importação, não montar um curso completo.

- PR #8 incorporado e publicação manual #145 aprovada, com 182 testes.
- Incidência positiva confirmada no navegador: 2 registros alterados. Repetição: 0 alterações e 0 erros; duas duplicatas preservadas.
- Envio por arquivo real `.json` confirmado nesta etapa, inclusive leitura UTF-8/BOM e prévia com os mesmos 2 assuntos, 0 alterações e 0 erros. O arquivo contém somente o corpus fictício já descrito; nenhuma nova gravação foi necessária.
- Mapa textual reencontrado em Legislação → Mapas mentais; incidências localizadas em Legislação/Pontuação.
- Identificado problema de navegação: o assunto pai não mostrava seus subassuntos na área principal. A correção reutiliza os cartões existentes e acrescenta regressão de acesso ao mapa e vídeo.
- Cada evidência acima atualiza as pendências históricas anteriores deste relatório. Upload de JSON confirmado não equivale a homologar o Storage de PDFs/fotos nem o isolamento entre duas contas.

As duas incidências continuam fictícias e restritas ao QA. Não são uma estimativa histórica oficial da VUNESP.


## Cobertura reproduzível por modelo

`tests/prompt-results.test.ts` executa um caso para cada um dos 15 modelos publicados. São respostas sintéticas explicitamente identificadas, produzidas para verificar os contratos; não são uma garantia de como outro modelo externo responderá.

Os 13 modelos estruturados percorrem seu parser/prévia correspondente, versão UTF-8/BOM com CRLF e rejeição de chaves repetidas/JSON concatenado. Edital e retificação preservam os IDs e recursos de origem; vídeo verifica vínculo; os quatro modelos da Biblioteca validam seção e corpo com aspas/quebras; cartões e erros validam baralho; questões e simulado validam UUIDs e quantidades; incidência valida numerador, denominador e lacuna; trilha valida UUID e dependências. Os dois modelos textuais são verificados como tais e não são enviados indevidamente a um importador.

Na interface de produção foram novamente observados e copiados **todos os 15 modelos v2**, sem saídas vazias nem bloqueio de contexto. Nos quatro modelos que exigem o documento existente, foi usado um contexto semanticamente conferido contra a exportação atual: ID QA, versão 2, 179 itens e 77 recursos. O contexto foi reconstruído a partir do exemplo público do repositório e das duas adições identificadas na exportação; não se leu estado oculto da aplicação. Retificação, vídeos, incidência JSON e simulado produziram respectivamente 81.298, 100.474, 27.400 e 112.904 caracteres no contexto desse teste. O simulado preservou os UUIDs de todas as disciplinas e a orientação de lotes. A cópia dos prompts foi conferida após a confirmação assíncrona do aplicativo. As respostas de teste e os resultados dos importadores são evidências distintas; copiar um prompt não comprova por si só uma importação nem o comportamento de uma IA externa.

Os testes não demonstram perfeição de todo possível JSON futuro. Seu objetivo é tornar os erros conhecidos reproduzíveis e bloquear entradas ambíguas sem gravação silenciosa.
