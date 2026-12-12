import test from 'node:test';
import assert from 'node:assert/strict';
import { issueHumanChallenge, verifyHumanChallenge } from '../server/human-challenge.mjs';

function answer(question) {
  const match = question.match(/^(\d+) ([+-]) (\d+) = \?$/);
  assert.ok(match);
  const left = Number(match[1]);
  const right = Number(match[3]);
  return String(match[2] === '+' ? left + right : left - right);
}

test('expired human challenges are rejected and removed', () => {
  const issuedAt = 1_000_000;
  const challenge = issueHumanChallenge('login', '192.0.2.10', issuedAt);
  const proof = {
    id: challenge.id,
    answer: answer(challenge.question),
    purpose: 'login',
    clientKey: '192.0.2.10',
  };

  assert.equal(verifyHumanChallenge(proof, issuedAt + 180_000), false);
  assert.equal(verifyHumanChallenge(proof, issuedAt + 180_001), false);
});

test('five incorrect answers invalidate a human challenge', () => {
  const challenge = issueHumanChallenge('register', '192.0.2.11', 2_000_000);
  const proof = {
    id: challenge.id,
    answer: '00',
    purpose: 'register',
    clientKey: '192.0.2.11',
  };

  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.equal(verifyHumanChallenge(proof, 2_000_001 + attempt), false);
  }
  assert.equal(verifyHumanChallenge({ ...proof, answer: answer(challenge.question) }, 2_000_010), false);
});
