import { createServer } from 'node:http';
import { EventEmitter } from 'node:events';
import { createApp } from './app.js';
import { cargarConfig } from './config.js';
import { crearPool } from './db.js';
import { crearTiempoReal } from './tiempo-real.js';
import { iniciarNotificaciones } from './alertas/index.js';

const config = cargarConfig();
const db = crearPool(config.databaseUrl);
const bus = new EventEmitter();
const httpServer = createServer(createApp({ db, config, bus }));
crearTiempoReal({ httpServer, bus, db, config });

httpServer.listen(config.port, () => console.log(`API TraceCore escuchando en :${config.port}`));
iniciarNotificaciones({ db });
