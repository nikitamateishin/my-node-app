'use strict';

const path = require('path');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const spec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Lab24 Users API',
      version: '1.0.0',
      description: 'REST API пользователей — группа 478',
    },
    servers: [{ url: 'http://localhost:3000' }],
  },
  apis: [path.join(__dirname, 'controllers', '*.js')],
});

function serveDocs(ctx) {
  const html = swaggerUi.generateHTML(spec, {
    customSiteTitle: 'Lab24 Swagger UI',
    swaggerOptions: { dom_id: '#swagger-ui' },
  });
  ctx.type = 'html';
  ctx.body = html;
}

module.exports = { spec, serveDocs };
