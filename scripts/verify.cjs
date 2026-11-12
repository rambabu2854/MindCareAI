const { join } = require('node:path');
const { runNode, localEngineEnv } = require('./tooling.cjs');
const root = join(__dirname, '..');
const server = join(root, 'server');
const client = join(root, 'client');
const env = localEngineEnv(server,{ ...process.env, DATABASE_URL: 'file:./verification-unused.db', API_INTERNAL_URL: 'http://127.0.0.1:4100' });

try {
  runNode(root, ['scripts/check-repository.cjs']);
  runNode(server, ['node_modules/prisma/build/index.js', 'generate'], env);
  runNode(server, ['node_modules/typescript/bin/tsc'], env);
  runNode(server, ['--test', 'tests/integration.test.cjs', 'tests/quality.test.cjs', 'tests/source-ai.test.cjs', 'tests/clinical.test.cjs', 'tests/intelligence.test.cjs', 'tests/connection-options.test.cjs', 'tests/python-ai.test.cjs'], env);
  runNode(server, ['scripts/evaluate.cjs'], env);
  runNode(client, ['node_modules/eslint/bin/eslint.js', 'src'], env);
  runNode(client, ['node_modules/next/dist/bin/next', 'build', '--webpack'], env);
  console.log('Repository checks, backend tests, synthetic evaluation, lint, and frontend build passed.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

