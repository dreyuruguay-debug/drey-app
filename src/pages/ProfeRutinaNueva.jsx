import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ProfeLayout from '../components/ProfeLayout.jsx'
import PasosAsistente from '../components/PasosAsistente.jsx'
import SelectorTipoRutina from '../components/SelectorTipoRutina.jsx'
import SelectorGrupos from '../components/SelectorGrupos.jsx'
import { supabase } from '../services/supabaseClient.js'
import { crearRutina, cargarPlantilla, copiarEjercicios } from '../services/rutinas.js'
import { textoGrupos } from '../data/gruposMusculares.js'
import { ejemplosDeNombre, pasosDeRutina } from '../data/asistente.js'
import { TEXTO_RUTINA_FUNCIONAL, TIPO_FUNCIONAL, TIPO_SALA } from '../data/funcional.js'

const PASO_TIPO = 0
const PASO_NOMBRE = 1
const PASO_GRUPOS = 2

// La base todavía no conoce la columna "tipo" (falta correr el SQL 045).
const COLUMNA_INEXISTENTE = 'PGRST204'

// Primeros pasos del asistente para crear una rutina de un cliente o una
// plantilla:
//   1. Tipo: entrenamiento en sala o funcional (data/funcional.js).
//   2. Nombre (y, si quiere, desde qué plantilla del mismo tipo).
//   3. Grupos musculares (solo en sala).
// Al terminar se crea la rutina y se abre el último paso: el editor
// (ProfeRutinaEditor), que ya muestra la rutina como la va a ver el
// cliente, todavía vacía. El tipo no se cambia después de creada.
// (Para un cliente, también se pueden crear desde la planilla de Excel:
// pages/ProfeExcel.jsx.)
//
// tipo = 'rutina'    → /profe/rutinas/nueva/:clienteId
// tipo = 'plantilla' → /profe/plantillas/nueva
export default function ProfeRutinaNueva({ tipo }) {
  const { clienteId } = useParams()
  const navigate = useNavigate()
  const esRutina = tipo === 'rutina'

  const [paso, setPaso] = useState(PASO_TIPO)
  const [tipoDeRutina, setTipoDeRutina] = useState(null)
  const [nombre, setNombre] = useState('')
  const [grupos, setGrupos] = useState([])
  const [cliente, setCliente] = useState(null)
  const [plantillas, setPlantillas] = useState([])
  const [plantillaId, setPlantillaId] = useState('')
  const [datosPlantilla, setDatosPlantilla] = useState(null)
  const [mensaje, setMensaje] = useState('')
  const [creando, setCreando] = useState(false)

  useEffect(() => {
    if (!esRutina) return
    Promise.all([
      supabase.from('perfiles').select('nombre, apellido').eq('id', clienteId).single(),
      supabase.from('plantillas').select('*').order('creado_en'),
    ]).then(([{ data: perfil }, { data: lista }]) => {
      setCliente(perfil || null)
      setPlantillas(lista || [])
    })
  }, [esRutina, clienteId])

  // Al elegir una plantilla se completan el nombre y los grupos con los
  // de la plantilla (se pueden cambiar igual).
  async function elegirPlantilla(id) {
    setPlantillaId(id)
    if (!id) {
      setDatosPlantilla(null)
      return
    }
    const datos = await cargarPlantilla(id)
    setDatosPlantilla(datos)
    if (datos) {
      if (!nombre.trim()) setNombre(datos.nombre || '')
      if (datos.grupos_musculares?.length) setGrupos(datos.grupos_musculares)
    }
  }

  const esFuncional = tipoDeRutina === TIPO_FUNCIONAL
  const plantillasDelTipo = plantillas.filter(
    (plantilla) => (plantilla.tipo || TIPO_SALA) === tipoDeRutina,
  )

  function elegirTipo(nuevoTipo) {
    if (nuevoTipo !== tipoDeRutina) elegirPlantilla('')
    setTipoDeRutina(nuevoTipo)
    setMensaje('')
    setPaso(PASO_NOMBRE)
  }

  function confirmarNombre(event) {
    event.preventDefault()
    if (!nombre.trim()) {
      setMensaje('Escribí un nombre para la rutina.')
      return
    }
    setMensaje('')
    if (esFuncional) crear()
    else setPaso(PASO_GRUPOS)
  }

  async function crear() {
    if (!esFuncional && grupos.length === 0) {
      setMensaje('Elegí al menos un grupo muscular.')
      return
    }
    setCreando(true)
    setMensaje('')
    const { data, error } = await crearRutina(
      tipo,
      {
        ...(datosPlantilla || {}),
        nombre: nombre.trim(),
        ...(esFuncional
          ? {
              tipo: TIPO_FUNCIONAL,
              grupos_musculares: [],
              musculos: TEXTO_RUTINA_FUNCIONAL,
            }
          : { grupos_musculares: grupos, musculos: textoGrupos(grupos) }),
      },
      clienteId,
    )
    if (error) {
      setCreando(false)
      setMensaje(
        esFuncional && error.code === COLUMNA_INEXISTENTE
          ? 'Falta activar el entrenamiento funcional en la base de datos (SQL 045).'
          : `No pudimos crear la ${tipo}. Probá de nuevo.`,
      )
      return
    }
    // Si arrancó desde una plantilla, le copia sus ejercicios. De acá en
    // adelante es una rutina independiente: cambiarla no toca la plantilla.
    if (plantillaId) await copiarEjercicios('plantilla', plantillaId, 'rutina', data.id)
    navigate(esRutina ? `/profe/rutinas/${data.id}` : `/profe/plantillas/${data.id}`, {
      replace: true,
    })
  }

  const volverA = esRutina ? `/profe/clientes/${clienteId}?tab=rutinas` : '/profe/plantillas'
  const titulo = esRutina ? 'Nueva rutina' : 'Nueva plantilla'

  return (
    <ProfeLayout titulo={titulo} volverA={volverA}>
      {esRutina && cliente && (
        <p className="profe-nota">
          Para {cliente.nombre} {cliente.apellido}
        </p>
      )}

      <div className="asistente-pasos-pagina">
        <PasosAsistente
          pasos={pasosDeRutina(tipoDeRutina)}
          actual={paso}
          etiqueta="Pasos para crear la rutina"
        />
      </div>

      {paso === PASO_TIPO && (
        <div className="asistente-paso">
          <p className="asistente-pregunta">¿Qué tipo de entrenamiento es?</p>
          <SelectorTipoRutina elegido={tipoDeRutina} onElegir={elegirTipo} />
        </div>
      )}

      {paso === PASO_NOMBRE && (
        <form className="asistente-paso" onSubmit={confirmarNombre}>
          <p className="asistente-pregunta">Nombre de la {tipo}</p>
          <input
            className="auth-input"
            type="text"
            placeholder={`Ej: ${ejemplosDeNombre(tipoDeRutina)[0]}`}
            value={nombre}
            onChange={(event) => setNombre(event.target.value)}
            autoFocus
          />
          <div className="chips-lista">
            {ejemplosDeNombre(tipoDeRutina).map((ejemplo) => (
              <button
                key={ejemplo}
                type="button"
                className="chip chip-sugerencia"
                onClick={() => setNombre(ejemplo)}
              >
                {ejemplo}
              </button>
            ))}
          </div>

          {esRutina && plantillasDelTipo.length > 0 && (
            <label className="editor-campo asistente-plantilla">
              <span>¿Querés empezar desde una plantilla? (opcional)</span>
              <select
                className="profe-calendario-select"
                value={plantillaId}
                onChange={(event) => elegirPlantilla(event.target.value)}
              >
                <option value="">No, empezar de cero</option>
                {plantillasDelTipo.map((plantilla) => (
                  <option key={plantilla.id} value={plantilla.id}>
                    Usar plantilla: {plantilla.nombre}
                  </option>
                ))}
              </select>
            </label>
          )}

          {mensaje && <p className="auth-message">{mensaje}</p>}
          <div className="asistente-botones">
            <button
              type="button"
              className="registro-boton-secundario"
              onClick={() => {
                setMensaje('')
                setPaso(PASO_TIPO)
              }}
            >
              ← Atrás
            </button>
            <button type="submit" className="pill-button asistente-siguiente" disabled={creando}>
              {creando ? 'Creando…' : 'Siguiente'}
            </button>
          </div>
          {esRutina && !esFuncional && (
            <p className="profe-nota planilla-desde-excel">
              ¿Las armás en Excel?{' '}
              <Link to={`/profe/clientes/${clienteId}/excel`}>Subí la planilla</Link> y se crean
              solas.
            </p>
          )}
        </form>
      )}

      {paso === PASO_GRUPOS && (
        <div className="asistente-paso">
          <p className="asistente-pregunta">Grupos musculares a trabajar</p>
          <p className="profe-nota">
            Podés elegir varios. Después se usan para recomendarte los ejercicios.
          </p>
          <SelectorGrupos seleccionados={grupos} onCambiar={setGrupos} />
          {mensaje && <p className="auth-message">{mensaje}</p>}
          <div className="asistente-botones">
            <button
              type="button"
              className="registro-boton-secundario"
              onClick={() => {
                setMensaje('')
                setPaso(PASO_NOMBRE)
              }}
            >
              ← Atrás
            </button>
            <button
              type="button"
              className="pill-button asistente-siguiente"
              onClick={crear}
              disabled={creando}
            >
              {creando ? 'Creando…' : 'Siguiente'}
            </button>
          </div>
        </div>
      )}
    </ProfeLayout>
  )
}
