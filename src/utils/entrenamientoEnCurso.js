import { borrarClave, clavesConPrefijo, guardarJSON, leerJSON } from './almacenLocal.js'
import { actividadCorriendo, empezarActividad, pausarActividad } from './calentamiento.js'
import { contarSeries } from './entrenamiento.js'
import {
  pausarReloj,
  reanudarReloj,
  relojCorriendo,
  relojEnMarcha,
  segundosDeReloj,
} from './reloj.js'

// Guarda en el celular el entrenamiento que el cliente tiene a medias
// (series marcadas, pesos, calentamiento, tiempo), así si toca "Pausar",
// se le cierra la app o se queda sin batería, al volver sigue donde
// estaba. Se retoma solo el mismo día: al día siguiente la rutina arranca
// de cero, pero lo que había hecho no se pierde (ver "Olvidados", abajo).
//
// Lo guardado:
//   { fecha, nombre, series, calentamiento, enCalentamiento, reloj,
//     pausa, fase, visible, records, actualizado }
//   En las rutinas funcionales, además, "funcional", "forma" y "unidad"
//   (utils/entrenarFuncional.js).
//   clienteId, detalle, esfuerzo, comentario: lo que hace falta para
//         guardarlo como entrenamiento aunque el alumno no vuelva a abrirlo.
//   reloj: el tiempo del entrenamiento (utils/reloj.js).
//   pausa: null mientras entrena; { desde, calentamientoCorria } si está
//          en pausa (el tiempo no corre). Al volver a abrirlo, sigue solo.
//   fase: 'final' si llegó al final pero todavía no tocó "Guardar
//         entrenamiento" (al abrirlo vuelve al final para guardarlo).
const PREFIJO = 'drey-entreno-'

export function leerEnCurso(rutinaId, hoyISO) {
  try {
    const datos = JSON.parse(localStorage.getItem(PREFIJO + rutinaId) || 'null')
    return datos && datos.fecha === hoyISO ? datos : null
  } catch {
    return null
  }
}

export function guardarEnCurso(rutinaId, datos) {
  apartarSiEsOtro(rutinaId, datos)
  try {
    localStorage.setItem(PREFIJO + rutinaId, JSON.stringify({ ...datos, actualizado: Date.now() }))
  } catch {
    // Sin almacenamiento: el entrenamiento sigue igual, solo no se recupera.
  }
}

export function borrarEnCurso(rutinaId) {
  try {
    localStorage.removeItem(PREFIJO + rutinaId)
  } catch {
    // Nada que borrar.
  }
}

// --- Olvidados: quedaron sin guardar ---
//
// Terminó de entrenar y cerró la app sin tocar "Guardar entrenamiento", o
// lo dejó a medias y no volvió ese día. services/entrenamientosOlvidados.js
// los guarda (o le pregunta al alumno) cuando abre el Inicio.

const SEPARADOR = '@'
// En el final, sin tocar nada durante este rato: ya no va a volver.
const ESPERA_EN_EL_FINAL_MS = 2 * 60 * 60 * 1000
const DIAS_PARA_RECUPERAR = 30

// Va a empezar otro entrenamiento de la misma rutina (otro día, o el profe
// la cambió) y el anterior nunca se guardó: se lo deja aparte, en vez de
// pisarlo.
function apartarSiEsOtro(rutinaId, nuevo) {
  const anterior = leerJSON(PREFIJO + rutinaId)
  if (!anterior || !hizoAlgo(anterior)) return
  const forma = (datos) => (datos.series || []).map((filas) => filas.length).join('-')
  if (anterior.fecha === nuevo.fecha && forma(anterior) === forma(nuevo)) return
  guardarJSON([PREFIJO + rutinaId, anterior.fecha, forma(anterior)].join(SEPARADOR), anterior)
}

function hizoAlgo(datos) {
  return (
    contarSeries(Array.isArray(datos?.series) ? datos.series : []).hechas > 0 ||
    // Un bloque funcional empezado (utils/entrenarFuncional.js).
    Boolean(datos?.funcional?.bloques.some((bloque) => bloque.hecho))
  )
}

