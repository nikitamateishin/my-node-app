const http = require('http');

const GROUP = '478';
const PORT = 3000;

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload, null, 2));
}

function sendHtml(res, status, html) {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

const server = http.createServer((req, res) => {
  //_setting_default_headers
  res.setHeader('X-Powered-By', 'Node.js');
  res.setHeader('X-Group', GROUP);
  res.setHeader('Cache-Control', 'no-cache');

  const path = (req.url || '/').split('?')[0];

  if (path === '/headers') {
    sendJson(res, 200, {
      headers: req.headers,
      method: req.method,
      url: req.url,
      httpVersion: req.httpVersion,
    });
    return;
  }

  if (path === '/headers/set') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Custom-Header', 'Lab20');
    res.setHeader('X-Lab-Task', '2');

    console.log('getHeader(Content-Type):', res.getHeader('Content-Type'));
    console.log('hasHeader(X-Custom-Header):', res.hasHeader('X-Custom-Header'));
    res.removeHeader('X-Custom-Header');
    console.log('after removeHeader -> hasHeader(X-Custom-Header):', res.hasHeader('X-Custom-Header'));

    sendHtml(res, 200, `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"></head>
<body><h1>=== Заголовки ответа ===</h1>
<p>Группа: ${GROUP}</p>
<p>X-Powered-By: ${res.getHeader('X-Powered-By')}</p>
<p>X-Group: ${res.getHeader('X-Group')}</p>
<p>Cache-Control: ${res.getHeader('Cache-Control')}</p>
<p>Content-Type: ${res.getHeader('Content-Type')}</p>
</body></html>`);
    return;
  }

  if (path === '/headers/check') {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    sendJson(res, 200, {
      hasContentType: res.hasHeader('Content-Type'),
      hasXGroup: res.hasHeader('X-Group'),
      hasUnknown: res.hasHeader('X-Unknown-Header'),
      headers: res.getHeaders(),
    });
    return;
  }

  sendHtml(res, 404, `<h1>404 Not Found</h1><p>Путь ${path} не найден</p>`);
});

server.listen(PORT, () => {
  console.log(`Заголовки HTTP: сервер запущен на порту ${PORT}`);
  console.log(`Группа: ${GROUP}`);
  console.log('Эндпоинты: GET /headers, /headers/set, /headers/check');
});
