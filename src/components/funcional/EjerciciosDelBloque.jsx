import { useState } from 'react'
import VisorEjercicios from '../VisorEjercicios.jsx'
import Icono from '../Icono.jsx'
import { miniaturaDeEjercicio } from '../../utils/imagenes.js'
import { textoDeEjercicio, textoDeEjercicioConMinuto } from '../../utils/bloqueFuncional.js'

// Los ejercicios de un bloque funcional con su foto (tocándola se ve la
// animación en grande), lo que hay que hacer y las notas del profe.
//   items: filas de la rutina. conMinuto: en EMOM, dice en qué minuto va
//   cada uno. notas: false para no mostrarlas (con el reloj corriendo).
export default function EjerciciosDelBloque({ items, conMinuto = true, notas = true }) {
  const [visor, setVisor] = useState(null)
  const conFoto = items
    .filter((item) => item.ejercicios?.imagen_url)
    .map((item, indice) => ({ ...item.ejercicios, id: item.id || `ejercicio-${indice}`, item }))

  return (
    <>
      <ul className="funcional-ejercicios">
        {items.map((item, indice) => {
          const datos = item.ejercicios || {}
          const cantidad = conMinuto
            ? textoDeEjercicioConMinuto(item, indice)
            : textoDeEjercicio(item)
          return (
            <li key={item.id || indice} className="funcional-ejercicio">
              {datos.imagen_url ? (
                <button
                  type="button"
                  className="vista-general-foto"
                  onClick={() => setVisor(conFoto.findIndex((foto) => foto.item === item))}
                  aria-label={`Ver en grande: ${datos.nombre || 'el ejercicio'}`}
                >
                  <img src={miniaturaDeEjercicio(datos.imagen_url)} alt="" loading="lazy" />
                </button>
              ) : (
                <span className="vista-general-foto vista-general-foto-vacia" aria-hidden="true" />
              )}
              <span className="funcional-ejercicio-textos">
                <strong>{datos.nombre || 'Ejercicio'}</strong>
                {cantidad && <small>{cantidad}</small>}
                {notas && item.notas && (
                  <small className="vista-general-notas">
                    <Icono nombre="nota" /> {item.notas}
                  </small>
                )}
              </span>
            </li>
          )
        })}
      </ul>
      {visor !== null && conFoto[visor] && (
        <VisorEjercicios
          ejercicios={conFoto}
          indice={visor}
          onCambiar={setVisor}
          onCerrar={() => setVisor(null)}
        />
      )}
    </>
  )
}
