import { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, QrCode, Search } from 'lucide-react';
import { useDemo } from '../../config/modoDemo.js';
import { AlertBanner } from '../ui/AlertBanner.jsx';
import { Button } from '../ui/Button.jsx';
import { Input } from '../ui/Input.jsx';

/**
 * Lector QR con cámara trasera (`jsQR` + `BarcodeDetector` si existe)
 * y entrada manual como alternativa (UX-O2, AC-21).
 */
export function EscanerQR({ onCodigoDetectado }) {
  const demo = useDemo();
  const ENVIOS_DEMO = demo?.ENVIOS_DEMO ?? [];
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const rafRef = useRef(null);

  const [camaraActiva, setCamaraActiva] = useState(false);
  const [errorCamara, setErrorCamara] = useState('');
  const [codigoManual, setCodigoManual] = useState('');

  const detenerCamara = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCamaraActiva(false);
  };

  useEffect(() => () => detenerCamara(), []);

  const iniciarCamara = async () => {
    setErrorCamara('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorCamara('Tu navegador no admite acceso a cámara; usa el código manual.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCamaraActiva(true);

      const detector =
        typeof window !== 'undefined' && 'BarcodeDetector' in window
          ? new window.BarcodeDetector({ formats: ['qr_code'] })
          : null;

      const escanearCuadro = async () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (!video || !canvas || !streamRef.current) return;

        if (video.readyState >= 2 && video.videoWidth > 0) {
          if (detector) {
            try {
              const codigos = await detector.detect(video);
              if (codigos.length > 0 && codigos[0].rawValue) {
                detenerCamara();
                onCodigoDetectado(codigos[0].rawValue.trim());
                return;
              }
            } catch {
              // Respaldo a jsQR
            }
          }

          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const qr = jsQR(imageData.data, imageData.width, imageData.height);
          if (qr?.data) {
            detenerCamara();
            onCodigoDetectado(qr.data.trim());
            return;
          }
        }
        rafRef.current = requestAnimationFrame(escanearCuadro);
      };

      rafRef.current = requestAnimationFrame(escanearCuadro);
    } catch {
      setErrorCamara('No se concedió permiso de cámara o no hay cámara disponible.');
      detenerCamara();
    }
  };

  const handleManual = (e) => {
    e.preventDefault();
    if (!codigoManual.trim()) return;
    onCodigoDetectado(codigoManual.trim().toUpperCase());
  };

  return (
    <div className="tc-stack">
      <div
        style={{
          position: 'relative',
          borderRadius: 'var(--tc-radius-md)',
          overflow: 'hidden',
          background: '#0f172a',
          color: '#ffffff',
          minHeight: camaraActiva ? 240 : 168,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 16,
          gap: 12,
        }}
      >
        <video
          ref={videoRef}
          playsInline
          muted
          style={{
            display: camaraActiva ? 'block' : 'none',
            width: '100%',
            maxHeight: 280,
            objectFit: 'cover',
            borderRadius: 'var(--tc-radius-sm)',
          }}
        />
        <canvas ref={canvasRef} style={{ display: 'none' }} />

        {!camaraActiva && (
          <>
            <QrCode size={42} color="#93c5fd" aria-hidden="true" />
            <p style={{ margin: 0, textAlign: 'center', fontSize: '0.92rem', color: '#e2e8f0' }}>
              Activa la cámara trasera para leer la etiqueta QR del paquete.
            </p>
            <Button onClick={iniciarCamara}>
              <Camera size={18} aria-hidden="true" />
              <span>Activar cámara QR</span>
            </Button>
          </>
        )}

        {camaraActiva && (
          <Button variant="secondary" onClick={detenerCamara}>
            <CameraOff size={18} aria-hidden="true" />
            <span>Detener cámara</span>
          </Button>
        )}
      </div>

      {errorCamara && (
        <AlertBanner tono="warning" title="Cámara no disponible">
          {errorCamara}
        </AlertBanner>
      )}

      <form onSubmit={handleManual} className="tc-stack">
        <div className="tc-row" style={{ alignItems: 'flex-end' }}>
          <div style={{ flex: '1 1 180px' }}>
            <Input
              label="Código manual del envío"
              placeholder="Ej. TC-0001"
              value={codigoManual}
              onChange={(e) => setCodigoManual(e.target.value)}
            />
          </div>
          <Button type="submit" variant="secondary">
            <Search size={18} aria-hidden="true" />
            <span>Buscar</span>
          </Button>
        </div>

        <div className="tc-row" aria-label="Códigos QR de demostración">
          <span style={{ fontSize: '0.82rem', color: 'var(--tc-text-muted)' }}>
            Simular escaneo QR:
          </span>
          {ENVIOS_DEMO.map((envio) => (
            <Button
              key={envio.id}
              variant="ghost"
              className="tc-mono"
              onClick={() => onCodigoDetectado(envio.codigo)}
              style={{ border: '1px solid var(--tc-border)', padding: '6px 12px' }}
            >
              {envio.codigo}
            </Button>
          ))}
        </div>
      </form>
    </div>
  );
}
