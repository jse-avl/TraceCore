import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { createApp } from './app.js';
import { iniciarNotificaciones } from './alertas/index.js';

const port = Number(process.env.PORT ?? 3000);
const httpServer = createServer(createApp());
const io = new Server(httpServer, { cors: { origin: '*' } });

io.on('connection', (socket) => {
  socket.emit('hello', { servicio: 'tracecore-api' });
});

httpServer.listen(port, () => console.log(`API TraceCore escuchando en :${port}`));
iniciarNotificaciones();
