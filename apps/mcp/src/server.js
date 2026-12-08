#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { TOOLS } from './tools.js';

const server = new McpServer({ name: 'tracecore', version: '0.0.0' });

for (const t of TOOLS) {
  server.tool(t.name, t.description, async () => ({
    content: [{ type: 'text', text: `${t.name}: no implementado todavía` }],
  }));
}

await server.connect(new StdioServerTransport());
