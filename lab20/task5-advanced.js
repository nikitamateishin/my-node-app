const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const GROUP = '478';
const STUDENT = 'Матеишин Никита Анатольевич';
const HTTP_PORT = 3000;
const HTTPS_PORT = 3443;
const CACHE_TTL = 60 * 1000;
const PUBLIC_DIR = path.join(__dirname, 'public');
const ACCESS_LOG = path.join(__dirname, 'access.log');
const STREAM_FILE = path.join(PUBLIC_DIR, 'bigfile.bin');
const CERTS = {
  key: path.join(__dirname, 'certs', 'key.pem'),
  cert: path.join(__dirname, 'certs', 'cert.pem'),
};

if (!fs.existsSync(STREAM_FILE)) {
  fs.writeFileSync(STREAM_FILE, Buffer.alloc(2 * 1024 * 1024, 7));
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.bin': 'application/octet-stream',
};

const cache = new Map();
const metrics = {
  group: GROUP,
  student: STUDENT,
  total: 0,
  byMethod: {},
  byStatus: {},
  cacheHits: 0,
  cacheMisses: 0,
  staticNotModified: 0,
  forbidden: 0,
  start: Date.now(),
};

function timestamp() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function logLine(message) {
  console.log(message);
  fs.appendFileSync(ACCESS_LOG, message + '\n');
}

function record(req, status) {
  metrics.total += 1;
  metrics.byMethod[req.method] = (metrics.byMethod[req.method] || 0) + 1;
  metrics.byStatus[status] = (metrics.byStatus[status] || 0) + 1;
  logLine(`[${timestamp()}] [${GROUP}] ${req.method} ${req.url} ${status}`);
}

function send(res, status, payload, contentType = 'application/json; charset=utf-8', extra = {}) {
  const body = typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2);
  res.writeHead(status, { 'Content-Type': contentType, ...extra });
  res.end(body);
}

function cacheGet(key) {
  const entry = cache.get(key);
  if (!entry) {
    metrics.cacheMisses += 1;
    return null;
  }
  if (Date.now() - entry.at > CACHE_TTL) {
    cache.delete(key);
    metrics.cacheMisses += 1;
    return null;
  }
  metrics.cacheHits += 1;
  return entry.value;
}

function cacheSet(key, value) {
  cache.set(key, { at: Date.now(), value });
}

function serveStatic(req, res, pathname) {
  const relative = decodeURIComponent(pathname.replace(/^\/static\/?/, '')) || 'index.html';
  const target = path.resolve(PUBLIC_DIR, relative);

  if (!target.startsWith(PUBLIC_DIR + path.sep) && target !== PUBLIC_DIR) {
    metrics.forbidden += 1;
    send(res, 403, { error: 'Forbidden', path: relative });
    return;
  }

  let stats;
  try {
    stats = fs.statSync(target);
  } catch {
    send(res, 404, { error: 'File not found', path: relative });
    return;
  }

  const file = stats.isDirectory() ? path.join(target, 'index.html') : target;
  const fileStats = fs.statSync(file);
  const etag = `"${crypto.createHash('md5').update(`${fileStats.size}-${fileStats.mtimeMs}`).digest('hex')}"`;
  const lastModified = fileStats.mtime.toUTCString();

  if (req.headers['if-none-match'] === etag ||
      (req.headers['if-modified-since'] && new Date(req.headers['if-modified-since']) >= fileStats.mtime)) {
    metrics.staticNotModified += 1;
    res.writeHead(304, {
      ETag: etag,
      'Last-Modified': lastModified,
      'Cache-Control': `max-age=${CACHE_TTL / 1000}`,
    });
    res.end();
    return;
  }

  res.writeHead(200, {
    'Content-Type': MIME[path.extname(file)] || 'application/octet-stream',
    'Content-Length': fileStats.size,
    ETag: etag,
    'Last-Modified': lastModified,
    'Cache-Control': `max-age=${CACHE_TTL / 1000}`,
  });
  fs.createReadStream(file).pipe(res);
}

function streamFileTo(res) {
  const stats = fs.statSync(STREAM_FILE);
  res.writeHead(200, {
    'Content-Type': 'application/octet-stream',
    'Content-Length': stats.size,
  });

  let sent = 0;
  let nextPercent = 25;
  const stream = fs.createReadStream(STREAM_FILE);
  stream.on('data', (chunk) => {
    sent += chunk.length;
    const percent = Math.floor((sent / stats.size) * 100);
    if (percent >= nextPercent) {
      console.log(`[stream] прогресс: ${percent}% (${sent}/${stats.size} bytes)`);
      nextPercent += 25;
    }
  });
  stream.on('error', () => res.destroy());
  stream.pipe(res);
}

