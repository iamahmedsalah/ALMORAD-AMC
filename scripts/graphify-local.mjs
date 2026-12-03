import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const localBin = new URL(process.platform === 'win32' ? '../.tmp/graphify-bin/graphify.exe' : '../.tmp/graphify-bin/graphify', import.meta.url);
const output = fileURLToPath(new URL('../docs/graphify-out', import.meta.url));
const [command = 'update', ...args] = process.argv.slice(2);
const environment = {...process.env, GRAPHIFY_OUT: output, PYTHONUTF8: '1', PYTHONUNBUFFERED: '1'};
const allowed = new Set(['update', 'watch', 'query', 'path', 'explain', 'affected', 'section']);

if (command === 'install') {
  const result = spawnSync('uv', ['tool', 'install', 'graphifyy[watch]==0.9.125', ...args], {
    cwd: root, stdio: 'inherit', env: {
      ...environment,
      UV_CACHE_DIR: fileURLToPath(new URL('../.tmp/graphify-uv-cache', import.meta.url)),
      UV_TOOL_DIR: fileURLToPath(new URL('../.tmp/graphify-tools', import.meta.url)),
      UV_TOOL_BIN_DIR: fileURLToPath(new URL('../.tmp/graphify-bin', import.meta.url)),
    },
  });
  if (result.error) console.error(result.error.message);
  process.exitCode = result.status ?? 1;
} else if (allowed.has(command)) {
  const cliArgs = command === 'watch' || command === 'update' ? [command, '.', ...args] : [command, ...args];
  const result = spawnSync(fileURLToPath(localBin), cliArgs, {cwd: root, stdio: 'inherit', env: environment});
  if (result.error) console.error(`${result.error.message}\nRun pnpm graphify install to install Graphify locally.`);
  process.exitCode = result.status ?? 1;
} else {
  console.error('Use install, update, watch, query, path, explain, affected, or section.');
  process.exitCode = 1;
}
