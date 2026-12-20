# Validação da migração Codex — 20/12/2026

## Resultado

A adaptação do bridge e da interface foi revisada, mas **o fluxo real de programação permanece bloqueado neste Windows**. Não há evidência suficiente para declarar a migração integralmente validada.

| Verificação | Resultado |
|---|---|
| Estado inicial do Git | Branch `wip/codex-migration-20261220`, commit `58082e1`, árvore limpa; referência do fork atualizada antes das alterações |
| Remote | Somente `https://github.com/thaisdsleite/squad-code-network.git`; main e original fora do escopo |
| Build da interface em Node | Passou; usa assets incorporados, sem instalação ou execução do build Python |
| Sintaxe JavaScript e whitespace | Verificados |
| Testes fake do bridge | 21/21 passaram. Incluem conta/token/origem, streaming, eventos, erros, cancelamento, histórico, SQLite, seleção LM Studio e edição bloqueada/recuperada; sem chamadas à API |
| HTTP do app | `http://127.0.0.1:4317/` retornou 200; banco/projetos de inspeção separados em pasta temporária |
| Navegador | Exemplo carregado; configurações Codex; opção LM Studio; rejeição de modelo vazio; ID com `/`; preview com flags OSS; configuração preservada após recarregar; retorno ao backend padrão |
| CLI real | `codex-cli 0.179.0`, autenticado; inferência e tradução de eventos observadas |
| Programação real | Falhou: ferramenta de edição bloqueada por sandbox/aprovação; arquivos esperados não foram criados |
| Handoff real com testes | Não validado, pois a etapa de programação não passou |
| LM Studio real | Sem resposta em `127.0.0.1:1234`; nenhum modelo foi instalado/iniciado nesta revisão |
| Suíte Python de interface | Não executada: Playwright não está instalado; foi substituída por verificações focadas no runtime atual, sem alegar aprovação da suíte completa |

## Bloqueio observado

Foi executada uma tarefa isolada: criar `sum.mjs`, criar testes com `node:test` e executar `node --test sum.test.mjs`. A CLI respondeu que a edição falhou com `approval request failed`. Os eventos registraram `failed_to_write_file` do backend `windows_sandbox` e `file change approval is not supported in exec mode`. Também houve aviso de que a execução não interativa rejeita solicitações de aprovação humana.

O primeiro fixture ficou em diretório temporário; um segundo usou a raiz ignorada `projects/` em E:, para representar a localização real das operações. A edição também falhou nessa localização. Não se estabeleceu a causa exata da falha de escrita. Não foram alterados ACLs, configuração global do Codex, política de aprovação, sandbox nem antivírus.

O bridge anterior tratava uma resposta final e saída zero como sucesso, mesmo após edições recusadas. Agora alterações de arquivo com status `failed` ou `declined` deixam a execução em erro; uma aplicação posterior bem-sucedida dos mesmos arquivos resolve a falha. Testes fake cobrem os dois casos. Isso não substitui a verificação dos critérios de aceitação: uma resposta sem alterações ainda pode não cumprir uma tarefa.

## Como retomar

1. Diagnosticar a configuração suportada da sandbox Windows e os pedidos de aprovação da CLI, sem bypass. Uma mudança que exija instalar software ou alterar proteção/permissões precisa de autorização específica.
2. Reexecutar `npm run test:real`. O teste exige arquivos reais, eventos de edição/terminal, testes executados independentemente e um segundo processo Codex read-only revisando os arquivos.
3. Validar na interface uma operação pequena: plano, aprovação, programação, handoff, revisão e aprovação humana. A inspeção de configurações desta revisão não valida esse fluxo completo.
4. Com o LM Studio disponível e um modelo já instalado, realizar a mesma prova usando `SQUAD_SMOKE_BACKEND=lmstudio` e `SQUAD_SMOKE_MODEL=<id>`. Não usar o antigo `LOCAL_OK` como prova de ferramentas.

Os eventos de diagnóstico reais ficam apenas nos fixtures locais; não são versionados. Não há credenciais, banco do usuário ou cache incluídos nesta documentação. O alerta Norton relatado anteriormente não teve sua causa estabelecida; esta revisão não desativou a proteção nem retomou o comando bloqueado.
