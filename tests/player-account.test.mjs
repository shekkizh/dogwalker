import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { neon } from '@neondatabase/serverless';
import api from '../api/player.ts';
import { createTown, decodeTown } from '../lib/town/simulation.ts';

const origin = 'http://localhost:4198';
function request(
  body,
  cookie,
  source = origin,
  endpoint = origin,
  send = api.fetch,
) {
  return send(
    new Request(endpoint + '/api/player', {
      method: body ? 'POST' : 'GET',
      headers: {
        origin: source,
        'content-type': 'application/json',
        ...(cookie ? { cookie } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    }),
  );
}

test('a deployment without account storage offers guest play', async () => {
  const original = process.env.NEON_AUTH_BASE_URL;
  delete process.env.NEON_AUTH_BASE_URL;
  try {
    const response = await request();
    assert.deepEqual(await response.json(), { available: false });
    assert.match(response.headers.get('cache-control'), /no-store/);
  } finally {
    if (original !== undefined) process.env.NEON_AUTH_BASE_URL = original;
  }
});

test('a signed-out player can inspect availability while backup requires a session', async () => {
  const env = {
    DATABASE_URL: process.env.DATABASE_URL,
    NEON_AUTH_BASE_URL: process.env.NEON_AUTH_BASE_URL,
  };
  process.env.DATABASE_URL ||= 'postgresql://guest@localhost:5432/willowbrook';
  process.env.NEON_AUTH_BASE_URL ||= 'https://localhost/auth';
  try {
    assert.deepEqual(await (await request()).json(), {
      available: true,
      player: null,
      backup: null,
    });
    assert.equal((await request({ action: 'backup' })).status, 401);
    assert.equal(
      (await request({ action: 'signin' }, undefined, '')).status,
      403,
    );
  } finally {
    for (const [key, value] of Object.entries(env)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test(
  'two Neon players can keep sessions and independently back up and restore towns',
  {
    skip: process.env.WILLOWBROOK_LIVE_ACCOUNTS !== '1',
  },
  async () => {
    assert.ok(process.env.DATABASE_URL && process.env.NEON_AUTH_BASE_URL);
    const sql = neon(process.env.DATABASE_URL);
    const emails = [];
    const deployed = process.env.WILLOWBROOK_ACCOUNT_TEST_ORIGIN;
    const playerRequest = (body, cookie) =>
      deployed
        ? request(body, cookie, deployed, deployed, fetch)
        : request(body, cookie);
    async function register() {
      const email = 'willowbrook-qa-' + randomUUID() + '@example.com';
      emails.push(email);
      const password = randomUUID() + randomUUID();
      const response = await playerRequest({
        action: 'register',
        email,
        password,
      });
      assert.equal(response.status, 200);
      const header = response.headers.get('set-cookie');
      assert.ok(
        header?.includes('HttpOnly') &&
          header.includes('Secure') &&
          /Max-Age=[1-9]/.test(header),
      );
      const cookie = header.split(';')[0];
      const { player, backup } = await (
        await playerRequest(undefined, cookie)
      ).json();
      assert.equal(player.email, email);
      assert.equal(backup, null);
      return { email, password, cookie, id: player.id };
    }
    try {
      const a = await register();
      const b = await register();
      const town = createTown(1000000);
      const save = { action: 'backup', playerId: a.id, version: 0, town };
      const response = await playerRequest(save, a.cookie);
      assert.equal(response.status, 200);
      const { backup } = await response.json();
      assert.equal(backup.version, 1);
      assert.ok(Date.parse(backup.savedAt));
      assert.equal((await playerRequest(save, a.cookie)).status, 409);
      assert.equal(
        (await (await playerRequest(undefined, b.cookie)).json()).backup,
        null,
      );
      const signin = await playerRequest({
        action: 'signin',
        email: a.email,
        password: a.password,
      });
      assert.equal(signin.status, 200);
      const secondDevice = signin.headers.get('set-cookie').split(';')[0];
      const read = await playerRequest(
        { action: 'load', version: 1, playerId: a.id },
        secondDevice,
      );
      assert.deepEqual(
        decodeTown(JSON.stringify((await read.json()).town)),
        town,
      );
      assert.equal(
        (await playerRequest({ ...save, version: 1 }, secondDevice)).status,
        200,
      );
      assert.equal(
        (
          await playerRequest(
            { action: 'load', version: 1, playerId: a.id },
            a.cookie,
          )
        ).status,
        409,
      );
      assert.equal(
        (await playerRequest({ ...save, version: 2 }, b.cookie)).status,
        401,
      );
      assert.equal(
        (
          await playerRequest(
            { action: 'signout', playerId: a.id },
            secondDevice,
          )
        ).status,
        200,
      );
      assert.equal(
        (await (await playerRequest(undefined, secondDevice)).json()).player,
        null,
      );
    } finally {
      for (const email of emails)
        await sql`DELETE FROM neon_auth."user" WHERE email = ${email}`;
    }
  },
);
