// Entrenamiento funcional: la otra forma de armar una rutina, además de
// la de sala (musculación). En vez de series y descansos se trabaja por
// tiempo, intervalos y rondas, con uno o varios bloques.
//
// El tipo de la rutina se guarda en "rutinas.tipo" y "plantillas.tipo"
// (SQL 045). Los bloques se guardan igual que los de sala: una fila por
// ejercicio con su "metodo", su "grupo" y su "config" (utils/bloques.js).
// Los cálculos están en utils/funcional.js.

export const TIPO_SALA = 'sala'
export const TIPO_FUNCIONAL = 'funcional'

// Las dos tarjetas del primer paso de "Nueva rutina".
export const TIPOS_DE_RUTINA = [
  {
    id: TIPO_SALA,
    nombre: 'Entrenamiento en sala',
    icono: 'pesa', // components/Icono.jsx
    texto: 'Musculación: grupos musculares, ejercicios, series, repeticiones, cargas y descansos.',
  },
  {
    id: TIPO_FUNCIONAL,
    nombre: 'Entrenamiento funcional',
    icono: 'reloj',
    texto: 'Por tiempo, intervalos y rondas: AMRAP, EMOM y TABATA, con uno o varios bloques.',
  },
]

// Lo que ve el alumno en la tarjeta de una rutina funcional, en el lugar
// de los grupos musculares.
export const TEXTO_RUTINA_FUNCIONAL = 'Entrenamiento funcional'

export const AMRAP = 'funcional_amrap'
export const EMOM = 'funcional_emom'
export const TABATA = 'funcional_tabata'

// Las modalidades, con la misma forma que los métodos de sala
// (data/metodos.js), así el resto de la app las muestra igual. Aparte de
// eso:
//   inicial: los datos con los que arranca un bloque nuevo.
//   campos: los datos del bloque, con su mínimo, su máximo y valores
//     rápidos para tocar.
// Los ids son distintos de los métodos "amrap" y "emom" de sala, que se
// aplican a un solo ejercicio.
export const MODALIDADES_FUNCIONALES = [
  {
    id: AMRAP,
    nombre: 'AMRAP',
    ejercicios: { minimo: 1 },
    resumen: 'Todas las rondas que pueda',
    explicacion:
      'As Many Rounds As Possible: completar la mayor cantidad de rondas posibles del circuito dentro de un tiempo determinado. Ejemplo: 12 minutos de 10 sentadillas, 10 flexiones, 15 abdominales y 10 burpees.',
    inicial: { minutos: 12 },
    campos: [
      {
        clave: 'minutos',
        etiqueta: 'Duración (minutos)',
        minimo: 1,
        maximo: 90,
        rapidos: [8, 10, 12, 15, 20],
      },
    ],
    instruccion: (config) =>
      `Hacé todas las rondas que puedas en ${config.minutos} ${config.minutos === 1 ? 'minuto' : 'minutos'}.`,
  },
  {
    id: EMOM,
    nombre: 'EMOM',
    ejercicios: { minimo: 1 },
    resumen: 'Un trabajo por minuto',
    explicacion:
      'Every Minute On the Minute: al comenzar cada minuto se hacen las repeticiones indicadas y lo que sobra de ese minuto es el descanso. Ejemplo: minuto 1, 12 sentadillas; minuto 2, 10 flexiones; minuto 3, 12 abdominales, y se repite hasta completar 12 minutos.',
    inicial: { minutos: 12 },
    campos: [
      {
        clave: 'minutos',
        etiqueta: 'Duración total (minutos)',
        minimo: 1,
        maximo: 90,
        rapidos: [6, 9, 12, 15, 20],
      },
    ],
    instruccion: (config) =>
      `Al empezar cada minuto hacé lo que toca; lo que sobra del minuto es tu descanso (${config.minutos} ${config.minutos === 1 ? 'minuto' : 'minutos'} en total).`,
  },
  {
    id: TABATA,
    nombre: 'TABATA',
    ejercicios: { minimo: 1 },
    resumen: 'Intervalos de trabajo y descanso',
    explicacion:
      'Intervalos de alta intensidad (HIIT): tradicionalmente 20 segundos de trabajo y 10 de descanso durante 8 rondas seguidas, un bloque de 4 minutos. Si el bloque lleva varios ejercicios, se van alternando ronda a ronda.',
    inicial: { trabajo: 20, descanso: 10, rondas: 8 },
    campos: [
      {
        clave: 'trabajo',
        etiqueta: 'Trabajo (segundos)',
        minimo: 5,
        maximo: 600,
        rapidos: [20, 30, 40, 45],
      },
      {
        clave: 'descanso',
        etiqueta: 'Descanso (segundos)',
        minimo: 0,
        maximo: 600,
        rapidos: [10, 15, 20, 30],
      },
      { clave: 'rondas', etiqueta: 'Rondas', minimo: 1, maximo: 60, rapidos: [6, 8, 10, 12] },
    ],
    instruccion: (config) =>
      `${config.trabajo} s de trabajo${config.descanso ? ` y ${config.descanso} s de descanso` : ''}, ${config.rondas} ${config.rondas === 1 ? 'ronda' : 'rondas'}.`,
  },
]

export function esModalidadFuncional(metodoId) {
  return MODALIDADES_FUNCIONALES.some((modalidad) => modalidad.id === metodoId)
}

// true si la rutina (o plantilla) es de entrenamiento funcional. Las de
// antes del SQL 045 no tienen "tipo": son de sala.
export function esRutinaFuncional(rutina) {
  return rutina?.tipo === TIPO_FUNCIONAL
}
