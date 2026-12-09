'use strict';

class CliError extends Error {
  constructor(message, { hint, details } = {}) {
    super(message);
    this.name = 'CliError';
    this.hint = hint;
    this.details = details;
  }
}

function formatError(error) {
  const isDevelopment = process.env.NODE_ENV === 'development';
  const lines = [`✖ Ошибка: ${error.message}`];

  if (isDevelopment) {
    if (error.stack) {
      lines.push(error.stack);
    }
  } else {
    if (error.hint) {
      lines.push(`  ${error.hint}`);
    }
    if (error.details) {
      lines.push(`  Подробности: ${error.details}`);
    }
  }

  return lines.join('\n');
}

function handleError(error) {
  process.stderr.write(`${formatError(error)}\n`);
  process.exitCode = 1;
}

function setupProcessHandlers() {
  let handled = false;
  const handler = (error) => {
    if (handled) return;
    handled = true;
    handleError(error);
  };

  process.on('uncaughtException', handler);
  process.on('unhandledRejection', handler);

  return handler;
}

module.exports = { CliError, formatError, handleError, setupProcessHandlers };