function route(req, res) {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);

  if (url.pathname === '/') {
    send(res, 200, `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"></head><body>
<h1>=== HTTP и HTTPS работают ===</h1><p>Группа: ${GROUP}</p><p>Студент: ${STUDENT}</p>
</body></html>`, 'text/html; charset=utf-8');
    return;
  }

  if (url.pathname === '/api/info' && req.method === 'GET') {
    const key = req.method + ' ' + req.url;
    let value = cacheGet(key);
    const hit = Boolean(value);
    if (!value) {
      value = { group: GROUP, student: STUDENT, generatedAt: timestamp(), source: 'database' };
      cacheSet(key, value);
    }
    send(res, 200, value, 'application/json; charset=utf-8', {
      'Cache-Control': `max-age=${CACHE_TTL / 1000}`,
      'X-Cache': hit ? 'HIT' : 'MISS',
    });
    return;
  }

  if (url.pathname === '/api/invalidate' && req.method === 'POST') {
    cache.clear();
    send(res, 200, { invalidated: true, entries: cache.size });
    return;
  }

  const rawPath = (req.url || '/').split('?')[0];
  if (rawPath.startsWith('/static/')) {
    serveStatic(req, res, rawPath);
    return;
  }

  if (url.pathname === '/stream' && req.method === 'GET') {
    streamFileTo(res);
    return;
  }

  if (url.pathname === '/metrics' && req.method === 'GET') {
    send(res, 200, {
      ...metrics,
      uptime: Math.floor((Date.now() - metrics.start) / 1000),
      cacheSize: cache.size,
      httpsPort: HTTPS_PORT,
    });
    return;
  }

  if (url.pathname === '/error') {
    throw new Error('Демонстрация ошибки в middleware');
  }

  send(res, 404, { error: 'Not found', path: url.pathname });
}

const middlewares = [];
const errorMiddlewares = [];

function use(fn) {
  middlewares.push(fn);
}

function useError(fn) {
  errorMiddlewares.push(fn);
}

use((req, res, next) => {
  res.setHeader('X-Group', GROUP);
  res.setHeader('X-Request-Id', crypto.randomUUID());
  res.on('finish', () => record(req, res.statusCode));
  next();
});

use((req, res, next) => {
  console.log(`[middleware] ${req.method} ${req.url} -> next()`);
  next();
});

useError((err, req, res, next) => {
  console.log(`[error middleware] ${err.message}`);
  send(res, 500, { error: 'Internal Server Error', message: err.message });
});

function handle(req, res) {
  let index = 0;
  function next(error) {
    if (error) {
      let errorIndex = 0;
      const runError = (current) => {
        if (current >= errorMiddlewares.length) {
          send(res, 500, { error: 'Internal Server Error' });
          return;
        }
        try {
          errorMiddlewares[current](error, req, res, (nextError) => {
            if (nextError) runError(errorIndex + 1);
          });
        } catch (caught) {
          runError(errorIndex + 1);
        }
        errorIndex += 1;
      };
      runError(0);
      return;
    }

    if (index >= middlewares.length) {
      try {
        route(req, res);
      } catch (caught) {
        next(caught);
      }
      return;
    }

    const fn = middlewares[index++];
    try {
      fn(req, res, next);
    } catch (caught) {
      next(caught);
    }
  }
  next();
}

const httpServer = http.createServer(handle);
const httpsServer = https.createServer(
  { key: fs.readFileSync(CERTS.key), cert: fs.readFileSync(CERTS.cert) },
  handle,
);

httpServer.listen(HTTP_PORT, () => {
  console.log(`[INFO] HTTP-сервер запущен на порту ${HTTP_PORT}`);
  console.log(`[INFO] Группа: ${GROUP}, студент: ${STUDENT}`);
  console.log('[INFO] GET /, /api/info, /static/*, /stream, /metrics; POST /api/invalidate');
});

httpsServer.listen(HTTPS_PORT, () => {
  console.log(`[INFO] HTTPS-сервер запущен на порту ${HTTPS_PORT}`);
});

httpServer.on('error', (error) => console.log(`[server error] ${error.message}`));
httpsServer.on('error', (error) => console.log(`[server error] ${error.message}`));
httpServer.on('clientError', (error, socket) => {
  console.log(`[clientError] ${error.message}`);
  socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');
});

function shutdown(signal) {
  console.log(`[INFO] Завершение по ${signal}, закрытие серверов...`);
  httpServer.close(() => console.log('[INFO] HTTP-сервер закрыт'));
  httpsServer.close(() => console.log('[INFO] HTTPS-сервер закрыт'));
  setTimeout(() => process.exit(0), 200).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
