import { AMRAP, EMOM, TABATA } from '../data/funcional.js'
import { MAXIMO_REPS } from './entrenamiento.js'
import {
  minutoDe,
  minutosDelCiclo,
  nombreDeBloque,
  plural,
  segundosDeBloque,
  textoDeEjercicio,
} from './bloqueFuncional.js'
import { pausarEnCurso, reanudarEnCurso } from './entrenamientoEnCurso.js'
import {
  pausarReloj,
  reanudarReloj,
  relojCorriendo,
  relojParado,
  segundosDeReloj,
} from './reloj.js'

// Cómo entrena el alumno una rutina funcional: el reloj de cada bloque
// (AMRAP, EMOM, TABATA), lo que va haciendo y el resultado que se guarda.
// La pantalla es components/funcional/EntrenarFuncional.jsx.
//
// El reloj se calcula contra la hora (utils/reloj.js): si el celular
// bloquea la pantalla, al volver está donde tiene que estar.
//
// Nada de este archivo lee ni guarda en la base de datos.

// Segundos de "Preparate" antes de que arranque cada bloque.
export const PREPARACION_SEG = 10

export const TRAMO_PREPARACION = 'preparacion'
export const TRAMO_TRABAJO = 'trabajo'
export const TRAMO_DESCANSO = 'descanso'

// --- El reloj de un bloque ---

// Las partes del bloque, en orden: [{ tipo, segundos, numero, items }]
//   numero: qué minuto (EMOM) o qué ronda (TABATA) es, desde 1.
//   items: los ejercicios que se hacen en esa parte (vacío en un minuto
//     de EMOM sin ejercicios: ese minuto es de descanso).
export function tramosDeBloque(bloque) {
  const { metodo, config = {} } = bloque
  const items = bloque.items.map(({ item }) => item)

  if (metodo === EMOM) {
    const vuelta = minutosDelCiclo(items)
    return Array.from({ length: Number(config.minutos) || 0 }, (_, indice) => {
      const minuto = (indice % vuelta) + 1
      const delMinuto = items.filter((item, i) => minutoDe(item, i) === minuto)
      return {
        tipo: delMinuto.length ? TRAMO_TRABAJO : TRAMO_DESCANSO,
        segundos: 60,
        numero: indice + 1,
        items: delMinuto,
      }
    })
  }

  if (metodo === TABATA) {
    const tramos = []
    for (let ronda = 1; ronda <= (Number(config.rondas) || 0); ronda++) {
      const item = items[(ronda - 1) % items.length]
      tramos.push({ tipo: TRAMO_TRABAJO, segundos: config.trabajo, numero: ronda, items: [item] })
      if (config.descanso > 0) {
        tramos.push({ tipo: TRAMO_DESCANSO, segundos: config.descanso, numero: ronda, items: [] })
      }
    }
    return tramos
  }

  return [{ tipo: TRAMO_TRABAJO, segundos: segundosDeBloque(bloque), numero: 1, items }]
}

// Dónde está el reloj del bloque ("corridos": segundos que lleva,
// contando la preparación).
// { indice, tramo, siguiente, restante, proporcion, restanteTotal,
//   completos, terminado }
//   indice: -1 en la preparación. siguiente: el próximo tramo con
//     ejercicios. restante: segundos enteros que le quedan al tramo.
//   completos: cuántos tramos ya terminaron enteros.
export function posicionEnBloque(tramos, corridos) {
  const total = tramos.reduce((suma, tramo) => suma + tramo.segundos, 0)
  const transcurrido = corridos - PREPARACION_SEG
  const conEjercicios = (desde) => tramos.slice(desde).find((tramo) => tramo.items.length) || null

  if (transcurrido < 0) {
    return {
      indice: -1,
      tramo: { tipo: TRAMO_PREPARACION, segundos: PREPARACION_SEG, numero: 0, items: [] },
      siguiente: conEjercicios(0),
      restante: Math.ceil(-transcurrido),
      proporcion: -transcurrido / PREPARACION_SEG,
      restanteTotal: total,
      completos: 0,
      terminado: false,
    }
  }

  let fin = 0
  for (const [indice, tramo] of tramos.entries()) {
    fin += tramo.segundos
    if (transcurrido >= fin) continue
    return {
      indice,
      tramo,
      siguiente: conEjercicios(indice + 1),
      restante: Math.ceil(fin - transcurrido),
      proporcion: (fin - transcurrido) / tramo.segundos,
      restanteTotal: Math.ceil(total - transcurrido),
      completos: indice,
      terminado: false,
    }
  }
  return {
    indice: tramos.length - 1,
    tramo: tramos[tramos.length - 1],
    siguiente: null,
    restante: 0,
    proporcion: 0,
    restanteTotal: 0,
    completos: tramos.length,
    terminado: true,
  }
}

