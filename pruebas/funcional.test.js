// Pruebas del entrenamiento funcional: cómo se arma y se guarda cada
// bloque, el reloj de AMRAP, EMOM y TABATA, y el resultado del alumno.
import { describe, expect, it } from 'vitest'
import { AMRAP, EMOM, TABATA } from '../src/data/funcional.js'
import { METODOS, obtenerMetodo } from '../src/data/metodos.js'
import { agruparEnBloques, duplicarBloque, reemplazarBloque } from '../src/utils/bloques.js'
import {
  agregarEjercicio,
  bloqueABorradorFuncional,
  bloqueFuncionalNuevo,
  borradorFuncionalAFilas,
  cambiarModalidad,
  minutosDeRutinaFuncional,
  nombreDeBloque,
  textoVueltasEmom,
  validarBorradorFuncional,
} from '../src/utils/bloqueFuncional.js'
import {
  PREPARACION_SEG,
  arrancarBloque,
  bloqueEnMarcha,
  cambiarResultado,
  cerrarBloqueActual,
  confirmarBloque,
  corregirResultado,
  detalleParaGuardar,
  empezoAlgunBloque,
  estadoInicial,
  pausarFuncional,
  posicionEnBloque,
  reanudarFuncional,
  resultadosAnteriores,
  saltearBloque,
  sumarVuelta,
  terminarBloque,
  textoDeResultado,
  tramosDeBloque,
} from '../src/utils/entrenarFuncional.js'
import { relojParado } from '../src/utils/reloj.js'
import {
  mismoDetalle,
  resumenDeEntrenamiento,
  textoDeEntrenamiento,
} from '../src/utils/entrenamientoHecho.js'
import { calcularEvaluacion } from '../src/utils/evaluacion.js'
import { mejoresMarcas } from '../src/utils/records.js'
import { ejerciciosEntrenados, volumenPorSemana } from '../src/utils/progreso.js'

const EJERCICIOS = ['Sentadilla', 'Flexiones', 'Abdominales', 'Burpees'].map((nombre, i) => ({
  id: `e${i + 1}`,
  nombre,
}))

function borrador(metodo, cantidad, config = {}) {
  let bloque = bloqueFuncionalNuevo(metodo)
  for (const ejercicio of EJERCICIOS.slice(0, cantidad)) {
    bloque = agregarEjercicio(bloque, ejercicio)
  }
  return { ...bloque, config: { ...bloque.config, ...config } }
}

// Los bloques como quedan guardados en la base.
function guardar(...borradores) {
  let filas = []
  for (const item of borradores) {
    filas = reemplazarBloque(filas, null, borradorFuncionalAFilas(item))
  }
  return { filas, bloques: agruparEnBloques(filas) }
}

const T0 = 1_000_000
const enSegundo = (segundos) => T0 + (PREPARACION_SEG + segundos) * 1000

