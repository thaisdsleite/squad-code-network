# Avaliação de modelos locais

## Compatibilidade verificada e limites

O Codex CLI instalado expõe `exec --oss --local-provider lmstudio`. O app permite selecionar essas flags explicitamente e requer um identificador de modelo já instalado, incluindo IDs com `/` e `:`. O health do bridge só verifica o executável; não consulta o servidor local.

A [documentação do LM Studio para Codex](https://lmstudio.ai/docs/integrations/codex) descreve o endpoint `/v1/responses` e recomenda contexto acima de aproximadamente 25 mil tokens. Essa recomendação não garante que um modelo específico use corretamente ferramentas. Veja também [tool use](https://lmstudio.ai/docs/developer/openai-compat/tools).

Relato inicial do projeto: Qwen3-14B Q4_K_M retornou `LOCAL_OK` com contexto 16384, sem ferramentas; a tentativa com 8192 não comportou o contexto. Esse relato não foi um teste de programação. Aumentar contexto também aumenta consumo de memória; não presuma que um GGUF que cabe na VRAM deixe espaço para qualquer cache de contexto.

## Candidatos a comparar, sem instalação nesta revisão

| Candidato | Papel na avaliação | Limite da indicação |
|---|---|---|
| Qwen3-14B Q4_K_M já disponível | Referência de conversa/escrita e primeiro teste de ferramentas | Exige validar o ciclo de ferramentas; resposta textual prévia não o comprova |
| IBM Granite 4 Micro | Candidato menor, citado no exemplo oficial de integração Codex do LM Studio | Sem benchmark neste PC; não foi baixado nem validado aqui |

Esta é uma lista curta de experiências possíveis, não uma recomendação de compra, download ou substituição. Priorize o modelo já instalado. Antes de escolher outro, confira licença, formato, tamanho, template de ferramentas, contexto e memória real. Não foi estabelecido um vencedor para RX 9060 XT 16 GB, 16 GB RAM e i5-10400F.

## Critérios reproduzíveis

1. Confirme o servidor local e o identificador exato em `/v1/models`; não altere a conta/provedor padrão global.
2. Use uma execução simultânea. Registre versão da CLI/LM Studio, modelo, quantização, contexto, offload e uso de memória.
3. Rode `npm run test:real` com `SQUAD_SMOKE_BACKEND=lmstudio` e `SQUAD_SMOKE_MODEL` configurados. O teste exige edição de arquivos, evento de terminal, execução independente dos testes Node e revisão read-only por outra sessão.
4. Só depois exercite planejamento, aprovação de plano, rota com vários agentes e revisão humana na interface. Meça latência, tokens por segundo, validade do JSON e aderência ao handoff.
5. Para escrita, compare uma explicação técnica e uma revisão de texto em português com a mesma instrução, avaliando fidelidade aos fatos, clareza, omissões e tempo. Não confunda qualidade de escrita com capacidade de agente.

Se houver falta de contexto, chamadas de ferramenta inválidas, timeout ou respostas que apenas descrevem ações, registre falha e preserve o diagnóstico. Não reduza a sandbox nem desative antivírus para fazer o benchmark passar. Peça autorização antes de instalar software ou baixar novos modelos.
