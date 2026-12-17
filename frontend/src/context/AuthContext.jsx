import { createContext, useState, useContext, useEffect, useRef } from 'react';
import { guardarToken, renovarSesion, cerrarSesionServidor, esperarArranque } from '../services/api';

const AuthContext = createContext();

// La sesión ya no se guarda en localStorage: el navegador tiene una cookie
// httpOnly y, al abrir la página, se le pide al backend quién es el usuario.
export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(true);
  // Avisa a las otras pestañas abiertas cuando se cierra la sesión
  const canal = useRef(null);

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined;
    const c = new BroadcastChannel('elegant-sesion');
    c.onmessage = (e) => {
      if (e.data === 'cerrada') {
        guardarToken(null);
        setUsuario(null);
      }
    };
    canal.current = c;
    return () => c.close();
  }, []);

  useEffect(() => {
    // Restos de la versión anterior, que guardaba el token en el navegador
    try {
      localStorage.removeItem('token');
      localStorage.removeItem('usuario');
    } catch {
      // sin storage no hay nada que limpiar
    }

    const promesa = renovarSesion().then((sesion) => {
      if (sesion) setUsuario(sesion.usuario);
      setCargando(false);
    });
    esperarArranque(promesa);
  }, []);

  // Actualiza solo algunos datos del usuario en sesión (por ejemplo, la foto
  // después de editar el perfil) sin tener que volver a iniciar sesión.
  function actualizarUsuario(cambios) {
    setUsuario((prev) => (prev ? { ...prev, ...cambios } : prev));
  }

  function login(usuarioData, token) {
    guardarToken(token);
    setUsuario(usuarioData);
  }

  function logout() {
    cerrarSesionServidor();
    setUsuario(null);
    canal.current?.postMessage('cerrada');
  }

  return (
    <AuthContext.Provider value={{ usuario, login, logout, cargando, actualizarUsuario }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
