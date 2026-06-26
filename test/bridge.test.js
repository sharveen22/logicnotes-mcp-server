import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import http from 'node:http';
import { once } from 'node:events';
import test from 'node:test';

function readJsonLine(stream) {
  return new Promise((resolve, reject) => {
    let buffer = '';
    const onData = chunk => {
      buffer += chunk.toString();
      const newlineIndex = buffer.indexOf('\n');
      if (newlineIndex === -1) return;
      cleanup();
      resolve(JSON.parse(buffer.slice(0, newlineIndex)));
    };
    const onError = error => {
      cleanup();
      reject(error);
    };
    const cleanup = () => {
      stream.off('data', onData);
      stream.off('error', onError);
    };
    stream.on('data', onData);
    stream.on('error', onError);
  });
}

async function createMockEndpoint(handler) {
  const server = http.createServer(async (req, res) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    req.on('end', async () => {
      await handler(req, res, body);
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  return {
    url: `http://127.0.0.1:${address.port}/mcp`,
    close: () => new Promise(resolve => server.close(resolve))
  };
}

test('forwards JSON-RPC requests to the LogicNotes endpoint with bearer auth', async () => {
  const seen = [];
  const endpoint = await createMockEndpoint((req, res, body) => {
    seen.push({
      method: req.method,
      authorization: req.headers.authorization,
      protocol: req.headers['mcp-protocol-version'],
      body: JSON.parse(body)
    });

    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({
      jsonrpc: '2.0',
      id: seen[0].body.id,
      result: {
        protocolVersion: '2025-11-25',
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'logicnotes-meeting-intelligence', version: '0.1.0' }
      }
    }));
  });

  const child = spawn(process.execPath, ['./bin/logicnotes-mcp.js'], {
    cwd: new URL('..', import.meta.url),
    env: {
      ...process.env,
      LOGICNOTES_MCP_TOKEN: 'lnmcp_1234567890abcdef12345678_testtoken',
      LOGICNOTES_MCP_ENDPOINT: endpoint.url
    },
    stdio: ['pipe', 'pipe', 'pipe']
  });

  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }) + '\n');
  const response = await readJsonLine(child.stdout);
  child.kill();
  await endpoint.close();

  assert.equal(response.jsonrpc, '2.0');
  assert.equal(response.id, 1);
  assert.equal(response.result.serverInfo.name, 'logicnotes-meeting-intelligence');
  assert.equal(seen.length, 1);
  assert.equal(seen[0].method, 'POST');
  assert.equal(seen[0].authorization, 'Bearer lnmcp_1234567890abcdef12345678_testtoken');
  assert.equal(seen[0].protocol, '2025-11-25');
  assert.equal(seen[0].body.method, 'initialize');
});

test('does not print output for notification responses with empty body', async () => {
  const endpoint = await createMockEndpoint((_req, res) => {
    res.writeHead(202);
    res.end('');
  });

  const child = spawn(process.execPath, ['./bin/logicnotes-mcp.js'], {
    cwd: new URL('..', import.meta.url),
    env: {
      ...process.env,
      LOGICNOTES_MCP_TOKEN: 'lnmcp_1234567890abcdef12345678_testtoken',
      LOGICNOTES_MCP_ENDPOINT: endpoint.url
    },
    stdio: ['pipe', 'pipe', 'pipe']
  });

  let stdout = '';
  child.stdout.on('data', chunk => {
    stdout += chunk.toString();
  });

  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');
  await new Promise(resolve => setTimeout(resolve, 150));
  child.kill();
  await endpoint.close();

  assert.equal(stdout, '');
});

test('fails fast when token is missing', async () => {
  const child = spawn(process.execPath, ['./bin/logicnotes-mcp.js'], {
    cwd: new URL('..', import.meta.url),
    env: {
      ...process.env,
      LOGICNOTES_MCP_TOKEN: ''
    },
    stdio: ['pipe', 'pipe', 'pipe']
  });

  let stderr = '';
  child.stderr.on('data', chunk => {
    stderr += chunk.toString();
  });

  const [code] = await once(child, 'exit');
  assert.equal(code, 1);
  assert.match(stderr, /LOGICNOTES_MCP_TOKEN is required/);
});
