import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { AppShell } from './components/layout/AppShell.jsx';
import { RutaProtegida } from './components/layout/RutaProtegida.jsx';
import { LandingPage } from './pages/LandingPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { EscanearPage } from './pages/operador/EscanearPage.jsx';
import { RegistrarEventoPage } from './pages/operador/RegistrarEventoPage.jsx';
import { ColaOfflinePage } from './pages/operador/ColaOfflinePage.jsx';
import { ClienteHomePage } from './pages/cliente/ClienteHomePage.jsx';
import { SupervisorHomePage } from './pages/supervisor/SupervisorHomePage.jsx';

export const TITULO = 'TraceCore';

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/" element={<LandingPage />} />

      <Route element={<AppShell />}>
        {/* Rutas exclusivas del operador */}
        <Route
          path="/operador"
          element={
            <RutaProtegida roles={['operador']}>
              <EscanearPage />
            </RutaProtegida>
          }
        />
        <Route
          path="/operador/registrar"
          element={
            <RutaProtegida roles={['operador']}>
              <RegistrarEventoPage />
            </RutaProtegida>
          }
        />
        <Route
          path="/operador/cola"
          element={
            <RutaProtegida roles={['operador']}>
              <ColaOfflinePage />
            </RutaProtegida>
          }
        />

        {/* Rutas exclusivas del cliente */}
        <Route
          path="/cliente"
          element={
            <RutaProtegida roles={['cliente']}>
              <ClienteHomePage vista="envios" />
            </RutaProtegida>
          }
        />
        <Route
          path="/cliente/envios/:codigo"
          element={
            <RutaProtegida roles={['cliente']}>
              <ClienteHomePage vista="detalle" />
            </RutaProtegida>
          }
        />
        <Route
          path="/cliente/avisos"
          element={
            <RutaProtegida roles={['cliente']}>
              <ClienteHomePage vista="avisos" />
            </RutaProtegida>
          }
        />

        {/* Rutas exclusivas del supervisor */}
        <Route
          path="/supervisor"
          element={
            <RutaProtegida roles={['supervisor']}>
              <SupervisorHomePage vista="dashboard" />
            </RutaProtegida>
          }
        />
        <Route
          path="/supervisor/envios"
          element={
            <RutaProtegida roles={['supervisor']}>
              <SupervisorHomePage vista="envios" />
            </RutaProtegida>
          }
        />
        <Route
          path="/supervisor/envios/:codigo"
          element={
            <RutaProtegida roles={['supervisor']}>
              <SupervisorHomePage vista="detalle" />
            </RutaProtegida>
          }
        />
        <Route
          path="/supervisor/alertas"
          element={
            <RutaProtegida roles={['supervisor']}>
              <SupervisorHomePage vista="alertas" />
            </RutaProtegida>
          }
        />
        <Route
          path="/supervisor/informes"
          element={
            <RutaProtegida roles={['supervisor']}>
              <SupervisorHomePage vista="informes" />
            </RutaProtegida>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}
