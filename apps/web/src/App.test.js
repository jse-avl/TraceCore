import { test, expect } from 'vitest';
import { TITULO } from './App.jsx';

test('el título de la app es TraceCore', () => {
  expect(TITULO).toBe('TraceCore');
});
