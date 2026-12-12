export function redactSecrets(value, secrets = [], limit = 700) {
  let result = String(value || '请求失败');
  for (const key of secrets.filter(Boolean).sort((a, b) => b.length - a.length)) result = result.split(key).join('[已隐藏]');
  return result.replace(/(?:Bearer\s+)[^\s"<>]+/gi, 'Bearer [已隐藏]').replace(/sk-[\w-]+/g, '[已隐藏]').slice(0, limit);
}
