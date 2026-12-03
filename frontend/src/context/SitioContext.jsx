import { createContext, useContext, useEffect, useState } from 'react';
import { obtenerSitioRequest, actualizarSitioRequest } from '../services/sitioService';
import { useAuth } from './AuthContext';

// Interruptor "Próximamente" (se prende y apaga desde el panel, en Página de inicio).
// cursosCerrados: con Próximamente activo, la parte pública (inicio, catálogo, carrito,
// registro) muestra "Próximamente" para todos, también para el admin y los instructores.
// vistaPreviaEquipo: el admin y los instructores pueden ver los cursos desde Mis cursos.
const SitioContext = createContext({
  proximamente: false, cursosCerrados: false, vistaPreviaEquipo: false, cambiarProximamente: async () => {},
});

export function SitioProvider({ children }) {
  const { usuario } = useAuth();
  const [proximamente, setProximamente] = useState(false);

  useEffect(() => {
    obtenerSitioRequest().then((d) => setProximamente(Boolean(d.proximamente))).catch(() => {});
  }, []);

  async function cambiarProximamente(valor) {
    const d = await actualizarSitioRequest(valor);
    setProximamente(Boolean(d.proximamente));
  }

  const esEquipo = usuario?.rol === 'admin' || usuario?.rol === 'profesor';
  const valor = {
    proximamente,
    cursosCerrados: proximamente,
    vistaPreviaEquipo: proximamente && esEquipo,
    cambiarProximamente,
  };
  return <SitioContext.Provider value={valor}>{children}</SitioContext.Provider>;
}

export function useSitio() {
  return useContext(SitioContext);
}
