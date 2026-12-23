import { EMOM, TABATA, esModalidadFuncional } from '../data/funcional.js'
import { nombreCortoDeMetodo, obtenerMetodo } from '../data/metodos.js'
import { MAXIMO_NOTAS, agruparEnBloques, nuevoIdDeGrupo } from './bloques.js'
import { segundosDeCalentamiento } from './calentamiento.js'
import { DESCANSOS_POR_DEFECTO, opcionesDeDescanso } from './formatos.js'
import { formatearPeso } from './progreso.js'

// Los bloques del entrenamiento funcional (AMRAP, EMOM, TABATA): lo que
// el profe edita en el asistente, cómo se guarda y los textos que ven el
// profe y el alumno. Cómo se entrena está en utils/entrenarFuncional.js.
//
// Se guardan en las mismas tablas que los de sala, una fila por
// ejercicio (ver utils/bloques.js). Por eso mover, duplicar, copiar a
// otro alumno o pasar a plantilla funciona igual. En cada fila:
//   metodo: la modalidad (data/funcional.js). grupo: el bloque.
//   config: en la primera fila, los datos del bloque ({ minutos } o
//     { trabajo, descanso, rondas }); en EMOM, además, cada fila lleva
//     { minuto }: en qué minuto de la vuelta se hace.
//   reps_objetivo / por_tiempo: repeticiones, o segundos.
//
// Nada de este archivo lee ni guarda en la base de datos.

export const MAXIMO_CANTIDAD = 999

// --- El bloque que se edita en el asistente ---
//
// { metodo, config, grupo,
//   ejercicios: [{ id, ejercicio, cantidad, porTiempo, kg, notas, minuto }] }

export function bloqueFuncionalNuevo(metodo) {
  return { metodo, config: { ...obtenerMetodo(metodo).inicial }, grupo: null, ejercicios: [] }
}

// Cambia la modalidad sin perder los ejercicios elegidos.
export function cambiarModalidad(borrador, metodo) {
  if (borrador.metodo === metodo) return borrador
  return { ...borrador, metodo, config: { ...obtenerMetodo(metodo).inicial } }
}

// Un ejercicio más: en EMOM va al minuto siguiente al último.
export function agregarEjercicio(borrador, ejercicio) {
  const nuevo = {
    id: undefined,
    ejercicio,
    cantidad: 10,
    porTiempo: false,
    kg: '',
    notas: '',
    minuto: minutosDelCiclo(borrador.ejercicios) + 1,
  }
  return { ...borrador, ejercicios: [...borrador.ejercicios, nuevo] }
}

// Bloque ya guardado → lo que se edita.
export function bloqueABorradorFuncional(bloque) {
  const { minuto: _minuto, ...config } = bloque.config || {}
  return {
    metodo: bloque.metodo,
    config: { ...obtenerMetodo(bloque.metodo).inicial, ...config },
    grupo: bloque.grupo,
    ejercicios: bloque.items.map(({ item }, indice) => ({
      id: item.id,
      ejercicio: { id: item.ejercicio_id, ...(item.ejercicios || {}) },
      // En TABATA lo guardado son los segundos de trabajo, no una
      // cantidad que haya puesto el profe.
      cantidad: bloque.metodo === TABATA ? 10 : Number.parseInt(item.reps_objetivo, 10) || '',
      porTiempo: bloque.metodo !== TABATA && item.por_tiempo === true,
      kg: item.kg_objetivo ?? '',
      notas: item.notas ?? '',
      minuto: item.config?.minuto || indice + 1,
    })),
  }
}