describe('armar los bloques', () => {
  it('guarda varios bloques en una rutina, cada uno con sus datos', () => {
    const { filas, bloques } = guardar(borrador(AMRAP, 4), borrador(EMOM, 3), borrador(TABATA, 1))
    expect(filas).toHaveLength(8)
    expect(filas.map((fila) => fila.orden)).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    expect(bloques.map(nombreDeBloque)).toEqual([
      'AMRAP 12 min',
      'EMOM 12 min',
      'TABATA 8 × 20/10 s',
    ])
    expect(filas.slice(4, 7).map((fila) => fila.config.minuto)).toEqual([1, 2, 3])
    expect(filas[7]).toMatchObject({ reps_objetivo: '20', por_tiempo: true })
  })

  it('dos bloques iguales seguidos no se juntan, ni al duplicar', () => {
    const { filas } = guardar(borrador(TABATA, 1), borrador(TABATA, 1))
    expect(agruparEnBloques(filas)).toHaveLength(2)
    expect(agruparEnBloques(duplicarBloque(filas, 0))).toHaveLength(3)
  })

  it('al volver a editar un bloque guardado queda igual', () => {
    for (const metodo of [AMRAP, EMOM, TABATA]) {
      const { filas, bloques } = guardar(borrador(metodo, 3))
      const otraVez = borradorFuncionalAFilas(bloqueABorradorFuncional(bloques[0]))
      expect(reemplazarBloque([], null, otraVez)).toEqual(filas)
    }
  })

  it('el EMOM se ordena por minuto y admite dos ejercicios en el mismo', () => {
    const bloque = borrador(EMOM, 3)
    bloque.ejercicios[0].minuto = 2
    bloque.ejercicios[2].minuto = 1
    const { filas } = guardar(bloque)
    expect(filas.map((fila) => [fila.ejercicio_id, fila.config.minuto])).toEqual([
      ['e3', 1],
      ['e1', 2],
      ['e2', 2],
    ])
    expect(filas[0].config).toEqual({ minutos: 12, minuto: 1 })
  })

  it('avisa lo que falta', () => {
    expect(validarBorradorFuncional(borrador(AMRAP, 4))).toBe('')
    expect(validarBorradorFuncional(borrador(EMOM, 3))).toBe('')
    expect(validarBorradorFuncional(borrador(TABATA, 1, { descanso: 0 }))).toBe('')
    expect(validarBorradorFuncional(borrador(AMRAP, 0))).toMatch(/al menos un ejercicio/)
    expect(validarBorradorFuncional(borrador(AMRAP, 1, { minutos: '' }))).toMatch(/Duración/)
    expect(validarBorradorFuncional(borrador(EMOM, 3, { minutos: 2 }))).toMatch(/ocupan 3 minutos/)
    expect(validarBorradorFuncional(borrador(TABATA, 3, { rondas: 2 }))).toMatch(/uno por ronda/)
    const sinReps = borrador(AMRAP, 1)
    sinReps.ejercicios[0].cantidad = ''
    expect(validarBorradorFuncional(sinReps)).toMatch(/repeticiones de Sentadilla/)
  })

  it('cambiar de modalidad conserva los ejercicios', () => {
    const cambiado = cambiarModalidad(borrador(AMRAP, 3), TABATA)
    expect(cambiado.ejercicios).toHaveLength(3)
    expect(cambiado.config).toEqual({ trabajo: 20, descanso: 10, rondas: 8 })
  })

  it('dice cuántas vueltas da el EMOM y cuánto dura la rutina', () => {
    expect(textoVueltasEmom(borrador(EMOM, 3))).toBe('La vuelta de 3 minutos se repite 4 veces.')
    expect(textoVueltasEmom(borrador(EMOM, 3, { minutos: 10 }))).toMatch(/3 veces y sobra 1 minuto/)
    const { filas } = guardar(borrador(AMRAP, 4), borrador(TABATA, 1))
    expect(minutosDeRutinaFuncional({ pausa_min: 60, pausa_max: 60 }, filas)).toBe(17)
  })

  it('no toca los métodos de las rutinas de sala', () => {
    expect(METODOS.some((metodo) => metodo.id.startsWith('funcional'))).toBe(false)
    expect(obtenerMetodo('emom').ejercicios).toBe(1)
    expect(obtenerMetodo('no-existe').id).toBe('normal')
  })
})

describe('el reloj de cada bloque', () => {
  const posicion = (bloque, segundos) =>
    posicionEnBloque(tramosDeBloque(bloque), PREPARACION_SEG + segundos)

  it('primero la preparación', () => {
    const [bloque] = guardar(borrador(AMRAP, 1)).bloques
    const inicio = posicionEnBloque(tramosDeBloque(bloque), 0)
    expect(inicio).toMatchObject({ indice: -1, restante: PREPARACION_SEG, terminado: false })
    expect(inicio.siguiente.items[0].ejercicio_id).toBe('e1')
  })

  it('EMOM: cada minuto el ejercicio que toca, y la vuelta se repite', () => {
    const [bloque] = guardar(borrador(EMOM, 3)).bloques
    const quien = (segundos) => posicion(bloque, segundos).tramo.items[0].ejercicio_id
    expect([0, 59.9, 60, 120, 180, 719].map(quien)).toEqual(['e1', 'e1', 'e2', 'e3', 'e1', 'e3'])
    expect(posicion(bloque, 65)).toMatchObject({ restante: 55, completos: 1 })
    expect(posicion(bloque, 720).terminado).toBe(true)
  })

  it('EMOM: un minuto sin ejercicios es de descanso', () => {
    const datos = borrador(EMOM, 2)
    datos.ejercicios[1].minuto = 3
    const [bloque] = guardar(datos).bloques
    expect(posicion(bloque, 70).tramo.tipo).toBe('descanso')
    expect(posicion(bloque, 70).siguiente.items[0].ejercicio_id).toBe('e2')
  })

  it('TABATA: 8 rondas de 20/10 son 4 minutos y alterna los ejercicios', () => {
    const [bloque] = guardar(borrador(TABATA, 2)).bloques
    expect(posicion(bloque, 19).tramo).toMatchObject({ tipo: 'trabajo', numero: 1 })
    expect(posicion(bloque, 21).tramo).toMatchObject({ tipo: 'descanso', numero: 1 })
    expect(posicion(bloque, 30).tramo.items[0].ejercicio_id).toBe('e2')
    expect(posicion(bloque, 239).terminado).toBe(false)
    expect(posicion(bloque, 240).terminado).toBe(true)
  })
})

