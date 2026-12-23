import EjerciciosDelBloque from './EjerciciosDelBloque.jsx'
import ResultadoDeBloque from './ResultadoDeBloque.jsx'
import InfoMetodo from '../InfoMetodo.jsx'
import Icono from '../Icono.jsx'
import RelojCircular from '../entrenar/RelojCircular.jsx'
import { AMRAP, EMOM } from '../../data/funcional.js'
import { obtenerMetodo } from '../../data/metodos.js'
import { formatearReloj } from '../../utils/entrenamiento.js'
import { nombreDeBloque, textoDeEjercicio } from '../../utils/bloqueFuncional.js'
import { relojCorriendo } from '../../utils/reloj.js'
import {
  PREPARACION_SEG,
  TRAMO_DESCANSO,
  TRAMO_PREPARACION,
  TRAMO_TRABAJO,
} from '../../utils/entrenarFuncional.js'

// Un bloque funcional en el modo entrenar. Pasa por tres momentos:
//   1. Antes de empezar: qué hay que hacer y "Empezar".
//   2. Con el reloj: el anillo grande, qué ejercicio toca y cuál sigue.
//      En AMRAP, además, el botón "+1 ronda".
//   3. Al terminar el tiempo (o al cortarlo): el resultado, para
//      corregirlo si hace falta y seguir.
//
//   bloque: ver utils/bloques.js. estado: el de este bloque
//   (utils/entrenarFuncional.js). posicion: dónde está el reloj.
//   anterior: lo que hizo la vez pasada, en texto (o null).
//   numero / total: qué bloque es. acciones: lo que toca el alumno.
export default function PantallaBloque({
  bloque,
  estado,
  posicion,
  anterior,
  numero,
  total,
  sonido,
  acciones,
}) {
  const items = bloque.items.map(({ item }) => item)
  const encabezado = (
    <div className="entrenar-bloque">
      <span className="entrenar-bloque-chip">
        Bloque {numero} de {total}
      </span>
      <InfoMetodo metodoId={bloque.metodo} />
    </div>
  )

  if (estado.resultado) {
    return (
      <div className="entrenar-pantalla">
        {encabezado}
        <div className="entrenar-encabezado">
          <h1 className="entrenar-titulo">
            {posicion.terminado ? '¡Terminaste el bloque!' : 'Bloque cortado'}
          </h1>
          <p className="entrenar-objetivo">{nombreDeBloque(bloque)}</p>
          {anterior && <p className="entrenar-anterior">La vez pasada: {anterior}</p>}
        </div>
        <div className="entrenar-tarjeta">
          <span className="entrenar-etiqueta-chica">¿Cuánto hiciste?</span>
          <ResultadoDeBloque
            bloque={bloque}
            resultado={estado.resultado}
            onCambiar={acciones.cambiarResultado}
          />
        </div>
        <button type="button" className="boton-principal" onClick={acciones.confirmar}>
          {numero < total ? 'Listo, siguiente bloque' : 'Listo, terminar'}
        </button>
        {!posicion.terminado && (
          <button type="button" className="boton-secundario" onClick={acciones.volverAlReloj}>
            ← Volver al reloj
          </button>
        )}
        <button type="button" className="boton-texto" onClick={acciones.reiniciar}>
          Hacer este bloque de nuevo
        </button>
      </div>
    )
  }

  const corriendo = relojCorriendo(estado.reloj)
  if (!corriendo && !(estado.reloj.acumulado > 0)) {
    return (
      <div className="entrenar-pantalla">
        {encabezado}
        <div className="entrenar-encabezado">
          <h1 className="entrenar-titulo">{nombreDeBloque(bloque)}</h1>
          <p className="entrenar-objetivo">
            {obtenerMetodo(bloque.metodo).instruccion(bloque.config)}
          </p>
          {anterior && <p className="entrenar-anterior">La vez pasada: {anterior}</p>}
        </div>
        <div className="entrenar-tarjeta">
          <span className="entrenar-etiqueta-chica">Qué hacer</span>
          <EjerciciosDelBloque items={items} />
        </div>
        <button type="button" className="boton-principal boton-grande" onClick={acciones.arrancar}>
          <IconoPlay /> Empezar
        </button>
        <p className="calentamiento-aviso">
          Tenés {PREPARACION_SEG} segundos para prepararte antes de que arranque.
        </p>
      </div>
    )
  }

  return (
    <div className="entrenar-pantalla funcional-reloj">
      <span className={claseDeEtiqueta(posicion.tramo.tipo)} role="status">
        {textoDeTramo(bloque, posicion)}
      </span>

      <RelojCircular
        variante={VARIANTES[posicion.tramo.tipo]}
        proporcion={posicion.proporcion}
        valor={formatearReloj(posicion.restante)}
        detalle={detalleDelReloj(bloque, posicion)}
      />

      {bloque.metodo === AMRAP ? (
        <>
          <div className="funcional-vueltas">
            <button
              type="button"
              className="funcional-vueltas-menos"
              onClick={() => acciones.sumarVuelta(-1)}
              disabled={estado.vueltas === 0}
              aria-label="Restar una ronda"
            >
              −
            </button>
            <span className="funcional-vueltas-numero" aria-live="polite">
              <strong>{estado.vueltas}</strong>
              <small>{estado.vueltas === 1 ? 'ronda' : 'rondas'}</small>
            </span>
            <button
              type="button"
              className="boton-principal funcional-vueltas-mas"
              onClick={() => acciones.sumarVuelta(1)}
              disabled={posicion.tramo.tipo === TRAMO_PREPARACION}
            >
              +1 ronda
            </button>
          </div>
          <div className="entrenar-tarjeta">
            <EjerciciosDelBloque items={items} notas={false} />
          </div>
        </>
      ) : (
        <AhoraYDespues posicion={posicion} />
      )}

      <div className="descanso-botones">
        <button type="button" className="boton-secundario" onClick={acciones.cortar}>
          Terminar bloque
        </button>
        {corriendo ? (
          <button type="button" className="boton-secundario" onClick={acciones.frenar}>
            Pausar reloj
          </button>
        ) : (
          <button type="button" className="boton-principal" onClick={acciones.arrancar}>
            <IconoPlay /> Seguir
          </button>
        )}
      </div>

      <button
        type="button"
        className="boton-texto"
        role="switch"
        aria-checked={sonido}
        onClick={acciones.cambiarSonido}
      >
        <Icono nombre={sonido ? 'sonido' : 'silencio'} /> Sonido {sonido ? 'prendido' : 'apagado'}
      </button>
    </div>
  )
}

