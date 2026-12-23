import { TIPOS_DE_RUTINA } from '../data/funcional.js'
import Icono from './Icono.jsx'

// Primer paso de "Nueva rutina": entrenamiento en sala o funcional. De
// eso dependen los pasos que siguen y cómo se arma la rutina.
export default function SelectorTipoRutina({ elegido, onElegir }) {
  return (
    <div className="tipos-de-rutina">
      {TIPOS_DE_RUTINA.map(({ id, nombre, icono, texto }) => (
        <button
          key={id}
          type="button"
          className={elegido === id ? 'tipo-de-rutina tipo-de-rutina-activo' : 'tipo-de-rutina'}
          aria-pressed={elegido === id}
          onClick={() => onElegir(id)}
        >
          <span className="tipo-de-rutina-icono">
            <Icono nombre={icono} tamano={26} />
          </span>
          <span className="tipo-de-rutina-textos">
            <strong>{nombre}</strong>
            <span>{texto}</span>
          </span>
          <span className="tarjeta-flecha" aria-hidden="true">
            ›
          </span>
        </button>
      ))}
    </div>
  )
}