describe('entrenar', () => {
  const { bloques } = guardar(borrador(AMRAP, 4), borrador(EMOM, 3), borrador(TABATA, 1))

  it('AMRAP: cuenta las rondas y después se suman las reps sueltas', () => {
    let estado = arrancarBloque(estadoInicial(bloques), T0)
    expect(empezoAlgunBloque(estado)).toBe(true)
    for (let i = 0; i < 5; i++) estado = sumarVuelta(estado, 1)
    estado = terminarBloque(estado, bloques[0], enSegundo(720))
    estado = cambiarResultado(estado, bloques[0], 'reps', 12)
    expect(textoDeResultado({ ...bloques[0], resultado: estado.bloques[0].resultado })).toBe(
      '5 rondas + 12 reps',
    )
    expect(confirmarBloque(estado).actual).toBe(1)
  })

  it('EMOM y TABATA cortados antes proponen lo que llegó a hacer', () => {
    let estado = arrancarBloque({ ...estadoInicial(bloques), actual: 1 }, T0)
    expect(terminarBloque(estado, bloques[1], enSegundo(200)).bloques[1].resultado).toEqual({
      minutos: 3,
    })
    estado = arrancarBloque({ ...estadoInicial(bloques), actual: 2 }, T0)
    const rondas = (segundos) =>
      terminarBloque(estado, bloques[2], enSegundo(segundos)).bloques[2].resultado.rondas
    expect([10, 25, 45, 240].map(rondas)).toEqual([0, 1, 1, 8])
  })

  it('un resultado nunca pasa del máximo del bloque', () => {
    let estado = terminarBloque({ ...estadoInicial(bloques), actual: 1 }, bloques[1], T0)
    estado = cambiarResultado(estado, bloques[1], 'minutos', 50)
    expect(estado.bloques[1].resultado.minutos).toBe(12)
  })

  it('terminar todo en el medio de un bloque cuenta lo hecho, y si no hizo nada, no', () => {
    const corriendo = sumarVuelta(arrancarBloque(estadoInicial(bloques), T0), 2)
    expect(cerrarBloqueActual(corriendo, bloques[0], enSegundo(100)).bloques[0].hecho).toBe(true)
    expect(cerrarBloqueActual(estadoInicial(bloques), bloques[0], T0).bloques[0].hecho).toBe(false)
  })

  it('la pausa frena el reloj del bloque y al volver sigue desde ahí', () => {
    const datos = {
      reloj: { acumulado: 0, desde: T0 },
      calentamiento: null,
      funcional: arrancarBloque(estadoInicial(bloques), T0),
      pausa: null,
    }
    const pausado = pausarFuncional(datos, T0 + 30_000)
    expect(bloqueEnMarcha(pausado.funcional)).toBe(false)
    const seguido = reanudarFuncional(pausado, T0 + 600_000)
    expect(seguido.funcional.bloques[0].reloj).toEqual({ acumulado: 30, desde: T0 + 600_000 })
    expect(seguido.pausa).toBe(null)
  })

  it('volver del final no arranca solo el reloj de otro bloque', () => {
    const datos = {
      reloj: relojParado(),
      calentamiento: null,
      funcional: { ...estadoInicial(bloques), actual: 1 },
      pausa: { desde: T0, calentamientoCorria: false, bloqueCorria: true },
    }
    expect(bloqueEnMarcha(reanudarFuncional(datos, T0).funcional)).toBe(false)
  })
})

describe('el entrenamiento guardado', () => {
  const { bloques } = guardar(borrador(AMRAP, 4), borrador(TABATA, 1))
  let estado = sumarVuelta(arrancarBloque(estadoInicial(bloques), T0), 5)
  estado = confirmarBloque(terminarBloque(estado, bloques[0], enSegundo(720)))
  estado = saltearBloque(estado, T0)
  const detalle = detalleParaGuardar(bloques, estado)
  const sesion = { rutina_id: 'r1', fecha: '2026-12-22', detalle, duracion_seg: 900 }

  it('se lee en la lista de entrenamientos', () => {
    expect(textoDeEntrenamiento(sesion)).toBe(
      'AMRAP 12 min: 5 rondas · TABATA 8 × 20/10 s: No lo hizo · 15 min',
    )
    expect(resumenDeEntrenamiento(sesion).series).toBe(0)
  })

  it('se puede corregir', () => {
    const corregido = corregirResultado(detalle, 1, 'rondas', 8)
    expect(textoDeResultado(corregido[1])).toBe('8 de 8 rondas')
    expect(mismoDetalle(detalle, corregido)).toBe(false)
    expect(mismoDetalle(detalle, detalle)).toBe(true)
  })

  it('muestra "la vez pasada" solo si el bloque es el mismo', () => {
    expect(resultadosAnteriores(bloques, [sesion], 'r1')).toEqual(['5 rondas', null])
    const otros = guardar(borrador(AMRAP, 4, { minutos: 20 })).bloques
    expect(resultadosAnteriores(otros, [sesion], 'r1')).toEqual([null])
  })

  it('no se mezcla con récords, gráficas ni evaluaciones de cargas', () => {
    expect(mejoresMarcas([sesion])).toEqual({})
    expect(ejerciciosEntrenados([sesion])).toEqual([])
    expect(volumenPorSemana([sesion])[0]).toMatchObject({ volumen: 0, sesiones: 1 })
    const evaluacion = calcularEvaluacion([sesion], '2026-12-01', '2026-12-28')
    expect(evaluacion).toMatchObject({ entrenamientos: 1, volumenTotal: 0, ejercicios: [] })
  })
})