// Los olvidados, del más viejo al más nuevo: [{ clave, rutinaId, datos }].
// Borra del celular los que no tienen nada hecho y los muy viejos.
export function entrenamientosOlvidados(hoyISO, ahora = Date.now()) {
  const limite = ahora - DIAS_PARA_RECUPERAR * 24 * 60 * 60 * 1000
  const olvidados = []
  for (const clave of clavesConPrefijo(PREFIJO)) {
    const datos = leerJSON(clave)
    const [rutinaId, apartado] = clave.slice(PREFIJO.length).split(SEPARADOR)
    const esDeHoy = datos?.fecha === hoyISO
    const loDejo =
      datos?.fase === 'final' && ahora - (datos.actualizado || 0) > ESPERA_EN_EL_FINAL_MS
    if (esDeHoy && !apartado && !loDejo) continue
    if (!hizoAlgo(datos) || (datos.actualizado || 0) < limite) {
      if (!esDeHoy) borrarClave(clave)
      continue
    }
    olvidados.push({ clave, rutinaId, datos })
  }
  return olvidados.sort((a, b) => a.datos.actualizado - b.datos.actualizado)
}

export function borrarOlvidado({ clave }) {
  borrarClave(clave)
}

// Cuánto duró, en segundos. Si la app se cerró con el tiempo corriendo,
// cuenta hasta lo último que hizo.
export function duracionDeEnCurso(datos) {
  return Math.round(segundosDeReloj(relojDeEnCurso(datos), datos.actualizado))
}

// Los entrenamientos a medias de hoy (de cualquier rutina), el último
// que tocó primero: [{ rutinaId, datos }]. Para "Seguir entrenamiento"
// en Inicio y la marca "En pausa" en Mis rutinas.
export function entrenamientosEnCursoDeHoy(hoyISO) {
  return clavesConPrefijo(PREFIJO)
    .map((clave) => ({ rutinaId: clave.slice(PREFIJO.length), datos: leerJSON(clave) }))
    .filter(({ datos }) => datos?.fecha === hoyISO && Array.isArray(datos.series))
    .sort((a, b) => (b.datos.actualizado || 0) - (a.datos.actualizado || 0))
}

// El tiempo del entrenamiento. Lo guardado antes del 28/09/2026 tenía
// solo "inicio" (la hora en que arrancó): se toma como un reloj que
// corre desde esa hora.
export function relojDeEnCurso(datos, ahora = Date.now()) {
  if (datos?.reloj) return datos.reloj
  return relojEnMarcha(datos?.inicio || ahora)
}

// Pausa el entrenamiento: frena el tiempo y el reloj del calentamiento
// (y recuerda si ese reloj estaba corriendo, para seguirlo al volver).
export function pausarEnCurso(datos, ahora) {
  if (datos.pausa) return datos
  return {
    ...datos,
    reloj: pausarReloj(relojDeEnCurso(datos, ahora), ahora),
    calentamiento: pausarActividad(datos.calentamiento, ahora),
    pausa: { desde: ahora, calentamientoCorria: actividadCorriendo(datos.calentamiento) },
  }
}

// Sigue un entrenamiento pausado: el tiempo arranca desde donde quedó.
export function reanudarEnCurso(datos, ahora) {
  if (!datos.pausa) return { ...datos, reloj: relojDeEnCurso(datos, ahora) }
  return {
    ...datos,
    reloj: reanudarReloj(relojDeEnCurso(datos, ahora), ahora),
    calentamiento: datos.pausa.calentamientoCorria
      ? empezarActividad(datos.calentamiento, ahora)
      : datos.calentamiento,
    pausa: null,
  }
}

// Lo que se muestra de un entrenamiento a medias: si está en pausa, si
// solo le falta guardarlo, cuánto tiempo lleva y cuántas series
// efectivas hizo (las de calentamiento no se cuentan acá).
export function resumenEnCurso(datos, ahora = Date.now()) {
  const reloj = relojDeEnCurso(datos, ahora)
  const cuenta = contarSeries(datos?.series || [])
  return {
    pausado: Boolean(datos?.pausa) || !relojCorriendo(reloj),
    faltaGuardar: datos?.fase === 'final',
    segundos: segundosDeReloj(reloj, ahora),
    seriesHechas: cuenta.hechas,
    seriesTotales: cuenta.total,
    unidad: datos?.unidad || 'series',
  }
}
