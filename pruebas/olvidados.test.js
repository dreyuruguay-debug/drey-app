// Pruebas de los entrenamientos que quedaron sin guardar: que no se pierdan
// ni se pisen, y que no se ofrezca lo que no corresponde.
import { beforeEach, describe, expect, it } from 'vitest'
import {
  duracionDeEnCurso,
  entrenamientosEnCursoDeHoy,
  entrenamientosOlvidados,
  guardarEnCurso,
} from '../src/utils/entrenamientoEnCurso.js'

// Un localStorage de mentira (las pruebas corren sin navegador).
class Almacen {
  getItem(clave) {
    return this[clave] ?? null
  }
  setItem(clave, valor) {
    this[clave] = valor
  }
  removeItem(clave) {
    delete this[clave]
  }
}

const HOY = '2026-12-22'
const AYER = '2026-12-21'
const HORA = 60 * 60 * 1000

const entreno = (fecha, hechas, cambios = {}) => ({
  fecha,
  nombre: 'Piernas',
  series: [[0, 1, 2, 3].map((i) => ({ kg: 20, reps: 10, hecha: i < hechas }))],
  reloj: { acumulado: 600, desde: null },
  fase: 'entrenando',
  ...cambios,
})
const olvidados = (ahora) => entrenamientosOlvidados(HOY, ahora).map(({ datos }) => datos.fecha)

beforeEach(() => {
  globalThis.localStorage = new Almacen()
})

describe('entrenamientos sin guardar', () => {
  it('el de ayer aparece como olvidado y no como "en pausa" de hoy', () => {
    guardarEnCurso('r1', entreno(AYER, 2))
    expect(olvidados()).toEqual([AYER])
    expect(entrenamientosEnCursoDeHoy(HOY)).toEqual([])
  })

  it('el de hoy se sigue retomando, salvo que lo haya dejado en el final', () => {
    guardarEnCurso('r1', entreno(HOY, 2))
    guardarEnCurso('r2', entreno(HOY, 4, { fase: 'final' }))
    expect(olvidados()).toEqual([])
    expect(entrenamientosOlvidados(HOY, Date.now() + 3 * HORA).map((o) => o.rutinaId)).toEqual([
      'r2',
    ])
  })

  it('empezar otra vez la misma rutina no pisa el que no se guardó', () => {
    guardarEnCurso('r1', entreno(AYER, 3))
    guardarEnCurso('r1', entreno(HOY, 1))
    guardarEnCurso('r1', entreno(HOY, 2))
    expect(entrenamientosOlvidados(HOY)).toHaveLength(1)
    expect(entrenamientosOlvidados(HOY)[0]).toMatchObject({
      rutinaId: 'r1',
      datos: { fecha: AYER },
    })
    expect(entrenamientosEnCursoDeHoy(HOY)).toHaveLength(1)
  })

  it('no ofrece uno sin nada hecho ni los de hace más de un mes', () => {
    guardarEnCurso('r1', entreno(AYER, 0))
    guardarEnCurso('r2', entreno(AYER, 2))
    expect(olvidados()).toEqual([AYER])
    expect(olvidados(Date.now() + 31 * 24 * HORA)).toEqual([])
  })

  it('si la app se cerró con el tiempo corriendo, dura hasta lo último que hizo', () => {
    const datos = { reloj: { acumulado: 60, desde: 1_000_000 }, actualizado: 1_120_000 }
    expect(duracionDeEnCurso(datos)).toBe(180)
  })
})
