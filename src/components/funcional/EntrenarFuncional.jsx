import { useEffect, useMemo, useRef, useState } from 'react'
import PantallaBloque from './PantallaBloque.jsx'
import VistaFuncional from './VistaFuncional.jsx'
import BarraEntrenar from '../entrenar/BarraEntrenar.jsx'
import PantallaCalentamiento from '../entrenar/PantallaCalentamiento.jsx'
import PantallaDescanso from '../entrenar/PantallaDescanso.jsx'
import PantallaFinal from '../entrenar/PantallaFinal.jsx'
import PantallaPausa from '../entrenar/PantallaPausa.jsx'
import PieEntrenar from '../entrenar/PieEntrenar.jsx'
import { useConfirmar } from '../ConfirmarAccion.jsx'
import { obtenerUsuarioActual } from '../../services/sesion.js'
import { guardarSonidoDeDescanso, sonidoDeDescansoPrendido } from '../../services/avisosAlumno.js'
import {
  EN_COLA,
  NO_GUARDADO,
  guardarEntrenamiento,
  nuevaFilaDeEntrenamiento,
} from '../../services/colaEntrenamientos.js'
import { agruparEnBloques } from '../../utils/bloques.js'
import { nombreDeBloque } from '../../utils/bloqueFuncional.js'
import {
  actividadCorriendo,
  completarActividad,
  crearCalentamiento,
  elegirActividad,
  empezarActividad,
  mismoCalentamiento,
  pausarActividad,
  resumenDeCalentamiento,
  sumarTiempo,
} from '../../utils/calentamiento.js'
import { delMedio } from '../../utils/entrenamiento.js'
import {
  cambiarDuracion,
  empezarDescanso,
  segundosRestantes,
  sumarAlDescanso,
} from '../../utils/descanso.js'
import { opcionesDeDescanso } from '../../utils/formatos.js'
import { borrarEnCurso, guardarEnCurso, leerEnCurso } from '../../utils/entrenamientoEnCurso.js'
import {
  TRAMO_TRABAJO,
  arrancarBloque,
  bloqueEnMarcha,
  bloquesHechos,
  cambiarResultado,
  cerrarBloqueActual,
  confirmarBloque,
  detalleParaGuardar,
  empezoAlgunBloque,
  estadoInicial,
  formaDeBloques,
  frenarBloque,
  irABloque,
  pausarFuncional,
  posicionEnBloque,
  reanudarFuncional,
  reiniciarBloque,
  resultadosAnteriores,
  saltearBloque,
  seriesDeBloques,
  sumarVuelta,
  terminarBloque,
  textoDeResultado,
  tramosDeBloque,
  volverAlReloj,
} from '../../utils/entrenarFuncional.js'
import { relojCorriendo, relojEnMarcha, relojParado, segundosDeReloj } from '../../utils/reloj.js'
import { bip, prepararSonido } from '../../utils/sonido.js'

const VIBRACION_CAMBIO = [300, 150, 300]
const CUENTA_REGRESIVA_SEG = 3

