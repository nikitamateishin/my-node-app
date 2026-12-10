'use strict';

// Сборка автономного бинарника: esbuild (бандл) + Node.js SEA + postject.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const run = (args, cwd = root) => execFileSync(process.execPath, args, { cwd, stdio: 'inherit' });

fs.mkdirSync(dist, { recursive: true });

console.log('1/4 Bundling CLI...');
run([
  path.join(root, 'node_modules', 'esbuild', 'bin', 'esbuild'),
  'bin/my-cli.js',
  '--bundle',
  '--platform=node',
  '--target=node20',
  '--format=cjs',
  '--outfile=dist/my-cli-bundle.cjs',
]);

console.log('2/4 Preparing SEA blob...');
run(['--experimental-sea-config', 'sea-config.json']);

console.log('3/4 Copying node executable...');
const binary = path.join(dist, 'my-cli.exe');
fs.copyFileSync(process.execPath, binary);

console.log('4/4 Injecting blob...');
run([
  path.join(root, 'node_modules', 'postject', 'dist', 'cli.js'),
  binary,
  'NODE_SEA_BLOB',
  path.join(dist, 'sea-prep.blob'),
  '--sentinel-fuse',
  'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2',
]);

console.log(`Binary ready: ${binary}`);