// --- Lo que va haciendo ---
//
// { actual, bloques: [{ reloj, vueltas, resultado, hecho }] }
//   actual: el bloque que se está haciendo (o bloques.length al terminar).
//   vueltas: las rondas que marcó con "+1 ronda" (AMRAP).
//   resultado: null hasta que termina el tiempo (o lo corta); después, lo
//     que hizo, que puede corregir antes de seguir.
//   hecho: confirmó el resultado.

export function estadoInicial(bloques) {
  return {
    actual: 0,
    bloques: bloques.map(() => ({
      reloj: relojParado(),
      vueltas: 0,
      resultado: null,
      hecho: false,
    })),
  }
}

function cambiarBloque(estado, cambios) {
  return {
    ...estado,
    bloques: estado.bloques.map((bloque, indice) =>
      indice === estado.actual ? { ...bloque, ...cambios(bloque) } : bloque,
    ),
  }
}

export function bloqueEnMarcha(estado) {
  return relojCorriendo(estado.bloques[estado.actual]?.reloj)
}

// Arranca el bloque o lo sigue después de una pausa.
export function arrancarBloque(estado, ahora) {
  return cambiarBloque(estado, ({ reloj }) => ({ reloj: reanudarReloj(reloj, ahora) }))
}

export function frenarBloque(estado, ahora) {
  if (!bloqueEnMarcha(estado)) return estado
  return cambiarBloque(estado, ({ reloj }) => ({ reloj: pausarReloj(reloj, ahora) }))
}

export function sumarVuelta(estado, cantidad) {
  return cambiarBloque(estado, ({ vueltas }) => ({
    vueltas: Math.min(MAXIMO_REPS, Math.max(0, vueltas + cantidad)),
  }))
}

// Vuelve a dejar el bloque como si no lo hubiera empezado.
export function reiniciarBloque(estado) {
  return cambiarBloque(estado, () => ({
    reloj: relojParado(),
    vueltas: 0,
    resultado: null,
    hecho: false,
  }))
}

// Terminó el tiempo (o lo cortó antes): propone el resultado con lo que
// llegó a hacer.
export function terminarBloque(estado, bloque, ahora) {
  return cambiarBloque(estado, ({ reloj, vueltas }) => {
    const { completos } = posicionEnBloque(tramosDeBloque(bloque), segundosDeReloj(reloj, ahora))
    return {
      reloj: pausarReloj(reloj, ahora),
      resultado: resultadoPropuesto(bloque, completos, vueltas),
    }
  })
}

function resultadoPropuesto({ metodo, config }, completos, vueltas) {
  if (metodo === AMRAP) return { rondas: vueltas, reps: 0 }
  if (metodo === EMOM) return { minutos: completos }
  // TABATA: cada ronda son dos tramos (o uno, sin descanso). Una ronda
  // cuenta cuando terminó su trabajo.
  return { rondas: config.descanso > 0 ? Math.ceil(completos / 2) : completos }
}

// Cortó antes de tiempo y quiere seguir: vuelve al reloj, frenado donde
// estaba.
export function volverAlReloj(estado) {
  return cambiarBloque(estado, () => ({ resultado: null, hecho: false }))
}

