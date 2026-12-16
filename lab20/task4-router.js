const http = require('http');

const GROUP = '478';
const PORT = 3000;

const students = [
  { id: 1, name: 'Иван', group: GROUP },
  { id: 2, name: 'Мария', group: GROUP },
];

function send(res, status, payload, contentType = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': contentType, 'X-Group': GROUP });
  res.end(typeof payload === 'string' ? payload : JSON.stringify(payload, null, 2));
  if (res._req) log(res._req, status);
}

function log(req, status) {
  const time = new Date().toISOString().replace('T', ' ').slice(0, 19);
  console.log(`[${time}] [${GROUP}] ${req.method} ${req.url} ${status}`);
}

function compile(pattern) {
  const keys = [];
  const source = pattern
    .split('/')
    .map((segment) => {
      if (segment.startsWith(':')) {
        keys.push(segment.slice(1));
        return '([^/]+)';
      }
      return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');
  return { regex: new RegExp(`^${source}/?$`), keys };
}

const routes = [];
function route(method, pattern, handler) {
  routes.push({ method, ...compile(pattern), handler });
}

function readJson(req, done) {
  const chunks = [];
  req.on('data', (chunk) => chunks.push(chunk));
  req.on('end', () => {
    try {
      done(null, JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'));
    } catch (error) {
      done(error);
    }
  });
  req.on('error', done);
}

route('GET', '/users/:id', (res, ctx) => {
  send(res, 200, { id: ctx.params.id, group: GROUP });
});

route('GET', '/users/:userId/posts/:postId', (res, ctx) => {
  send(res, 200, {
    userId: ctx.params.userId,
    postId: ctx.params.postId,
    group: GROUP,
  });
});

route('GET', '/search', (res, ctx) => {
  const q = ctx.query.get('q') ?? '';
  const limit = Number(ctx.query.get('limit') ?? 10);
  send(res, 200, { q, limit, group: GROUP, results: [] });
});

route('GET', '/api/students', (res, ctx) => {
  const group = ctx.query.get('group');
  const list = group ? students.filter((s) => s.group === decodeURIComponent(group)) : students;
  send(res, 200, list);
});

route('GET', '/api/students/:id', (res, ctx) => {
  const student = students.find((s) => s.id === Number(ctx.params.id));
  if (!student) {
    send(res, 404, { error: 'Student not found' });
    return;
  }
  send(res, 200, student);
});

route('POST', '/api/students', (res, ctx, req) => {
  readJson(req, (error, body) => {
    if (error) {
      send(res, 400, { error: 'Invalid JSON' });
      return;
    }
    const nextId = students.reduce((max, s) => Math.max(max, s.id), 0) + 1;
    const student = {
      id: nextId,
      name: body.name || 'Без имени',
      group: body.group || GROUP,
    };
    students.push(student);
    send(res, 201, student);
  });
});

route('PUT', '/api/students/:id', (res, ctx, req) => {
  readJson(req, (error, body) => {
    if (error) {
      send(res, 400, { error: 'Invalid JSON' });
      return;
    }
    const student = students.find((s) => s.id === Number(ctx.params.id));
    if (!student) {
      send(res, 404, { error: 'Student not found' });
      return;
    }
    student.name = body.name || student.name;
    student.group = body.group || student.group;
    send(res, 200, student);
  });
});

route('DELETE', '/api/students/:id', (res, ctx) => {
  const index = students.findIndex((s) => s.id === Number(ctx.params.id));
  if (index === -1) {
    send(res, 404, { error: 'Student not found' });
    return;
  }
  const [removed] = students.splice(index, 1);
  send(res, 200, { deleted: true, id: removed.id });
});

const server = http.createServer((req, res) => {
  res._req = req;
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);

  let matched = null;
  let pathExists = false;

  for (const item of routes) {
    const match = item.regex.exec(pathname);
    if (!match) continue;
    pathExists = true;
    if (item.method === req.method) {
      matched = { item, match };
      break;
    }
  }

  if (!matched) {
    const status = pathExists ? 405 : 404;
    if (status === 405) res.setHeader('Allow', routes.filter((r) => r.regex.test(pathname)).map((r) => r.method).join(', '));
    send(res, status, { error: status === 405 ? 'Method Not Allowed' : 'Not found', path: pathname });
    return;
  }

  const params = {};
  matched.item.keys.forEach((key, index) => {
    params[key] = decodeURIComponent(matched.match[index + 1]);
  });

  matched.item.handler(res, { params, query: url.searchParams }, req);
});

server.listen(PORT, () => {
  console.log(`Маршрутизация на основе request.url и request.method: порт ${PORT}`);
  console.log(`Группа: ${GROUP}`);
  console.log('Маршруты: /users/:id, /search, /api/students (GET/POST/PUT/DELETE)');
});