// Modo entrenar de una rutina FUNCIONAL (AMRAP, EMOM, TABATA). La abre
// pages/RutinaDetalle.jsx, que ya cargó la rutina; las de sala siguen en
// esa misma pantalla.
//
//   1. Calentamiento, si el profe lo cargó (la misma pantalla que en sala).
//   2. Los bloques, de a uno, cada uno con su reloj (PantallaBloque.jsx).
//      Avisa con sonido y vibración los últimos 3 segundos y cada cambio.
//      Entre bloques, la pausa de la rutina (si el profe la puso).
//   3. Final: resumen, "¿Cómo te sentiste?" y guardar.
//
// Lo demás es igual que en sala: pausar, seguir donde quedó el mismo día,
// cancelar sin guardar y guardar sin señal. Los cálculos están en
// utils/entrenarFuncional.js.
//
//   sesiones: su historial (para "La vez pasada").
//   mirar: entró solo a ver la rutina. onEmpezo: avisa que ya arrancó
//   (para que no se le cambie la rutina en el medio). onVolver: salir.
export default function EntrenarFuncional({
  rutina,
  ejercicios,
  usuarioId,
  sesiones,
  hoy,
  modoPrevia,
  avisoPrevia,
  mirar,
  onEmpezo,
  onVolver,
  onIrAlInicio,
}) {
  const [confirmar, hojaConfirmar] = useConfirmar()
  const bloques = useMemo(() => agruparEnBloques(ejercicios), [ejercicios])
  const anteriores = useMemo(
    () => resultadosAnteriores(bloques, sesiones, rutina.id),
    [bloques, sesiones, rutina.id],
  )
  const forma = useMemo(() => formaDeBloques(bloques), [bloques])
  const [inicio] = useState(() => comoArranca({ rutina, bloques, forma, hoy, modoPrevia }))

  const [estado, setEstado] = useState(inicio.funcional)
  const [calentamiento, setCalentamiento] = useState(inicio.calentamiento)
  const [enCalentamiento, setEnCalentamiento] = useState(inicio.enCalentamiento)
  const [reloj, setReloj] = useState(inicio.reloj)
  const [pausa, setPausa] = useState(inicio.pausa)
  const [fase, setFase] = useState(inicio.fase)
  const [descanso, setDescanso] = useState(null)
  const [ahora, setAhora] = useState(() => Date.now())
  const [sonido, setSonido] = useState(() => sonidoDeDescansoPrendido())
  const [vista, setVista] = useState(mirar && !inicio.retomado)
  const [soloMirando, setSoloMirando] = useState(mirar && !inicio.retomado)

  const [esfuerzo, setEsfuerzo] = useState(inicio.esfuerzo || null)
  const [comentario, setComentario] = useState(inicio.comentario || '')
  const [guardando, setGuardando] = useState(false)
  const [errorAlGuardar, setErrorAlGuardar] = useState(false)
  const [pendienteDeEnvio, setPendienteDeEnvio] = useState(false)
  const [sesionGuardadaId, setSesionGuardadaId] = useState(null)
  const cancelado = useRef(false)

  const resumenCalentamiento = resumenDeCalentamiento(calentamiento)
  const empezado = empezoAlgunBloque(estado) || Boolean(resumenCalentamiento?.empezado)
  const bloque = bloques[estado.actual] || null
  const tramos = useMemo(() => (bloque ? tramosDeBloque(bloque) : []), [bloque])
  const estadoDelBloque = bloque ? estado.bloques[estado.actual] : null
  const corriendo = bloqueEnMarcha(estado)
  const posicion = bloque
    ? posicionEnBloque(tramos, segundosDeReloj(estadoDelBloque.reloj, ahora))
    : null
  const restanteDescanso = segundosRestantes(descanso, ahora)

  useEffect(() => {
    if (empezado) onEmpezo?.()
  }, [empezado])

  // El reloj en pantalla: solo mientras corre un bloque o el descanso.
  useEffect(() => {
    if (!corriendo && !descanso) return undefined
    setAhora(Date.now())
    const intervalo = setInterval(() => setAhora(Date.now()), 200)
    return () => clearInterval(intervalo)
  }, [corriendo, descanso])

  // --- Sonido y vibración ---

  function sonar(frecuencia, duracion) {
    if (sonido && document.visibilityState === 'visible') bip(frecuencia, duracion)
  }

  // Los últimos 3 segundos de cada parte (preparación, minuto, trabajo,
  // descanso): un bip por segundo.
  const restante = descanso ? restanteDescanso : corriendo ? posicion.restante : null
  useEffect(() => {
    if (restante > 0 && restante <= CUENTA_REGRESIVA_SEG) sonar(880, 0.12)
  }, [restante])

  // Cambió de parte: bip largo (más agudo si arranca un trabajo).
  const parte = corriendo ? `${estado.actual}-${posicion.indice}` : null
  const parteAnterior = useRef(null)
  useEffect(() => {
    const anterior = parteAnterior.current
    parteAnterior.current = parte
    if (!parte || !anterior || anterior === parte || posicion.terminado) return
    navigator.vibrate?.(VIBRACION_CAMBIO)
    sonar(posicion.tramo.tipo === TRAMO_TRABAJO ? 1320 : 660, 0.5)
  }, [parte])

  const terminoElTiempo = corriendo && posicion.terminado
  useEffect(() => {
    if (!terminoElTiempo) return
    navigator.vibrate?.(VIBRACION_CAMBIO)
    sonar(1320, 0.9)
    setEstado((actual) => terminarBloque(actual, bloque, Date.now()))
  }, [terminoElTiempo])

  useEffect(() => {
    if (!descanso || restanteDescanso > 0) return
    navigator.vibrate?.(VIBRACION_CAMBIO)
    sonar(1320, 0.5)
    setDescanso(null)
  }, [descanso, restanteDescanso])

  // --- Guardar en el celular lo que lleva (para seguir donde quedó) ---

  const sePuedeRetomar = !modoPrevia && fase !== 'guardado' && empezado
  function datosEnCurso() {
    return {
      fecha: hoy,
      nombre: rutina.nombre || '',
      unidad: 'bloques',
      clienteId: usuarioId,
      detalle: detalleParaGuardar(bloques, estado),
      esfuerzo,
      comentario,
      series: seriesDeBloques(estado),
      forma,
      funcional: estado,
      calentamiento,
      enCalentamiento,
      reloj,
      pausa,
      fase: fase === 'final' ? 'final' : 'entrenando',
    }
  }
  useEffect(() => {
    if (sePuedeRetomar && !cancelado.current) guardarEnCurso(rutina.id, datosEnCurso())
  }, [
    estado,
    calentamiento,
    enCalentamiento,
    reloj,
    pausa,
    fase,
    esfuerzo,
    comentario,
    sePuedeRetomar,
  ])

  // Si sale con "atrás", queda en pausa (el tiempo de afuera no cuenta).
  const alSalir = useRef(null)
  alSalir.current = sePuedeRetomar && !cancelado.current ? datosEnCurso() : null
  useEffect(
    () => () => {
      if (alSalir.current) {
        guardarEnCurso(rutina.id, pausarFuncional(alSalir.current, Date.now()))
      }
    },
    [rutina.id],
  )

  // --- Tiempo total y pausa ---

  function iniciarReloj() {
    if (!relojCorriendo(reloj) && !pausa && !(reloj.acumulado > 0)) {
      setReloj(relojEnMarcha(Date.now()))
    }
  }

  function aplicar(datos) {
    setReloj(datos.reloj)
    setCalentamiento(datos.calentamiento)
    setEstado(datos.funcional)
    setPausa(datos.pausa)
  }

  function pausar() {
    setDescanso(null)
    aplicar(pausarFuncional({ reloj, calentamiento, funcional: estado, pausa }, Date.now()))
  }

  function seguir() {
    prepararSonido()
    aplicar(reanudarFuncional({ reloj, calentamiento, funcional: estado, pausa }, Date.now()))
  }

  function irAlFinal() {
    setVista(false)
    setDescanso(null)
    terminarCon(cerrarBloqueActual(estado, bloque, Date.now()))
  }

  function volverDelFinal() {
    seguir()
    if (!bloque) setEstado(irABloque(estado, bloques.length - 1, Date.now()))
    setFase('entrenando')
  }

  async function cancelarEntrenamiento() {
    const seguro = await confirmar({
      titulo: '¿Cancelar el entrenamiento?',
      texto: 'Se descarta lo que hiciste y no queda guardado.',
      confirmar: 'Sí, descartar',
      cancelar: 'Seguir entrenando',
    })
    if (!seguro) return
    dejarDeRetomar()
    onIrAlInicio({ reemplazar: true })
  }

  // --- Bloques ---

  // Con el bloque confirmado, la pausa de la rutina (si hay otro bloque) o
  // el final.
  function confirmarResultado() {
    const nuevo = confirmarBloque(estado)
    setEstado(nuevo)
    const siguiente = bloques[nuevo.actual]
    if (!siguiente) {
      terminarCon(nuevo)
      return
    }
    const opciones = opcionesDeDescanso(rutina.pausa_min, rutina.pausa_max)
    if (!opciones.length) return
    const momento = Date.now()
    setAhora(momento)
    setDescanso(
      empezarDescanso(delMedio(opciones), momento, {
        opciones,
        titulo: 'Pausa entre bloques',
        loQueSigue: {
          titulo: nombreDeBloque(siguiente),
          detalle: siguiente.items.map(({ item }) => item.ejercicios?.nombre).join(' · '),
        },
      }),
    )
  }

  // Frena todo y pasa al final.
  function terminarCon(nuevo) {
    aplicar(pausarFuncional({ reloj, calentamiento, funcional: nuevo, pausa }, Date.now()))
    setFase('final')
  }

  const acciones = {
    arrancar: () => {
      prepararSonido()
      iniciarReloj()
      const momento = Date.now()
      setAhora(momento)
      setEstado(arrancarBloque(estado, momento))
    },
    frenar: () => setEstado(frenarBloque(estado, Date.now())),
    cortar: () => setEstado(terminarBloque(estado, bloque, Date.now())),
    volverAlReloj: () => setEstado(volverAlReloj(estado)),
    reiniciar: () => setEstado(reiniciarBloque(estado)),
    sumarVuelta: (cantidad) => setEstado((actual) => sumarVuelta(actual, cantidad)),
    cambiarResultado: (campo, valor) =>
      setEstado((actual) => cambiarResultado(actual, bloque, campo, valor)),
    confirmar: confirmarResultado,
    cambiarSonido: () => {
      if (!sonido) prepararSonido()
      setSonido(!sonido)
      guardarSonidoDeDescanso(!sonido)
    },
  }

  // --- Calentamiento ---

  function irALosBloques() {
    iniciarReloj()
    setCalentamiento(pausarActividad(calentamiento, Date.now()))
    setEnCalentamiento(false)
  }

  // --- Guardar ---

  // Se canceló o quedó anotado para enviarse: no hay nada que retomar.
  function dejarDeRetomar() {
    cancelado.current = true
    borrarEnCurso(rutina.id)
  }

  async function guardar() {
    if (modoPrevia || guardando) return
    setGuardando(true)
    setErrorAlGuardar(false)
    const clienteId = usuarioId || (await obtenerUsuarioActual())?.id
    if (!clienteId) {
      setGuardando(false)
      setErrorAlGuardar(true)
      return
    }
    const fila = nuevaFilaDeEntrenamiento({
      cliente_id: clienteId,
      rutina_id: rutina.id,
      fecha: hoy,
      esfuerzo,
      comentario: comentario.trim() || null,
      duracion_seg: Math.round(segundosDeReloj(reloj, Date.now())),
      detalle: detalleParaGuardar(bloques, estado),
    })
    const resultado = await guardarEntrenamiento(fila, { alAnotar: dejarDeRetomar })
    setGuardando(false)
    if (resultado === NO_GUARDADO) {
      setErrorAlGuardar(true)
      return
    }
    setPendienteDeEnvio(resultado === EN_COLA)
    setSesionGuardadaId(fila.id)
    setFase('guardado')
  }

  // --- Pantallas ---

  const hechos = bloquesHechos(estado)

  if (fase !== 'entrenando') {
    return (
      <div className="screen entrenar">
        {avisoPrevia}
        <PantallaFinal
          vueltaCalma={rutina.vuelta_calma}
          resumen={{
            unidad: 'bloques',
            series: hechos,
            total: bloques.length,
            segundos: segundosDeReloj(reloj, Date.now()),
            records: 0,
            calentamiento: resumenCalentamiento,
            bloques: bloques.map((item, indice) => ({
              nombre: nombreDeBloque(item),
              texto: textoDeResultado({ ...item, resultado: resultadoHecho(estado, indice) }),
            })),
          }}
          esfuerzo={esfuerzo}
          comentario={comentario}
          onEsfuerzo={setEsfuerzo}
          onComentario={setComentario}
          onFinalizar={guardar}
          onVolver={volverDelFinal}
          onCancelar={cancelarEntrenamiento}
          guardando={guardando}
          guardado={fase === 'guardado'}
          pendienteDeEnvio={pendienteDeEnvio}
          errorAlGuardar={errorAlGuardar}
          corregirEn={sesionGuardadaId ? `/progreso?corregir=${sesionGuardadaId}` : null}
          modoPrevia={modoPrevia}
        />
        {hojaConfirmar}
      </div>
    )
  }

  const siguiente = bloques[estado.actual + 1] || null
  const sinEmpezar =
    !corriendo && !estadoDelBloque.resultado && !(estadoDelBloque.reloj.acumulado > 0)

  return (
    <div className="screen entrenar">
      {avisoPrevia}
      <BarraEntrenar
        textoSalir={modoPrevia || !empezado ? 'Salir' : 'Pausar'}
        parte="Bloque"
        enCalentamiento={enCalentamiento}
        visible={estado.actual}
        cantidad={bloques.length}
        reloj={reloj}
        series={seriesDeBloques(estado)}
        resumenCalentamiento={resumenCalentamiento}
        onSalir={modoPrevia || !empezado ? onVolver : pausar}
        onVerTodo={() => setVista(true)}
      />

      {enCalentamiento ? (
        <>
          <PantallaCalentamiento
            actividades={rutina.calentamiento}
            estado={calentamiento}
            onEmpezar={() => {
              iniciarReloj()
              setCalentamiento(empezarActividad(calentamiento, Date.now()))
            }}
            onPausar={() => setCalentamiento(pausarActividad(calentamiento, Date.now()))}
            onSumar={(segundos) => setCalentamiento(sumarTiempo(calentamiento, segundos))}
            onCompletar={() => {
              iniciarReloj()
              setCalentamiento(completarActividad(calentamiento))
            }}
            onElegir={(indice) => setCalentamiento(elegirActividad(calentamiento, indice))}
            onTiempoCumplido={(indice) => {
              if (calentamiento.actual !== indice || !actividadCorriendo(calentamiento)) return
              navigator.vibrate?.(VIBRACION_CAMBIO)
              setCalentamiento(completarActividad(calentamiento))
            }}
            onIrAEjercicios={irALosBloques}
          />
          <PieEntrenar
            etiqueta="Después"
            texto={nombreDeBloque(bloque)}
            onSiguiente={irALosBloques}
            ayudaSiguiente="Ir a los bloques"
          />
        </>
      ) : (
        <>
          <PantallaBloque
            bloque={bloque}
            estado={estadoDelBloque}
            posicion={posicion}
            anterior={anteriores[estado.actual]}
            numero={estado.actual + 1}
            total={bloques.length}
            sonido={sonido}
            acciones={acciones}
          />
          {/* Con el reloj corriendo no se muestra: un toque sin querer
              haría perder el bloque. */}
          {sinEmpezar && (
            <PieEntrenar
              etiqueta={siguiente ? 'Sigue' : 'Es el último'}
              texto={siguiente ? nombreDeBloque(siguiente) : 'Después, terminar'}
              onAnterior={
                estado.actual > 0
                  ? () => setEstado(irABloque(estado, estado.actual - 1, Date.now()))
                  : calentamiento
                    ? () => setEnCalentamiento(true)
                    : null
              }
              ayudaAnterior={estado.actual > 0 ? 'Bloque anterior' : 'Volver al calentamiento'}
              onSiguiente={siguiente ? () => setEstado(saltearBloque(estado, Date.now())) : null}
              ayudaSiguiente="Saltear este bloque"
              onTerminar={siguiente ? null : irAlFinal}
            />
          )}
        </>
      )}

      {vista && (
        <VistaFuncional
          rutina={rutina}
          ejercicios={ejercicios}
          bloques={bloques}
          estado={estado}
          empezado={empezado}
          soloMirar={soloMirando && !empezado && !modoPrevia}
          onEmpezar={() => {
            setSoloMirando(false)
            setVista(false)
          }}
          onVolver={onVolver}
          onElegir={(indice) => {
            setDescanso(null)
            if (enCalentamiento) irALosBloques()
            setEstado(irABloque(estado, indice, Date.now()))
            setVista(false)
          }}
          onCerrar={() => setVista(false)}
          onTerminar={irAlFinal}
        />
      )}

      {descanso && (
        <PantallaDescanso
          restante={restanteDescanso}
          total={descanso.total}
          opciones={descanso.opciones}
          titulo={descanso.titulo}
          loQueSigue={descanso.loQueSigue}
          onElegir={(segundos) => setDescanso(cambiarDuracion(descanso, segundos))}
          onSumar={(segundos) => setDescanso(sumarAlDescanso(descanso, segundos))}
          onListo={() => setDescanso(null)}
          sonido={sonido}
          onCambiarSonido={acciones.cambiarSonido}
        />
      )}

      {pausa && !modoPrevia && (
        <PantallaPausa
          nombre={rutina.nombre}
          segundos={segundosDeReloj(reloj, Date.now())}
          unidad="bloques"
          seriesHechas={hechos}
          seriesTotales={bloques.length}
          calentamiento={resumenCalentamiento}
          onSeguir={seguir}
          onSalir={() => onIrAlInicio()}
          onTerminar={irAlFinal}
          onCancelar={cancelarEntrenamiento}
        />
      )}
      {hojaConfirmar}
    </div>
  )
}

