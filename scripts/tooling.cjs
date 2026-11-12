const { existsSync, readdirSync } = require('node:fs');
const { join, dirname } = require('node:path');
const { execFileSync } = require('node:child_process');

function npmCli() {
  const candidates = [
    process.env.npm_execpath,
    join(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js'),
    join(dirname(process.execPath), '../lib/node_modules/npm/bin/npm-cli.js'),
    join(process.env.ProgramFiles || 'C:\\Program Files', 'nodejs/node_modules/npm/bin/npm-cli.js'),
  ];
  const candidate = candidates.find(path => path && existsSync(path));
  if (!candidate) throw new Error('npm was not found. Install Node.js with npm, or run this through npm run setup.');
  return candidate;
}

function runNode(cwd, args, env = process.env) {
  execFileSync(process.execPath, args, { cwd, env, stdio: 'inherit', windowsHide: true });
}

function localEngineEnv(server, env = process.env) {
  const dir = join(server, 'node_modules/@prisma/engines');
  if (!existsSync(dir)) return { ...env };
  const files = readdirSync(dir);
  const schema = files.find(name => name.startsWith('schema-engine-') && !name.endsWith('.sha256'));
  const query = files.find(name => /(?:query_engine|libquery_engine).*\.node$/.test(name));
  return { ...env, ...(schema ? { PRISMA_SCHEMA_ENGINE_BINARY: join(dir, schema) } : {}), ...(query ? { PRISMA_QUERY_ENGINE_LIBRARY: join(dir, query) } : {}) };
}
module.exports = { npmCli, runNode, localEngineEnv };
