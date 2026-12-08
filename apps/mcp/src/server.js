#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { TOOLS, ejecutar } from './tools.js';
import { leerConfig, afirmarConfigSegura } from './config.js';
import { crearClienteApi } from './api.js';
import { pathToFileURL } from 'node:url';

/** Crea el servidor MCP. Solo habla con la API REST con un JWT de servicio; nunca con la BD (AC-66). */
export function crearServidor(config, fetchImpl = fetch) {
  const api = crearClienteApi({ apiUrl: config.apiUrl, token: config.token, fetchImpl });
  const server = new McpServer({ name: 'tracecore', version: '0.1.0' });
  for (const t of TOOLS) {
    server.tool(t.name, t.description, t.inputSchema, (args) => ejecutar(t, api, args, config));
  }
  return server;
}

// Solo arranca por stdio al ejecutarse directamente (no al importarse en pruebas).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const config = afirmarConfigSegura(leerConfig());
    await crearServidor(config).connect(new StdioServerTransport());
    // stdout es el canal MCP: los logs van a stderr y sin el token.
    console.error(`[tracecore-mcp] listo. API: ${config.apiUrl}`);
  } catch (err) {
    console.error(`[tracecore-mcp] ${err.message}`);
    process.exit(1);
  }
}
