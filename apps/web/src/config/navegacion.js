import {
  QrCode,
  ClipboardCheck,
  WifiOff,
  Package,
  Bell,
  LayoutDashboard,
  AlertTriangle,
  FileBarChart,
} from 'lucide-react';

export const RUTA_INICIO_POR_ROL = {
  operador: '/operador',
  cliente: '/cliente',
  supervisor: '/supervisor',
};

/**
 * Menú estricto por rol según docs/specs/ux-ui.md (AC-33).
 * Cada rol solo ve las rutas y pantallas que le corresponden.
 */
export const NAVEGACION_POR_ROL = {
  operador: [
    { to: '/operador', label: 'Escanear', icon: QrCode, end: true },
    { to: '/operador/registrar', label: 'Registrar', icon: ClipboardCheck },
    { to: '/operador/cola', label: 'Sin conexión', icon: WifiOff },
  ],
  cliente: [
    { to: '/cliente', label: 'Mis envíos', icon: Package, end: true },
    { to: '/cliente/avisos', label: 'Avisos', icon: Bell },
  ],
  supervisor: [
    { to: '/supervisor', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/supervisor/envios', label: 'Envíos', icon: Package },
    { to: '/supervisor/alertas', label: 'Alertas', icon: AlertTriangle },
    { to: '/supervisor/informes', label: 'Informes', icon: FileBarChart },
  ],
};
