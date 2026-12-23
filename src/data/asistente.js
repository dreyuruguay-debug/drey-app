// Textos del asistente para crear rutinas (versión Profe).

import { TIPO_FUNCIONAL } from './funcional.js'

// Los pasos para crear una rutina o plantilla. El último es el editor de
// la rutina (ProfeRutinaEditor), que se abre apenas se crea; los demás
// son la pantalla "Nueva rutina" (ProfeRutinaNueva). El entrenamiento
// funcional no lleva grupos musculares.
const PASOS_SALA = ['Tipo', 'Nombre', 'Grupos musculares', 'Armar rutina']
const PASOS_FUNCIONAL = ['Tipo', 'Nombre', 'Armar rutina']

export function pasosDeRutina(tipoDeRutina) {
  return tipoDeRutina === TIPO_FUNCIONAL ? PASOS_FUNCIONAL : PASOS_SALA
}

// Ejemplos que se tocan para completar el nombre de un toque.
const EJEMPLOS_SALA = [
  'Full Body',
  'Tren superior',
  'Piernas',
  'Pecho y tríceps',
  'Rutina hipertrofia',
  'Rutina A',
  'Rutina B',
]
const EJEMPLOS_FUNCIONAL = [
  'Funcional A',
  'Funcional B',
  'Full Body funcional',
  'Circuito metabólico',
  'HIIT 20 minutos',
]

export function ejemplosDeNombre(tipoDeRutina) {
  return tipoDeRutina === TIPO_FUNCIONAL ? EJEMPLOS_FUNCIONAL : EJEMPLOS_SALA
}
