# Guia do SQUAD/CODE para Codex

## Operações e squads

Monte a squad com comandante, reconhecedores ADR/PRD e operadores. Cada agente tem identidade, especialidade, instruções, diretrizes, aparência e personalidade. O modelo e o esforço efetivos são globais em Configurações > Execução. Os antigos campos Claude importados não controlam o Codex.

Uma operação reúne briefing, visão, escopo, glossário, arquitetura, ADRs, sprints e features. Salve a operação antes de usar execução real: sua pasta em `projects/` é criada pelo bridge, com Git próprio. Os agentes trabalham nessa pasta, sem usar o Git do app. Links e junções na pasta da operação são recusados.

## Execução e handoffs

O comandante propõe um plano de rotas e instruções por feature; a interface valida os agentes e pede aprovação humana. Se o plano do modelo for inválido, a distribuição padrão aparece com aviso. Depois da aprovação, cada etapa envia as instruções, diretrizes, contexto e entregas anteriores por stdin para um novo `codex exec --json`.

As sessões não compartilham memória conversacional nativa. Elas compartilham os arquivos da operação e o contexto repassado pela interface. A squad não é registrada como subagentes nativos e não há chamadas automáticas à ferramenta Claude `Agent`. Perfis exportados em `docs/agents/` são documentação.

Etapas usam sandbox `workspace-write`; planos, conversas e co-escrita usam `read-only`. No Windows, o bridge exige o backend MXC com `-c windows.sandbox=mxc` em ambos os casos. Isso não altera a política de aprovação, não concede Full Access e não muda a configuração global. Exige CLI 0.162+ e Windows com suporte a MXC; não há fallback automático se o backend falhar. Uma sessão somente de leitura pode consultar arquivos e executar comandos permitidos. As garantias dependem da sandbox do Codex no sistema operacional, e não de listas de ferramentas do estúdio. Uma operação que exija aprovação externa pode falhar. O bridge não concede bypass.

No console, comandos, alterações de arquivos, chamadas MCP e buscas reconhecidas aparecem como eventos de ferramenta. O bridge espera o fechamento do processo: só considera sucesso com resposta final, `turn.completed` e saída zero. Erros, timeout, cancelamento e fluxos truncados não devem aprovar etapas. Terminada a rota, a feature vai para revisão humana; apenas a aprovação marca `done` e libera suas dependentes.

## Conversas e Agent Teams

Chats com agentes, co-escrita de features e Agent Teams enviam o contexto e as personalidades ao Codex em modo read-only. Agent Teams é uma reunião coordenada no navegador. Revise sugestões antes de aplicar alterações ao briefing ou às features. Conversar com um agente não equivale a executar uma etapa de programação.

## Configurações

Em Execução, selecione Codex ou simulação. Configure executável, servidor do modelo, modelo, esforço, timeout (10 a 7200 segundos) e simultaneidade (1 a 8). O padrão do código é herdar modelo e esforço da CLI; Medium e Low são opções globais, sem limitar quota. Recursos ou níveis de esforço podem variar por modelo.

O backend padrão herda o provedor configurado na CLI. O backend LM Studio acrescenta flags OSS explícitas e exige identificador de modelo já instalado. Não há instalação automática no app. **Testar conexão** verifica apenas `codex --version`, sem testar login ou inferência. Veja [modelos locais](LOCAL-MODELS.md).

## Exportação

Exportar uma operação gera `AGENTS.md`, perfis em `docs/agents/`, documentos em `docs/project/`, arquitetura/ADRs, padrões compilados das diretrizes e specs/critério/tarefas das features. Revise o pacote antes de extrair sobre outro repositório. A exportação não instala plugins nem subagentes e não modifica a configuração global do Codex.

## Persistência e backup

O bridge guarda workspace, versões, salas, conversas e histórico em `data/squad.db`. Na primeira abertura, escolha criar do zero, carregar o exemplo, importar backup ou recuperar a cópia do navegador quando disponível. O banco não é criado antes da escolha.

O navegador mantém uma cópia de trabalho. Se o bridge cair, o rodapé indica dados salvos somente no navegador. Há controle de revisão para conflitos entre abas e versões salvas antes de operações que substituem o workspace. Faça exportações JSON periódicas. Backups antigos em JSON são migrados pelo bridge para SQLite e preservados em `data/legacy-json/`.

Abrir `index.html` diretamente usa a simulação e o armazenamento do navegador; não equivale à persistência SQLite. Não há sincronização entre computadores. Excluir uma operação no app não apaga os arquivos em `projects/`.

## Interface e desenvolvimento

Use a navegação para Painel, Projetos, Rede e Handoffs. A cidade usa WebGL com fallback 2D. O escritório e os marcadores representam agentes da squad. A ajuda da interface lista os atalhos disponíveis. O estúdio permite editar identidade, instruções e diretrizes; o Squad Studio monta a cadeia de comando.

Edite `src/` e regenere `index.html` com `npm run build:ui`, ou use `npm run dev`. O build em Node usa os avatares já incorporados. O build Python é opcional para regenerar a galeria a partir dos assets e requer Pillow para essa etapa.

`npm test` usa `tests/fake-codex.mjs`. `npm run test:real` verifica programação e um handoff entre duas sessões reais em diretório temporário. Isso não comprova sozinho todos os fluxos visuais. Consulte [as evidências e limitações](VALIDATION.md) antes de interpretar resultados de testes antigos.