export function cambiarResultado(estado, bloque, campo, valor) {
  return cambiarBloque(estado, ({ resultado }) => ({
    resultado: { ...resultado, [campo]: resultadoValido(bloque, campo, valor) },
  }))
}

// Confirma el resultado y pasa al bloque que sigue.
export function confirmarBloque(estado) {
  return pasarAlSiguiente(cambiarBloque(estado, () => ({ hecho: true })))
}

// Termina el entrenamiento en el medio de un bloque: lo que llevaba hecho
// también cuenta (si hizo algo).
export function cerrarBloqueActual(estado, bloque, ahora) {
  const actual = estado.bloques[estado.actual]
  if (!bloque || actual.hecho) return estado
  const conResultado = actual.resultado ? estado : terminarBloque(estado, bloque, ahora)
  const { resultado } = conResultado.bloques[estado.actual]
  const hizoAlgo = Object.values(resultado).some((valor) => valor > 0)
  return hizoAlgo ? confirmarBloque(conResultado) : reiniciarBloque(estado)
}

export function saltearBloque(estado, ahora) {
  return pasarAlSiguiente(
    cambiarBloque(frenarBloque(estado, ahora), () => ({ resultado: null, hecho: false })),
  )
}

// Vuelve a un bloque que ya pasó (para hacerlo o corregir el resultado).
export function irABloque(estado, indice, ahora) {
  return { ...frenarBloque(estado, ahora), actual: indice }
}

// El próximo que falta hacer, de ahí para adelante. Si no queda ninguno,
// el final (actual = cantidad de bloques).
function pasarAlSiguiente(estado) {
  const siguiente = estado.actual + 1
  const pendiente = estado.bloques.findIndex(
    (bloque, indice) => indice >= siguiente && !bloque.hecho,
  )
  return { ...estado, actual: pendiente === -1 ? estado.bloques.length : pendiente }
}

// true si ya hizo algo (desde ahí se guarda en el celular lo que lleva).
export function empezoAlgunBloque(estado) {
  return estado.bloques.some(
    ({ reloj, resultado, hecho }) =>
      hecho || resultado !== null || relojCorriendo(reloj) || reloj.acumulado > 0,
  )
}

export function bloquesHechos(estado) {
  return estado.bloques.filter((bloque) => bloque.hecho).length
}

// --- Entrenamiento a medias (utils/entrenamientoEnCurso.js) ---
//
// Usa la misma copia del celular que las rutinas de sala, con lo de los
// bloques en "funcional". "series" lleva una por bloque: de ahí Inicio y
// Mis rutinas sacan "1 de 3 bloques".

export function seriesDeBloques(estado) {
  return estado.bloques.map(({ hecho }) => [{ hecha: hecho }])
}

// Los bloques en un texto, para saber si el profe cambió la rutina desde
// que quedó a medias.
export function formaDeBloques(bloques) {
  return JSON.stringify(
    bloques.map(({ metodo, config, items }) => [
      metodo,
      config,
      items.map(({ item }) => [item.ejercicio_id, item.reps_objetivo, item.config?.minuto]),
    ]),
  )
}

export function pausarFuncional(datos, ahora) {
  if (datos.pausa) return datos
  const corria = bloqueEnMarcha(datos.funcional)
  const pausado = pausarEnCurso(datos, ahora)
  return {
    ...pausado,
    funcional: frenarBloque(datos.funcional, ahora),
    pausa: { ...pausado.pausa, bloqueCorria: corria },
  }
}

export function reanudarFuncional(datos, ahora) {
  const actual = datos.funcional.bloques[datos.funcional.actual]
  const seguir = datos.pausa?.bloqueCorria && actual?.reloj.acumulado > 0 && !actual.resultado
  return {
    ...reanudarEnCurso(datos, ahora),
    funcional: seguir ? arrancarBloque(datos.funcional, ahora) : datos.funcional,
  }
}

