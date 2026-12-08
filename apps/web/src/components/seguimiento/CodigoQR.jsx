import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** Código QR del envío (el contenido es el `codigo`, que escanea la PWA del operador). */
export function CodigoQR({ codigo, tamano = 220 }) {
  const [src, setSrc] = useState(null);

  useEffect(() => {
    let activo = true;
    QRCode.toDataURL(codigo, { width: tamano, margin: 2, errorCorrectionLevel: 'M' })
      .then((url) => activo && setSrc(url))
      .catch(() => activo && setSrc(null));
    return () => {
      activo = false;
    };
  }, [codigo, tamano]);

  if (!src) return <div style={{ width: tamano, height: tamano }} aria-busy="true" />;
  return <img src={src} width={tamano} height={tamano} alt={`Código QR del envío ${codigo}`} className="tc-qr" />;
}
