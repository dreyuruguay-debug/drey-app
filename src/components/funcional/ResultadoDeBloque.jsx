import CasilleroNumero from '../entrenar/CasilleroNumero.jsx'
import { camposDeResultado } from '../../utils/entrenarFuncional.js'

// Los números de lo que hizo en un bloque funcional (rondas, reps o
// minutos), con − y +, o escritos tocando el número. Lo usan el modo
// entrenar al terminar el bloque y la corrección de un entrenamiento
// guardado.
//   bloque: { metodo, config }. resultado: { rondas, reps } o { minutos }.
//   onCambiar(campo, valor).
export default function ResultadoDeBloque({ bloque, resultado, onCambiar }) {
  return (
    <div className="funcional-resultado">
      {camposDeResultado(bloque).map(({ campo, etiqueta, maximo }) => {
        const valor = Number(resultado?.[campo]) || 0
        return (
          <div key={campo} className="funcional-resultado-fila">
            <span>{etiqueta}</span>
            <div className="entrenar-stepper">
              <button
                type="button"
                onClick={() => onCambiar(campo, valor - 1)}
                disabled={valor <= 0}
                aria-label={`${etiqueta}: restar uno`}
              >
                −
              </button>
              <CasilleroNumero
                valor={valor}
                campo="reps"
                etiqueta={etiqueta}
                enVivo
                onFijar={(numero) => onCambiar(campo, numero)}
              />
              <button
                type="button"
                onClick={() => onCambiar(campo, valor + 1)}
                disabled={valor >= maximo}
                aria-label={`${etiqueta}: sumar uno`}
              >
                +
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
