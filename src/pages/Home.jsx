import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import TopPattern from '../components/TopPattern.jsx'
import WeekDots from '../components/WeekDots.jsx'
import BottomNav from '../components/BottomNav.jsx'
import Bienvenida from '../components/Bienvenida.jsx'
import ConsentimientoPendiente from '../components/ConsentimientoPendiente.jsx'
import InvitacionNotificaciones from '../components/InvitacionNotificaciones.jsx'
import TarjetaInstalar from '../components/instalar/TarjetaInstalar.jsx'
import { useInstalacion } from '../services/instalacion.js'
import { obtenerUsuarioActual, usuarioGuardado } from '../services/sesion.js'
import {
  cargarHistorial,
  cargarInicioCliente,
  historialGuardado,
  inicioGuardado,
  precargarRutinasSinConexion,
} from '../services/datosCliente.js'
import { precargarPantallas } from '../pantallasDiferidas.js'
import { estadoDelPlan } from '../data/vencimiento.js'
import { necesitaAceptarTerminos } from '../data/versionLegal.js'
import { tocaMedirse } from '../utils/medidas.js'
import { semanaDelCiclo } from '../utils/ciclos.js'
import { obtenerPlan } from '../data/planes.js'
import {
  DIAS_SEMANA,
  obtenerNombreDiaHoy,
  obtenerFechaDeDiaEstaSemana,
  obtenerFechaHoyISO,
  calcularRacha,
  diasConRutina,
  proximoDiaConRutina,
  textoFechaCorta,
  textoFechaLarga,
} from '../utils/dias.js'
import { estimarMinutos, formatearReloj } from '../utils/entrenamiento.js'
import { minutosDeRutinaFuncional, sonEjerciciosFuncionales } from '../utils/bloqueFuncional.js'
import { textoDuracionCalentamiento } from '../utils/calentamiento.js'
import {
  borrarEnCurso,
  borrarOlvidado,
  entrenamientosEnCursoDeHoy,
  resumenEnCurso,
} from '../utils/entrenamientoEnCurso.js'
import { guardarOlvidado, recuperarOlvidados } from '../services/entrenamientosOlvidados.js'
import { mostrarAviso } from '../services/avisos.js'
import MensajeDelDia from '../components/MensajeDelDia.jsx'
import RachaSemanas from '../components/RachaSemanas.jsx'
import TarjetaOlvidado from '../components/inicio/TarjetaOlvidado.jsx'
import CarruselAvisos from '../components/inicio/CarruselAvisos.jsx'
import CampanaAvisos from '../components/inicio/CampanaAvisos.jsx'
import {
  armarAvisosInicio,
  avisosVisibles,
  HORAS_SILENCIO,
  leerSilencio,
  silenciarAvisos,
} from '../utils/avisosInicio.js'
import { marcarBienvenidaVista, yaVioBienvenida } from '../utils/bienvenida.js'
import { formatearNumero, ultimoRecord } from '../utils/progreso.js'
import Esqueleto from '../components/Esqueleto.jsx'
import { useConfirmar } from '../components/ConfirmarAccion.jsx'
import { useConfiguracion } from '../services/configuracion.js'
import { RUTA_INGRESAR } from '../data/rutas.js'
import Icono from '../components/Icono.jsx'

// Inicio e historial guardados en el celular del usuario de la sesión
// guardada (o null si falta alguno: entonces se espera al servidor).
function leerGuardado() {
  const usuario = usuarioGuardado()
  if (!usuario) return null
  const inicio = inicioGuardado(usuario.id)
  const historial = historialGuardado(usuario.id)
  if (!inicio || !historial) return null
  return { usuarioId: usuario.id, inicio, historial }
}

