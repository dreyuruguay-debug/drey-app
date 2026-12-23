import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { obtenerUsuarioActual, usuarioGuardado } from '../services/sesion.js'
import { cargarMisRutinas, misRutinasGuardadas } from '../services/datosCliente.js'
import TopPattern from '../components/TopPattern.jsx'
import BottomNav from '../components/BottomNav.jsx'
import {
  DIAS_SEMANA,
  abreviaturaDia,
  obtenerFechaHoyISO,
  obtenerNombreDiaHoy,
} from '../utils/dias.js'
import { entrenamientosEnCursoDeHoy, resumenEnCurso } from '../utils/entrenamientoEnCurso.js'
import Esqueleto from '../components/Esqueleto.jsx'
import { RUTA_INGRESAR } from '../data/rutas.js'

// "Mis rutinas" del cliente: cada rutina con los días en que le toca y,
// abajo, su semana completa. Al tocar una rutina se ve entera y desde
// ahí se empieza a entrenar. La que quedó a medias hoy se marca en
// naranja ("En pausa") y al tocarla sigue directo donde quedó.
// Se abre al instante con lo último guardado en el celular y se
// actualiza por detrás (sin señal, queda lo guardado).
export default function Rutinas() {
  const navigate = useNavigate()
  // Lo último guardado se muestra al instante y se actualiza por detrás.
  const [guardado] = useState(() => {
    const usuario = usuarioGuardado()
    return usuario ? misRutinasGuardadas(usuario.id) : null
  })
  const [cargando, setCargando] = useState(!guardado)
  const [rutinas, setRutinas] = useState(guardado?.rutinas || [])
  const [calendario, setCalendario] = useState(guardado?.calendario || {})
  // Entrenamientos a medias de hoy, por rutina.
  const [enCurso] = useState(
    () =>
      new Map(
        entrenamientosEnCursoDeHoy(obtenerFechaHoyISO()).map(({ rutinaId, datos }) => [
          rutinaId,
          resumenEnCurso(datos),
        ]),
      ),
  )

  useEffect(() => {
    cargarDatos()
  }, [])

  async function cargarDatos() {
    const usuario = await obtenerUsuarioActual()
    if (!usuario) {
      navigate(RUTA_INGRESAR)
      return
    }
    const resultado = await cargarMisRutinas(usuario.id)
    setRutinas(resultado.rutinas)
    setCalendario(resultado.calendario)
    setCargando(false)
  }

  const diaHoy = obtenerNombreDiaHoy()
  const diasDe = (rutinaId) => DIAS_SEMANA.filter((dia) => calendario[dia]?.rutina_id === rutinaId)
  const hayDias = DIAS_SEMANA.some((dia) => calendario[dia]?.rutina_id)

  return (
    <div className="screen has-bottom-nav pagina-cliente">
      <TopPattern />
      <h1 className="pagina-titulo">Mis rutinas</h1>

      {cargando ? (
        <Esqueleto filas={3} />
      ) : rutinas.length === 0 ? (
        <div className="hoy-tarjeta hoy-tarjeta-mensaje">
          <h2 className="hoy-mensaje-titulo">Todavía no hay rutinas para mostrar</h2>
          <p className="hoy-mensaje-texto">
            Si tu profe la está armando, apenas esté lista la vas a ver acá. Si tu plan está
            vencido, la vas a volver a ver al pagar (Perfil → Suscripción).
          </p>
          <Link to="/mis-datos" className="boton-principal">
            Completar mis datos
          </Link>
        </div>
      ) : (
        <>
          <div className="lista-tarjetas">
            {rutinas.map((rutina) => {
              const dias = diasDe(rutina.id)
              const esHoy = dias.includes(diaHoy)
              const aMedias = enCurso.get(String(rutina.id))
              let clase = 'tarjeta-rutina'
              if (aMedias) clase += ' tarjeta-rutina-en-curso'
              else if (esHoy) clase += ' tarjeta-rutina-hoy'
              return (
                <Link
                  key={rutina.id}
                  to={aMedias ? `/rutinas/${rutina.id}` : `/rutinas/${rutina.id}?vista=completa`}
                  className={clase}
                >
                  <span className="tarjeta-rutina-textos">
                    {aMedias ? (
                      <span className="hoy-etiqueta hoy-etiqueta-en-curso">
                        {aMedias.faltaGuardar
                          ? 'Falta guardar'
                          : aMedias.pausado
                            ? 'En pausa'
                            : 'En curso'}{' '}
                        · {aMedias.seriesHechas} de {aMedias.seriesTotales} {aMedias.unidad}
                      </span>
                    ) : (
                      esHoy && <span className="hoy-etiqueta">Hoy</span>
                    )}
                    <strong>{rutina.nombre}</strong>
                    {(rutina.musculos || rutina.patron) && (
                      <small>{rutina.musculos || rutina.patron}</small>
                    )}
                    {dias.length > 0 && (
                      <span className="chips-lista">
                        {dias.map((dia) => (
                          <span key={dia} className="chip chip-dato chip-chico">
                            {abreviaturaDia(dia)}
                          </span>
                        ))}
                      </span>
                    )}
                  </span>
                  <span className="tarjeta-flecha" aria-hidden="true">
                    ›
                  </span>
                </Link>
              )
            })}
          </div>

          {hayDias && (
            <section className="tu-semana">
              <p className="seccion-etiqueta">Tu semana</p>
              {DIAS_SEMANA.map((dia) => {
                const nombre = calendario[dia]?.rutinas?.nombre
                return (
                  <div
                    key={dia}
                    className={dia === diaHoy ? 'tu-semana-dia tu-semana-hoy' : 'tu-semana-dia'}
                  >
                    <span>{dia}</span>
                    <span className={nombre ? '' : 'tu-semana-descanso'}>
                      {nombre || 'Descanso'}
                    </span>
                  </div>
                )
              })}
            </section>
          )}
        </>
      )}

      <BottomNav />
    </div>
  )
}
