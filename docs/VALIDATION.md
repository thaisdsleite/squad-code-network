# Validação da migração Codex — 20/12/2026

## Resultado

**O bloqueio de programação foi resolvido exigindo MXC no Windows.** O código integrado passou no teste real com o launcher `codex.cmd` normal, sem wrapper: criação/edição, comandos, dois testes Node e handoff para outra sessão read-only. A validação integral de outros cenários e dos modelos locais continua separada.

| Verificação | Resultado |
|---|---|
| Estado inicial do Git | Branch `wip/codex-migration-20261220`, commit `58082e1`, árvore limpa; referência do fork atualizada antes das alterações |
| Remote | Somente `https://github.com/thaisdsleite/squad-code-network.git`; main e original fora do escopo |
| Build da interface em Node | Passou; usa assets incorporados, sem instalação ou execução do build Python |
| Sintaxe JavaScript e whitespace | Verificados |
| Testes fake do bridge | 22/22 passaram. Incluem conta/token/origem, streaming, eventos, erros, cancelamento, histórico, SQLite, seleção LM Studio e edição bloqueada/recuperada; sem chamadas à API |
| HTTP do app | `http://127.0.0.1:4317/` retornou 200; banco/projetos de inspeção separados em pasta temporária |
| Navegador | Fluxo real completo: VANGUARD propôs FORGE → SENTINEL; aguardou aprovação; FORGE implementou, QA revisou; feature permaneceu em revisão até clique explícito; conclusão persistiu após recarregar. Sem erros capturados no console do navegador |
| CLI real | `codex-cli 0.179.0`, autenticado; inferência e tradução de eventos observadas |
| Programação real | Passou com MXC explícita e CLI 0.179.0: `sum.mjs`, `sum.test.mjs`, dois testes passaram; verificação independente também passou |
| Handoff real com testes | Passou: outra sessão `read-only` leu os arquivos, usou o terminal, retornou `CODE_REVIEW_OK` e não alterou os arquivos |
| LM Studio real | Sem resposta em `127.0.0.1:1234`; nenhum modelo foi instalado/iniciado nesta revisão |
| Suíte Python de interface | Não executada: Playwright não está instalado; foi substituída por verificações focadas no runtime atual, sem alegar aprovação da suíte completa |

## Diagnóstico e correção

Foi executada uma tarefa isolada: criar `sum.mjs`, criar testes com `node:test` e executar `node --test sum.test.mjs`. A CLI respondeu que a edição falhou com `approval request failed`. Os eventos registraram `failed_to_write_file` do backend `windows_sandbox` e `file change approval is not supported in exec mode`. Também houve aviso de que a execução não interativa rejeita solicitações de aprovação humana.

Antes da correção, o primeiro fixture ficou em diretório temporário; um segundo usou a raiz ignorada `projects/` em E:, para representar a localização real das operações. A edição também falhou nessa localização. O diagnóstico abaixo isolou o backend Windows como fator da falha; não atribuímos a causa ao Norton. Não foram alterados ACLs, configuração global do Codex, política de aprovação nem antivírus; os níveis `workspace-write`/`read-only` foram preservados.

O bridge anterior tratava uma resposta final e saída zero como sucesso, mesmo após edições recusadas. Agora alterações de arquivo com status `failed` ou `declined` deixam a execução em erro; uma aplicação posterior bem-sucedida dos mesmos arquivos resolve a falha. Testes fake cobrem os dois casos. Isso não substitui a verificação dos critérios de aceitação: uma resposta sem alterações ainda pode não cumprir uma tarefa.

## Prova controlada do backend Windows

A configuração global existente selecionava `windows.sandbox = "unelevated"`. A CLI iniciada pelo bridge também herdava a indicação interna de runtime desktop `CODEX_WINDOWS_REGISTERED_CORE`. O comando oficial `codex sandbox --permission-profile :workspace` reproduziu `registered Core process has no package identity` com os executáveis npm e desktop já instalados. Isso é evidência de incompatibilidade nesse caminho de execução, não de bloqueio do Norton.

Exigir `windows.sandbox=mxc` fez o mesmo teste de escrita passar, inclusive mantendo todas as variáveis herdadas. Portanto, a correção final **não remove variáveis de ambiente**, não altera confiança, revisão de aprovações, ACLs, regras globais ou proteção do antivírus. O backend MXC é exigido apenas nos subprocessos do bridge no Windows. `--sandbox workspace-write` e `--sandbox read-only` continuam explícitos. Sem MXC disponível, a execução falha, sem fallback automático.

O primeiro teste real usou um wrapper temporário para isolar a mudança; o teste de aceitação posterior usou o código integrado e o `codex.cmd` normal, com esforço Low explícito. Ambos criaram os dois arquivos, executaram os testes e concluíram o handoff read-only. O launcher npm também recebeu testes fake para preservar tanto `windows.sandbox=mxc` quanto o override de esforço, sem um sobrescrever o outro.

Fontes: [documentação oficial Windows/MXC](https://learn.chatgpt.com/docs/windows/windows-sandbox), [verificação de identidade no código da versão 0.179.0](https://github.com/openai/codex/blob/rust-v0.179.0/codex-rs/windows-sandbox-rs/src/app_package.rs). A documentação oficial permite testar MXC sem alterar a seleção salva e explica os requisitos do Windows. O erro de identidade e a comparação entre backends foram reproduzidos localmente; a causa interna mais profunda do helper legado não foi investigada além disso.

## Validação pela interface

Um workspace descartável foi criado em banco e pastas temporárias, separado dos dados do usuário. O pré-requisito de setup foi registrado como fixture concluído porque o Node já estava instalado; não foi contado como execução de agente. A única feature executável pedia a soma de dois números, sem rede ou dependências.

O comandante real retornou uma rota válida FORGE → SENTINEL. A interface aguardou o clique em Executar plano antes de iniciar os subprocessos. FORGE criou os dois arquivos e executou quatro testes (somas positiva/negativa e validação de tipos); SENTINEL leu a entrega e repetiu os testes. A feature terminou em `review`, sem aprovação automática. Os arquivos foram inspecionados e os quatro testes foram executados independentemente antes do clique explícito em Aprovar entrega. A feature ficou `done`, e a conclusão persistiu após recarregar. O teste também revelou e corrigiu um aviso de aprovação que ainda dizia “na demonstração” após uma entrega real.

## Limitações restantes

- LM Studio continuou indisponível; nenhuma inferência local com ferramentas foi validada nesta revisão.
- Compatibilidade foi observada nesta máquina; Windows sem suporte a MXC ou CLI antiga precisa de diagnóstico próprio. O bridge não instala componentes automaticamente.
- A suíte opcional Python permanece não executada; nenhuma dependência foi instalada.

Os eventos de diagnóstico reais ficam apenas nos fixtures locais; não são versionados. Não há credenciais, banco do usuário ou cache incluídos nesta documentação. O alerta Norton relatado anteriormente não teve sua causa estabelecida; esta revisão não desativou a proteção nem retomou o comando bloqueado.