// Inicio del cliente: una sola acción clara. Arriba el saludo con la
// campanita de avisos y el carrusel de avisos (uno por vez, gira solo;
// ver utils/avisosInicio.js); enseguida "Hoy te toca" con el botón verde
// grande para empezar el entrenamiento; después la racha, la semana en
// puntos y el último récord. La primera vez que entra se muestra la
// bienvenida.
//
// Si dejó un entrenamiento a medias hoy (en pausa, de cualquier rutina),
// en su lugar aparece la tarjeta naranja "Entrenamiento en pausa" con el
// tiempo y las series que lleva, y el botón naranja "Seguir
// entrenamiento" (naranja = algo que ya está en curso). Si llegó al final
// y no lo guardó, el botón es "Guardar entrenamiento".
//
// El calendario (qué rutina toca cada día) lo arma el profe. Los días
// cumplidos salen de la tabla "sesiones" (más los entrenamientos que
// quedaron guardados en el celular esperando señal).
//
// Se abre al instante con lo último guardado en el celular y se
// actualiza apenas contesta el servidor. Funciona sin señal: muestra lo
// último que se cargó (ver services/datosCliente.js) y, con señal, deja guardadas en el celular
// todas las rutinas para poder entrenar sin conexión.
//
// También avisa cuándo vence el plan y, si ya pasaron los días de
// gracia, reemplaza el entrenamiento por el botón para pagar (ver
// data/vencimiento.js).
export default function Home() {
  useConfiguracion() // nombre del plan y reglas de vencimiento (Ajustes del Admin)
  const instalacion = useInstalacion()
  const navigate = useNavigate()
  const [confirmar, hojaConfirmar] = useConfirmar()
  const [parametros, setParametros] = useSearchParams()
  // Lo último guardado en el celular se muestra al instante (sin
  // "Cargando…") y se actualiza apenas contesta el servidor.
  const [guardado] = useState(() => leerGuardado())
  const [cargando, setCargando] = useState(!guardado)
  const [usuarioId, setUsuarioId] = useState(guardado?.usuarioId || null)
  const [datos, setDatos] = useState(guardado?.inicio || null)
  const [sesiones, setSesiones] = useState(guardado?.historial.sesiones || [])
  const [sinConexion, setSinConexion] = useState(false)
  // Un entrenamiento de otro día que quedó a medias y sin guardar.
  const [olvidado, setOlvidado] = useState(null)
  // Sirve solo para volver a dibujar Inicio cuando se cancela el
  // entrenamiento a medias (está guardado en el celular, no en un estado).
  const [, setEnCursoCancelados] = useState(0)
  // Avisos que el alumno ocultó con la ✕ del carrusel (12 horas).
  const [silencio, setSilencio] = useState(() =>
    guardado ? leerSilencio(guardado.usuarioId) : null,
  )
  const [mostrarBienvenida, setMostrarBienvenida] = useState(
    () => Boolean(guardado) && debeVerBienvenida(guardado.usuarioId),
  )

  useEffect(() => {
    cargarDatos()
  }, [])

  function debeVerBienvenida(id) {
    return parametros.get('bienvenida') === '1' || !yaVioBienvenida(id)
  }

  async function cargarDatos() {
    const usuario = await obtenerUsuarioActual()
    if (!usuario) {
      navigate(RUTA_INGRESAR)
      return
    }
    setUsuarioId(usuario.id)
    setSilencio(leerSilencio(usuario.id))

    const [inicio, historial] = await Promise.all([
      cargarInicioCliente(usuario.id),
      cargarHistorial(usuario.id),
    ])

    setDatos(inicio)
    setSesiones(historial.sesiones)
    setSinConexion(inicio.sinConexion)
    // Si ya se mostró lo guardado, la bienvenida ya se decidió (y no se
    // vuelve a abrir si la cerró mientras se actualizaba).
    if (!guardado) setMostrarBienvenida(debeVerBienvenida(usuario.id))
    setCargando(false)

    if (!inicio.sinConexion && inicio.acceso?.acceso !== false) {
      precargarRutinasSinConexion(usuario.id)
    }
    revisarOlvidados(usuario.id, historial)
    // Deja descargadas las pantallas que se abren desde acá (Medidas…).
    precargarPantallas('cliente')
  }

  // Lo que entrenó y no guardó: lo terminado se guarda solo; lo que quedó a
  // medias se le pregunta (services/entrenamientosOlvidados.js).
  async function revisarOlvidados(id, historial) {
    const { guardados, aMedias } = await recuperarOlvidados(id, historial, obtenerFechaHoyISO())
    setOlvidado(aMedias)
    if (guardados.length) avisarGuardado(id, guardados[guardados.length - 1])
  }

  function avisarGuardado(id, { datos: entreno }) {
    setSesiones(historialGuardado(id)?.sesiones || [])
    mostrarAviso(`Guardamos tu entrenamiento del ${textoFechaCorta(entreno.fecha)}`)
  }

  async function guardarElOlvidado() {
    if (!(await guardarOlvidado(usuarioId, olvidado))) {
      mostrarAviso('No pudimos guardarlo. Probá de nuevo.', 'error')
      return
    }
    avisarGuardado(usuarioId, olvidado)
    setOlvidado(null)
  }

  async function descartarElOlvidado() {
    const seguro = await confirmar({
      titulo: '¿Descartar ese entrenamiento?',
      texto: 'Lo que habías hecho no queda guardado.',
      confirmar: 'Sí, descartar',
      cancelar: 'No, dejarlo',
    })
    if (!seguro) return
    borrarOlvidado(olvidado)
    setOlvidado(null)
  }

  function cerrarBienvenida() {
    marcarBienvenidaVista(usuarioId)
    setMostrarBienvenida(false)
    if (parametros.get('bienvenida')) setParametros({}, { replace: true })
  }

  if (cargando) {
    return (
      <div className="screen has-bottom-nav">
        <TopPattern />
        <Esqueleto tipo="inicio" />
        <BottomNav />
      </div>
    )
  }

  if (mostrarBienvenida) return <Bienvenida onTerminar={cerrarBienvenida} />

  const perfil = datos?.perfil || null
  if (!sinConexion && necesitaAceptarTerminos(perfil)) {
    return <ConsentimientoPendiente onAceptado={cargarDatos} />
  }

  const calendario = datos?.calendario || {}
  const hoy = obtenerFechaHoyISO()
  const diaHoy = obtenerNombreDiaHoy()
  const rutinaHoy = calendario[diaHoy]?.rutinas || null
  const ejerciciosHoy = rutinaHoy ? datos?.ejerciciosPorRutina?.[rutinaHoy.id] || [] : []
  const cantidadRutinas = datos?.cantidadRutinas || 0
  // Su profe lo dio de baja (supabase/sql/037): conserva la cuenta y el
  // historial, pero no ve rutinas hasta que lo vuelvan a sumar.
  const cuentaDeBaja = perfil?.estado === 'baja'
  const cuentaPendiente = perfil?.estado === 'pendiente'
  const plan = estadoDelPlan(perfil, hoy)
  // La base de datos es la que decide si puede ver sus rutinas; si no
  // respondió (sin señal), se usa la misma regla calculada acá.
  const planBloqueado =
    !cuentaPendiente &&
    !cuentaDeBaja &&
    (datos?.acceso ? datos.acceso.acceso === false : plan.tipo === 'vencido')
  // Su profe o gimnasio no está al día (supabase/sql/035): primero un
  // cartel suave y, pasados los días, sin acceso. Nunca se habla de plata
  // ni de DREY: solo "acercate a tu profe".
  const conQuien = datos?.acceso?.espacio_tipo === 'gimnasio' ? 'tu gimnasio' : 'tu profe'
  const textoEspacio =
    conQuien === 'tu gimnasio'
      ? 'Hay un tema pendiente con tu gimnasio. Acercate a tu profe para resolverlo.'
      : 'Hay un tema pendiente con tu profe. Consultale para resolverlo.'
  const bloqueoDelEspacio = planBloqueado && Boolean(datos?.acceso?.espacio_bloqueado)
  const cartelDelEspacio = !planBloqueado && Boolean(datos?.acceso?.espacio_cartel)
  // El entrenamiento a medias de hoy (el último que tocó), si hay.
  const enCurso = entrenamientosEnCursoDeHoy(hoy)[0] || null

  // "Cancelar entrenamiento" en la tarjeta naranja: descarta el que quedó
  // a medias (lo empezó sin querer). No queda guardado.
  async function cancelarEnCurso(rutinaId) {
    const seguro = await confirmar({
      titulo: '¿Cancelar el entrenamiento?',
      texto: 'Se descarta lo que marcaste y no queda guardado.',
      confirmar: 'Sí, descartar',
      cancelar: 'No, dejarlo',
    })
    if (!seguro) return
    borrarEnCurso(rutinaId)
    setEnCursoCancelados((cantidad) => cantidad + 1)
    mostrarAviso('Entrenamiento cancelado: no se guardó nada')
  }
  // Los minutos de la rutina de hoy: de sala o funcional.
  const minutosDeHoy = sonEjerciciosFuncionales(ejerciciosHoy)
    ? minutosDeRutinaFuncional(rutinaHoy, ejerciciosHoy)
    : estimarMinutos(rutinaHoy, ejerciciosHoy)
  // "15 min" si todas las actividades del calentamiento tienen tiempo.
  const duracionCalentamiento = textoDuracionCalentamiento(rutinaHoy?.calentamiento)

  const fechasConSesion = new Set(sesiones.map((sesion) => sesion.fecha))
  const dias = DIAS_SEMANA.map((dia) => {
    if (!calendario[dia]?.rutina_id) return { dia, cumplido: null }
    return { dia, cumplido: fechasConSesion.has(obtenerFechaDeDiaEstaSemana(dia)) }
  })
  const diasConEntrenamiento = dias.filter((item) => item.cumplido !== null).length
  const diasCumplidos = dias.filter((item) => item.cumplido === true).length
  const entrenoHoy = fechasConSesion.has(hoy)
  const racha = calcularRacha(
    sesiones.map((sesion) => sesion.fecha),
    diasConRutina(calendario),
    hoy,
  )
  const record = ultimoRecord(sesiones)
  const proximo = proximoDiaConRutina(calendario, diaHoy)

  // Todos los avisos van juntos: en el carrusel (menos los que ocultó con
  // la ✕) y en la campanita (siempre todos). Ver utils/avisosInicio.js.
  const avisos = armarAvisosInicio({
    perfil,
    plan,
    cuentaPendiente,
    cuentaDeBaja,
    planBloqueado,
    cartelDelEspacio,
    textoEspacio,
    avanceNuevo: Boolean(datos?.avanceNuevo),
    tocaMedidas:
      datos?.ultimaMedicion !== undefined &&
      !planBloqueado &&
      !cuentaPendiente &&
      sesiones.length >= 3 &&
      tocaMedirse(datos.ultimaMedicion, hoy),
    ultimaMedicion: datos?.ultimaMedicion,
  })
  const avisosDelCarrusel = avisosVisibles(avisos, silencio)

  function ocultarAvisos() {
    setSilencio(
      silenciarAvisos(
        usuarioId,
        avisos.map((aviso) => aviso.id),
      ),
    )
    mostrarAviso(`Avisos ocultos por ${HORAS_SILENCIO} horas. Siguen en la campanita.`)
  }

  function volverAMostrarAvisos() {
    setSilencio(silenciarAvisos(usuarioId, [], 0))
  }

  return (
    <div className="screen has-bottom-nav inicio">
      <TopPattern />

      <header className="inicio-saludo">
        <div>
          <p className="inicio-fecha">{textoFechaLarga()}</p>
          <h1 className="inicio-hola">Hola, {perfil?.nombre || 'crack'}</h1>
          <p className="inicio-plan">{obtenerPlan(perfil?.plan)?.nombre || 'Sin plan'}</p>
        </div>
        <div className="inicio-cabecera-acciones">
          <CampanaAvisos
            avisos={avisos}
            carruselOculto={avisosDelCarrusel.length < avisos.length}
            onMostrar={volverAMostrarAvisos}
          />
          <Link to="/perfil" className="inicio-avatar" aria-label="Mi perfil">
            {iniciales(perfil)}
          </Link>
        </div>
      </header>

      {/* El mensaje del día de su profe y el adorno de las fiestas. */}
      <MensajeDelDia activo={!cargando && !cuentaPendiente && !cuentaDeBaja} />

      <CarruselAvisos avisos={avisosDelCarrusel} onCerrar={ocultarAvisos} />

      {olvidado && (
        <section className="inicio-hoy">
          <TarjetaOlvidado
            olvidado={olvidado}
            onGuardar={guardarElOlvidado}
            onDescartar={descartarElOlvidado}
          />
        </section>
      )}

      <section className="inicio-hoy">
        {cuentaDeBaja ? (
          <TarjetaMensaje
            titulo="Tu cuenta está dada de baja"
            texto="Tu profe te dio de baja, así que por ahora no ves rutinas. Tu historial y tus récords siguen guardados. Si querés volver a entrenar, hablá con tu profe para que te vuelva a sumar."
            accion={{ texto: 'Ver mi progreso', to: '/progreso', secundaria: true }}
          />
        ) : cuentaPendiente ? (
          <TarjetaMensaje
            titulo="Cuenta pendiente"
            texto="En cuanto se confirme tu pago vas a ver acá tu entrenamiento del día."
            accion={{ texto: 'Ver cómo pagar', to: '/suscripcion' }}
          />
        ) : bloqueoDelEspacio ? (
          <TarjetaMensaje
            titulo="Tu cuenta está en pausa"
            texto={`${textoEspacio} Tu historial y tus récords siguen guardados.`}
          />
        ) : planBloqueado ? (
          <TarjetaMensaje
            titulo="Tu plan está vencido"
            texto={`Venció el ${textoFechaCorta(perfil?.vencimiento)}. Pagá la cuota para volver a ver tus rutinas. Tu historial y tus récords siguen guardados.`}
            accion={{ texto: 'Pagar y reactivar', to: '/suscripcion' }}
          />
        ) : enCurso ? (
          <TarjetaEnCurso
            rutinaId={enCurso.rutinaId}
            datos={enCurso.datos}
            nombre={enCurso.datos.nombre || nombreDeRutina(calendario, enCurso.rutinaId)}
            onCancelar={() => cancelarEnCurso(enCurso.rutinaId)}
          />
        ) : rutinaHoy ? (
          <div className="hoy-tarjeta">
            <span className="hoy-etiqueta">{entrenoHoy ? 'Ya entrenaste hoy' : 'Hoy te toca'}</span>
            <h2 className="hoy-nombre">{rutinaHoy.nombre}</h2>
            <div className="chips-lista">
              {ejerciciosHoy.length > 0 && (
                <span className="chip chip-dato">
                  {ejerciciosHoy.length} {ejerciciosHoy.length === 1 ? 'ejercicio' : 'ejercicios'}
                </span>
              )}
              {ejerciciosHoy.length > 0 && (
                <span className="chip chip-dato">
                  ~{minutosDeHoy} min
                </span>
              )}
              {rutinaHoy.calentamiento?.length > 0 && (
                <span className="chip chip-dato">
                  <Icono nombre="fuego" /> Calentamiento
                  {duracionCalentamiento ? ` ${duracionCalentamiento}` : ''}
                </span>
              )}
              {semanaDelCiclo(rutinaHoy, hoy) && !semanaDelCiclo(rutinaHoy, hoy).terminado && (
                <span className="chip chip-dato">
                  Semana {semanaDelCiclo(rutinaHoy, hoy).semana} de{' '}
                  {semanaDelCiclo(rutinaHoy, hoy).total}
                </span>
              )}
            </div>
            <Link to={`/rutinas/${rutinaHoy.id}`} className="boton-principal boton-grande">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M8 5v14l11-7z" />
              </svg>
              {entrenoHoy ? 'Entrenar de nuevo' : 'Empezar entrenamiento'}
            </Link>
            <Link to={`/rutinas/${rutinaHoy.id}?vista=completa`} className="boton-texto">
              Ver la rutina antes de empezar
            </Link>
          </div>
        ) : cantidadRutinas === 0 ? (
          <TarjetaMensaje
            titulo="Tu profe está armando tu rutina"
            texto="Te va a aparecer acá apenas esté lista. Mientras tanto, completá tus datos para que te conozca mejor."
            accion={{ texto: 'Completar mis datos', to: '/mis-datos' }}
          />
        ) : diasConEntrenamiento === 0 ? (
          <TarjetaMensaje
            titulo="Elegí qué entrenar hoy"
            texto="Tu profe todavía no te asignó días. Entrá a tus rutinas y elegí una."
            accion={{ texto: 'Ver mis rutinas', to: '/rutinas' }}
          />
        ) : proximo ? (
          <div className="hoy-tarjeta hoy-tarjeta-descanso">
            <span className="hoy-etiqueta hoy-etiqueta-descanso">
              Hoy descansás · Próximo entrenamiento
            </span>
            <h2 className="hoy-nombre">{proximo.dia}</h2>
            {proximo.fila.rutinas?.nombre && (
              <p className="hoy-proximo-rutina">{proximo.fila.rutinas.nombre}</p>
            )}
            <p className="hoy-mensaje-texto">
              Recuperá bien: el descanso también es entrenamiento.
            </p>
            <Link to="/rutinas" className="boton-secundario">
              Quiero entrenar igual
            </Link>
          </div>
        ) : (
          <TarjetaMensaje
            titulo="Hoy es día de descanso"
            texto="Aprovechá para recuperar. Mañana seguimos."
            accion={{ texto: 'Quiero entrenar igual', to: '/rutinas', secundaria: true }}
          />
        )}
      </section>

      {sesiones.length > 0 && !cuentaPendiente && !cuentaDeBaja && !planBloqueado && (
        <RachaSemanas racha={racha} />
      )}

      {diasConEntrenamiento > 0 && (
        <section className="inicio-semana">
          <p className="seccion-etiqueta">
            Esta semana · {diasCumplidos} de {diasConEntrenamiento}
          </p>
          <WeekDots dias={dias} diaHoy={diaHoy} />
        </section>
      )}

      {/* Una invitación por vez: primero instalar DREY en el celular (en
          iPhone, sin instalar no llegan los avisos) y después los avisos. */}
      {instalacion.ofrecerEnInicio ? (
        <TarjetaInstalar />
      ) : (
        sesiones.length > 0 &&
        !cuentaPendiente && <InvitacionNotificaciones usuarioId={usuarioId} />
      )}

      {sesiones.length > 0 && (
        <section className="inicio-datos">
          <div className="dato-tarjeta">
            <span className="dato-etiqueta">Tu mejor racha</span>
            <strong className="dato-valor">
              {racha.mejor} {racha.mejor === 1 ? 'semana' : 'semanas'}
            </strong>
          </div>
          <Link to="/progreso" className="dato-tarjeta">
            <span className="dato-etiqueta">{record ? 'Último récord' : 'Entrenamientos'}</span>
            <strong className="dato-valor">
              {record ? `${record.nombre} ${formatearNumero(record.kg)} kg` : sesiones.length}
            </strong>
          </Link>
        </section>
      )}

      <BottomNav />
      {hojaConfirmar}
    </div>
  )
}

