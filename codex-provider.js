'use strict';

// Codex has no --append-system-prompt-file. Keep both sections off the command line.
function codexInvocation(opts, system, prompt) {
  const args = ['exec', '--json', '--sandbox', opts.sandbox, '--cd', opts.cwd];
  if (opts.windowsSandbox === 'mxc') args.push('-c', 'windows.sandbox=mxc');
  if (opts.backend === 'lmstudio') args.push('--oss', '--local-provider', 'lmstudio');
  if (opts.model) args.push('--model', opts.model);
  if (opts.effort) args.push('-c', `model_reasoning_effort="${opts.effort}"`);
  args.push('-');
  const input = system.trim() ? `# Instruções do agente\n${system}\n\n# Solicitação\n${prompt}` : prompt;
  return { args, input };
}

// Translate only known JSONL events. In particular, never pass through a foreign
// "result" or "exit" that could end the browser's stream early.
function codexStream(opts, emit) {
  const started = Date.now(), tools = new Set(), failedChanges = new Set();
  let session = null, last = '', failure = '', completed = false, usage;
  const message = (type, block) => emit({ type, message: { content: [block] } });
  function itemEvent(type, item) {
    if (!item) return;
    const done = type === 'item.completed';
    if (item.type === 'agent_message' && done && typeof item.text === 'string' && item.text.trim()) {
      last = item.text;
      message('assistant', { type: 'text', text: last });
      return;
    }
    let name, input, output;
    switch (item.type) {
      case 'command_execution':
        name = 'Bash'; input = { command: item.command }; output = item.aggregated_output;
        break;
      case 'file_change':
        if (done) for (const change of item.changes || []) {
          if (['failed', 'declined'].includes(item.status)) failedChanges.add(change.path);
          else if (item.status === 'completed') failedChanges.delete(change.path);
        }
        name = 'Edit'; input = { file_path: item.changes?.[0]?.path, changes: item.changes };
        output = JSON.stringify(item.changes || []);
        break;
      case 'mcp_tool_call':
        name = `mcp__${item.server}__${item.tool}`; input = item.arguments;
        output = item.error?.message || JSON.stringify(item.result);
        break;
      case 'todo_list':
        name = 'TodoWrite'; input = { todos: item.items }; output = JSON.stringify(item.items || []);
        break;
      case 'error':
        if (item.severity === 'warning') return;
        failure = String(item.message || 'Falha no Codex.');
        return;
      case 'web_search':
        name = 'WebSearch'; input = { query: item.query }; output = item.query;
        break;
      default: return;
    }
    const id = item.id;
    if (!tools.has(id)) {
      tools.add(id);
      message('assistant', { type: 'tool_use', id, name, input });
    }
    if (done) {
      const failed = ['failed', 'declined'].includes(item.status) || !!item.exit_code || !!item.error;
      message('user', { type: 'tool_result', tool_use_id: id, is_error: failed, content: output || item.status || '' });
    }
  }
  function accept(event) {
    switch (event?.type) {
      case 'thread.started':
        session = event.thread_id;
        emit({ type: 'system', subtype: 'init', session_id: session, cwd: opts.cwd, model: opts.model || 'padrão do Codex', permissionMode: opts.sandbox });
        break;
      case 'item.started':
      case 'item.completed':
        itemEvent(event.type, event.item);
        break;
      case 'turn.completed':
        completed = true;
        usage = event.usage;
        break;
      case 'turn.failed':
      case 'error':
        failure = String(event.error?.message || event.message || event.error || 'Falha no Codex.');
        break;
    }
  }
  // Wait for close: a truncated stream or a nonzero exit must never approve a step.
  function finish(code, stderr, inputError) {
    if (inputError && completed) failure ||= inputError;
    if (failedChanges.size) failure ||= 'Codex não conseguiu aplicar alterações de arquivo. Confira as permissões e os eventos de ferramenta.';
    if (code !== 0 || !completed || !last) {
      failure ||= stderr.trim().slice(-1500) || inputError || (code !== 0 ? `Codex saiu com código ${code}.` :
        !completed ? 'Fluxo do Codex interrompido antes de turn.completed.' : 'Codex terminou sem resposta.');
    }
    return {
      type: 'result', subtype: failure ? 'error_during_execution' : 'success',
      is_error: !!failure, result: failure || last, session_id: session, usage,
      duration_ms: Date.now() - started, num_turns: 1, total_cost_usd: null,
    };
  }
  return { accept, finish };
}

module.exports = { codexInvocation, codexStream };
