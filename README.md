# SQUAD/CODE para Codex CLI

Fork de [Squad Code Network](https://github.com/felipeAguiarCode/squad-code-network), adaptado para executar agentes com **Codex CLI**. O navegador coordena planejamento, etapas, handoffs e revisão humana; o bridge Node executa `codex exec --json` na pasta de cada operação e guarda o workspace em SQLite.

O único provedor real deste fork é Codex. Backups antigos são aceitos: o modo Claude migra para Codex; seus antigos campos de modelo, ferramentas e permissões são preservados como dados inertes, sem serem enviados à CLI.

## Executar

Requer Git, Node.js 22+, Codex CLI instalado e autenticado e um navegador moderno. No Windows, este fork exige Codex CLI 0.162+ e suporte a MXC; foi validado com CLI 0.179.0. O bridge passa `-c windows.sandbox=mxc` e falha se esse backend não estiver disponível, sem fallback automático. A dependência `better-sqlite3` está fixada em `12.6.2`. Não há instalação automática de modelos ou runtimes pelo app.

```sh
git clone https://github.com/thaisdsleite/squad-code-network.git
cd squad-code-network
npm install
codex --version
codex login
npm start
```

Abra [http://127.0.0.1:4317](http://127.0.0.1:4317). Na primeira abertura, escolha criar um workspace, carregar o exemplo ou importar um backup. O botão **Testar conexão** confirma apenas que o executável responde a `--version`; não valida autenticação, modelo, programação nem ferramentas.

Para contribuir com este fork, envie mudanças ao remote `https://github.com/thaisdsleite/squad-code-network.git`; confira remote, branch e diff antes de publicar.

## Configuração e fluxo

Em **Configurações > Execução**, escolha Codex ou demo, executável, servidor do modelo, modelo global, esforço global, timeout e simultaneidade. Modelo vazio herda o CLI no backend padrão. Esforço vazio herda o CLI; Low/Medium/High/XHigh dependem do modelo e da versão. Esforço não limita quota. Não há orçamento em USD nem lista de ferramentas por agente.

1. Salve uma operação e complete o briefing, os documentos e as features.
2. Distribua o trabalho: o comandante propõe rotas; revise e aplique o plano.
3. Execute a feature ou um agente individual. Cada etapa é um novo processo Codex, com instruções, diretrizes, tarefa e handoff anterior por stdin UTF-8.
4. A última etapa leva a feature para revisão. Somente a aprovação humana conclui a feature e libera dependentes.

Etapas de programação usam `workspace-write`; conversas, co-escrita, Agent Teams e planejamento usam `read-only`. Agent Teams é uma reunião orquestrada pela interface, não um conjunto de subagentes nativos do Codex. O app não instala a squad na CLI. A exportação gera `AGENTS.md`, documentos e perfis em `docs/agents/` para consulta.

Cada operação trabalha em `projects/<pasta>/`, com repositório Git próprio. A sandbox é aplicada pelo Codex e pelo sistema operacional; `read-only` permite leituras e comandos autorizados, e não promete restringir leituras à pasta da operação. Uma ação que exija aprovação pode falhar no modo não interativo. O bridge não concede bypass ou diretórios adicionais. Configurações globais da CLI continuam relevantes.

## LM Studio local (experimental)

Com o LM Studio já instalado, seu servidor ativo e um modelo já disponível, selecione **LM Studio local** e informe o identificador exato do modelo. O bridge acrescenta `--oss --local-provider lmstudio --model <id>`. Identificadores com `/` e `:` são aceitos. O campo de modelo é obrigatório nesse modo para evitar a escolha automática de outro modelo. O app não inicia o LM Studio.

A [integração oficial do LM Studio](https://lmstudio.ai/docs/integrations/codex) usa `/v1/responses` e recomenda mais de aproximadamente 25 mil tokens de contexto. A compatibilidade depende do modelo, template, contexto e suporte a ferramentas. Uma resposta de texto como `LOCAL_OK` não comprova edição de arquivos nem execução de comandos. O teste anterior com Qwen3-14B em contexto 16384 foi somente textual; 8192 não comportou o contexto. Não há garantia de desempenho no hardware informado nem de que 16 GB de VRAM acomodem todos os cenários.

Use uma execução simultânea ao experimentar modelos locais e comece com uma tarefa pequena. Veja [o plano de avaliação local](docs/LOCAL-MODELS.md) e [o registro de validação](docs/VALIDATION.md).

## Dados e segurança

- `data/squad.db`: workspace, versões salvas, conversas e histórico. Faça backup com o app parado ou pela exportação do workspace. `SQUAD_DATA_DIR` muda a pasta.
- `projects/`: arquivos produzidos pelos agentes; `SQUAD_PROJECTS_DIR` muda a raiz. Excluir a operação na interface não apaga esses arquivos.
- `SQUAD_CODEX_BIN`: executável padrão; `SQUAD_PORT` ou `npm start -- --port 4318`: outra porta.
- O bridge escuta em `127.0.0.1`, valida Host/Origin e exige token por início nas APIs. Não o exponha à rede.
- Prompts seguem por stdin. Histórico e logs podem conter código e dados fornecidos ao modelo. Revise antes de compartilhar.
- No backend padrão, custos ou limites dependem da conta e configuração do Codex. O app mostra uso quando disponível; custo desconhecido permanece desconhecido.
- `data/`, `projects/`, `.codex/`, `.env*`, dependências e capturas locais ficam fora do Git. Confira também arquivos já rastreados antes de publicar.

## Desenvolvimento e verificação

`index.html` é gerado: edite `src/`.

| Comando | Finalidade |
|---|---|
| `npm start` | Bridge com a interface já gerada |
| `npm run dev` | Build e bridge persistente com rebuild automático |
| `npm run build:ui` | Gera a interface em Node, sem Python nem downloads |
| `npm run build` | Build legado em Python; regenera avatares se Pillow estiver disponível |
| `npm test` | Integração do bridge com Codex falso, sem chamadas ao modelo |
| `npm run test:real` | Teste opt-in com a conta real: programação, ferramentas e handoff read-only; consome uso |
| `node --check src/app.js` | Sintaxe da interface |

O teste real cria um bridge e pastas temporárias separados dos seus dados. Exige o CLI instalado e autenticado. Para LM Studio, defina `SQUAD_SMOKE_BACKEND=lmstudio` e `SQUAD_SMOKE_MODEL=<identificador já instalado>`. Os arquivos temporários permanecem disponíveis para inspeção. Os testes de interface Python são opcionais e exigem Playwright e Chromium previamente instalados; não fazem parte de `npm test`.

## Problemas comuns

| Sintoma | Verificação |
|---|---|
| CLI não encontrado | Execute `codex --version` no mesmo contexto do bridge; informe `codex.exe` ou `codex.cmd` nas configurações |
| Erro de autenticação | Verifique o login da CLI e faça novamente a autenticação no terminal |
| Token inválido | Recarregue a página depois de reiniciar o bridge |
| Porta ocupada | Use outra porta; não encerre processos desconhecidos |
| Permissão negada | Confira a sandbox e a política da CLI; o app não aprova ações automaticamente. No Windows, confira se o comando usa `-c windows.sandbox=mxc`; o backend legado herdado falhou nesta máquina |
| Modelo local falha | Confira servidor, identificador, contexto e suporte a ferramentas; não confunda health da CLI com health do modelo |
| Erro ao carregar SQLite | Confira versão do Node e compatibilidade do módulo nativo antes de reinstalar dependências |
| Alerta do antivírus | Pare e preserve o diagnóstico; não desative proteção nem repita comandos bloqueados |

Mais detalhes em [GUIA.md](docs/GUIA.md) e [VALIDATION.md](docs/VALIDATION.md).
