import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

export function testAdminPassword() { return randomUUID(); }

async function humanChallenge(origin, purpose) {
  const response = await fetch(origin + '/api/auth/challenge?purpose=' + purpose);
  assert.equal(response.status, 200, 'test challenge must be issued');
  const { id, question } = await response.json();
  const match = String(question).match(/^(\d+)\s*([+-])\s*(\d+)\s*=\s*\?$/);
  assert.ok(match, 'test challenge format must be arithmetic');
  const result = match[2] === '+' ? Number(match[1]) + Number(match[3]) : Number(match[1]) - Number(match[3]);
  return { challengeId: id, challengeAnswer: String(result) };
}

export async function loginTestAdmin(origin, password) {
  const human = await humanChallenge(origin, 'login');
  const response = await fetch(origin + '/api/auth/login', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ username: 'admin', password, humanChallenge: human }),
  });
  assert.equal(response.status, 200, 'test administrator must authenticate');
  const cookie = response.headers.get('set-cookie').split(';')[0];
  return (url, options = {}) => {
    const target = new URL(url, origin);
    assert.equal(target.origin, origin);
    const headers = new Headers(options.headers);
    headers.set('cookie', cookie);
    return fetch(target, { ...options, headers });
  };
}
