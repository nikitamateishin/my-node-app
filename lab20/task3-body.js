const http = require('http');

const GROUP = '478';
const PORT = 3000;
const MAX_SIZE = 1024 * 1024; // 1 MB

function sendJson(res, status, payload) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Group': GROUP,
  });
  res.end(JSON.stringify(payload, null, 2));
}

function sendText(res, status, text, contentType) {
  res.writeHead(status, { 'Content-Type': contentType, 'X-Group': GROUP });
  res.end(text);
}

function readBody(req, done) {
  const chunks = [];
  let size = 0;
  let tooLarge = false;

  req.on('data', (chunk) => {
    size += chunk.length;
    if (size > MAX_SIZE) {
      tooLarge = true;
      return;
    }
    chunks.push(chunk);
  });

  req.on('end', () => {
    done(tooLarge ? new Error('PAYLOAD_TOO_LARGE') : null, Buffer.concat(chunks), size);
  });

  req.on('error', (err) => done(err, Buffer.alloc(0), size));
}

function parseBody(buffer, contentType) {
  const raw = buffer.toString('utf8');

  if (contentType.includes('application/json')) {
    return { kind: 'json', value: JSON.parse(raw) };
  }
  if (contentType.includes('application/x-www-form-urlencoded')) {
    return { kind: 'form', value: Object.fromEntries(new URLSearchParams(raw)) };
  }
  if (contentType.includes('text/plain')) {
    return { kind: 'text', value: raw };
  }
  if (contentType.includes('application/octet-stream')) {
    return { kind: 'binary', value: { bytes: buffer.length, base64: buffer.toString('base64') } };
  }
  return { kind: 'text', value: raw };
}

const server = http.createServer((req, res) => {
  const path = (req.url || '/').split('?')[0];

  if (req.method !== 'POST' || (path !== '/echo' && path !== '/form')) {
    sendJson(res, 404, { error: 'Not found', path });
    return;
  }

  readBody(req, (err, buffer, size) => {
    const type = req.headers['content-type'] || 'text/plain';
    console.log(`[body] ${req.method} ${path} size=${size} bytes type=${type}`);

    if (err && err.message !== 'PAYLOAD_TOO_LARGE') {
      sendJson(res, 400, { error: err.message });
      return;
    }
    if (err || size > MAX_SIZE) {
      console.log(`[body] 413 Payload Too Large: ${size} bytes > ${MAX_SIZE}`);
      sendJson(res, 413, { error: 'Payload Too Large', size, limit: MAX_SIZE });
      return;
    }

    let parsed;
    try {
      parsed = parseBody(buffer, type);
    } catch (parseError) {
      sendJson(res, 400, { error: 'Invalid body', message: parseError.message });
      return;
    }

    if (path === '/form') {
      sendJson(res, 200, { group: GROUP, data: parsed.value });
      return;
    }

    if (parsed.kind === 'json') {
      const value = typeof parsed.value === 'object' && parsed.value !== null
        ? { ...parsed.value, group: GROUP }
        : { value: parsed.value, group: GROUP };
      sendJson(res, 200, value);
      return;
    }

    if (parsed.kind === 'form') {
      sendJson(res, 200, { ...parsed.value, group: GROUP });
      return;
    }

    sendText(res, 200, parsed.kind === 'text' ? parsed.value : JSON.stringify(parsed.value), type);
  });
});

server.listen(PORT, () => {
  console.log(`Чтение тела запроса: сервер запущен на порту ${PORT}`);
  console.log(`Группа: ${GROUP}, лимит тела: ${MAX_SIZE} bytes`);
  console.log('Эндпоинты: POST /echo, POST /form');
});
