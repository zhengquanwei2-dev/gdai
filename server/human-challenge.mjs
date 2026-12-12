import {
  createHash,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from 'node:crypto';

const CHALLENGE_TTL_MS = 3 * 60 * 1000;
const MAX_ATTEMPTS = 5;
const MAX_CHALLENGES = 10_000;
const challenges = new Map();
let lastSweep = 0;

function digest(id, answer) {
  return createHash('sha256').update(`${id}:${answer}`).digest();
}

function sweep(nowMs) {
  if (nowMs - lastSweep < 30_000 && challenges.size < MAX_CHALLENGES) return;
  lastSweep = nowMs;
  for (const [id, challenge] of challenges) {
    if (challenge.expiresAt <= nowMs) challenges.delete(id);
  }
  while (challenges.size >= MAX_CHALLENGES) {
    challenges.delete(challenges.keys().next().value);
  }
}

export function issueHumanChallenge(purpose, clientKey, nowMs = Date.now()) {
  if (!['login', 'register', 'password-reset'].includes(purpose)) throw new TypeError('invalid challenge purpose');
  sweep(nowMs);

  const left = randomInt(2, 10);
  const right = randomInt(2, 10);
  const add = randomInt(0, 2) === 0;
  const first = add || left >= right ? left : right;
  const second = add || left >= right ? right : left;
  const operator = add ? '+' : '-';
  const expected = String(add ? first + second : first - second);
  const id = randomBytes(24).toString('base64url');
  const expiresAt = nowMs + CHALLENGE_TTL_MS;

  challenges.set(id, {
    purpose,
    clientKey: String(clientKey || ''),
    answerHash: digest(id, expected),
    attempts: 0,
    expiresAt,
  });

  return {
    id,
    purpose,
    question: `${first} ${operator} ${second} = ?`,
    expiresAt,
  };
}

export function verifyHumanChallenge({ id, answer, purpose, clientKey }, nowMs = Date.now()) {
  const token = typeof id === 'string' ? id : '';
  const challenge = challenges.get(token);
  if (!challenge) return false;
  if (
    challenge.expiresAt <= nowMs ||
    challenge.purpose !== purpose ||
    challenge.clientKey !== String(clientKey || '')
  ) {
    challenges.delete(token);
    return false;
  }

  const normalizedAnswer = String(answer ?? '').trim();
  if (!/^\d{1,2}$/.test(normalizedAnswer)) {
    challenge.attempts += 1;
    if (challenge.attempts >= MAX_ATTEMPTS) challenges.delete(token);
    return false;
  }

  const actual = digest(token, normalizedAnswer);
  if (!timingSafeEqual(actual, challenge.answerHash)) {
    challenge.attempts += 1;
    if (challenge.attempts >= MAX_ATTEMPTS) challenges.delete(token);
    return false;
  }

  challenges.delete(token);
  return true;
}
