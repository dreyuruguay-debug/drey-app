import { useEffect, useState } from 'react'
import PasosAsistente from '../PasosAsistente.jsx'
import SelectorEjercicios from '../SelectorEjercicios.jsx'
import InfoMetodo from '../InfoMetodo.jsx'
import Icono from '../Icono.jsx'
import { EMOM, MODALIDADES_FUNCIONALES, TABATA } from '../../data/funcional.js'
import { obtenerMetodo } from '../../data/metodos.js'
import {
  agregarEjercicio,
  bloqueFuncionalNuevo,
  cambiarModalidad,
  minutosDelCiclo,
  nombreDeBloque,
  segundosDeBloque,
  textoDuracion,
  textoVueltasEmom,
  validarBorradorFuncional,
} from '../../utils/bloqueFuncional.js'

const PASOS = ['Modalidad', 'Ejercicios', 'Configurar']
const PASO_MODALIDAD = 0
const PASO_EJERCICIOS = 1
const PASO_CONFIGURAR = 2

// Asistente para agregar (o editar) un bloque de una rutina FUNCIONAL, en
// 3 pasos (el de las rutinas de sala es components/AsistenteBloque.jsx):
//   1. Modalidad: AMRAP, EMOM o TABATA.
//   2. Ejercicios: de la misma biblioteca que las rutinas de sala.
//   3. Configurar: los tiempos del bloque y, según la modalidad, las
//      repeticiones o segundos de cada ejercicio y en qué minuto va.
//
// borradorInicial: null para un bloque nuevo, o el de un bloque guardado
// (utils/bloqueFuncional.js): arranca directo en "Configurar".
// onGuardar(borrador) guarda y devuelve un texto de error, o '' si salió bien.
export default function AsistenteFuncional({
  borradorInicial,
  biblioteca,
  mostrarKgObjetivo,
  onGuardar,
  onCerrar,
}) {
  const editando = Boolean(borradorInicial)
  const [paso, setPaso] = useState(editando ? PASO_CONFIGURAR : PASO_MODALIDAD)
  const [borrador, setBorrador] = useState(
    () => borradorInicial || bloqueFuncionalNuevo(MODALIDADES_FUNCIONALES[0].id),
  )
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  // Mientras el asistente está abierto, la página de atrás no se mueve.
  useEffect(() => {
    const anterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = anterior
    }
  }, [])

  const { ejercicios, metodo } = borrador
  const modalidad = obtenerMetodo(metodo)

  function cambiar(transformar) {
    setError('')
    setBorrador(transformar)
  }

  function cambiarLista(transformar) {
    cambiar((actual) => ({ ...actual, ejercicios: transformar(actual.ejercicios) }))
  }

  function elegirModalidad(id) {
    cambiar((actual) => cambiarModalidad(actual, id))
    setPaso(PASO_EJERCICIOS)
  }

  // Desde la biblioteca: lo suma o, si ya estaba, lo saca.
  function alternarEjercicio(ejercicio) {
    cambiar((actual) =>
      actual.ejercicios.some((item) => item.ejercicio.id === ejercicio.id)
        ? {
            ...actual,
            ejercicios: actual.ejercicios.filter((item) => item.ejercicio.id !== ejercicio.id),
          }
        : agregarEjercicio(actual, ejercicio),
    )
  }

  function mover(indice, direccion) {
    cambiarLista((lista) => {
      const destino = indice + direccion
      if (destino < 0 || destino >= lista.length) return lista
      const copia = [...lista]
      ;[copia[indice], copia[destino]] = [copia[destino], copia[indice]]
      return copia
    })
  }

  async function guardar() {
    const problema = validarBorradorFuncional(borrador)
    if (problema) {
      setError(problema)
      return
    }
    setGuardando(true)
    const errorAlGuardar = await onGuardar(borrador)
    setGuardando(false)
    if (errorAlGuardar) setError(errorAlGuardar)
  }

  return (
    <div className="asistente-fondo" role="presentation">
      <div
        className="asistente-hoja"
        role="dialog"
        aria-modal="true"
        aria-label={editando ? 'Editar bloque' : 'Agregar bloque'}
      >
        <div className="asistente-cabecera">
          <p className="asistente-titulo">{editando ? 'Editar bloque' : 'Agregar bloque'}</p>
          <button type="button" className="asistente-cerrar" onClick={onCerrar} aria-label="Cerrar">
            ✕
          </button>
        </div>

        <PasosAsistente pasos={PASOS} actual={paso} etiqueta="Pasos para agregar un bloque" />

        {paso === PASO_MODALIDAD && (
          <div className="asistente-paso">
            <p className="asistente-pregunta">¿Cómo se trabaja en este bloque?</p>
            <p className="profe-nota">
              Después podés sumar más bloques, de esta modalidad o de otra.
            </p>
            <div className="tipos-bloque">
              {MODALIDADES_FUNCIONALES.map((opcion) => (
                <div
                  key={opcion.id}
                  className={
                    opcion.id === metodo ? 'tipo-bloque tipo-bloque-activo' : 'tipo-bloque'
                  }
                >
                  <button
                    type="button"
                    className="tipo-bloque-boton"
                    onClick={() => elegirModalidad(opcion.id)}
                  >
                    <span className="tipo-bloque-nombre">{opcion.nombre}</span>
                    <span className="tipo-bloque-resumen">{opcion.resumen}</span>
                  </button>
                  <InfoMetodo metodoId={opcion.id} />
                </div>
              ))}
            </div>
          </div>
        )}

        {paso === PASO_EJERCICIOS && (
          <div className="asistente-paso">
            <p className="asistente-pregunta">{modalidad.nombre}: elegí los ejercicios</p>
            {ejercicios.length > 0 ? (
              <ol className="asistente-elegidos">
                {ejercicios.map((item, indice) => (
                  <li key={indice} className="asistente-elegido">
                    <span className="asistente-elegido-nombre">
                      {indice + 1}. {item.ejercicio.nombre}
                    </span>
                    <button
                      type="button"
                      className="editor-mover"
                      onClick={() => cambiarLista((lista) => lista.filter((_, i) => i !== indice))}
                      aria-label={`Quitar ${item.ejercicio.nombre}`}
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="profe-vacio">Todavía no elegiste ningún ejercicio.</p>
            )}
            <SelectorEjercicios
              ejercicios={biblioteca}
              seleccionados={ejercicios.map((item) => item.ejercicio)}
              completo={false}
              onAlternar={alternarEjercicio}
            />
          </div>
        )}

        {paso === PASO_CONFIGURAR && (
          <div className="asistente-paso">
            <div className="asistente-pregunta asistente-pregunta-metodo">
              <span>Configurá el bloque</span>
              <span className="asistente-metodo-chip">
                {modalidad.nombre}
                <InfoMetodo metodoId={metodo} />
              </span>
            </div>

            <DatosDelBloque
              borrador={borrador}
              campos={modalidad.campos}
              onCambiar={(clave, valor) =>
                cambiar((actual) => ({ ...actual, config: { ...actual.config, [clave]: valor } }))
              }
            />

            {ejercicios.map((item, indice) => (
              <ConfigEjercicio
                key={indice}
                item={item}
                numero={indice + 1}
                metodo={metodo}
                minutos={minutosDelCiclo(ejercicios)}
                esPrimero={indice === 0}
                esUltimo={indice === ejercicios.length - 1}
                mostrarKgObjetivo={mostrarKgObjetivo}
                onCambiar={(campo, valor) =>
                  cambiarLista((lista) =>
                    lista.map((otro, i) => (i === indice ? { ...otro, [campo]: valor } : otro)),
                  )
                }
                onMover={(direccion) => mover(indice, direccion)}
                onRepetir={() =>
                  cambiarLista((lista) => [
                    ...lista,
                    { ...item, id: undefined, minuto: minutosDelCiclo(lista) + 1 },
                  ])
                }
                onQuitar={() => cambiarLista((lista) => lista.filter((_, i) => i !== indice))}
              />
            ))}
            {ejercicios.length === 0 && (
              <p className="profe-vacio">
                El bloque no tiene ejercicios. Tocá “← Atrás” y elegilos.
              </p>
            )}
          </div>
        )}

        {error && (
          <p className="auth-message" role="alert">
            {error}
          </p>
        )}

        <div className="asistente-botones">
          {paso > PASO_MODALIDAD ? (
            <button
              type="button"
              className="registro-boton-secundario"
              onClick={() => {
                setError('')
                setPaso(paso - 1)
              }}
            >
              ← Atrás
            </button>
          ) : (
            <span />
          )}
          {paso === PASO_EJERCICIOS && (
            <button
              type="button"
              className="pill-button asistente-siguiente"
              disabled={ejercicios.length === 0}
              onClick={() => setPaso(PASO_CONFIGURAR)}
            >
              Siguiente
            </button>
          )}
          {paso === PASO_CONFIGURAR && (
            <button
              type="button"
              className="pill-button asistente-siguiente"
              disabled={guardando}
              onClick={guardar}
            >
              {guardando ? 'Guardando…' : editando ? 'Guardar cambios' : '+ Agregar a la rutina'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// Los tiempos del bloque, con valores rápidos para tocar y, abajo, cómo
// queda ("TABATA 8 × 20/10 s · dura 4 min").
function DatosDelBloque({ borrador, campos, onCambiar }) {
  const segundos = segundosDeBloque(borrador)
  const aclaracion =
    borrador.metodo === EMOM
      ? textoVueltasEmom(borrador)
      : borrador.metodo === TABATA && borrador.ejercicios.length > 1
        ? 'Los ejercicios se van alternando, uno por ronda.'
        : ''
  return (
    <div className="config-bloque">
      {campos.map(({ clave, etiqueta, minimo, maximo, rapidos }) => (
        <div key={clave} className="funcional-campo">
          <label className="editor-campo">
            <span>{etiqueta}</span>
            <input
              className="profe-input-tabla"
              type="number"
              min={minimo}
              max={maximo}
              inputMode="numeric"
              value={borrador.config[clave] ?? ''}
              onChange={(event) => onCambiar(clave, event.target.value)}
            />
          </label>
          <div className="chips-lista" role="group" aria-label={`${etiqueta}: valores rápidos`}>
            {rapidos.map((valor) => {
              const elegido = Number(borrador.config[clave]) === valor
              return (
                <button
                  key={valor}
                  type="button"
                  className={elegido ? 'chip chip-activo' : 'chip'}
                  aria-pressed={elegido}
                  onClick={() => onCambiar(clave, valor)}
                >
                  {valor}
                </button>
              )
            })}
          </div>
        </div>
      ))}
      {segundos > 0 && (
        <p className="funcional-aclaracion">
          <Icono nombre="reloj" /> <strong>{nombreDeBloque(borrador)}</strong>
          {borrador.metodo === TABATA && ` · dura ${textoDuracion(segundos)}`}
          {aclaracion && ` · ${aclaracion}`}
        </p>
      )}
    </div>
  )
}

// Un ejercicio del bloque: cuántas repeticiones (o segundos), en qué
// minuto va (EMOM), el peso y las notas. En TABATA no se pide cantidad:
// es lo que dure el trabajo.
function ConfigEjercicio({
  item,
  numero,
  metodo,
  minutos,
  esPrimero,
  esUltimo,
  mostrarKgObjetivo,
  onCambiar,
  onMover,
  onRepetir,
  onQuitar,
}) {
  const { nombre } = item.ejercicio
  const conCantidad = metodo !== TABATA
  return (
    <div className="config-ejercicio">
      <div className="funcional-config-cabecera">
        <strong>
          {numero}. {nombre}
        </strong>
        <span className="editor-ejercicio-acciones">
          {/* En EMOM el orden lo da el minuto. */}
          {metodo !== EMOM && (
            <>
              <button
                type="button"
                className="editor-mover"
                onClick={() => onMover(-1)}
                disabled={esPrimero}
                aria-label={`Subir ${nombre}`}
              >
                ↑
              </button>
              <button
                type="button"
                className="editor-mover"
                onClick={() => onMover(1)}
                disabled={esUltimo}
                aria-label={`Bajar ${nombre}`}
              >
                ↓
              </button>
            </>
          )}
          <button type="button" className="profe-ejercicio-agregar" onClick={onRepetir}>
            Repetir
          </button>
          <button type="button" className="profe-ejercicio-borrar" onClick={onQuitar}>
            Quitar
          </button>
        </span>
      </div>

      {conCantidad && (
        <div className="chips-lista" role="group" aria-label={`${nombre}: se mide por`}>
          <button
            type="button"
            className={item.porTiempo ? 'chip' : 'chip chip-activo'}
            onClick={() => onCambiar('porTiempo', false)}
            aria-pressed={!item.porTiempo}
          >
            Repeticiones
          </button>
          <button
            type="button"
            className={item.porTiempo ? 'chip chip-activo' : 'chip'}
            onClick={() => onCambiar('porTiempo', true)}
            aria-pressed={item.porTiempo}
          >
            <Icono nombre="reloj" /> Segundos
          </button>
        </div>
      )}

      <div className="editor-campos config-ejercicio-campos">
        {metodo === EMOM && (
          <label className="editor-campo">
            <span>Minuto</span>
            <select
              className="profe-calendario-select"
              value={item.minuto}
              onChange={(event) => onCambiar('minuto', Number(event.target.value))}
            >
              {Array.from({ length: minutos + 1 }, (_, indice) => indice + 1).map((minuto) => (
                <option key={minuto} value={minuto}>
                  Minuto {minuto}
                </option>
              ))}
            </select>
          </label>
        )}
        {conCantidad && (
          <label className="editor-campo">
            <span>{item.porTiempo ? 'Segundos' : 'Repeticiones'}</span>
            <input
              className="profe-input-tabla"
              type="number"
              min="1"
              inputMode="numeric"
              value={item.cantidad}
              onChange={(event) => onCambiar('cantidad', event.target.value)}
            />
          </label>
        )}
        {mostrarKgObjetivo && (
          <label className="editor-campo">
            <span>Peso (kg, opcional)</span>
            <input
              className="profe-input-tabla config-input-ancho"
              type="number"
              min="0"
              step="0.5"
              inputMode="decimal"
              value={item.kg}
              onChange={(event) => onCambiar('kg', event.target.value)}
            />
          </label>
        )}
      </div>

      <input
        className="profe-input-tabla config-input-detalle"
        type="text"
        placeholder="Nota para el alumno (opcional)"
        aria-label={`Nota para el alumno: ${nombre}`}
        value={item.notas}
        onChange={(event) => onCambiar('notas', event.target.value)}
      />
    </div>
  )
}
