const http = require('http');

const GROUP = '478';
const STUDENT = 'Матеишин Никита Анатольевич';
const PORT = 3000;

function timestamp() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function logRequest(req, status) {
  console.log(`[${timestamp()}] ${req.method} ${req.url} ${status}`);
}

function page(title, body) {
  return `<!DOCTYPE html>
<html lang="ru">
<head><meta charset="utf-8"><title>${title}</title></head>
<body>
<h1>${title}</h1>
${body}
</body>
</html>`;
}

const server = http.createServer((req, res) => {
  const path = (req.url || '/').split('?')[0];
  let status = 200;
  let html;

  if (path === '/') {
    html = page('=== Лабораторная работа №20 ===', `
<p>Группа: ${GROUP}</p>
<p>Метод: ${req.method}</p>
<p>URL: ${req.url}</p>`);
  } else if (path === '/about') {
    html = page('=== О студенте ===', `
<p>Группа: ${GROUP}</p>
<p>Студент: ${STUDENT}</p>`);
  } else {
    status = 404;
    html = page('=== 404 Not Found ===', `
<p>Путь ${path} не найден</p>`);
  }

  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'X-Group': GROUP,
  });
  res.end(html);
  logRequest(req, status);
});

server.listen(PORT, () => {
  console.log(`Сервер запущен на порту ${PORT}`);
  console.log(`Группа: ${GROUP}, студент: ${STUDENT}`);
});
