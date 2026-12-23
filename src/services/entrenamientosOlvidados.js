import { rutinaGuardada } from './datosCliente.js'
import {
  NO_GUARDADO,
  guardarEntrenamiento,
  nuevaFilaDeEntrenamiento,
} from './colaEntrenamientos.js'
import {
  borrarOlvidado,
  duracionDeEnCurso,
  entrenamientosOlvidados,
} from '../utils/entrenamientoEnCurso.js'
import { detalleDeEntrenamiento } from '../utils/pantallaEntrenar.js'

// Entrenamientos que el alumno hizo pero nunca guardó: siguen en su
// celular. Antes, al día siguiente no se veían más y se perdían. Ahora, al
// abrir el Inicio:
//   · si había llegado al final (le faltó tocar "Guardar entrenamiento"),
//     se guarda solo, con la fecha en que lo hizo;
//   · si lo dejó a medias, se le pregunta (components/inicio/
//     TarjetaOlvidado.jsx): puede haberlo empezado sin querer.
//
//   historial: { sesiones, sinConexion, error } (services/datosCliente.js).
// Devuelve { guardados: [olvidado], aMedias: olvidado o null }.
export async function recuperarOlvidados(usuarioId, historial, hoyISO) {
  const guardados = []
  let aMedias = null
  for (const olvidado of entrenamientosOlvidados(hoyISO)) {
    const { datos } = olvidado
    if (datos.clienteId && datos.clienteId !== usuarioId) continue // otra cuenta en este celular
    if (!datos.detalle) {
      // De antes de este arreglo: no anotaban de quién eran ni si ya se
      // habían enviado. Se mira en el historial del servidor.
      if (historial.sinConexion || historial.error) continue
      if (yaEstaGuardado(olvidado, historial.sesiones)) {
        borrarOlvidado(olvidado)
        continue
      }
    }
    if (!detalleDe(usuarioId, olvidado)) continue
    if (datos.fase === 'final') {
      if (await guardarOlvidado(usuarioId, olvidado)) guardados.push(olvidado)
    } else {
      aMedias = olvidado
    }
  }
  return { guardados, aMedias }
}

// Lo guarda como un entrenamiento más. Devuelve true si quedó guardado (en
// la base, o en el celular esperando señal).
export async function guardarOlvidado(usuarioId, olvidado) {
  const { rutinaId, datos } = olvidado
  const fila = nuevaFilaDeEntrenamiento({
    cliente_id: usuarioId,
    rutina_id: rutinaId,
    fecha: datos.fecha,
    esfuerzo: datos.esfuerzo || null,
    comentario: datos.comentario?.trim() || null,
    duracion_seg: duracionDeEnCurso(datos),
    detalle: detalleDe(usuarioId, olvidado),
  })
  const resultado = await guardarEntrenamiento(fila, { alAnotar: () => borrarOlvidado(olvidado) })
  if (resultado === NO_GUARDADO) return false
  borrarOlvidado(olvidado)
  return true
}

function yaEstaGuardado({ rutinaId, datos }, sesiones) {
  return sesiones.some((sesion) => sesion.rutina_id === rutinaId && sesion.fecha === datos.fecha)
}

// Los de antes de este arreglo guardaban solo las series: los ejercicios
// salen de la rutina guardada en el celular, si no cambió. null si no se
// puede armar (o si esa rutina no es de esta cuenta).
function detalleDe(usuarioId, { rutinaId, datos }) {
  if (datos.detalle) return datos.detalle
  const ejercicios = rutinaGuardada(usuarioId, rutinaId)?.ejercicios
  if (ejercicios?.length !== datos.series.length) return null
  return detalleDeEntrenamiento(ejercicios, datos.series)
}
