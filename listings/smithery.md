# Smithery Listing Notes

Use after the public GitHub repo and npm package exist.

## Name

LogicNotes

## Description

Read-only MCP access to LogicNotes meeting notes, summaries, action items, transcripts, and CRM sync context.

## Install

```sh
npx -y logicnotes-mcp-server
```

## Environment

- `LOGICNOTES_MCP_TOKEN`: required secret token from LogicNotes Settings > AI Agents.
- `LOGICNOTES_MCP_ENDPOINT`: optional endpoint override.

## Tools

- `search_notes`
- `fetch_note`
- `fetch_transcript`
- `list_action_items`

## Repository

https://github.com/sharveen22/logicnotes-mcp-server
