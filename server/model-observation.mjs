const limit = 3000;
const count = (n) => Number.isSafeInteger(n) && n >= 0;

export function newObservation(requestedModel) {
  return { requestedModel, startedAt: Date.now(), rounds: [] };
}

// Only explicitly public summary fields are eligible. Never copy raw reasoning,
// reasoning_content, provider payloads, request headers or model inputs here.
function summaryText(value) {
  if (typeof value === 'string') return value;
  if (!Array.isArray(value)) return '';
  return value
    .filter((x) => x?.type === 'summary_text' && typeof x.text === 'string')
    .map((x) => x.text)
    .join('\n');
}
function usageOf(raw) {
  if (!raw || typeof raw !== 'object') return;
  const entries = {
    input: raw.prompt_tokens ?? raw.input_tokens,
    output: raw.completion_tokens ?? raw.output_tokens,
    total: raw.total_tokens,
    cached:
      raw.prompt_tokens_details?.cached_tokens ??
      raw.input_tokens_details?.cached_tokens,
    reasoning:
      raw.completion_tokens_details?.reasoning_tokens ??
      raw.output_tokens_details?.reasoning_tokens,
  };
  const clean = Object.fromEntries(
    Object.entries(entries).filter(([, n]) => count(n)),
  );
  if (Object.keys(clean).length) return clean;
}
export function observeRound(trace, notify = () => {}, phase = 'reply') {
  const round = { phase, startedAt: Date.now(), status: 'running' };
  trace.rounds.push(round);
  notify();
  const finish = (status) => {
    round.status = status;
    round.elapsedMs = Math.max(0, Date.now() - round.startedAt);
    round.finishedAt = Date.now();
    trace.finishedAt = Date.now();
    notify();
  };
  return {
    request(payload) {
      round.requestBytes=Buffer.byteLength(JSON.stringify(payload),'utf8');
      round.messageCount=payload.messages?.length || 0;
      round.toolCount=payload.tools?.length || 0;
    },
    attempt(stream) { (round.attempts ??= []).push({startedAt:Date.now(),delivery:stream?'stream':'batch'}); notify(); },
    headers(status) {round.headersAt=Date.now();round.httpStatus=status;notify();},
    read(body, streaming) {
      round.firstFrameAt ??= Date.now();
      const item = body.choices?.find((x) => x.index === 0 || x.index == null);
      const msg = streaming ? item?.delta : item?.message;
      round.delivery = streaming ? 'stream' : 'batch';
      if (typeof body.model === 'string')
        round.model = body.model.slice(0, 180);
      if (typeof item?.finish_reason === 'string')
        round.finishReason = item.finish_reason.slice(0, 60);
      const u = usageOf(body.usage);
      if (u) round.usage = { ...round.usage, ...u };
      const summary = summaryText(msg?.reasoning_summary);
      if (summary)
        round.summary = (
          (streaming ? round.summary || '' : '') + summary
        ).slice(0, limit);
      if (
        streaming &&
        !Object.hasOwn(round, 'firstTextAt') &&
        typeof msg?.content === 'string' &&
        msg.content.length
      )
        round.firstTextAt = Date.now();
      notify();
    },
    finish,
  };
}
