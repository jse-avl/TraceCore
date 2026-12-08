// Genera un video y4m con un código QR para la cámara falsa de Chromium
// (--use-file-for-fake-video-capture): así el escaneo del operador usa la ruta real de jsQR.
import QRCode from 'qrcode';

/** Plano de luminancia (Y) con el QR centrado, módulos de `escala` px y zona silenciosa de 4 módulos. */
export function planoLuminancia(texto, { lado = 320 } = {}) {
  const qr = QRCode.create(texto, { errorCorrectionLevel: 'M' });
  const n = qr.modules.size;
  const total = n + 8;
  const escala = Math.max(1, Math.floor(lado / total));
  const y = Buffer.alloc(lado * lado, 235); // blanco
  const origen = Math.floor((lado - total * escala) / 2) + 4 * escala;
  for (let fila = 0; fila < n; fila++) {
    for (let col = 0; col < n; col++) {
      if (!qr.modules.get(fila, col)) continue;
      for (let dy = 0; dy < escala; dy++) {
        const base = (origen + fila * escala + dy) * lado + origen + col * escala;
        y.fill(16, base, base + escala); // negro
      }
    }
  }
  return y;
}

/** Archivo y4m (4:2:0) con `cuadros` copias del QR. */
export function crearY4M(texto, { lado = 320, cuadros = 5 } = {}) {
  const y = planoLuminancia(texto, { lado });
  const croma = Buffer.alloc((lado / 2) * (lado / 2), 128);
  const partes = [Buffer.from(`YUV4MPEG2 W${lado} H${lado} F10:1 Ip A1:1 C420jpeg\n`)];
  for (let i = 0; i < cuadros; i++) partes.push(Buffer.from('FRAME\n'), y, croma, croma);
  return Buffer.concat(partes);
}
