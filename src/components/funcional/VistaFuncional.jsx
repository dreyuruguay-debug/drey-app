import EjerciciosDelBloque from './EjerciciosDelBloque.jsx'
import InfoMetodo from '../InfoMetodo.jsx'
import Icono from '../Icono.jsx'
import SeccionActividades from '../SeccionActividades.jsx'
import { obtenerMetodo } from '../../data/metodos.js'
import { minutosDeRutinaFuncional, nombreDeBloque, plural } from '../../utils/bloqueFuncional.js'
import { textoDeResultado } from '../../utils/entrenarFuncional.js'
import { textoRango } from '../../utils/formatos.js'

// La rutina funcional completa de un vistazo: el calentamiento, cada
// bloque con sus ejercicios, la pausa y la vuelta a la calma. Es la
// hermana de components/entrenar/VistaGeneral.jsx (rutinas de sala).
//
// soloMirar: entró a verla sin entrenar; no arranca nada hasta "Empezar
// entrenamiento". onElegir(indice): ir a un bloque (mientras entrena).
export default function VistaFuncional({
  rutina,
  ejercicios,
  bloques,
  estado,
  empezado,
  soloMirar,
  onEmpezar,
  onVolver,
  onElegir,
  onCerrar,
  onTerminar,
}) {
  const pausa = textoRango(rutina.pausa_min, rutina.pausa_max)
  return (
    <div className="vista-general" role="dialog" aria-modal="true" aria-label="Rutina completa">
      <div className="vista-general-cabecera">
        <div>
          <span className="entrenar-etiqueta-chica">Rutina completa</span>
          <h1 className="vista-general-titulo">{rutina.nombre}</h1>
          {rutina.musculos && <p className="entrenar-objetivo">{rutina.musculos}</p>}
        </div>
        <button
          type="button"
          className="asistente-cerrar"
          onClick={soloMirar ? onVolver : onCerrar}
          aria-label={soloMirar ? 'Volver sin empezar' : 'Cerrar'}
        >
          ✕
        </button>
      </div>

      <div className="chips-lista">
        <span className="chip chip-dato">{plural(bloques.length, 'bloque', 'bloques')}</span>
        <span className="chip chip-dato">
          {plural(ejercicios.length, 'ejercicio', 'ejercicios')}
        </span>
        <span className="chip chip-dato">~{minutosDeRutinaFuncional(rutina, ejercicios)} min</span>
      </div>

      {rutina.descripcion && <p className="vista-general-descripcion">{rutina.descripcion}</p>}

      {soloMirar && (
        <p className="vista-general-solo-mirar">
          Estás mirando la rutina: no se anota nada hasta que toques “Empezar entrenamiento”.
        </p>
      )}

      {rutina.calentamiento?.length > 0 && (
        <section className="entrenar-tarjeta">
          <span className="entrenar-etiqueta-chica">
            <Icono nombre="fuego" /> Calentamiento
          </span>
          <SeccionActividades actividades={rutina.calentamiento} />
        </section>
      )}

      {bloques.map((bloque, indice) => {
        const { hecho, resultado } = estado.bloques[indice]
        return (
          <section key={bloque.items[0].item.id || bloque.numero} className="entrenar-tarjeta">
            <div className="vista-general-bloque">
              <span>
                {bloque.numero}. {nombreDeBloque(bloque)}
              </span>
              <InfoMetodo metodoId={bloque.metodo} />
              {hecho && (
                <span className="vista-general-bloque-estado">
                  ✓ {textoDeResultado({ ...bloque, resultado })}
                </span>
              )}
            </div>
            <p className="bloque-instruccion">
              {obtenerMetodo(bloque.metodo).instruccion(bloque.config)}
            </p>
            <EjerciciosDelBloque items={bloque.items.map(({ item }) => item)} />
            {!soloMirar && (
              <button
                type="button"
                className="boton-secundario boton-chico"
                onClick={() => onElegir(indice)}
              >
                {hecho ? 'Ver o repetir este bloque' : 'Ir a este bloque'}
              </button>
            )}
          </section>
        )
      })}

      {pausa && (
        <p className="vista-general-pausa">
          Pausa entre bloques: <strong>{pausa}</strong>
        </p>
      )}

      {rutina.vuelta_calma?.length > 0 && (
        <section className="entrenar-tarjeta">
          <span className="entrenar-etiqueta-chica">Vuelta a la calma</span>
          <SeccionActividades actividades={rutina.vuelta_calma} />
        </section>
      )}

      <div className="vista-general-botones">
        {soloMirar ? (
          <>
            <button type="button" className="boton-principal" onClick={onEmpezar}>
              Empezar entrenamiento
            </button>
            <button type="button" className="boton-secundario" onClick={onVolver}>
              Volver (solo quería mirarla)
            </button>
          </>
        ) : (
          <button type="button" className="boton-principal" onClick={onCerrar}>
            {empezado ? 'Seguir entrenando' : 'Volver a los bloques'}
          </button>
        )}
        {empezado && (
          <button type="button" className="boton-texto" onClick={onTerminar}>
            Terminar el entrenamiento ahora
          </button>
        )}
      </div>
    </div>
  )
}
