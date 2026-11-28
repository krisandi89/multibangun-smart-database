import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Local development middleware that mounts Vercel Serverless Functions from /api
 * inside Vite's dev server so `npm run dev` works without needing `vercel dev`.
 */
function localVercelApiPlugin(): Plugin {
  const routes: Record<string, string> = {
    '/api/auth/login': '/api/auth/login.ts',
    '/api/auth/logout': '/api/auth/logout.ts',
    '/api/auth/me': '/api/auth/me.ts',
    '/api/database': '/api/database.ts',
    '/api/files': '/api/files.ts',
    '/api/analytics': '/api/analytics.ts',
    '/api/assistant': '/api/assistant.ts',
    '/api/admin/products': '/api/admin/products.ts',
    '/api/admin/categories': '/api/admin/categories.ts',
    '/api/admin/file-types': '/api/admin/file-types.ts',
    '/api/admin/upload': '/api/admin/upload.ts',
  };

  return {
    name: 'local-vercel-api',
    configureServer(server) {
      server.middlewares.use(async (req: IncomingMessage, res: ServerResponse, next) => {
        const rawUrl = req.url || '/';
        const parsedUrl = new URL(rawUrl, 'http://localhost');
        const handlerFile = routes[parsedUrl.pathname];
        if (!handlerFile) return next();

        try {
          // Read JSON body for non-GET requests
          let body: unknown = undefined;
          if (req.method && !['GET', 'HEAD'].includes(req.method)) {
            const chunks: Buffer[] = [];
            for await (const chunk of req) {
              chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
            }
            const rawBody = Buffer.concat(chunks).toString('utf8');
            if (rawBody) {
              try {
                body = JSON.parse(rawBody);
              } catch {
                body = rawBody;
              }
            }
          }

          const query: Record<string, string | string[]> = {};
          for (const [k, v] of parsedUrl.searchParams.entries()) {
            const existing = query[k];
            if (existing === undefined) query[k] = v;
            else if (Array.isArray(existing)) existing.push(v);
            else query[k] = [existing, v];
          }

          const vercelReq = Object.assign(req, { query, body });
          const vercelRes = Object.assign(res, {
            status(code: number) {
              res.statusCode = code;
              return vercelRes;
            },
            json(payload: unknown) {
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify(payload));
              return vercelRes;
            },
            send(payload: unknown) {
              if (Buffer.isBuffer(payload) || typeof payload === 'string') {
                res.end(payload);
              } else {
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify(payload));
              }
              return vercelRes;
            },
          });

          const mod = await server.ssrLoadModule(path.join(process.cwd(), handlerFile));
          await mod.default(vercelReq, vercelRes);
        } catch (err) {
          console.error('Local API middleware error:', err);
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ success: false, message: 'Internal dev API error.' }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const [key, value] of Object.entries(env)) {
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }

  return {
    plugins: [react(), localVercelApiPlugin()],
    build: {
      outDir: 'dist',
      sourcemap: false,
    },
  };
});
