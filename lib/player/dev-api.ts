import type { Plugin } from 'vite';
import { loadEnv } from 'vite';
import player from '../../api/player.ts';

// Production serves the same handler as a native Vercel Function.
export function playerDevApi(): Plugin {
  return {
    name: 'willowbrook-player-dev',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv(server.config.mode, server.config.root, [
        'DATABASE_URL',
        'NEON_AUTH_BASE_URL',
      ]);
      process.env.DATABASE_URL ??= env.DATABASE_URL ?? '';
      process.env.NEON_AUTH_BASE_URL ??= env.NEON_AUTH_BASE_URL ?? '';
      server.middlewares.use('/api/player', async (req, res, next) => {
        try {
          const headers = new Headers();
          for (const [key, value] of Object.entries(req.headers)) {
            if (typeof value === 'string') headers.set(key, value);
          }
          const chunks: Buffer[] = [];
          for await (const chunk of req) chunks.push(Buffer.from(chunk));
          const request = new Request(
            'http://' + req.headers.host + '/api/player',
            {
              method: req.method,
              headers,
              body: chunks.length ? Buffer.concat(chunks) : undefined,
            },
          );
          const reply = await player.fetch(request);
          res.writeHead(reply.status, Object.fromEntries(reply.headers));
          res.end(await reply.text());
        } catch (error) {
          next(error);
        }
      });
    },
  };
}
