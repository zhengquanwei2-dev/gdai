export async function completeAuthHumanChallenge(page) {
  const inputId = 'auth-human-challenge';
  await page.waitForFunction((id) => {
    const input = document.getElementById(id);
    const question = document.querySelector(`label[for="${id}"]`)?.textContent || '';
    return input && !input.disabled && /\d+\s*[+-]\s*\d+\s*=\s*\?/.test(question);
  }, inputId);

  const question = await page.locator(`label[for="${inputId}"]`).innerText();
  const match = question.match(/(\d+)\s*([+-])\s*(\d+)\s*=\s*\?/);
  if (!match) throw new Error(`无法识别人机验证题目：${question}`);
  const left = Number(match[1]);
  const right = Number(match[3]);
  const result = match[2] === '+' ? left + right : left - right;
  await page.locator(`#${inputId}`).fill(String(result));
}
