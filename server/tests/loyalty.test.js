import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createDatabase } from '../src/db/database.js';
import { seedDatabase } from '../src/db/seed.js';
import { createApp } from '../src/app.js';
import { generateBoxCode, verifyBoxCodeSignature } from '../src/utils/codes.js';

async function startTestServer() {
  const db = createDatabase(':memory:');
  const seedInfo = seedDatabase(db);
  const app = createApp(db);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  return {
    db,
    seedInfo,
    baseUrl,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

async function api(baseUrl, path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

test('HMAC box code generation and signature verification', () => {
  const code = generateBoxCode();
  assert.match(code, /^BP-[2-9A-HJ-KM-NP-Z]{4}-[2-9A-HJ-KM-NP-Z]{4}-[2-9A-HJ-KM-NP-Z]{4}$/);
  assert.equal(verifyBoxCodeSignature(code), true);

  // Tamper with last character
  const tampered = code.slice(0, -1) + (code.endsWith('A') ? 'B' : 'A');
  assert.equal(verifyBoxCodeSignature(tampered), false);
});

test('Customer claims valid box code once and duplicate reuse is blocked', async () => {
  const ctx = await startTestServer();
  try {
    const login = await api(ctx.baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: 'customer@boxperk.io', password: 'Customer123!' },
    });
    assert.equal(login.status, 200);
    const token = login.data.token;

    const unclaimed = ctx.seedInfo.sampleCodes.find((c) => c.status === 'unclaimed').code;

    // First claim succeeds
    const first = await api(ctx.baseUrl, '/customer/claim-code', {
      method: 'POST',
      token,
      body: { code: unclaimed },
    });
    assert.equal(first.status, 200);
    assert.ok(first.data.pointsAwarded > 0);

    // Second claim of same code fails with 409 Conflict
    const second = await api(ctx.baseUrl, '/customer/claim-code', {
      method: 'POST',
      token,
      body: { code: unclaimed },
    });
    assert.equal(second.status, 409);
  } finally {
    await ctx.close();
  }
});

test('Revoked codes and disabled batches are rejected', async () => {
  const ctx = await startTestServer();
  try {
    const ownerLogin = await api(ctx.baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: 'owner@boxperk.io', password: 'OwnerPass123!' },
    });
    const customerLogin = await api(ctx.baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: 'customer@boxperk.io', password: 'Customer123!' },
    });

    // Owner creates batch of 2 codes
    const batchRes = await api(ctx.baseUrl, '/owner/batches', {
      method: 'POST',
      token: ownerLogin.data.token,
      body: { productName: 'Test Box', sku: 'TST-01', pointsPerBox: 50, quantity: 2 },
    });
    assert.equal(batchRes.status, 201);
    const [code1, code2] = batchRes.data.codes;

    // Customer cannot access owner routes
    const forbidden = await api(ctx.baseUrl, '/owner/batches', {
      token: customerLogin.data.token,
    });
    assert.equal(forbidden.status, 403);

    // Owner revokes code1
    const listRes = await api(ctx.baseUrl, `/owner/codes?q=${code1}`, {
      token: ownerLogin.data.token,
    });
    const code1Id = listRes.data.codes[0].id;
    const revokeRes = await api(ctx.baseUrl, `/owner/codes/${code1Id}/revoke`, {
      method: 'PATCH',
      token: ownerLogin.data.token,
    });
    assert.equal(revokeRes.status, 200);

    // Claiming revoked code1 is blocked
    const claimRevoked = await api(ctx.baseUrl, '/customer/claim-code', {
      method: 'POST',
      token: customerLogin.data.token,
      body: { code: code1 },
    });
    assert.equal(claimRevoked.status, 403);

    // Owner disables entire batch -> code2 is also blocked
    await api(ctx.baseUrl, `/owner/batches/${batchRes.data.batch.id}/toggle`, {
      method: 'PATCH',
      token: ownerLogin.data.token,
    });
    const claimDisabledBatch = await api(ctx.baseUrl, '/customer/claim-code', {
      method: 'POST',
      token: customerLogin.data.token,
      body: { code: code2 },
    });
    assert.equal(claimDisabledBatch.status, 403);
  } finally {
    await ctx.close();
  }
});

test('Brute-force invalid code attempts trigger 429 lockout', async () => {
  const ctx = await startTestServer();
  try {
    const reg = await api(ctx.baseUrl, '/auth/register', {
      method: 'POST',
      body: { name: 'Tester', email: 'brute@example.com', password: 'Password123!' },
    });
    const token = reg.data.token;

    for (let i = 0; i < 5; i += 1) {
      const attempt = await api(ctx.baseUrl, '/customer/claim-code', {
        method: 'POST',
        token,
        body: { code: 'BP-AAAA-BBBB-CCCC' },
      });
      assert.equal(attempt.status, 400);
    }

    const locked = await api(ctx.baseUrl, '/customer/claim-code', {
      method: 'POST',
      token,
      body: { code: 'BP-AAAA-BBBB-CCCC' },
    });
    assert.equal(locked.status, 429);
  } finally {
    await ctx.close();
  }
});

test('Reward redemption deducts points and owner cancellation refunds points', async () => {
  const ctx = await startTestServer();
  try {
    const ownerLogin = await api(ctx.baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: 'owner@boxperk.io', password: 'OwnerPass123!' },
    });
    const customerLogin = await api(ctx.baseUrl, '/auth/login', {
      method: 'POST',
      body: { email: 'customer@boxperk.io', password: 'Customer123!' },
    });

    const rewardsRes = await api(ctx.baseUrl, '/customer/rewards', {
      token: customerLogin.data.token,
    });
    const reward = rewardsRes.data.rewards[0]; // 150 pts

    const redeem = await api(ctx.baseUrl, '/customer/redeem-reward', {
      method: 'POST',
      token: customerLogin.data.token,
      body: { rewardId: reward.id },
    });
    assert.equal(redeem.status, 201);
    assert.equal(redeem.data.pointsBalance, 0);

    // Owner cancels -> refunds 150 pts
    const cancel = await api(
      ctx.baseUrl,
      `/owner/redemptions/${redeem.data.redemption.id}/status`,
      {
        method: 'PATCH',
        token: ownerLogin.data.token,
        body: { status: 'cancelled' },
      }
    );
    assert.equal(cancel.status, 200);

    const me = await api(ctx.baseUrl, '/auth/me', { token: customerLogin.data.token });
    assert.equal(me.data.user.points_balance, 150);
  } finally {
    await ctx.close();
  }
});