// Lo que se edita → filas para guardar (sin "orden": lo pone
// reemplazarBloque). El bloque siempre lleva grupo, aunque tenga un solo
// ejercicio.
export function borradorFuncionalAFilas(borrador) {
  const { metodo } = borrador
  const grupo = borrador.grupo || nuevoIdDeGrupo()
  const config = {}
  for (const { clave } of obtenerMetodo(metodo).campos)
    config[clave] = entero(borrador.config[clave])
  const ejercicios =
    metodo === EMOM
      ? [...borrador.ejercicios].sort((a, b) => entero(a.minuto) - entero(b.minuto))
      : borrador.ejercicios

  return ejercicios.map((item, posicion) => {
    const { id: ejercicioId, ...datosEjercicio } = item.ejercicio
    return {
      id: item.id,
      ejercicio_id: ejercicioId,
      ejercicios: datosEjercicio,
      por_tiempo: metodo === TABATA || item.porTiempo === true,
      series: 1,
      reps_objetivo: String(metodo === TABATA ? config.trabajo : entero(item.cantidad)),
      kg_objetivo: Number(item.kg) > 0 ? Number(item.kg) : null,
      rpe: null,
      tempo: null,
      notas:
        String(item.notas ?? '')
          .trim()
          .slice(0, MAXIMO_NOTAS) || null,
      descansos: DESCANSOS_POR_DEFECTO,
      descanso_min: null,
      descanso_max: null,
      calentamiento: null,
      progresion: {},
      semanas: [],
      metodo,
      grupo,
      config: {
        ...(posicion === 0 ? config : {}),
        ...(metodo === EMOM ? { minuto: entero(item.minuto) } : {}),
      },
    }
  })
}

// Revisa que el bloque esté completo. Devuelve el texto del problema para
// mostrarle al profe, o '' si está todo bien.
export function validarBorradorFuncional(borrador) {
  const modalidad = obtenerMetodo(borrador.metodo)
  const { ejercicios, config } = borrador
  if (ejercicios.length === 0) return `Elegí al menos un ejercicio para el ${modalidad.nombre}.`

  for (const { clave, etiqueta, minimo, maximo } of modalidad.campos) {
    const valor = entero(config[clave])
    if (config[clave] === '' || valor < minimo || valor > maximo) {
      return `${etiqueta}: poné un número entre ${minimo} y ${maximo}.`
    }
  }
  if (borrador.metodo === TABATA) {
    if (ejercicios.length > entero(config.rondas)) {
      return `Hay ${ejercicios.length} ejercicios y ${config.rondas} rondas: se hace uno por ronda. Sumá rondas o pasá ejercicios a otro bloque.`
    }
  } else {
    const falta = ejercicios.find((item) => {
      const cantidad = entero(item.cantidad)
      return cantidad < 1 || cantidad > MAXIMO_CANTIDAD
    })
    if (falta) {
      return `Poné ${falta.porTiempo ? 'los segundos' : 'las repeticiones'} de ${falta.ejercicio.nombre}.`
    }
  }
  if (borrador.metodo === EMOM) {
    const vuelta = minutosDelCiclo(ejercicios)
    if (vuelta > entero(config.minutos)) {
      return `Los ejercicios ocupan ${vuelta} minutos y el EMOM dura ${config.minutos}. Alargá el EMOM o poné más de un ejercicio en el mismo minuto.`
    }
    const largo = ejercicios.find((item) => item.porTiempo && entero(item.cantidad) > 60)
    if (largo) return `${largo.ejercicio.nombre}: en un minuto entran hasta 60 segundos.`
  }
  const larga = ejercicios.find((item) => String(item.notas ?? '').trim().length > MAXIMO_NOTAS)
  if (larga)
    return `Las notas de ${larga.ejercicio.nombre} son muy largas (hasta ${MAXIMO_NOTAS} letras).`
  return ''
}

// --- EMOM: qué toca en cada minuto ---

// Cuántos minutos dura una vuelta (el minuto más alto de sus ejercicios).
// Sirve para lo que se edita ({ minuto }) y para las filas guardadas
// ({ config: { minuto } }).
export function minutosDelCiclo(ejercicios) {
  return Math.max(0, ...ejercicios.map((item, indice) => minutoDe(item, indice)))
}

