#!/usr/bin/env node

import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const server = JSON.parse(readFileSync(new URL('../server.json', import.meta.url), 'utf8'));

const failures = [];

if (pkg.name !== 'logicnotes-mcp-server') failures.push('package.json name must be logicnotes-mcp-server.');
if (pkg.version !== server.version) failures.push('package.json version must match server.json version.');
if (pkg.mcpName !== server.name) failures.push('package.json mcpName must match server.json name.');
if (!server.repository?.url?.includes('github.com/sharveen22/logicnotes-mcp-server')) {
  failures.push('server.json repository URL must point at the public GitHub repo.');
}
if (server.packages?.[0]?.identifier !== pkg.name) failures.push('server.json package identifier must match package name.');
if (server.packages?.[0]?.version !== pkg.version) failures.push('server.json package version must match package version.');

try {
  execFileSync('npm', ['view', pkg.name, 'version'], { stdio: 'pipe' });
  failures.push(`npm package ${pkg.name} already exists. Bump/reconcile before first publish.`);
} catch {
  // npm exits non-zero for missing packages, which is expected before first publish.
}

if (failures.length > 0) {
  console.error('Publish readiness failed:');
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}

console.log('Publish readiness checks passed.');
console.log('');
console.log('Next manual/external steps:');
console.log('1. Create public GitHub repo: gh repo create sharveen22/logicnotes-mcp-server --public --source=. --remote=origin --push');
console.log('2. Publish npm package: npm publish --access public');
console.log('3. Publish MCP Registry metadata: npm run prepare:mcp-registry, then run mcp-publisher login/publish.');
console.log('4. Submit Smithery/Glama/MCP Market using the public repo URL.');
