import { useState } from 'react'
import Icono from '../Icono.jsx'
import { textoFechaCorta } from '../../utils/dias.js'
import { formatearReloj } from '../../utils/entrenamiento.js'
import { duracionDeEnCurso, resumenEnCurso } from '../../utils/entrenamientoEnCurso.js'

// Un entrenamiento de otro día que quedó a medias y sin guardar: el alumno
// elige guardarlo como está o descartarlo
// (services/entrenamientosOlvidados.js).
export default function TarjetaOlvidado({ olvidado, onGuardar, onDescartar }) {
  const [guardando, setGuardando] = useState(false)
  const { datos } = olvidado
  const resumen = resumenEnCurso(datos)

  async function guardar() {
    setGuardando(true)
    await onGuardar()
    setGuardando(false)
  }

  return (
    <div className="hoy-tarjeta hoy-tarjeta-en-curso">
      <span className="hoy-etiqueta hoy-etiqueta-en-curso">Te quedó sin guardar</span>
      <h2 className="hoy-nombre">{datos.nombre || 'Tu entrenamiento'}</h2>
      <div className="chips-lista">
        <span className="chip chip-dato">
          <Icono nombre="calendario" /> {textoFechaCorta(datos.fecha)}
        </span>
        <span className="chip chip-dato">
          {resumen.seriesHechas} de {resumen.seriesTotales} {resumen.unidad}
        </span>
        <span className="chip chip-dato">
          <Icono nombre="reloj" /> {formatearReloj(duracionDeEnCurso(datos))}
        </span>
      </div>
      <button
        type="button"
        className="boton-principal boton-seguir"
        onClick={guardar}
        disabled={guardando}
      >
        {guardando ? 'Guardando…' : 'Guardar lo que hice'}
      </button>
      <button
        type="button"
        className="boton-texto boton-texto-peligro"
        onClick={onDescartar}
        disabled={guardando}
      >
        Descartar
      </button>
    </div>
  )
}