export function minutoDe(item, indice = 0) {
  return entero(item.minuto ?? item.config?.minuto) || indice + 1
}

// "La vuelta de 3 minutos se repite 4 veces." (para el asistente).
export function textoVueltasEmom(borrador) {
  const vuelta = minutosDelCiclo(borrador.ejercicios)
  const total = entero(borrador.config.minutos)
  if (!vuelta || total < vuelta) return ''
  const veces = Math.floor(total / vuelta)
  const resto = total % vuelta
  const base = `La vuelta de ${plural(vuelta, 'minuto', 'minutos')} se repite ${plural(veces, 'vez', 'veces')}`
  return resto
    ? `${base} y ${resto === 1 ? 'sobra' : 'sobran'} ${plural(resto, 'minuto', 'minutos')}.`
    : `${base}.`
}

// --- Duración ---

export function segundosDeBloque({ metodo, config = {} }) {
  if (metodo === TABATA) {
    return entero(config.rondas) * (entero(config.trabajo) + entero(config.descanso))
  }
  return entero(config.minutos) * 60
}

// "12 min", "4 min" o "4:30" (para las tarjetas).
export function textoDuracion(segundos) {
  const minutos = Math.floor(segundos / 60)
  const resto = Math.round(segundos % 60)
  if (!resto) return `${minutos} min`
  return minutos ? `${minutos}:${String(resto).padStart(2, '0')} min` : `${resto} s`
}

// Lo que dura toda la rutina, en minutos: el calentamiento, los bloques y
// las pausas entre bloques. "ejercicios": las filas guardadas.
export function minutosDeRutinaFuncional(rutina, ejercicios) {
  const bloques = agruparEnBloques(ejercicios || [])
  if (!bloques.length) return 0
  const pausa = opcionesDeDescanso(rutina?.pausa_min, rutina?.pausa_max)[0] || 0
  const segundos =
    segundosDeCalentamiento(rutina?.calentamiento) +
    bloques.reduce((total, bloque) => total + segundosDeBloque(bloque), 0) +
    pausa * (bloques.length - 1)
  return Math.max(1, Math.round(segundos / 60))
}

// true si esas filas son de una rutina funcional (donde no se cuenta con
// los datos de la rutina, solo con sus ejercicios).
export function sonEjerciciosFuncionales(ejercicios) {
  return esModalidadFuncional(ejercicios?.[0]?.metodo)
}

// --- Textos ---

// "AMRAP 12 min", "TABATA 8 × 20/10 s".
export function nombreDeBloque({ metodo, config = {} }) {
  const nombre = nombreCortoDeMetodo(metodo)
  if (metodo === TABATA) {
    return `${nombre} ${config.rondas} × ${config.trabajo}/${config.descanso || 0} s`
  }
  return `${nombre} ${textoDuracion(segundosDeBloque({ metodo, config }))}`
}

// Lo que pide el profe en un ejercicio: "10 reps", "30 seg · 16 kg". En
// TABATA no hay cantidad (son los segundos de trabajo del bloque).
export function textoDeEjercicio(item) {
  const partes = []
  if (item.metodo !== TABATA)
    partes.push(`${item.reps_objetivo} ${item.por_tiempo ? 'seg' : 'reps'}`)
  if (Number(item.kg_objetivo) > 0) partes.push(`${formatearPeso(item.kg_objetivo)} kg`)
  return partes.join(' · ')
}

// Lo mismo, con el minuto adelante en EMOM: "Minuto 2 · 10 reps".
export function textoDeEjercicioConMinuto(item, indice) {
  const minuto = item.metodo === EMOM ? `Minuto ${minutoDe(item, indice)}` : ''
  return [minuto, textoDeEjercicio(item)].filter(Boolean).join(' · ')
}

export function plural(cantidad, uno, varios) {
  return `${cantidad} ${Number(cantidad) === 1 ? uno : varios}`
}

function entero(valor) {
  return Math.floor(Number(valor)) || 0
}
