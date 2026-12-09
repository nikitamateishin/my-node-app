'use strict';

const cliProgress = require('cli-progress');

function runProgressBar(items, handler) {
  const bar = new cliProgress.SingleBar(
    {
      format: '[{bar}] {percentage}% | {value}/{total} | ETA: {eta_formatted}',
      barsize: 24,
      clearOnComplete: false,
      hideCursor: true,
      noTTYOutput: true,
      stream: process.stderr,
    },
    cliProgress.Presets.shades_classic,
  );

  bar.start(items.length, 0);
  items.forEach((item, index) => {
    handler(item, index);
    bar.update(index + 1);
  });
  bar.stop();
}

module.exports = { runProgressBar };
