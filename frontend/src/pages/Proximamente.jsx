import { Link } from 'react-router-dom';
import logoElegant from '../assets/logo-elegant.png';

// Se muestra en lugar del catálogo, los cursos, el carrito y el registro
// mientras el sitio está en modo "Próximamente".
function Proximamente() {
  return (
    <section className="proxima-page">
      <div className="proxima-card">
        <img src={logoElegant} alt="Elegant Music Studio" className="proxima-logo" />
        <div className="proxima-ecualizador" aria-hidden="true">
          {Array.from({ length: 7 }).map((_, i) => <span key={i} style={{ animationDelay: `${i * 0.12}s` }} />)}
        </div>
        <h1 className="proxima-titulo">Próximamente</h1>
        <p className="proxima-texto">Estamos preparando los cursos.</p>
        <Link to="/" className="proxima-boton">
          Volver al inicio
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </Link>
      </div>
    </section>
  );
}

export default Proximamente;