const VARIANTES = {
  [TRAMO_PREPARACION]: 'calentamiento',
  [TRAMO_TRABAJO]: undefined,
  [TRAMO_DESCANSO]: 'funcional-descanso',
}

function claseDeEtiqueta(tipo) {
  if (tipo === TRAMO_PREPARACION) return 'entrenar-etiqueta calentamiento-etiqueta'
  if (tipo === TRAMO_DESCANSO) return 'entrenar-etiqueta funcional-etiqueta-descanso'
  return 'entrenar-etiqueta'
}

function textoDeTramo({ metodo }, { tramo }) {
  if (tramo.tipo === TRAMO_PREPARACION) return 'Preparate'
  if (tramo.tipo === TRAMO_DESCANSO) return 'Descansá'
  return metodo === AMRAP ? '¡Sumá rondas!' : '¡Dale!'
}

// "minuto 5 de 12", "ronda 3 de 8" o "de 12:00".
function detalleDelReloj({ metodo, config }, { tramo }) {
  if (tramo.tipo === TRAMO_PREPARACION) return 'para arrancar'
  if (metodo === AMRAP) return `de ${formatearReloj(tramo.segundos)}`
  if (metodo === EMOM) return `minuto ${tramo.numero} de ${config.minutos}`
  return `ronda ${tramo.numero} de ${config.rondas}`
}

// EMOM y TABATA: lo que toca ahora, bien grande, y lo que sigue. En la
// preparación y en los descansos se muestra lo próximo.
function AhoraYDespues({ posicion }) {
  const { tramo, siguiente } = posicion
  const enTrabajo = tramo.items.length > 0
  const items = enTrabajo ? tramo.items : siguiente?.items || []
  return (
    <>
      {items.length > 0 && (
        <div className={enTrabajo ? 'funcional-ahora' : 'funcional-ahora funcional-ahora-espera'}>
          {!enTrabajo && <span className="entrenar-etiqueta-chica">Lo que sigue</span>}
          {items.length === 1 ? (
            <UnEjercicio item={items[0]} />
          ) : (
            <EjerciciosDelBloque items={items} conMinuto={false} notas={false} />
          )}
        </div>
      )}
      {enTrabajo && siguiente && (
        <p className="funcional-despues">
          Después: <strong>{textoDeItems(siguiente.items)}</strong>
        </p>
      )}
    </>
  )
}

function UnEjercicio({ item }) {
  const datos = item.ejercicios || {}
  return (
    <>
      {datos.imagen_url && (
        <div className="entrenar-foto entrenar-foto-con-imagen funcional-foto">
          <img src={datos.imagen_url} alt={`Cómo se hace: ${datos.nombre || 'el ejercicio'}`} />
        </div>
      )}
      <h1 className="entrenar-titulo">{datos.nombre || 'Ejercicio'}</h1>
      {textoDeEjercicio(item) && <p className="entrenar-objetivo">{textoDeEjercicio(item)}</p>}
    </>
  )
}

function textoDeItems(items) {
  return items
    .map((item) => [textoDeEjercicio(item), item.ejercicios?.nombre].filter(Boolean).join(' '))
    .join(' + ')
}

function IconoPlay() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M8 5v14l11-7z" />
    </svg>
  )
}
