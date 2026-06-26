## Server Name

LogicNotes

## Description

LogicNotes MCP gives AI agents read-only access to the authenticated user's completed LogicNotes meeting notes, summaries, action items, transcripts, and CRM sync context.

LogicNotes is built for sales people who meet customers face to face. Users record in-person meetings on iPhone, get clean AI summaries and follow-ups, and sync everything automatically to Salesforce, HubSpot, Zoho CRM, Dynamics 365, or Google Sheets.

## Features

- Search completed meeting notes with `search_notes`
- Fetch one structured meeting note with `fetch_note`
- Fetch transcripts with `fetch_transcript` when transcript scope is enabled
- List promised follow-ups and action items with `list_action_items`
- User-scoped token auth
- Read-only by design
- No CRM, Sheets, calendar, or note mutation

## Connection

Install with npm:

```sh
npx -y logicnotes-mcp-server
```

Claude Desktop config:

```json
{
  "mcpServers": {
    "logicnotes": {
      "command": "npx",
      "args": ["-y", "logicnotes-mcp-server"],
      "env": {
        "LOGICNOTES_MCP_TOKEN": "lnmcp_your_token_here"
      }
    }
  }
}
```

Users create a token in LogicNotes Settings > AI Agents.

## Repository

https://github.com/sharveen22/logicnotes-mcp-server

## Website

https://uselogicnotes.com/
