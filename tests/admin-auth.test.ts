import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createSessionToken,
  isValidSession,
  passwordMatches,
  readCookie,
  verifySessionToken,
  ADMIN_COOKIE,
} from '../src/lib/admin-auth';

const SECRET = 'test-secret';
const NOW = 1_000_000;

describe('session token', () => {
  it('round-trips a freshly minted token', () => {
    const token = createSessionToken(SECRET, NOW, 10_000);
    const payload = verifySessionToken(token, SECRET, NOW + 1);
    assert.ok(payload);
    assert.equal(payload!.exp, NOW + 10_000);
  });

  it('rejects an expired token', () => {
    const token = createSessionToken(SECRET, NOW, 1_000);
    assert.equal(isValidSession(token, SECRET, NOW + 2_000), false);
  });

  it('rejects a tampered payload', () => {
    const token = createSessionToken(SECRET, NOW, 10_000);
    const [, sig] = token.split('.');
    const forged = `${Buffer.from(JSON.stringify({ exp: NOW + 9_000_000 })).toString('base64url')}.${sig}`;
    assert.equal(isValidSession(forged, SECRET, NOW), false);
  });

  it('rejects a token signed with a different secret', () => {
    const token = createSessionToken('other-secret', NOW, 10_000);
    assert.equal(isValidSession(token, SECRET, NOW), false);
  });

  it('rejects junk', () => {
    assert.equal(isValidSession(undefined, SECRET, NOW), false);
    assert.equal(isValidSession('', SECRET, NOW), false);
    assert.equal(isValidSession('no-dot', SECRET, NOW), false);
  });
});

describe('passwordMatches', () => {
  it('matches only an exact password', () => {
    assert.equal(passwordMatches('hunter2', 'hunter2'), true);
    assert.equal(passwordMatches('hunter2', 'hunter3'), false);
    assert.equal(passwordMatches('short', 'longerpassword'), false);
    assert.equal(passwordMatches('x', ''), false);
  });
});

describe('readCookie', () => {
  it('extracts a named cookie from the header', () => {
    const request = new Request('https://x.test', {
      headers: { cookie: `a=1; ${ADMIN_COOKIE}=abc%2Edef; z=9` },
    });
    assert.equal(readCookie(request, ADMIN_COOKIE), 'abc.def');
    assert.equal(readCookie(request, 'missing'), undefined);
  });
});
