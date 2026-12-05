import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Connect, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const STEAM_CACHE_PREFIX = '/__steam_cache__/';
const DEFAULT_LIBRARY_CACHE_DIR =
  'C:\\Program Files (x86)\\Steam\\appcache\\librarycache';

function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.svg') return 'image/svg+xml';
  return 'image/jpeg';
}

/**
 * 本地 Steam appcache/librarycache 零复制直出中间件（仅只读、带路径穿越防护）
 */
function steamLibraryCachePlugin(): Plugin {
  const cacheRoot = path.resolve(
    process.env.STEAM_LIBRARYCACHE_DIR || DEFAULT_LIBRARY_CACHE_DIR,
  );

  const middleware: Connect.NextHandleFunction = (req, res, next) => {
    const rawUrl = req.url || '';
    if (!rawUrl.startsWith(STEAM_CACHE_PREFIX)) {
      next();
      return;
    }

    const relPath = decodeURIComponent(
      rawUrl.slice(STEAM_CACHE_PREFIX.length).split('?')[0],
    );
    const resolved = path.resolve(cacheRoot, relPath);

    // 严格防止目录穿越
    if (!resolved.startsWith(cacheRoot + path.sep)) {
      res.statusCode = 403;
      res.end('Forbidden');
      return;
    }

    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      res.statusCode = 404;
      res.end('Not Found');
      return;
    }

    res.statusCode = 200;
    res.setHeader('Content-Type', getMimeType(resolved));
    res.setHeader('Cache-Control', 'public, max-age=86400');
    fs.createReadStream(resolved).pipe(res);
  };

  return {
    name: 'steam-library-cache-proxy',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig({
  plugins: [react(), steamLibraryCachePlugin()],
  server: {
    port: 5173,
    host: true,
  },
});
