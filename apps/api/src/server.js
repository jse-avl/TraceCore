import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { createApp } from './app.js';
import { cargarConfig } from './config.js';
import { crearPool } from './db.js';
import { iniciarNotificaciones } from './alertas/index.js';

const config = cargarConfig();
const db = crearPool(config.databaseUrl);
const httpServer = createServer(createApp({ db, config }));
const io = new Server(httpServer, { cors: { origin: '*' } });

io.on('connection', (socket) => {
  socket.emit('hello', { servicio: 'tracecore-api' });
});

httpServer.listen(config.port, () => console.log(`API TraceCore escuchando en :${config.port}`));
iniciarNotificaciones({ db });
