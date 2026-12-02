import { neon } from '@neondatabase/serverless';
import { decodeTown } from '../lib/town/simulation.ts';

const sessionCookie = '__Secure-neon-auth.session_token';
const maxBytes = 4_000_000;

async function playerRequest(request: Request): Promise<Response> {
  const headers = new Headers({
    'Cache-Control': 'private, no-store',
    Vary: 'Cookie',
  });
  const respond = (data: unknown, status = 200) =>
    Response.json(data, { headers, status });
  const fail = (error: string, status: number) => respond({ error }, status);
  const base = process.env.NEON_AUTH_BASE_URL?.replace(/\/$/, '');
  const database = process.env.DATABASE_URL;
  if (!base || !database)
    return request.method === 'GET'
      ? respond({ available: false })
      : fail(
          'Cloud accounts are unavailable here. Your local town is still open.',
          503,
        );
  if (request.method !== 'GET' && request.method !== 'POST')
    return fail('Unsupported request.', 405);

  const origin = new URL(request.url).origin;
  const cookie = request.headers
    .get('cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(sessionCookie + '='));
  const auth = async (path: string, payload?: object) => {
    const upstream = await fetch(base + path, {
      method: payload ? 'POST' : 'GET',
      headers: {
        origin,
        'content-type': 'application/json',
        ...(cookie ? { cookie } : {}),
      },
      body: payload ? JSON.stringify(payload) : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    // Only the managed session token crosses this boundary. Keep it on this host.
    const responseHeaders = upstream.headers as Headers & {
      getSetCookie(): string[];
    };
    for (const item of responseHeaders.getSetCookie()) {
      const token = item.split(';')[0];
      if (!token.startsWith(sessionCookie + '=')) continue;
      const age = item.match(/;\s*Max-Age=(\d+)/i)?.[1];
      headers.append(
        'Set-Cookie',
        token +
          '; Path=/; HttpOnly; Secure; SameSite=Lax' +
          (age ? '; Max-Age=' + age : ''),
      );
    }
    return upstream;
  };

  try {
    let body: Record<string, unknown> = {};
    if (request.method === 'POST') {
      if (request.headers.get('origin') !== origin)
        return fail('Please reopen the game and try again.', 403);
      if (
        request.headers.get('content-type')?.split(';')[0] !==
        'application/json'
      )
        return fail('Expected a JSON request.', 415);
      if (Number(request.headers.get('content-length')) > maxBytes)
        return fail(
          'This town is too large for a cloud backup. Use Export town.',
          413,
        );
      const raw = await request.text();
      if (Buffer.byteLength(raw) > maxBytes)
        return fail(
          'This town is too large for a cloud backup. Use Export town.',
          413,
        );
      try {
        const value: unknown = JSON.parse(raw);
        if (!value || typeof value !== 'object' || Array.isArray(value))
          throw new Error();
        body = value as Record<string, unknown>;
      } catch {
        return fail('The request could not be read.', 400);
      }
    }

    if (body.action === 'register' || body.action === 'signin') {
      const { email, password } = body;
      if (
        typeof email !== 'string' ||
        email.length > 254 ||
        !email.includes('@') ||
        typeof password !== 'string' ||
        !password.length ||
        password.length > 128
      ) {
        return fail('Enter a valid email and password.', 400);
      }
      const register = body.action === 'register';
      const upstream = await auth(
        register ? '/sign-up/email' : '/sign-in/email',
        register
          ? { email, password, name: 'Willowbrook player' }
          : { email, password, rememberMe: true },
      );
      if (!upstream.ok) {
        if (upstream.status === 429)
          return fail('Too many attempts. Try again in a little while.', 429);
        if (upstream.status >= 500)
          return fail('Sign-in is temporarily unavailable.', 503);
        return fail(
          register
            ? 'Could not create this account. Try signing in if you already have one.'
            : 'Could not sign in. Check your email and password.',
          400,
        );
      }
      return respond({ ok: true, verification: !headers.has('set-cookie') });
    }

    const sql = neon(database);
    let player: { id: string; email: string } | null = null;
    if (cookie) {
      const session = await auth('/get-session');
      if (!session.ok && session.status !== 401)
        throw new Error('Session lookup unavailable');
      const data = session.ok
        ? ((await session.json()) as {
            user?: { id?: unknown; email?: unknown };
          } | null)
        : null;
      const user = data?.user;
      if (
        user &&
        typeof user.id === 'string' &&
        typeof user.email === 'string'
      ) {
        player = { id: user.id, email: user.email };
      }
    }
    if (request.method === 'GET') {
      const [backup] = player
        ? await sql`SELECT version, saved_at AS "savedAt" FROM willowbrook_player_towns WHERE player_id = ${player.id}`
        : [];
      return respond({ available: true, player, backup: backup ?? null });
    }
    if (!player || player.id !== body.playerId)
      return fail(
        'Your signed-in player changed. Reopen the account panel.',
        401,
      );
    if (body.action === 'signout') {
      const result = await auth('/sign-out', {});
      if (!result.ok) throw new Error('Sign out unavailable');
      headers.set(
        'Set-Cookie',
        sessionCookie + '=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax',
      );
      return respond({ ok: true });
    }
    if (body.action !== 'backup' && body.action !== 'load')
      return fail('Unknown account action.', 400);
    const version = body.version;
    if (
      typeof version !== 'number' ||
      !Number.isSafeInteger(version) ||
      version < 0
    )
      return fail('Invalid backup version.', 400);
    const conflict = () =>
      fail(
        'The cloud copy changed on another device. Review the latest backup and try again.',
        409,
      );
    if (body.action === 'load') {
      const [row] =
        await sql`SELECT town FROM willowbrook_player_towns WHERE player_id = ${player.id} AND version = ${version}`;
      return row ? respond({ town: row.town }) : conflict();
    }

    const town = decodeTown(JSON.stringify(body.town));
    if (!town)
      return fail(
        'The town could not be read. Export a local copy and try again.',
        400,
      );
    const serialized = JSON.stringify(town);
    const rows =
      version === 0
        ? await sql`INSERT INTO willowbrook_player_towns (player_id, version, town) VALUES (${player.id}, 1, ${serialized}::jsonb) ON CONFLICT DO NOTHING RETURNING version, saved_at AS "savedAt"`
        : await sql`UPDATE willowbrook_player_towns SET version = version + 1, saved_at = now(), town = ${serialized}::jsonb WHERE player_id = ${player.id} AND version = ${version} RETURNING version, saved_at AS "savedAt"`;
    return rows.length ? respond({ backup: rows[0] }) : conflict();
  } catch {
    return fail(
      'The account service could not be reached. Your town is saved on this device.',
      503,
    );
  }
}

const playerApi = { fetch: playerRequest };
export default playerApi;