// --- El resultado guardado ---
//
// En "sesiones.detalle" va un elemento por BLOQUE (en sala es uno por
// ejercicio):
//   { tipo: 'funcional', metodo, nombre: 'AMRAP 12 min', config,
//     ejercicios: [{ ejercicio_id, nombre, texto: '10 reps' }],
//     hecho, resultado: { rondas, reps } | { minutos } | { rondas } | null,
//     series: [] }
// Como no tiene "ejercicio_id" y sus "series" están vacías, no se mezcla
// con los récords ni las gráficas de cargas.

const TIPO_DETALLE = 'funcional'

export function esDetalleFuncional(item) {
  return item?.tipo === TIPO_DETALLE
}

export function detalleParaGuardar(bloques, estado) {
  return bloques.map((bloque, indice) => {
    const { hecho, resultado } = estado.bloques[indice]
    const { minuto: _minuto, ...config } = bloque.config
    return {
      tipo: TIPO_DETALLE,
      metodo: bloque.metodo,
      nombre: nombreDeBloque(bloque),
      config,
      ejercicios: bloque.items.map(({ item }) => ({
        ejercicio_id: item.ejercicio_id,
        nombre: item.ejercicios?.nombre || 'Ejercicio',
        texto: textoDeEjercicio(item),
      })),
      hecho,
      resultado: hecho ? resultado : null,
      series: [],
    }
  })
}

// Los números que se anotan de cada modalidad: [{ campo, etiqueta, maximo }].
export function camposDeResultado({ metodo, config }) {
  if (metodo === AMRAP) {
    return [
      { campo: 'rondas', etiqueta: 'Rondas completas', maximo: MAXIMO_REPS },
      { campo: 'reps', etiqueta: 'Reps de la última ronda', maximo: MAXIMO_REPS },
    ]
  }
  if (metodo === EMOM) {
    return [{ campo: 'minutos', etiqueta: 'Minutos completados', maximo: config.minutos }]
  }
  return [{ campo: 'rondas', etiqueta: 'Rondas completadas', maximo: config.rondas }]
}

function resultadoValido(bloque, campo, valor) {
  const maximo = camposDeResultado(bloque).find((item) => item.campo === campo)?.maximo || 0
  return Math.min(maximo, Math.max(0, Math.round(Number(valor) || 0)))
}

// El resultado de un bloque guardado corregido (o marcado como hecho si
// no lo estaba). Devuelve una copia del detalle.
export function corregirResultado(detalle, indice, campo, valor) {
  return detalle.map((item, i) =>
    i === indice
      ? {
          ...item,
          hecho: true,
          resultado: { ...item.resultado, [campo]: resultadoValido(item, campo, valor) },
        }
      : item,
  )
}

// "5 rondas + 12 reps", "12 de 12 minutos", "8 de 8 rondas" o "No lo hizo".
export function textoDeResultado({ metodo, config, resultado }) {
  if (!resultado) return 'No lo hizo'
  if (metodo === AMRAP) {
    const rondas = plural(resultado.rondas || 0, 'ronda', 'rondas')
    return resultado.reps ? `${rondas} + ${plural(resultado.reps, 'rep', 'reps')}` : rondas
  }
  if (metodo === EMOM)
    return `${resultado.minutos || 0} de ${plural(config.minutos, 'minuto', 'minutos')}`
  return `${resultado.rondas || 0} de ${plural(config.rondas, 'ronda', 'rondas')}`
}

// Lo que hizo la vez pasada en cada bloque de esta rutina (null si no hay
// o si el profe cambió ese bloque). sesiones: del más viejo al más nuevo.
export function resultadosAnteriores(bloques, sesiones, rutinaId) {
  const ultima = [...(sesiones || [])].reverse().find((sesion) => sesion.rutina_id === rutinaId)
  const detalle = Array.isArray(ultima?.detalle) ? ultima.detalle : []
  return bloques.map((bloque, indice) => {
    const item = detalle[indice]
    const mismo =
      esDetalleFuncional(item) && item.resultado && item.nombre === nombreDeBloque(bloque)
    return mismo ? textoDeResultado(item) : null
  })
}
