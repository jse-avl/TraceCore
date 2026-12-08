import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { AccesoDenegadoPage } from '../../pages/AccesoDenegadoPage.jsx';

export function RutaProtegida({ roles, children }) {
  const { autenticado, usuario } = useAuth();

  if (!autenticado) {
    return <Navigate to="/login" replace />;
  }

  if (roles && !roles.includes(usuario.rol)) {
    return <AccesoDenegadoPage rolActual={usuario.rol} rolesRequeridos={roles} />;
  }

  return children;
}
