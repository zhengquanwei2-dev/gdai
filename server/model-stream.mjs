// Decode UTF-8 across arbitrary network chunk boundaries. A final chunk may carry usage only.
export async function readModelStream(response, onPartial, onFrame) {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let pending = '',
    content = '',
    finished = false,
    end = false,
    event = [],
    skipLF = false;
  const calls = new Map();
  function line(str) {
    if (end) return;
    if (str.startsWith('data:')) {
      event.push(str.slice(5).trimStart());
      return;
    }
    if (str || !event.length) return;
    const data = event.join('\n');
    event = [];
    if (data === '[DONE]') {
      end = true;
      return;
    }
    const body = JSON.parse(data);
    if (body.error) throw Error('模型中断了当前回复。');
    onFrame?.(body, true);
    const item = body.choices?.find((x) => x.index === 0 || x.index == null);
    if (!item) return;
    const delta = item.delta || {};
    if (typeof delta.content === 'string') {
      content += delta.content;
      onPartial(content);
    }
    for (const tool of delta.tool_calls || []) {
      const index = tool.index ?? 0;
      const existing = calls.get(index) || {
        type: 'function',
        id: '',
        function: { name: '', arguments: '' },
      };
      if (tool.id) existing.id = tool.id;
      existing.function.name += tool.function?.name || '';
      existing.function.arguments += tool.function?.arguments || '';
      calls.set(index, existing);
    }
    if (item.finish_reason) finished = true;
  }
  function chunk(text) {
    // SSE permits CR, LF and CRLF, including a CRLF split across packets.
    // Consume the optional LF without treating it as a second blank line.
    let start = skipLF && text.startsWith('\n') ? 1 : 0;
    if (!text.length) return;
    skipLF = false;
    for (let index = start; index < text.length; index++) {
      const char = text[index];
      if (char !== '\r' && char !== '\n') continue;
      pending += text.slice(start, index);
      line(pending);
      pending = '';
      if (end) return;
      if (char === '\r') {
        if (text[index + 1] === '\n') index++;
        else if (index === text.length - 1) skipLF = true;
      }
      start = index + 1;
    }
    pending += text.slice(start);
  }
  try {
    while (!end) {
      const { done, value } = await reader.read();
      chunk(decoder.decode(value, { stream: !done }));
      if (done && !end) {
        line(pending);
        line('');
        break;
      }
    }
    if (!end && !finished) throw Error('模型连接中断，已保留收到的文字。');
    return {
      role: 'assistant',
      content,
      ...(calls.size
        ? {
            tool_calls: [...calls.entries()]
              .sort((a, b) => a[0] - b[0])
              .map((e) => e[1]),
          }
        : {}),
    };
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
