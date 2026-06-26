#!/usr/bin/env node

import readline from 'node:readline';
import { stdin as input, stdout as output, stderr } from 'node:process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const DEFAULT_ENDPOINT = 'https://us-central1-logicnotes-78e42.cloudfunctions.net/mcp';
const PROTOCOL_VERSION = '2025-11-25';

function packageVersion() {
  try {
    const here = dirname(fileURLToPath(import.meta.url));
    const pkg = JSON.parse(readFileSync(join(here, '..', 'package.json'), 'utf8'));
    return pkg.version || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

function parseArgs(argv) {
  const options = {
    endpoint: process.env.LOGICNOTES_MCP_ENDPOINT || DEFAULT_ENDPOINT,
    token: process.env.LOGICNOTES_MCP_TOKEN || ''
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--version' || arg === '-v') {
      options.version = true;
    } else if (arg === '--endpoint') {
      options.endpoint = argv[index + 1] || '';
      index += 1;
    } else if (arg.startsWith('--endpoint=')) {
      options.endpoint = arg.slice('--endpoint='.length);
    } else if (arg === '--token') {
      options.token = argv[index + 1] || '';
      index += 1;
    } else if (arg.startsWith('--token=')) {
      options.token = arg.slice('--token='.length);
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  options.endpoint = String(options.endpoint || '').trim();
  options.token = String(options.token || '').trim();
  return options;
}

function printHelp() {
  output.write(`LogicNotes MCP Server ${packageVersion()}

Read-only stdio bridge for the hosted LogicNotes MCP endpoint.

Usage:
  logicnotes-mcp [--endpoint URL] [--token TOKEN]

Environment:
  LOGICNOTES_MCP_TOKEN      Required. Create this in LogicNotes Settings > AI Agents.
  LOGICNOTES_MCP_ENDPOINT   Optional. Defaults to production:
                            ${DEFAULT_ENDPOINT}

Tools exposed by LogicNotes:
  search_notes
  fetch_note
  fetch_transcript
  list_action_items

Example:
  LOGICNOTES_MCP_TOKEN=lnmcp_... npx -y logicnotes-mcp-server
`);
}

function getMessageId(message) {
  if (message && Object.prototype.hasOwnProperty.call(message, 'id')) return message.id;
  return null;
}

function jsonRpcError(id, code, message, data) {
  const error = { code, message };
  if (data !== undefined) error.data = data;
  return { jsonrpc: '2.0', id, error };
}

function writeJson(message) {
  output.write(`${JSON.stringify(message)}\n`);
}

function validateStartup(options) {
  if (!options.endpoint || !/^https?:\/\//.test(options.endpoint)) {
    throw new Error('LOGICNOTES_MCP_ENDPOINT must be a valid HTTP(S) URL.');
  }
  if (!options.token) {
    throw new Error('LOGICNOTES_MCP_TOKEN is required. Create a token in LogicNotes Settings > AI Agents.');
  }
  if (!options.token.startsWith('lnmcp_') && !options.token.startsWith('eyJ')) {
    throw new Error('LOGICNOTES_MCP_TOKEN must be a LogicNotes MCP token or Firebase bearer token.');
  }
}

async function forwardMessage(endpoint, token, message) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'MCP-Protocol-Version': PROTOCOL_VERSION
    },
    body: JSON.stringify(message)
  });

  const bodyText = await response.text();
  if (!bodyText.trim()) {
    return null;
  }

  let parsed;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    return jsonRpcError(getMessageId(message), -32603, 'LogicNotes MCP returned a non-JSON response.', {
      status: response.status,
      body: bodyText.slice(0, 500)
    });
  }

  return parsed;
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    stderr.write(`${error.message}\n`);
    process.exitCode = 1;
    return;
  }

  if (options.help) {
    printHelp();
    return;
  }

  if (options.version) {
    output.write(`${packageVersion()}\n`);
    return;
  }

  try {
    validateStartup(options);
  } catch (error) {
    stderr.write(`${error.message}\n`);
    process.exitCode = 1;
    return;
  }

  const rl = readline.createInterface({ input, crlfDelay: Infinity });

  for await (const line of rl) {
    if (!line.trim()) continue;

    let message;
    try {
      message = JSON.parse(line);
    } catch (error) {
      writeJson(jsonRpcError(null, -32700, 'Parse error', { message: error.message }));
      continue;
    }

    try {
      const result = await forwardMessage(options.endpoint, options.token, message);
      if (result) {
        writeJson(result);
      }
    } catch (error) {
      writeJson(jsonRpcError(getMessageId(message), -32603, 'Could not reach LogicNotes MCP endpoint.', {
        message: error.message
      }));
    }
  }
}

main().catch(error => {
  stderr.write(`${error.stack || error.message}\n`);
  process.exitCode = 1;
});