// Entrenamiento a medias de hoy: tarjeta y botón naranjas para seguirlo
// donde quedó (el tiempo en pausa no cuenta). "Cancelar entrenamiento"
// lo descarta sin guardar nada (por si lo empezó sin querer).
function TarjetaEnCurso({ rutinaId, datos, nombre, onCancelar }) {
  const resumen = resumenEnCurso(datos)
  return (
    <div className="hoy-tarjeta hoy-tarjeta-en-curso">
      <span className="hoy-etiqueta hoy-etiqueta-en-curso">
        {resumen.faltaGuardar
          ? 'Te falta guardar el entrenamiento'
          : resumen.pausado
            ? 'Entrenamiento en pausa'
            : 'Entrenamiento en curso'}
      </span>
      <h2 className="hoy-nombre">{nombre || 'Tu rutina'}</h2>
      <div className="chips-lista">
        <span className="chip chip-dato">
          <Icono nombre="reloj" /> {formatearReloj(resumen.segundos)}
        </span>
        <span className="chip chip-dato">
          {resumen.seriesHechas} de {resumen.seriesTotales} {resumen.unidad}
        </span>
      </div>
      <Link to={`/rutinas/${rutinaId}`} className="boton-principal boton-grande boton-seguir">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M8 5v14l11-7z" />
        </svg>
        {resumen.faltaGuardar ? 'Guardar entrenamiento' : 'Seguir entrenamiento'}
      </Link>
      <button type="button" className="boton-texto boton-texto-peligro" onClick={onCancelar}>
        Cancelar entrenamiento (no guardar nada)
      </button>
    </div>
  )
}

// Nombre de una rutina de la semana (para entrenamientos a medias
// guardados antes de que se anotara el nombre).
function nombreDeRutina(calendario, rutinaId) {
  return Object.values(calendario).find((fila) => fila.rutinas?.id === rutinaId)?.rutinas?.nombre
}

function TarjetaMensaje({ titulo, texto, accion }) {
  return (
    <div className="hoy-tarjeta hoy-tarjeta-mensaje">
      <h2 className="hoy-mensaje-titulo">{titulo}</h2>
      <p className="hoy-mensaje-texto">{texto}</p>
      {accion && (
        <Link to={accion.to} className={accion.secundaria ? 'boton-secundario' : 'boton-principal'}>
          {accion.texto}
        </Link>
      )}
    </div>
  )
}

function iniciales(perfil) {
  const letras = `${perfil?.nombre?.[0] || ''}${perfil?.apellido?.[0] || ''}`.toUpperCase()
  return letras || '·'
}
