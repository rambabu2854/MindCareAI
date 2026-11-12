const { readdirSync, readFileSync, lstatSync } = require('node:fs');
const { resolve, relative, join } = require('node:path');
const { execFileSync } = require('node:child_process');
const root = resolve(__dirname, '..');
const skip = new Set(['.git', 'node_modules', '.next', '.next-v2', 'dist', 'logs', 'evaluation-results', 'coverage', 'runtime', '__pycache__']);
const protectedPath = /(^|\/)(?:\.env(?:\..+)?|\.local-login\.txt|\.npmrc|[^/]+\.(?:db(?:-(?:wal|shm|journal))?|sqlite3?|pem|key|pfx|p12|log))$/i;
const template = /(^|\/)\.env\.example$/;
const failures = [];
let paths = [];
let tracked = false;
try {
  const top = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  if (resolve(top) === root) {
    paths = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean);
    tracked = paths.length > 0;
  }
} catch { /* Source ZIPs work before git init. */ }
if (!tracked) {
  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name), rel = relative(root, path).replaceAll('\\', '/');
      if (skip.has(entry.name)) continue;
      if (entry.isSymbolicLink()) { failures.push(`${rel}: symbolic links are not allowed in the release source`); continue; }
      if (entry.isDirectory()) walk(path);
      else if (!protectedPath.test(rel) || template.test(rel)) paths.push(rel);
    }
  }
  walk(root);
}
for (const rel of paths) {
  if ((protectedPath.test(rel) && !template.test(rel)) || rel.split('/').some(p => skip.has(p))) {
    failures.push(`${rel}: secret, data, or generated path is tracked`); continue;
  }
  const path = resolve(root, rel);
  if (!relative(root, path) || relative(root, path).startsWith('..') || lstatSync(path).isSymbolicLink()) { failures.push(`${rel}: invalid source path`); continue; }
  const content = readFileSync(path);
  if (content.includes(0)) continue;
  const text = content.toString('utf8');
  const suspicious = [
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /\bgh[pousr]_[A-Za-z0-9]{30,}\b/,
    /\bgithub_pat_[A-Za-z0-9_]{40,}\b/,
    /\bsk-(?:proj-|svcacct-)?[A-Za-z0-9_-]{40,}\b/,
    /\bAKIA[A-Z0-9]{16}\b/,
  ];
  if (suspicious.some(pattern => pattern.test(text))) failures.push(`${rel}: possible embedded credential (value withheld)`);
}
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
else console.log(`Repository hygiene passed for ${paths.length} ${tracked ? 'tracked' : 'source'} files. This check does not replace a full secret/security review.`);
