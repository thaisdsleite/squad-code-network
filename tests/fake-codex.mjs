// Deliberately wait for EOF. Report what arrived through stdin and argv separately.
const args = process.argv.slice(2);
if (args[0] === '--version') {
  console.log('codex-cli 1.2.3-fake');
} else {
  let input = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) input += chunk;
  const emit = event => process.stdout.write(JSON.stringify(event) + '\r\n');
  const item = (type, value) => emit({ type: 'item.completed', item: { type, ...value } });
  emit({ type: 'thread.started', thread_id: 'fake-thread' });
  emit({ type: 'turn.started' });
  if (input === 'SLEEP') await new Promise(resolve => setTimeout(resolve, 10000));
  if (input === 'WARNING') item('error', { severity: 'warning', message: 'Deprecated config key' });
  if (input === 'EDIT_BLOCKED') item('file_change', {id:'blocked',status:'failed',changes:[{path:'blocked.txt',kind:'add'}]});
  if (input === 'EDIT_RECOVERED') {
    item('file_change', {id:'retry1',status:'failed',changes:[{path:'retry.txt',kind:'add'}]});
    item('file_change', {id:'retry2',status:'completed',changes:[{path:'retry.txt',kind:'add'}]});
  }
  if (input === 'ITEM_ERROR') item('error', { severity: 'error', message: 'fatal item' });
  if (input === 'NO_SEVERITY') item('error', { message: 'unspecified item error' });
  item('agent_message', { id: 'intro', text: 'Vou verificar.' });
  if (input === 'FAIL') emit({ type: 'turn.failed', error: { message: 'fake failure' } });
  else if (input === 'ERROR') emit({ type: 'error', message: 'fake error' });
  else if (input !== 'CUT') {
    process.stdout.write('diagnostic line\n');
    emit({ type: 'exit', status: 'bogus' });
    emit({ type: 'item.started', item: { type: 'command_execution', id: '1', command: 'example' } });
    item('command_execution', { id: '1', command: 'example', exit_code: 1, aggregated_output: 'command failed' });
    item('file_change', { id: '2', changes: [{ path: 'demo.txt', kind: 'update' }] });
    item('mcp_tool_call', { id: '3', server: 'demo', tool: 'lookup', arguments: {}, result: {} });
    item('web_search', { id: '4', query: 'example' });
    const text = JSON.stringify({ args, input, cwd: process.cwd(), ceiling: process.env.GIT_CEILING_DIRECTORIES });
    item('agent_message', { id: '5', text });
    // Final event has no trailing newline.
    process.stdout.write(JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 20, output_tokens: 8 } }));
    if (input === 'NONZERO') { process.stderr.write('bad exit\n'); process.exitCode = 1; }
  }
}
