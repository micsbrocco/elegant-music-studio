import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { misComprasPaginaRequest } from '../services/pagoService';

const METODOS = {
  mercadopago: 'Mercado Pago',
  simulado: 'Compra de prueba',
};

const ESTADOS_APROBADOS = ['aprobado', 'simulado_aprobado'];

function formatearMonto(valor) {
  return Number(valor).toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
}

function formatearFecha(fecha) {
  return new Date(fecha).toLocaleDateString('es-AR', { day: 'numeric', month: 'short', year: 'numeric' });
}

function etiquetaEstado(estado) {
  if (ESTADOS_APROBADOS.includes(estado)) return 'Aprobado';
  return estado ? estado.charAt(0).toUpperCase() + estado.slice(1).replace(/_/g, ' ') : '—';
}

// Historial de compras: se muestra en la pestaña "Historial de compras" de Mi cuenta.
export function HistorialCompras() {
  // Se piden de a 3 al servidor; las flechas traen la página anterior o la siguiente
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    setCargando(true);
    setError('');
    misComprasPaginaRequest(pagina, POR_PAGINA)
      .then((d) => { if (vigente) setDatos(d); })
      .catch(() => { if (vigente) setError('No se pudieron cargar tus compras'); })
      .finally(() => { if (vigente) setCargando(false); });
    return () => { vigente = false; };
  }, [pagina]);

  if (!datos && cargando) return <p className="modal-texto-suave">Cargando...</p>;
  if (error && !datos) return <div className="error-box">{error}</div>;
  if (!datos || datos.total === 0) {
    return (
      <div className="modal-vacio">
        <p className="modal-texto-suave">Cuando compres un curso, vas a ver acá el detalle de cada pago.</p>
        <Link to="/cursos" className="btn btn-primary">Ver catálogo</Link>
      </div>
    );
  }

  const { compras, total, totalPaginas, montoTotal } = datos;
  const desde = (pagina - 1) * POR_PAGINA + 1;
  const hasta = desde + compras.length - 1;

  return (
    <>
      <p className="modal-texto-suave modal-compras-resumen">
        {total} compra{total === 1 ? '' : 's'} · Total {formatearMonto(montoTotal)}
      </p>
      <ul className={`modal-compras-lista ${cargando ? 'cargando' : ''}`}>
        {compras.map((compra) => (
          <li key={compra.id} className="modal-compra">
            <div className="modal-compra-thumb">
              {compra.curso.imagenPortada && <img src={compra.curso.imagenPortada} alt="" />}
            </div>
            <div className="modal-compra-info">
              <Link to={`/cursos/${compra.curso.id}`} className="modal-compra-titulo">{compra.curso.titulo}</Link>
              <p className="modal-compra-meta">
                {formatearFecha(compra.fechaPago)} · {METODOS[compra.metodo] || compra.metodo}
              </p>
            </div>
            <div className="modal-compra-lado">
              <span className="modal-compra-monto">{formatearMonto(compra.monto)}</span>
              <span className={`modal-compra-estado ${ESTADOS_APROBADOS.includes(compra.estado) ? 'modal-compra-estado--ok' : ''}`}>
                {etiquetaEstado(compra.estado)}
              </span>
            </div>
          </li>
        ))}
      </ul>
      {error && <p className="cuenta-error-chico">{error}</p>}
      {totalPaginas > 1 && (
        <nav className="modal-compras-paginas" aria-label="Páginas del historial">
          <button type="button" className="modal-compras-flecha" onClick={() => setPagina((p) => p - 1)} disabled={pagina <= 1 || cargando} aria-label="Compras más nuevas">
            <IconoFlecha izquierda />
          </button>
          <span className="modal-compras-rango">{desde}–{hasta} de {total}</span>
          <button type="button" className="modal-compras-flecha" onClick={() => setPagina((p) => p + 1)} disabled={pagina >= totalPaginas || cargando} aria-label="Compras más viejas">
            <IconoFlecha />
          </button>
        </nav>
      )}
    </>
  );
}

const POR_PAGINA = 3;

function IconoFlecha({ izquierda = false }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={izquierda ? 'M15 18l-6-6 6-6' : 'M9 18l6-6-6-6'} />
    </svg>
  );
}

export default HistorialCompras;
