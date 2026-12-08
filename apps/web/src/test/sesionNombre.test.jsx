import { describe, test, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AuthProvider, useAuth } from '../context/AuthContext.jsx';

const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, '');
const jwt = (payload) => `${b64({ alg: 'HS256' })}.${b64(payload)}.firma`;
const vigente = () => Math.floor(Date.now() / 1000) + 3600;

function Nombre() {
  const { usuario } = useAuth();
  return <p>{usuario ? usuario.nombre : 'sin sesión'}</p>;
}
const montar = () => render(<AuthProvider><Nombre /></AuthProvider>);

describe('Sesión restaurada tras recargar (HU-11, AC-33)', () => {
  beforeEach(() => localStorage.clear());

  test('el nombre guardado en el login se recupera aunque el JWT no lo incluya', () => {
    localStorage.setItem('tracecore_token', jwt({ sub: 'u1', rol: 'supervisor', exp: vigente() }));
    localStorage.setItem('tracecore_usuario', JSON.stringify({ id: 'u1', nombre: 'Supervisor Demo', email: 's@x.test', rol: 'supervisor' }));
    montar();
    expect(screen.getByText('Supervisor Demo')).toBeInTheDocument();
  });

  test('un usuario guardado de otra cuenta no se aplica al token', () => {
    localStorage.setItem('tracecore_token', jwt({ sub: 'u2', rol: 'cliente', exp: vigente() }));
    localStorage.setItem('tracecore_usuario', JSON.stringify({ id: 'u1', nombre: 'Otra Persona' }));
    montar();
    expect(screen.getByText('Usuario')).toBeInTheDocument();
  });

  test('sin usuario guardado se mantiene el respaldo "Usuario"', () => {
    localStorage.setItem('tracecore_token', jwt({ sub: 'u1', rol: 'operador', exp: vigente() }));
    montar();
    expect(screen.getByText('Usuario')).toBeInTheDocument();
  });

  test('un token vencido limpia también el usuario guardado', () => {
    localStorage.setItem('tracecore_token', jwt({ sub: 'u1', rol: 'operador', exp: 1 }));
    localStorage.setItem('tracecore_usuario', JSON.stringify({ id: 'u1', nombre: 'X' }));
    montar();
    expect(screen.getByText('sin sesión')).toBeInTheDocument();
    expect(localStorage.getItem('tracecore_usuario')).toBeNull();
  });
});
