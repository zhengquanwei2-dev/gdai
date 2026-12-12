// Fixed skills and self-contained shortcuts have a known plan at enqueue time.
export function quickConversationPlan(input) {
  if (input.skillId === 'cover-site') return { steps: ['image', 'code'], prompt: input.content };
  if (input.mode !== 'auto' || input.skillId || input.pluginIds?.length || input.assetIds?.length || input.projectRequirements?.trim()) return null;
  const value = String(input.content || '').trim();
  const greeting = /^(?:你好|您好|嗨|哈喽|早上好|上午好|下午好|晚上好|早安|晚安|谢谢(?:你)?|感谢|再见|hello|hi|hey|thanks|thank you)[!！。,.，\s]*$/i;
  if (greeting.test(value)) return { steps: ['chat'], prompt: value, route: 'plain' };
  const spoken = value.match(/^(?:请)?用(?:语音|语言)(?:说|读)(?:一下|一句|一声)?\s*(你好|您好|早上好|上午好|下午好|晚上好|早安|晚安|谢谢|再见)[!！。\s]*$/);
  if (spoken) return { steps: ['speech'], prompt: spoken[1], route: 'literal-speech' };
  return null;
}

export function conversationResources(projectId, params, plan) {
  const steps = plan?.steps || (params.mode === 'auto' ? ['chat'] : [params.mode]);
  const resources = [];
  if (['chat','auto','code'].includes(params.mode)) resources.push('conversation:'+(params.conversationId || projectId));
  if (steps.includes('code')) resources.push('source:'+projectId);
  for (const step of steps) {
    if (step === 'comfy') resources.push('comfy:'+(params.providerSnapshot?.comfy?.baseUrl || 'legacy'));
    else {
      const role = step === 'code' ? 'coding' : step;
      const providerId = params.providerSnapshot?.[role]?.providerId;
      if (providerId) resources.push('provider:' + providerId);
    }
  }
  return [...new Set(resources)];
}