function resultadoHecho(estado, indice) {
  const { hecho, resultado } = estado.bloques[indice]
  return hecho ? resultado : null
}

// Cómo arranca la pantalla: de cero o, si quedó a medias hoy (y el profe
// no cambió los bloques), donde estaba.
function comoArranca({ rutina, bloques, forma, hoy, modoPrevia }) {
  const nuevoCalentamiento = crearCalentamiento(rutina.calentamiento)
  const guardado = modoPrevia ? null : leerEnCurso(rutina.id, hoy)
  if (guardado?.funcional && guardado.forma === forma) {
    const mismo = mismoCalentamiento(guardado.calentamiento, rutina.calentamiento)
    const datos = {
      ...guardado,
      calentamiento: mismo ? guardado.calentamiento : nuevoCalentamiento,
      pausa: guardado.pausa && {
        ...guardado.pausa,
        calentamientoCorria: mismo && guardado.pausa.calentamientoCorria,
      },
    }
    const enFinal = guardado.fase === 'final'
    const retomado = enFinal
      ? pausarFuncional(datos, Date.now())
      : reanudarFuncional(datos, Date.now())
    return {
      ...retomado,
      enCalentamiento: Boolean(retomado.calentamiento) && Boolean(guardado.enCalentamiento),
      fase: enFinal ? 'final' : 'entrenando',
      retomado: true,
    }
  }
  return {
    funcional: estadoInicial(bloques),
    calentamiento: nuevoCalentamiento,
    enCalentamiento: Boolean(nuevoCalentamiento),
    reloj: relojParado(),
    pausa: null,
    fase: 'entrenando',
    retomado: false,
  }
}
