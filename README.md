# DREY — Web de entrenamiento

Web para que el profe arme rutinas y cada cliente entre con su usuario,
las siga en el gimnasio y registre lo que levantó.

## Tecnología

- **React + Vite** — la web que ven el cliente y el profe.
- **Cloudflare Pages** — publica la web automáticamente con cada cambio.
- **Supabase** — usuarios, base de datos y las fotos que sube el profe.
- **Mercado Pago** — links de pago que cargan los profes, gimnasios y DREY en cada plan (el cobro automático con tarjeta se borró en el SQL 040).
- **Sentry** — aviso por mail cuando algo falla en el celular de un cliente (variable `VITE_SENTRY_DSN` en Cloudflare; sin ella no se usa).

## Tipos de cuenta

- **Cliente** — usa la app del alumno.
- **Profe** (`es_profe`) — entra al panel y ve solo a sus clientes.
- **Admin** (`es_admin`) — la cuenta del dueño de DREY. Entra al mismo
  panel y ve y administra todo (clientes, profes, gimnasios, planes,
  precios), pero no es profe: no tiene clientes ni aparece en "Elegí tu
  profe". Una cuenta nunca es las dos cosas (SQL 020). La regla vive en
  `src/utils/roles.js` (`esCliente`, `entraAlPanel`, `SOLO_CLIENTES`).
- Las pantallas del alumno (Inicio, Rutinas, Perfil…) son solo para
  alumnos: si entra un profe o el Admin, va directo al panel
  (`src/components/SoloAlumnos.jsx`, envuelve esas rutas en `App.jsx`).
  Así el profe que cerró la app sin cerrar sesión, y al otro día la abre
  en una pantalla del alumno (por ejemplo, una app instalada en el iPhone
  antes de que abriera en "/"), no tiene que cerrar sesión y volver a
  entrar. Si al preguntar el tipo de cuenta el servidor falla (la sesión
  se está renovando), `src/services/accesoProfe.js` pregunta una vez más
  y nunca anota a un profe como alumno por un error.

## Cobro por cupos: espacios (SQL 032, Entrega A)

El modelo: **el alumno le paga a su profe o gimnasio; el profe o el
gimnasio le paga a DREY por cupos de alumnos**. La base no deja habilitar
más alumnos que los cupos pagados. El plan completo (4 entregas, decisiones
D1 a D9) está en "DREY - Plan cobro por cupos y registro por tipo.txt".

- **Espacio** = quien le paga a DREY y tiene alumnos: el espacio personal
  de cada profe (se crea solo cuando una cuenta pasa a ser profe) o el de
  cada gimnasio (uno por fila de `gimnasios`). **Membresía** = un profe en
  un espacio, como `dueno` (en su espacio personal, siempre; en un
  gimnasio, el dueño) o `profe`. Cada **alumno** pertenece a un solo
  espacio (`perfiles.espacio_id`) y ocupa un **cupo** mientras está activo
  y hasta el fin del período del espacio (`perfiles.cupo_hasta`).
- **La regla vive en la base**: el trigger `controlar_cupo` corre cada vez
  que un alumno queda activo en un espacio (por `registrar_pago_manual` o
  por cualquier otro camino) y no deja si no hay cupo ("Cupo lleno"), si el
  espacio no está en prueba / al día / sin costo, o si quien habilita no
  tiene permiso (`puede_habilitar`: Admin, dueño, o profe de gimnasio con
  `profes_habilitan`). El espacio de cada alumno sale de su profe y su
  gimnasio (`espacio_que_corresponde`, trigger `ubicar_alumno_en_espacio`);
  desde la app solo el Admin lo cambia a mano.
- **Selector de espacio** (`components/SelectorEspacio.jsx`): arriba del
  panel, solo si el profe trabaja en más de un espacio. El espacio activo
  está en `services/espacio.js` (lista de `mis_espacios()`, recordada en el
  celular y en la base con `elegir_espacio`). Al cambiar, `App.jsx` vuelve a
  armar las rutas (`key`) y cada pantalla carga lo de ese espacio. Las
  listas de clientes del panel usan `clientesDelEspacio()` /
  `delEspacioActivo()` (los del espacio y los que todavía no tienen
  espacio). En un gimnasio donde es profe (no dueño) no ve "Pagos" ni las
  tareas de habilitar, salvo que el dueño deje habilitar.
- **Suscripción DREY** (`/profe/suscripcion`,
  `pages/ProfeSuscripcionDrey.jsx`): solo el dueño del espacio. Plan,
  estado (`estadoDeEspacio` en `data/vencimiento.js`), barra de cupos
  (`components/BarraCupos.jsx`, textos en `utils/cupos.js`), elegir plan
  (`elegir_plan_drey`, se aplica al confirmar el pago), datos de cobro de
  DREY y "Ya pagué" con comprobante (`avisar_pago_drey`). En el celular se
  abre desde Mi cuenta; en la compu, desde la barra lateral.
- **"Cupo lleno"**: `components/AvisoCupo.jsx` explica el error
  (`problemaDeCupo` en `utils/cupos.js`) en Pagos y en la ficha del
  cliente, y lleva a Suscripción DREY al dueño.
- **Admin**: Ajustes → **DREY** (`components/AjustesDrey.jsx`: planes DREY,
  prueba gratis, datos de cobro de DREY); Ajustes → Plazos suma los días que
  los alumnos siguen entrenando si el espacio no paga (se usa en la Entrega
  D); Pagos → **Suscripciones DREY** (`components/SuscripcionesDrey.jsx`,
  confirmar con `registrar_pago_drey`); Equipo → **Espacios**
  (`components/AdminEspacios.jsx`: plan, cupos extra, sin costo, que los
  profes habiliten, estado, fechas, nombre, código, borrar); Inicio con los
  números de DREY. Todo con `resumen_espacios()` y servicios en
  `services/suscripcionDrey.js`.
- **Migración**: cada profe con su espacio, cada gimnasio con el suyo, cada
  alumno en el que le corresponde. Los espacios que ya tenían alumnos
  quedaron **sin costo** y sin tope (Facu); los demás, en prueba gratis.
- Todavía no cambia (Entregas B, C y D): el registro por tipo de cuenta,
  los planes y datos de cobro de cada espacio para sus alumnos, el panel
  completo del dueño del gimnasio y la pausa de alumnos cuando el espacio
  no paga.

## Registro por tipo de cuenta y equipo del gimnasio (SQL 033, Entrega B)

- **"/registro" pregunta qué cuenta crear** (`pages/RegistroElegir.jsx`):
  "Soy alumno" (`/registro/alumno`, `pages/Registro.jsx`), "Soy profe"
  (`/registro/profe`) y "Tengo un gimnasio" (`/registro/gimnasio`), los dos
  últimos en `pages/RegistroProfe.jsx`. "Tus datos" es el mismo componente
  para los tres (`components/registro/DatosDeCuenta.jsx`). Los links viejos
  `/registro?plan=…` y los nuevos `/registro?espacio=CODIGO` van directo al
  del alumno. Todo viaja en los metadatos (`tipo_cuenta`, `espacio_codigo`,
  `codigo`, `codigo_gimnasio`, `gimnasio_nombre`, `gimnasio_codigo`,
  `da_clases`, `plan_drey`) y lo arma la base (triggers
  `perfiles_registro_tipo` y `perfiles_registro_tipo_despues`).
- **Alumno**: el paso "Tu profe" muestra los profes y gimnasios que toman
  alumnos (`espacios_para_alumnos()`) y acepta el código que le pasaron
  (`buscar_espacio_por_codigo()`); queda en ese espacio. Sin el SQL 033 se
  usa la lista de antes.
- **Profe y gimnasio**: entran solos (D8) con su espacio en prueba gratis;
  eligen su código (la app revisa que esté libre con
  `codigo_disponible()`); el profe puede escribir el código de un gimnasio
  (le llega la solicitud al dueño); el gimnasio pone nombre, código y si el
  dueño también da clases. Si vinieron de un plan de la portada, queda
  elegido. Al Admin le llega "Profe nuevo" / "Gimnasio nuevo".
- **Mis espacios** (`/profe/espacios`, `pages/ProfeMisEspacios.jsx`, desde
  Mi cuenta y el selector): sus espacios con el código y el link para
  alumnos, cambiar el código del suyo, invitaciones, sumarse a un gimnasio
  con su código, sus solicitudes y salir de un gimnasio.
- **Equipo del gimnasio** (`components/EquipoGimnasio.jsx`, arriba de
  Equipo cuando el dueño tiene su gimnasio elegido; en el celular "Equipo"
  reemplaza a "Biblioteca" en el menú): código para compartir, interruptor
  "Los profes pueden habilitar alumnos" (D5), solicitudes, invitar por
  email, el equipo con sus alumnos, quitar un profe (sus alumnos quedan en
  el gimnasio con quien elija el dueño) y quién habilitó a quién. Servicios
  en `services/equipo.js`.
- **Portada (D6)**: la sección Planes muestra los planes DREY para profes y
  gimnasios ("Probar gratis" → registro con ese plan) y "Soy alumno"; "Para
  profes y gimnasios" tiene "Soy profe" y "Tengo un gimnasio".
- **Cuidados con el registro abierto** (revisados con una prueba de
  ataques): un profe no cambia su propio gimnasio desde la app; sumarse a
  un gimnasio no toca su `gimnasio_id` (solo la membresía), así el dueño
  del gimnasio no ve los alumnos particulares del profe; los alumnos
  sueltos (sin profe, gimnasio ni espacio) solo los ven el Admin y los
  profes de confianza (`profe_de_confianza()`: dueño de un espacio que el
  Admin dejó sin costo); lo compartido (ejercicios con `creado_por`, fotos
  de ejercicios, plantillas sin profe) lo cambia quien lo creó, un profe de
  confianza o el Admin; los códigos de descuento y `ajustes_drive`, solo el
  Admin y los profes de confianza; las invitaciones se toman solo con el
  email confirmado (`mi_email()`); todas las funciones del dueño revisan el
  rol con `coalesce` (un NULL no deja pasar). Las notificaciones de un
  alumno sin profe le llegan al dueño de su espacio (y "Escribirle a mi
  profe" también).
- Términos: sección 7 "Profes y gimnasios" (`data/legal.js`; no cambia la
  versión, para no pedirle a todos que acepten de nuevo).


## Cada espacio cobra a sus alumnos (SQL 034, Entrega C)

- **Planes por espacio**: cada profe (su espacio) y cada gimnasio tiene sus
  planes para alumnos (`planes.espacio_id`). Los 3 planes de siempre
  pasaron al espacio de Facu (si otro espacio tenía alumnos con esos
  planes, se le hizo una copia). Los crea y cambia el dueño con
  `guardar_plan_espacio()`; no se borran, se ocultan.
- **Datos de cobro por espacio** (tabla `datos_cobro`: banco, titular,
  cuenta, moneda, alias y link general de Mercado Pago). Los datos de
  transferencia de Ajustes pasaron al espacio de Facu; los de Ajustes
  quedan para los alumnos sin profe ni gimnasio.
- **Panel → Cobros** (antes "Pagos", `pages/ProfeCuentas.jsx`): el dueño
  ve tres pestañas: Pagos, Mis planes y Datos de cobro
  (`components/CobroDeEspacio.jsx`, servicio `services/cobroEspacio.js`).
  El profe de un gimnasio que puede habilitar ve solo "Pagos".
- **Admin → Ajustes → Cobro de alumnos**: elige un profe o gimnasio y ve o
  corrige sus planes y datos de cobro. Se fueron las pestañas "Planes" y
  "Cobro". (El cobro automático con Mercado Pago para alumnos se borró en
  el SQL 040: cobraba en la cuenta de DREY.)
- **Registro del alumno**: el paso "Tu plan" muestra los planes del profe o
  gimnasio elegido (`planes_de_espacio()`) y el paso "Pago" sus datos
  (`datos_cobro_de_espacio()`). Si todavía no cargó planes, sigue sin plan.
- **Suscripción del alumno**: los datos de cobro de su espacio
  (`mi_cobro()`), "Le pagás a …".
- **Códigos de descuento**: los de plan son de un espacio y valen solo para
  sus planes (dos espacios pueden tener el mismo código). Los crea el
  dueño; el Admin elige el espacio. Los de ropa siguen siendo de DREY.
- **Plan de cada alumno**: siempre uno de su espacio (trigger
  `perfiles_ubicar_plan`). El dueño o el Admin se lo cambia desde la ficha
  del alumno → Pagos.

## Vencimiento de los espacios y panel del dueño (SQL 035, Entrega D)

- **Cuando un profe o gimnasio no le paga a DREY** (prueba terminada,
  pasados los días de gracia, en pausa o pendiente): sus alumnos siguen
  entrenando los días de Ajustes → Plazos (14) con un cartel suave en el
  Inicio ("Hay un tema pendiente con tu gimnasio. Acercate a tu profe…",
  sin hablar de plata ni de DREY). Cumplidos, no ven sus rutinas hasta que
  el espacio pague: lo decide la base (`acceso_vigente()`), el Inicio lo
  muestra con `mi_acceso()` (`espacio_cartel`, `espacio_bloqueado`). La
  cuenta empieza, como pronto, el día que se instaló el SQL 035.
- **Panel reducido** (`components/ProfeLayout.jsx`): en un espacio sin
  servicio el dueño solo ve Suscripción DREY y Mi cuenta; los profes del
  gimnasio ven "tiene un pago pendiente, hablá con el dueño". El selector
  sigue andando. Suscripción DREY dice hasta cuándo entrenan sus alumnos.
- **Tarea cada 5 minutos** (`tarea_de_espacios()`, pg_cron): prueba
  terminada → pendiente; vencido pasada la gracia → pausa. Avisos al
  dueño: suscripción por vencer, prueba por terminar, espacio en pausa y
  cupos al 90 %; al Admin: espacio en pausa. Se manejan en Ajustes →
  Notificaciones.
- **Inicio del dueño**: "… de un vistazo" (`components/ResumenEspacio.jsx`,
  `resumen_espacio()`): suscripción, cupos, activos, por habilitar, avisos
  de pago, cuotas vencidas, sin entrenar y (gimnasio) sin profe.
- **Clientes**: el dueño y el Admin filtran por cuota ("Al día" / "Cuota
  vencida"); el dueño de un gimnasio, también por profe.
## Página de inicio (SQL 027)

- **"/"** es la página de inicio (`pages/Portada.jsx`): video de fondo a
  pantalla completa (vertical en el celular, horizontal en la compu,
  `components/portada/VideoDeFondo.jsx`), el logo animado
  (`components/LogoDrey.jsx`), la bienvenida y los botones "Iniciar
  sesión", "Registrarme" y "Conócenos". Al bajar aparecen (con
  `components/portada/Aparece.jsx`): objetivo, misión, cómo funciona,
  fundador, profes (de `profes_disponibles()`), planes (los visibles de
  Ajustes; "Empezar" abre `/registro?plan=…` con ese plan elegido), para
  profes y gimnasios, preguntas frecuentes y el cierre. Al pasar el video
  aparece una barra fija con "Ingresar".
- **Iniciar sesión es en la misma portada** (08/10/2026): "Iniciar
  sesión" (arriba, "Ingresar" de la barra fija o el del cierre) abre una
  hoja que sube desde abajo sobre el video, con email, contraseña,
  "Olvidé mi contraseña", "Entrar" y "Registrarme"
  (`components/portada/HojaIngreso.jsx` + `components/FormularioIngreso.jsx`;
  la hoja en sí es `components/HojaInferior.jsx`, compartida con la guía
  para instalar DREY).
  Se cierra con la ✕, tocando lo oscuro o con Escape; Tab no sale de la
  hoja; la página de atrás no se mueve; en el celular la hoja sube con el
  teclado (`visualViewport`). En la compu es la misma hoja, centrada.
  `components/portada/EntradaPortada.jsx` son los botones (o "Volver a mi
  cuenta" / "Compartir DREY" con la sesión abierta). **"/ingresar"** abre
  la portada con la hoja ya abierta (`<Portada ingresar />`); todas las
  pantallas que mandan a iniciar sesión usan `RUTA_INGRESAR`
  (`data/rutas.js`). La vieja `pages/Login.jsx` ya no existe.
- Quien ya tiene la sesión abierta y entra a "/" va directo a su pantalla
  (`/inicio` o `/profe`). Dos excepciones (`VISTA_PREVIA`, `VISTA_MOSTRAR`
  en `data/rutas.js`): `/?vista=previa` la muestra como a alguien sin
  cuenta (la usa el Admin) y `/?vista=portada` es **"Mostrar DREY a un
  amigo"** (Perfil del alumno y Mi cuenta del profe): la portada sin
  cerrar sesión, con "Volver a mi cuenta" y "Compartir DREY" (compartir
  del celular o copiar el link) en vez de los botones de entrar.
- **Textos editables**: Ajustes → Portada (`components/AjustesPortada.jsx`).
  Tabla `pagina_inicio` (una fila: `textos`, `secciones`, foto del
  fundador y videos), función `guardar_pagina_inicio()` y bucket público
  `pagina-inicio` (solo el Admin sube). Los textos originales y la lista
  de secciones están en `data/paginaInicio.js`: si el Admin no escribió un
  texto (o lo borró), se usa el original. La sección del fundador no se
  muestra hasta que tenga nombre, foto o historia. En las respuestas de
  las preguntas, `{dias_aviso}` y `{dias_de_gracia}` se cambian por los de
  Ajustes → Plazos. La última versión queda guardada en el celular.
- **Archivos**: `public/inicio/` (videos y su primera imagen; los videos
  no se guardan para usar sin señal, ver `public/sw.js`),
  `public/drey-logo-animado.webp` (el GIF del logo pasado a WebP: 64 KB
  en vez de 1,7 MB) y `public/drey-logo-quieto.webp` (para quien tiene
  "reducir movimiento").

## Profes con perfil y solicitudes (SQL 026)

- **Perfil público del profe** (`perfiles_profe`): foto (bucket público
  `fotos-profes`, carpeta = id del profe), especialidades, modalidad
  (presencial / online), años de experiencia, Instagram, descripción y
  "Tomo alumnos nuevos". Lo completa el profe en
  `pages/ProfeMiPerfil.jsx` (`/profe/mi-perfil`); el Admin abre el de
  cualquiera desde Equipo → "Perfil" (`?profe=<id>`). La tarjeta que ven
  todos es `components/TarjetaProfe.jsx`; las listas de especialidades y
  textos, `data/especialidades.js`.
- **El alumno elige** (`pages/Profes.jsx`, `/profes`, desde Perfil → "Mi
  profe" o el aviso de Inicio si no tiene profe): ve su profe y los demás
  (`profes_disponibles()`, solo datos públicos) y manda una solicitud con
  un mensaje opcional (`solicitar_profe`). Una pendiente a la vez; puede
  cancelarla. El registro también muestra la especialidad de cada profe.
- **El profe responde** (`pages/ProfeSolicitudes.jsx`,
  `/profe/solicitudes`): aceptar (pasa a ser su alumno, con el gimnasio
  del profe) o rechazar con un motivo opcional
  (`responder_solicitud_profe`). Aparece primero en "Para hacer hoy", con
  un número sobre "Clientes" y una notificación en el celular. El Admin
  ve las de todos y también puede responder.
- **El Admin asigna directo**: en la ficha del alumno ("Profe", arriba) o
  en Equipo. Cuando cambia el profe de un alumno por cualquier camino, la
  base cierra sus solicitudes pendientes y avisa al alumno, al profe
  nuevo y al anterior (trigger `al_cambiar_profe_de_alumno`).
- Todo en `services/profes.js`; el número del menú en
  `services/accesoProfe.js` (`contarSolicitudesPendientes`).

## Mi cuenta del profe

El menú del profe tiene una quinta sección, **Mi cuenta**: en el celular
es un botón del menú de abajo que abre `pages/ProfeMiCuenta.jsx`
(`/profe/mi-cuenta`: Mi perfil de profe, Solicitudes de alumnos con las
pendientes, Estadísticas, notificaciones y cerrar sesión); en la compu es
un grupo de la barra lateral con **Mi perfil** y **Solicitudes** (con el
número de pendientes). Se arma en `SECCIONES_PROFE`
(`components/ProfeLayout.jsx`, campos `donde` y `grupo`). Los accesos
rápidos del Inicio del profe no cambiaron. El menú del Admin tampoco.

## Panel en la computadora

- En pantallas de 1024 px o más, el panel del profe y del Admin usa el
  ancho: el menú pasa a una barra fija a la izquierda (con el logo) y el
  contenido se acomoda en columnas (tareas, clientes, biblioteca,
  solicitudes; el editor de rutinas con los ejercicios a la izquierda y
  el resto a la derecha; "Mi perfil" con la vista previa al lado).
- Es solo CSS ("Panel en la computadora" al final de
  `styles/globals.css`), todo dentro de `.pantalla-panel`, la clase que
  pone `ProfeLayout`. Las pantallas del alumno y el panel en el celular
  no cambian.

## Panel del Admin y configuración

El Admin tiene su propio menú (Inicio con el resumen del negocio,
Clientes con filtros por profe y gimnasio, Equipo, Pagos y Ajustes). En
**Ajustes** cambia planes y precios, datos de cobro, el link del grupo de
WhatsApp, los plazos de vencimiento y la página de inicio (pestaña
Portada), sin tocar código; cada cambio queda
en el **Historial**. La app lee esa configuración de la base
(`services/configuracion.js`) y la guarda en el celular
(`data/configuracion.js`): abre al instante con lo último conocido. Las
pantallas que la muestran usan `useConfiguracion()` para actualizarse.

## Biblioteca de ejercicios con GIF

- Los GIF de la biblioteca (750 de FitCron) vienen dentro de la app, en
  `public/ejercicios/`: `fitcron-N.webp` es la animación (480×480, ~100 KB)
  y `mini/fitcron-N.webp` la foto chica y quieta (160×160, ~2 KB) que usan
  las listas. Cloudflare los publica con la web (no ocupan lugar en Supabase).
- La base los conoce por `ejercicios.imagen_url` = `/ejercicios/fitcron-N.webp`
  y `ejercicios.origen` = `fitcron-N` (SQL 023, que carga los 750).
- `utils/imagenes.js` (`miniaturaDeEjercicio`) elige la foto chica para las
  listas; las fotos que sube el profe (Supabase) se usan tal cual.
- `services/biblioteca.js` trae la biblioteca completa (de a páginas) para
  la Biblioteca y el editor de rutinas; `utils/biblioteca.js` busca sin
  importar tildes, por nombre o músculo.
- Tocando la foto chica de un ejercicio (Biblioteca y selector del
  editor de rutinas) se ve la animación en grande para revisar que sea la
  correcta, con anterior / siguiente (flechas, teclado o deslizando) y
  "Editar" o "Elegir" desde ahí (`components/VisorEjercicios.jsx`).
- `public/sw.js` guarda en el celular las animaciones que se ven (hasta 200)
  y las fotos chicas (hasta 1000), aparte de la app.
- Para sumar GIF nuevos: `herramientas/convertir_gifs.py` (lo corre alguien
  técnico) los achica igual que estos.

## Biblioteca protegida

- Nadie borra un ejercicio por error (SQL 024): "Archivar" lo saca de la
  lista para agregar, pero sigue igual en las rutinas y plantillas donde
  ya estaba. Antes de archivar se ve en cuántas rutinas, clientes y
  plantillas está (`uso_de_ejercicio`). "Archivados" los muestra y
  "Recuperar" los devuelve.
- Borrar para siempre: solo el Admin, desde "Archivados", y solo si no
  está en ninguna rutina ni plantilla (la base lo controla aunque alguien
  toque la app). Si tenía una foto subida por el profe, se borra también.
- Pantalla: `pages/ProfeEjercicios.jsx` + `components/ConfirmacionEjercicio.jsx`;
  acciones en `services/biblioteca.js`; `utils/biblioteca.js`
  (`estaArchivado`, `ejerciciosActivos`, `textoUso`). El selector del
  asistente no ofrece archivados y el editor de rutinas los marca con
  "Archivado".
- Links de video: solo `https://` (`utils/linkVideo.js`, igual que la base);
  "http://…" y "youtu.be/…" se arreglan solos al guardar.
- Quién archiva, recupera o borra queda en el Historial del Admin.

## Calentamiento (modo entrenar)

- El calentamiento es una parte más del entrenamiento, no un trámite:
  ocupa el primer tramo de la barra de avance y el tiempo del
  entrenamiento arranca con él.
- Cada actividad (Cinta, Movilidad...) se hace de a una, con un reloj
  grande igual al del descanso (en naranja) y se marca con ✓ como una
  serie. Si la duración se entiende como tiempo ("10 min", "30 s",
  "1:30", "30 s por lado") el reloj baja solo y vibra al terminar; si no,
  cuenta hacia arriba.
- Al final se ve "Calentamiento completo" (o cuántas actividades hizo).
  No cambia nada en la base de datos.
- Pantalla: `components/entrenar/PantallaCalentamiento.jsx`; reloj
  compartido con el descanso: `components/entrenar/RelojCircular.jsx`;
  barra de abajo compartida: `components/entrenar/PieEntrenar.jsx`;
  lógica (leer duraciones, marcar, pausar): `utils/calentamiento.js`.
- En el editor del profe, debajo de cada duración se ve qué reloj verá
  el alumno (`EditorActividades.jsx`, `conReloj` en `data/actividades.js`).

## Series de calentamiento (aproximación) de cada ejercicio

- Distinto del calentamiento general de la rutina: son series más
  livianas del mismo ejercicio, antes de las efectivas. El profe carga
  cada una (reps y kg) y un "Descanso de calentamiento" propio
  (`components/AsistenteBloque.jsx`, paso "Configurar").
- En el editor de rutinas cada ejercicio tiene su botón amarillo
  "+ Series de calentamiento" (o "Cambiar series de calentamiento"): abre
  el editor del bloque directo en las series de ese ejercicio, con la
  primera ya propuesta (`calentamientoDe` en `AsistenteBloque`). El peso
  de cada serie se pide siempre, también en el Plan rutina.
- Se guardan en `rutina_ejercicios.calentamiento` (jsonb, sin cambios en
  la base) como `{ series: [{ reps, kg }], descanso }`. Lo viejo
  (`{ series: 2, detalle: "2 × 10 con 30 kg" }`) se convierte solo; si el
  texto no se entiende, se muestra tal cual. Todo en
  `utils/seriesCalentamiento.js`.
- En el modo entrenar son series reales, en amarillo, antes de las
  efectivas (verde): peso y repeticiones editables, "✓ Calentamiento
  hecho", "ahora" y su propio descanso (pantalla de descanso amarilla).
  Cada serie tiene su tipo (`tipo: 'calentamiento' | 'efectiva'`), mismo
  componente (`PantallaEjercicio.jsx`); el orden y los descansos salen de
  `construirTurnos` y `descansoDespuesDe` (`utils/entrenamiento.js`). En
  una superserie, primero los calentamientos de cada ejercicio.
- Al guardar el entrenamiento, las de calentamiento van aparte
  (`detalle[].calentamiento`), así no cuentan para récords, gráficas,
  "La vez pasada" ni el peso sugerido.
- Después de cada serie la pantalla baja sola hasta la que sigue, así el
  botón queda a la vista.

## Rutinas en Excel (planilla oficial)

El profe puede bajar las rutinas de un cliente en una planilla de Excel
(o vacía), armarlas o cambiarlas en Excel / Google Sheets y volver a
subirlas. Ficha del cliente → Rutinas → "Rutinas en Excel"
(`pages/ProfeExcel.jsx`, ruta `/profe/clientes/:id/excel`).

- **Un solo modelo.** La planilla es otra forma de ver lo mismo que el
  editor de la app. El "programa" de un cliente (`utils/programa.js`) son
  sus rutinas (una por día) con las semanas del ciclo, y cada bloque es
  exactamente el borrador del asistente (`utils/bloques.js`): se valida
  con `validarBorrador` y se guarda con `borradorAFilas`, igual que a mano.
- **Cada semana distinta** (SQL 025): `rutina_ejercicios.semanas` guarda
  las semanas 2 en adelante cuando cambian de forma libre (3×10@70,
  3×8@75, 4×8@75...). Si sube siempre lo mismo se sigue guardando como
  `progresion` y si no cambia, nada (`compactarPlan` en
  `utils/semanas.js` elige). El alumno ve lo de su semana
  (`ejerciciosDeLaSemana` en `utils/ciclos.js`); el profe lo edita en el
  asistente ("Cada semana distinta"). También `notas` y `tempo`.
- **La planilla** (`data/planillaExcel.js` define hojas y columnas):
  Rutina (días), Ejercicios (una fila por ejercicio, con SEMANA 1, 2...
  de Series / Repeticiones / Peso; lo que no cambia es una fórmula que
  copia la semana anterior, en gris), Calentamiento (series de
  aproximación), Actividades (calentamiento previo y vuelta a la calma),
  Configuración (versión, cliente, ayuda de tipos de bloque) y Listas
  (oculta: biblioteca con ID y opciones de las listas desplegables).
  Superseries: misma letra en "Bloque" (A1, A2) + "Tipo de bloque".
- **IDs estables.** Cada día lleva el ID de su rutina y cada ejercicio el
  de su fila y el del ejercicio de la biblioteca (columnas ocultas): al
  subirla se actualiza lo que ya existía, sin duplicar. Ejercicio: primero
  por ID, después por nombre exacto (sin tildes ni mayúsculas) y si no, lo
  decide el profe (vincular a uno de la biblioteca o crearlo).
- **Importar** (`utils/importarPlanilla.js`): lee por título de columna,
  revisa cada celda y separa errores (impiden importar) de avisos, con
  hoja, fila y celda ("Ejercicios · F18"). Nada se guarda hasta confirmar
  la revisión; `planDeGuardado` (`utils/programa.js`) muestra qué cambia
  y `services/programas.js` lo guarda con las funciones de siempre
  (`services/rutinas.js`). Lo que no está en la planilla no se toca.
- **"Hizo" (lo que levantó el alumno)** (12/10/2026): al bajar la planilla
  "Con sus rutinas", cada semana trae una columna más, "Hizo", con lo que
  el alumno hizo esa semana en cada ejercicio ("45 kg × 10, 10, 9F";
  F = al fallo; "No lo hizo" si entrenó ese día pero no marcó ese
  ejercicio). La semana sale del ciclo de la rutina (`ciclo_inicio` +
  7 días por semana, como `semanaDelCiclo`); lo de antes del inicio es de
  un ciclo anterior y no va; después del final cuenta como la última.
  Rutina sin ciclo: en la semana 1 va la última vez. Si en una semana hizo
  el mismo día dos veces, vale la última. Los ejercicios se emparejan por
  ejercicio de la biblioteca (y por orden si se repite en el día). Es solo
  para mirar: no está en `COLUMNAS_SEMANA`, así que al subir la planilla no
  se lee. Lógica: `utils/loHechoPorSemana.js`; entrenamientos:
  `cargarEntrenamientosParaPlanilla` (`services/programas.js`); columna:
  `COLUMNA_HECHO` (`data/planillaExcel.js`). Si no hay entrenamientos (o
  no se pudieron traer) la planilla sale como antes, sin esa columna.
- **Exportar**: `utils/exportarPlanilla.js` (qué va en cada celda) +
  `services/planillaExcel.js` (cómo se ve y cómo se lee el .xlsx, con la
  librería ExcelJS). ExcelJS pesa ~1 MB: se descarga recién al usar la
  planilla y no se guarda para usar sin señal (`vite.config.js` y
  `herramientas/serviceWorkerDrey.js`).

## Privacidad de datos (SQL 039, auditoría de noviembre 2026)

- **Cuentas bancarias de los espacios**: sin sesión ya no se pueden pedir.
  En el registro del alumno (paso "Pago") se ve a quién le paga y el link
  de Mercado Pago, con el aviso de que la cuenta bancaria aparece en
  Suscripción (`DatosDePago` con `sinCuenta`). Los botones del final son
  "Crear mi cuenta" y, solo si hay link de Mercado Pago, "Ya pagué con
  Mercado Pago" (`linkDePago`, `data/pagos.js`).
- **Ajustes del negocio**: la tabla `ajustes` la lee solo el Admin. La app
  pide `mis_ajustes()`, que le da a cada uno lo suyo: reglas generales a
  todos; grupo de WhatsApp a los alumnos al día; datos para pagarle a DREY
  a profes y gimnasios; todo al Admin. `services/configuracion.js` la
  vuelve a pedir cada vez que alguien entra o sale de su cuenta (y, sin el
  SQL 039, lee la tabla como antes).
- **Cerrar sesión**: una sola función para toda la app,
  `services/cerrarSesion.js` (la usan Perfil, Mi cuenta del profe, el
  panel del profe, el del Admin y la pantalla de consentimiento). Borra del
  celular las copias sin señal, lo anotado del panel y los datos privados
  de la configuración; no borra los entrenamientos sin enviar ni el
  entrenamiento a medias. Sale solo de ese celular (`scope: 'local'`) y
  funciona sin señal.
- **`.gitignore`** (claves, `node_modules`, `dist`) y **`.env.example`**
  (modelo de las variables, sin claves).

## Entrenamientos que quedaron sin guardar (diciembre 2026)

Lo que el alumno va haciendo se anota en su celular, pero solo llega a la
base al tocar "Guardar entrenamiento". Si no lo tocaba, al otro día
desaparecía. Ahora, al abrir el Inicio
(`src/services/entrenamientosOlvidados.js`):

- **Había llegado al final**: se guarda solo, con la fecha en que lo hizo (al
  otro día, o después de 2 horas en el final). Conserva el esfuerzo y el
  comentario.
- **Quedó a medias**: tarjeta "Te quedó sin guardar" para guardarlo o
  descartarlo (`components/inicio/TarjetaOlvidado.jsx`).
- Empezar de nuevo la misma rutina ya no pisa lo que no se guardó. Se
  recuperan los de hasta 30 días, también los de antes de este cambio.

Además, el entrenamiento recién enviado se suma al historial del celular en
el momento: con mala señal, el Inicio decía que no había entrenado. Pruebas:
`pruebas/olvidados.test.js`.

## Entrenamiento funcional: AMRAP, EMOM y TABATA (SQL 045, diciembre 2026)

Una rutina (o plantilla) puede ser **en sala** (musculación, como siempre) o
**funcional**. Se elige en el primer paso de "Nueva rutina" y no se cambia
después (`rutinas.tipo` / `plantillas.tipo`).

- **Profe**: Tipo → Nombre → Armar rutina (sin grupos musculares). Se agregan
  uno o varios bloques: **AMRAP** (minutos y ejercicios con sus reps o
  segundos), **EMOM** (minutos y en qué minuto de la vuelta va cada
  ejercicio; puede haber más de uno por minuto) y **TABATA** (trabajo,
  descanso y rondas; con varios ejercicios se alternan, uno por ronda). Peso y
  nota opcionales. Mover, duplicar, copiar a otros alumnos, plantillas, días,
  calentamiento, pausa entre bloques y vuelta a la calma: igual que en sala.
  No tienen ciclo por semanas ni van en la planilla de Excel.
- **Alumno**: cada bloque con su reloj (10 segundos para prepararse, sonido y
  vibración en los últimos 3 segundos y en cada cambio), "+1 ronda" en AMRAP,
  qué toca ahora y qué sigue en EMOM y TABATA, y al terminar el resultado
  (rondas + reps, minutos o rondas), que se puede corregir. "La vez pasada"
  muestra lo que hizo en ese mismo bloque. Pausa, seguir el mismo día y
  guardar sin señal: igual que en sala.
- **Cómo se guarda**: los bloques, en `rutina_ejercicios` (una fila por
  ejercicio, con `metodo`, `grupo` y `config`). El resultado, en
  `sesiones.detalle`, un elemento por bloque con `tipo: 'funcional'`. Cuenta
  para la semana y la racha; no suma en récords ni gráficas de cargas.
- **Dónde está**: `src/data/funcional.js` (modalidades),
  `src/utils/bloqueFuncional.js` (armar y guardar bloques),
  `src/utils/entrenarFuncional.js` (relojes y resultados),
  `src/components/funcional/` (pantallas) y
  `src/styles/partes/30-entrenamiento-funcional.css`. Pruebas:
  `pruebas/funcional.test.js`. Para sumar otra modalidad: agregarla en
  `funcional.js` y decir cómo es su reloj en `tramosDeBloque()`.

## Entrega de noviembre: alumno, profe, gimnasio, Admin y SQL 044

**Alumno**
- **Progreso:** botones "4 semanas / 3 meses / Todo" arriba de las gráficas, y un selector de ejercicio.
- **Perfil:** ordenado en tres grupos (Mi cuenta, Preferencias, Ayuda y más).
- **Récord:** al terminar el entrenamiento, si batió una marca, aparece un festejo animado con el ejercicio (se apaga solo si el celular tiene "reducir movimiento").
- **En la computadora:** menú a la izquierda con el logo y el Inicio en dos columnas ("Hoy te toca" a la izquierda; racha, semana y datos a la derecha).

**Profe**
- **Editor de rutinas en el celular:** el botón Guardar queda fijo abajo.
- **En la computadora:** los bloques se pueden ordenar arrastrándolos con el mouse.
- **Atajos de teclado:** Ctrl+K busca, Alt+N agrega ejercicios, Ctrl+Enter guarda, Enter pasa al casillero siguiente y Esc cierra. La tecla "?" o el botón "Atajos de teclado" del menú muestran la lista.

**Gimnasio (dueño)**
- **Tablero:** carga de alumnos por profe (barra), gráfica de las últimas 8 semanas y botón "Bajar alumnos en Excel".
- **Equipo:** el interruptor "Los profes pueden habilitar alumnos" explica qué pasa prendido y apagado ("¿Qué cambia si lo prendo?").

**Admin**
- **Inicio:** quedan 4 accesos rápidos (Estadísticas, Planes y precios, Biblioteca, Historial).
- **Historial de cambios:** buscador, filtro por período (Hoy / 7 días / 30 días / Todo) y por tipo.

**General**
- **Iconos:** los emojis de la app pasaron a iconos de línea (`src/components/Icono.jsx`). En los textos de WhatsApp quedan los emojis.
- **Tablet (768 a 1023 px):** menú angosto de iconos a la izquierda.
- **Registro:** muestra "Paso X de 4" con barra de avance.

**SQL 044** (`supabase/sql/044_dueno_pasa_alumnos_y_semanas.sql`)
- El dueño del gimnasio puede pasar alumnos de un profe a otro de su gimnasio. Antes la base lo bloqueaba.
- Agrega `tablero_semanas`, que es lo que alimenta la gráfica de 8 semanas. Hasta correr este SQL la gráfica no aparece.
- Se puede correr más de una vez sin problema.

**Quedó afuera a propósito:** "Ver como" (que el Admin vea la app como un alumno o un profe). Necesita cambios de seguridad en la base para no exponer datos privados; se deja para más adelante.

## Diseño: alumnos, ficha, espacios y Admin (noviembre 2026, tandas 2 y 3)

- **Lista de alumnos** (`pages/ProfeClientes.jsx`, cálculos en
  `utils/clientes.js`, piezas en `components/clientes/`):
  - Chips para filtrar con cuántos hay: Todos · No entrenan (5 días o
    más) · Cuota vencida · Cuota al día (los de la cuota, solo el Admin y
    el dueño del espacio). Se puede entrar filtrado: `?pago=vencidos`,
    `?filtro=no-entrenan`, `?profe=sin`.
  - **Celular**: tarjeta con iniciales, puntito de color (verde al día ·
    naranja no entrena · rojo cuota vencida) y WhatsApp a un toque.
  - **Compu**: tabla con columnas que se ordenan (nombre, profe, último
    entreno, vencimiento); tocando la fila se abre la ficha.
  - **Asignar a un profe a varios** (Admin y dueño de gimnasio): se
    eligen alumnos (casillas en la compu, botón "Asignar a un profe" en
    el celular) y se elige el profe. Van de a uno
    (`asignarProfeAVarios` en `services/profes.js`); la base decide qué
    se permite y la app avisa cuántos pasaron.
- **Ficha del alumno en la compu**: 2 columnas. A la izquierda, fijo, el
  alumno con `components/clientes/FichaResumen.jsx` (último entreno,
  objetivo, lesiones, celular, WhatsApp, mensaje en la app); a la
  derecha, las pestañas. En el celular no cambia.
- **Color del espacio activo**: con más de un espacio, una franja finita
  arriba de todo y el selector con el color del espacio (verde los
  alumnos particulares, cada gimnasio el suyo: `colorDeEspacio` en
  `services/espacio.js`). El selector queda fijo arriba al bajar.
- **Cartel con QR** (`components/BotonCartelQR.jsx`,
  `services/cartelQR.js`): en Equipo (dueño) y en Mis espacios. Baja un
  PDF A4 con el logo y un QR que abre el registro con el código ya puesto
  (`linkDeRegistro` en `services/espacio.js`). Usa la librería `qrcode`
  (en `package.json`; Cloudflare la instala sola) y `jspdf`; las dos se
  bajan recién al tocar el botón.
- **Admin**:
  - Menú: Inicio · Espacios (`/profe/equipo`, primero la pestaña Espacios
    y después Profes) · Alumnos · Cobros (`/profe/cuentas`, primero
    Suscripciones DREY y después Pagos de alumnos) · Ajustes.
  - Inicio: primero lo de DREY (`utils/resumenDrey.js`): ingresos del mes
    comparados con el anterior, espacios que pagan, pruebas gratis y cuántas
    terminan esta semana, y los que están por vencer. Más abajo, los números
    de alumnos de todos los espacios. En "Para atender" avisa también de las
    pruebas que terminan y de los que terminaron la prueba sin plan.

## Diseño: avisos, gráficas, Inicio del profe y Ajustes (noviembre 2026)

- **Avisos del Inicio del alumno**: en vez de un cartel por aviso
  (amontonados arriba de "Hoy te toca"), todos van juntos
  (`utils/avisosInicio.js`, ordenados por importancia: plata y acceso
  primero).
  - **Carrusel** (`components/inicio/CarruselAvisos.jsx`): uno por vez,
    gira solo cada 6 segundos, se desliza con el dedo (en la compu, con
    las flechitas o el teclado) y no gira mientras el dedo o el mouse
    está encima. La ✕ lo oculta 12 horas (se guarda en el celular); si en
    ese rato aparece un aviso nuevo, sale solo ese. Con "reducir
    movimiento" pedido en el celular, no gira solo.
  - **Campanita** al lado del avatar (`components/inicio/CampanaAvisos.jsx`):
    el numerito dice cuántos hay y al tocarla se ven todos, también los
    ocultos, con "Volver a mostrarlos en el Inicio".
  - "Hoy te toca" quedó enseguida debajo del carrusel; la racha y la semana
    van después.
- **Gráficas** (`components/GraficoProgreso.jsx`): al tocar un punto o una
  barra aparece un globito con el valor y la fecha ("75 kg · 10/11"); en
  la compu, también al pasar el mouse. Se usa en Progreso, medidas,
  estadísticas y la ficha del alumno.
- **Inicio del profe**: 3 accesos rápidos (Nueva rutina, La semana de
  todos, Estadísticas; más "Equipo y gimnasios" si corresponde). Las
  notificaciones y "Cerrar sesión" están solo en Mi cuenta; en la compu,
  "Mi cuenta" está en la barra lateral. "Progresión" quedó en Clientes.
- **Ajustes del Admin** (`pages/AdminAjustes.jsx`): en el celular, una
  lista de secciones con su explicación (como los Ajustes del iPhone);
  cada una se abre con "← Ajustes" para volver. En la compu, la lista
  queda a la izquierda y la sección a la derecha. Notificaciones e
  Historial de cambios están en la misma lista.
- **Textos más legibles**: los grises de texto tienen contraste de 4,5 a 1
  o más (`styles/partes/01-colores.css`) y la letra mínima es de 13 px
  (0,8125rem). Quedan más chicos solo los numeritos dentro de círculos
  (avisos del menú, "HOY" de la semana), los ejes de las gráficas y los
  nombres de teclas.
- `components/useCoincide.js`: saber si la pantalla es de compu o si se
  pidió reducir movimiento (lo usan la portada, el carrusel y Ajustes).

## Mejoras de diseño (auditoría de noviembre 2026, tanda 3)

- **Letra mínima de 12 px**: lo que tenía 9–10 px (menú de abajo, pasos
  del registro y de los asistentes, etiquetas chicas, evaluación, ejes de
  las gráficas) pasa a 0,75rem como mínimo (`styles/globals.css`).
  Después subió a 13 px (ver la sección de arriba).
- **Confirmaciones con el estilo de DREY**: ninguna pantalla usa más la
  ventanita del navegador (`window.confirm`). Todas usan `useConfirmar()`
  (`components/ConfirmarAccion.jsx`): la hoja de abajo con título, qué va
  a pasar, el botón rojo que dice lo que hace ("Sí, borrar", "Sí,
  descartar"...) y el de volver. Se usa en: borrar un entrenamiento, una
  rutina, una plantilla o un mensaje; cancelar un entrenamiento (Inicio y
  modo entrenar); quitar un ejercicio de la rutina; empezar un ciclo nuevo
  (botón verde) y dar de baja a un alumno.
- **Portada**: debajo de "Iniciar sesión" y "Registrarme", la línea
  "¿Sos profe o tenés un gimnasio? Sumate a DREY →" (va a `/registro`).
  Solo la ve quien no inició sesión.
- **Registro del alumno, paso "Tu profe"**: el código del profe o gimnasio
  va primero, en un recuadro destacado; la lista queda abajo, después de
  "o elegilo de la lista".
- **Comunidad**: se fue el muro de ejemplo (publicaciones inventadas y
  comentarios que no se guardaban). En su lugar, "Novedades de tu profe":
  los mensajes reales que el profe escribió para hoy (`mensajes_para_mi`,
  SQL 037; en las fiestas, el saludo).

## Limpieza: cobro automático viejo y archivos (SQL 040, noviembre 2026)

- **Se borró el cobro automático con Mercado Pago** (el alumno le pagaba a
  DREY con tarjeta y la cuenta se activaba sola; estaba apagado desde el
  SQL 034). Se fueron: el botón de pago con tarjeta de Suscripción, el
  aviso de "volviste de Mercado Pago", el interruptor de Ajustes, las
  funciones `mp-crear-pago` y `mp-webhook`, y en la base `mi_precio()`,
  `registrar_pago_aprobado()` y el aviso "Pago con Mercado Pago" (profe-mp).
  Quedan el historial de pagos, `calcular_precio()` (la usa "Confirmar
  pago" del profe) y los links de Mercado Pago de cada plan.
- **Topes a los archivos** (bucket `comprobantes`: fotos o PDF hasta
  10 MB; `fotos-progreso`: fotos hasta 10 MB). La app avisa con un mensaje
  claro si el comprobante no sirve (`utils/comprobantes.js`).
- **Perfiles**: se quitó la regla "cada uno crea el suyo" (los perfiles los
  crea solo la base al registrarse).
- **Código sin uso** borrado: `Boton.jsx`, `ProfileIcon.jsx`,
  `data/rutinas.js`, `PagoMercadoPago.jsx` y funciones sueltas que nadie
  llamaba.

## Valoración antropométrica y evaluación del año (SQL 038, noviembre 2026)

- **Valoración antropométrica** (la que hace la nutricionista). En cada
  medición (`mediciones`), además del peso y el % de grasa: `masa_muscular`
  (%), `grasa_visceral` y los 6 pliegues en mm (`pl_triceps`, `pl_espalda`,
  `pl_oblicuo`, `pl_abdomen`, `pl_muslo`, `pl_pantorrilla`). La **suma de
  pliegues** no se guarda: se calcula (`sumaDePliegues`, `utils/medidas.js`).
  Se cargan en "Cargar medidas" (sección "Valoración antropométrica",
  eligiendo la fecha: sirve para medidas de hace tiempo) o todas juntas
  desde Excel. Se ven en dos tablas como las de la nutricionista
  (`components/medidas/TablaAntropometrica.jsx`) y en el resumen y la
  gráfica de siempre (`CAMPOS_PARA_GRAFICAR`). Las usan el alumno (Mis
  medidas) y el profe (ficha → Medidas): es el mismo `PanelMedidas.jsx`.
- **Valoración en Excel** (`components/medidas/PlanillaDeMedidas.jsx`):
  "Bajar planilla" (una fila por fecha, con lo ya cargado) y "Subir
  planilla". Al subir muestra qué va a pasar y recién guarda con "Cargar":
  una fecha nueva se agrega; una que ya estaba se completa (lo vacío no
  borra nada). Si algo no se entiende, lista los problemas con su fila y no
  carga nada. Acepta fechas día/mes/año y números con unidad ("85,7 kg").
  Lógica en `utils/planillaMedidas.js`; archivo en
  `services/planillaMedidas.js`.
- **Evaluación del año** (`evaluaciones_anuales`, una por alumno y año).
  Profe: ficha → Progreso → "Evaluaciones y gráficas" → "Evaluación del
  año" (`components/evaluacion/EditorEvaluacionAnual.jsx`): elige el año,
  ve todo armado solo, escribe su comentario y los objetivos para el año
  que viene, la publica y baja el PDF. Trae: lo más destacado, el año en
  números (entrenamientos, semanas, mejor racha, volumen, horas, récords,
  exigencia), entrenamientos por mes, los ejercicios que más mejoraron,
  todos los ejercicios (cómo empezó y terminó, serie de más tonelaje) y las
  medidas con la valoración antropométrica (inicio y fin del año). Borrador
  = se recalcula con lo de hoy; publicada = queda fija ("Dejar de publicar"
  para corregirla). Alumno: Progreso → "Evaluación del año"
  (`EvaluacionesAnualesAlumno.jsx`). Cálculos en `utils/evaluacionAnual.js`;
  plantilla en `EvaluacionAnual.jsx` (la misma para la app y el PDF:
  `services/pdfEvaluacion.js` ahora recibe la plantilla).

## Baja de alumnos, mensajes del profe y fiestas (SQL 037, noviembre 2026)

- **Dar de baja a un alumno** que ya no sigue: ficha del alumno → Pagos →
  "Dar de baja". Pasa al estado `baja`: sale de todas las listas del panel
  (el filtro vive en `delEspacioActivo`, `services/espacio.js`) y deja de
  ver sus rutinas, pero **conserva su cuenta y su historial**. En Inicio ve
  "Tu cuenta está dada de baja". Al pie de Clientes, "Alumnos dados de
  baja" (`components/AlumnosDeBaja.jsx`) con "Volver a sumar": queda
  pendiente y se habilita desde Cobros como siempre. Lo hacen su profe, el
  dueño del gimnasio o el Admin (`dar_de_baja_alumno`, `reactivar_alumno`).
  El cupo se libera como siempre (SQL 032): al terminar el período ya pago
  del espacio. Si un alumno dado de baja pasa a otro profe, queda
  pendiente con el nuevo. Servicio: `services/bajas.js`.
- **Mensajes del profe** (`/profe/mensajes`, `pages/ProfeMensajes.jsx`, se
  entra desde Clientes o desde la ficha de un alumno): un mensaje de hasta
  300 letras, para todos sus alumnos o para uno, con "Desde" y "Hasta". El
  alumno lo ve a pantalla completa al abrir la app, una vez por día
  (`components/MensajeDelDia.jsx`, montado en `pages/Home.jsx`; lo visto se
  anota en el celular: `utils/mensajesDelDia.js`). Tabla `mensajes_profe`;
  el alumno los lee con `mensajes_para_mi()`. "Todos mis alumnos" son los
  que lo tienen como profe. El Admin no escribe mensajes.
- **Fiestas** (`data/fiestas.js`): Navidad (24 y 25/12), fin de año (31/12)
  y Año Nuevo (1/1). Esos días el cartel lleva el adorno de la fiesta
  (arbolito o fuegos artificiales, `components/AdornoDeFiesta.jsx`) y queda
  un adorno chico en una esquina de Inicio. Si el profe programó un
  mensaje para ese día (botones "Navidad", "Fin de año", "Año Nuevo"), se
  muestra el suyo; si no, el saludo de la fiesta firmado con su nombre.
  Para sumar otra fiesta alcanza con agregarla en `data/fiestas.js`.

## Mejoras al entrenar (SQL 036, noviembre 2026)

- **Mirar la rutina sin entrenar.** Desde "Mis rutinas" (o "Ver la rutina
  antes de empezar") la rutina se abre entera solo para mirarla: nada
  arranca hasta tocar "Empezar entrenamiento"; "Volver" (o la ✕) sale sin
  anotar nada. Los ejercicios no llevan al modo entrenar (la foto sí se ve
  en grande). `components/entrenar/VistaGeneral.jsx` (`soloMirar`).
- **Cancelar un entrenamiento.** "Cancelar entrenamiento (no guardar
  nada)" en la pausa, en el final y en la tarjeta naranja de Inicio:
  descarta lo marcado, con confirmación. Mientras no marcó nada, el botón
  de arriba dice "Salir" en vez de "Pausar". `pages/RutinaDetalle.jsx`
  (`cancelarEntrenamiento`), `pages/Home.jsx`.
- **Borrar un entrenamiento guardado.** En la ventana del entrenamiento
  (`components/EditorEntrenamiento.jsx`), "Borrar este entrenamiento": el
  alumno los suyos; su profe o el Admin, los de sus alumnos (política de
  DELETE en `sesiones`). `services/entrenamientos.js` (`borrarEntrenamiento`).
- **El alumno ve cómo se sintió y lo que escribió.** "Tus entrenamientos"
  (Progreso) muestra el grado de exigencia ("Exigencia 4/5 · Duro") y el
  mensaje al profe, también dentro de la ventana. Textos en
  `data/esfuerzo.js`.
- **Ejercicios por tiempo** (plancha: 3 × 6 seg). En el asistente de
  bloques, "Se mide por: Repeticiones / ⏱ Tiempo (segundos)". Se guarda en
  `por_tiempo` (rutina_ejercicios y plantilla_ejercicios); las
  repeticiones pasan a ser segundos. El alumno tiene "▶ Empezar
  cronómetro" en cada serie (5 s de preparación, cuenta regresiva, bip y
  vibración; al terminar la serie queda hecha sola; "Parar" anota lo que
  aguantó). El entrenamiento guarda `por_tiempo: true` en ese ejercicio.
  En Excel: en "Repeticiones" se escribe `6 seg` (o `20-30 seg`, `6s`).
  `utils/porTiempo.js`, `components/entrenar/CronometroDeSerie.jsx`,
  `utils/sonido.js`. No suman volumen (kg × reps) ni 1RM.
- **Récords** (`utils/records.js`): de **peso** (más kilos que nunca) y de
  **tonelaje de la serie** (kg × reps de una serie: 10 × 100 = 1.000 kg; 12
  × 50 = 600 kg no es récord; 12 × 90 = 1.080 kg sí). Reemplaza al récord
  de repeticiones, que queda solo para ejercicios sin peso; en los de
  tiempo, más segundos. "Tus mejores marcas" muestra también la serie de
  más tonelaje.
- **Récord de tiempo de la rutina.** Se guarda cuánto duró cada
  entrenamiento (`sesiones.duracion_seg`, sin las pausas). Si hace todas
  las series en menos tiempo que su mejor entrenamiento completo de esa
  rutina, el final avisa "🏆 ¡Récord de tiempo!". Los entrenamientos de
  antes no tienen duración y no participan.

## Rutina completa antes de empezar

- Al tocar una rutina en "Mis rutinas" (o "Ver la rutina antes de
  empezar" en Inicio) se ve entera sin arrancar el entrenamiento:
  cuántos ejercicios y minutos, la semana del ciclo, el calentamiento,
  cada ejercicio con su foto (tocándola, la animación en grande con
  anterior / siguiente), series × repeticiones, peso, RPE, tempo, sus
  series de calentamiento y las notas del profe, la pausa y la vuelta a
  la calma. Es la misma vista que "Ver toda la rutina" mientras entrena
  (`components/entrenar/VistaGeneral.jsx`).

## Peso y repeticiones escritos a mano

- En la serie que toca, el número del medio se toca y se escribe
  ("22,5", "23,75"): sirve en gimnasios donde los discos no van de a
  2,5 kg. Los + / − siguen igual. Si se cambia el peso de una serie, las
  que siguen del mismo tipo, sin hacer y con el mismo peso, pasan al
  nuevo. Lógica en `utils/entrenamiento.js` (`leerValorEscrito`,
  `cambiarValorDeSerie`); pantalla en `PantallaEjercicio.jsx` (Stepper).

## Fotos de progreso: se guardan todas

- Ninguna foto reemplaza a otra. Cada medición guarda una foto principal
  por vista (frente, perfil, espalda: las de "antes y ahora") y la lista
  `otras` (`[{ ruta, vista }]`) con las demás: una segunda de la misma
  vista, "otras" o las que se suman después a esa fecha. Las mediciones
  de antes se leen igual. Sin cambios en la base (es la misma columna
  `fotos`).
- `components/PanelMedidas.jsx`: "Antes y ahora" con las fechas a
  elegir, "Todas las fotos" por fecha (con "+ Agregar fotos"), visor en
  grande (`components/VisorFotos.jsx`) con "Borrar esta foto". Lógica en
  `utils/medidas.js` (`fotosDeMedicion`, `sumarFotos`, `quitarFoto`) y
  `services/medidas.js` (`agregarFotos`, `borrarFoto`).
- Los visores a pantalla completa comparten el teclado, el deslizar y
  el bloqueo del fondo (`components/useNavegacionVisor.js`).

## Tiempo y pausa del entrenamiento

- El tiempo de arriba a la derecha arranca cuando el alumno empieza (el
  calentamiento o, si no tiene, al abrir la rutina) y se frena en la
  pausa y en el final. Es un cronómetro que se puede pausar
  (`utils/reloj.js`, el mismo que usa cada actividad del calentamiento).
- "Pausar" abre la pantalla "En pausa" (`components/entrenar/PantallaPausa.jsx`):
  seguir, salir al inicio o terminar. Salir de la pantalla de cualquier
  forma (por ejemplo con "atrás") también la deja en pausa; al volver a
  abrirla sigue sola desde donde quedó. Bloquear el celular no pausa.
- Naranja = entrenamiento en curso: en Inicio aparece la tarjeta
  "Entrenamiento en pausa" (de cualquier rutina, con el tiempo y las
  series) y el botón naranja "Seguir entrenamiento"; en Mis rutinas, la
  marca "En pausa". Si llegó al final y no lo guardó, dice "Te falta
  guardar el entrenamiento" y abre directo el final.
- Lo guardado en el celular y las funciones para pausar/seguir:
  `utils/entrenamientoEnCurso.js`.

## Saltear un ejercicio (máquina ocupada)

- El alumno puede ir a otro ejercicio con las flechas o "Ver toda la
  rutina" y marcar ahí. Al marcar una serie, lo que sigue sale de
  `turnoSiguiente` (`utils/entrenamiento.js`): primero lo que falta de
  ese mismo ejercicio (o de su superserie), y recién al terminarlo vuelve
  a lo que quedó pendiente, en el orden de la rutina. Antes volvía siempre
  a la primera serie sin hacer (la del ejercicio salteado).
- Cuando vuelve a un ejercicio salteado, el descanso dice "Te quedó
  pendiente" en vez de "Lo que sigue" (`vuelveAPendiente`,
  `PantallaDescanso.jsx`).
- En una superserie, si ya hizo el otro ejercicio de esa vuelta, la vuelta
  terminó: toca descanso (antes pasaba sin descanso).

## Llegué al fallo

- En cada serie efectiva (no en las de calentamiento), antes de "Serie
  hecha", el interruptor "Llegué al fallo" (no podía hacer ni una
  repetición más), con su ⓘ (`TERMINOS.fallo`). Las hechas al fallo
  muestran la marca roja "Fallo" (`components/entrenar/MarcaFallo.jsx`).
- Se guarda en el entrenamiento como `fallo: true` en esa serie de
  `detalle[].series` (solo si es true; sin cambios en la base de datos).
  `alternarFallo` en `utils/entrenamiento.js`.
- Se ve y se corrige en la ventana de corregir un entrenamiento (botón
  "Fallo" de cada serie) y las listas de entrenamientos dicen "· 3 al
  fallo" (`textoDeEntrenamiento`, `utils/entrenamientoHecho.js`).

## Descanso entre series

- Al marcar una serie arranca solo el descanso a pantalla completa
  (`components/entrenar/PantallaDescanso.jsx`). La cuenta la lleva
  `utils/descanso.js` (se calcula contra la hora de fin, así no se atrasa
  con la pantalla bloqueada).
- Cambiar los segundos con los chips (60 s, 75 s, 90 s) **no reinicia** el
  conteo: solo suma o resta la diferencia. Si iba descansando 60 s y elige
  90 s, se agregan los 30 que faltan; si elige menos de lo que ya
  descansó, el descanso termina. "+15 s" suma 15 al total.

## Corregir un entrenamiento guardado (SQL 029)

- Si quedó mal anotado un peso o una repetición, se corrige después de
  guardado. El alumno, desde Progreso → "Tus entrenamientos" (y con el
  enlace que aparece al terminar de entrenar). El profe o el Admin, desde
  la ficha del alumno → Progreso → "Ver y corregir". La ventana es la
  misma (`components/EditorEntrenamiento.jsx`).
- Se corrigen el peso, las repeticiones y el fallo de cada serie. La
  base no deja cambiar nada más (fecha, rutina, esfuerzo, comentario) y
  anota cuándo y quién corrigió (`editado_en`, `editado_por`).
- **Completar lo que se olvidó de marcar** (12/10/2026): si terminó un
  ejercicio con la app ya cerrada, en la misma ventana cada serie que no
  hizo tiene "✓ Hecha" (queda hecha con el peso y las repeticiones
  planificados, para corregirlos), el ejercicio con varias sin hacer
  tiene "Marcar todo hecho" y todos tienen "+ Agregar serie" (copia la
  última; máximo 20). Lo marcado o agregado recién se puede deshacer
  ("Deshacer" / "Quitar") antes de guardar. Es el mismo `detalle`
  (`hecha: true`), sin cambios en la base. Lógica: `marcarSerieHecha`,
  `marcarEjercicioHecho`, `agregarSerie`, `quitarSerie` en
  `utils/entrenamientoHecho.js`.
- Los récords, las gráficas y "La vez pasada" cambian solos, porque se
  calculan a partir de los entrenamientos. Si el entrenamiento era de una
  evaluación mensual todavía en borrador, la base la marca
  "desactualizada" y la app la vuelve a calcular con los números
  corregidos, sin borrar lo que escribió el profe (SQL 031; las ya
  publicadas no se tocan).
- Sin señal: un entrenamiento que todavía espera señal se corrige en el
  celular y viaja ya corregido (`corregirPendiente` en
  `services/colaEntrenamientos.js`); uno ya enviado necesita conexión.
- Código: `services/entrenamientos.js` (guardar la corrección),
  `utils/entrenamientoHecho.js` (la lógica, sin base de datos),
  `components/EntrenamientosHechos.jsx` (la lista del alumno) y
  `components/entrenar/CasilleroNumero.jsx` (el casillero para escribir
  un número, compartido con el modo entrenar).
- Si el SQL 029 todavía no está instalado, la app sigue andando como
  antes y al querer corregir avisa que falta activarlo.

## Evaluación mensual y Google Drive (SQL 031)

- Cada 4 semanas de entrenamiento (desde el primero del alumno) la app
  arma sola un borrador (tabla `resumenes_progreso`, ver
  `services/progreso.js`). Es la **evaluación mensual**: compara TODOS
  los ejercicios del mes (mejor serie, carga, 1RM estimado con Epley,
  volumen por sesión, veces, series, repeticiones y récords), el mes
  contra el anterior (entrenamientos, volumen, series, repeticiones) y
  semana por semana, y arma sola las frases de "lo más destacado". El
  punto de partida de cada ejercicio es la última vez que lo hizo antes
  del mes. Cálculos: `utils/evaluacion.js` (sin base de datos).
- **El profe** la abre en la ficha del alumno → Progreso → "Evaluaciones
  y gráficas" (`pages/ProfeClienteProgreso.jsx` +
  `components/evaluacion/EditorEvaluacion.jsx`). Ve la vista previa tal
  cual la va a ver el alumno y completa: incluir o no las medidas
  corporales (`incluir_medidas`, viene apagado; salen de `mediciones`:
  inicio del mes contra ahora y desde el principio), algo particular del
  mes, una nota por ejercicio, el comentario y los objetivos del mes
  que viene (columna `notas`). "Guardar borrador" o "Aprobar y
  publicar". Los borradores se recalculan con todo el historial al
  abrirlos y se guardan solos si cambiaron (sin tocar las notas); las
  del formato anterior (`datos.version` 1) se pasan solas al nuevo.
- **La plantilla** es una sola (`components/evaluacion/EvaluacionMensual.jsx`):
  la usan el profe, el alumno (Progreso → Evaluaciones,
  `components/NotificacionAvance.jsx`) y el PDF. Las gráficas
  (`GraficosEvaluacion.jsx`) llevan los colores escritos en cada figura
  (`colores.js`) para que salgan igual en el PDF.
- **PDF** (`services/pdfEvaluacion.js`): se arma en el celular o la compu
  con jsPDF + html2canvas-pro (grupo `pdf` en `vite.config.js`: se
  descarga recién al usarlo y no se guarda para usar sin señal). Cada
  parte (`data-bloque`) va entera a la hoja A4; fondo blanco y cabecera
  negra con el logo, sin importar el modo claro u oscuro. Botón
  "Descargar PDF" para el profe y el alumno (`BotonPdf.jsx`).
- **Google Drive** (`services/drive.js`): un programa de Google (Apps
  Script, `herramientas/drive-evaluaciones.gs`) publicado por la cuenta
  dueña de la carpeta "Clientes evaluaciones" recibe el PDF, busca la
  carpeta del alumno (por su id en la descripción, o por su nombre) o la
  crea, y lo guarda (si había uno con el mismo nombre, lo reemplaza). El
  Admin pega el link `/exec` y la clave en Ajustes → Drive
  (`components/AjustesDrive.jsx`, tabla `ajustes_drive`: la leen solo el
  Admin y los profes) y lo prueba con "Probar conexión". Al publicar,
  la evaluación se guarda sola en Drive (casilla, viene marcada); también
  hay un botón "Guardar en Drive". Queda anotado en `drive_url`,
  `drive_carpeta_url` y `drive_guardado_en`.

## Modo claro, oscuro y automático

- Cada usuario lo elige en **Apariencia**: Perfil (alumno), Mi cuenta
  (profe) o al final del Inicio (Admin). Se guarda en ese celular o compu.
- **Automático según la hora** (viene así de entrada): claro de 8:00 a
  20:00 y oscuro el resto, con la hora del celular. Cambia solo aunque la
  app esté abierta. Apagándolo queda fijo **Claro** u **Oscuro**.
- La página de inicio (con video) va siempre oscura.
- Cómo está hecho: `src/services/tema.js` (reglas y horario),
  `src/components/SelectorTema.jsx` (la opción), un script chiquito en
  `index.html` (pinta el modo antes de cargar, sin parpadeo) y las
  variables de colores al principio de `src/styles/globals.css`: arriba
  los valores del modo oscuro y en `[data-tema='claro']` los del claro.
  Todos los colores de la app salen de esas variables; un color nuevo se
  define en los dos bloques.

## Notificaciones

- **Administrador** (Ajustes → 🔔 Notificaciones, solo el Admin;
  `pages/AdminNotificaciones.jsx` + `components/avisos/`): las 23
  notificaciones en una lista (Alumnos / Profes, agrupadas en Programadas,
  Cuando pasa algo y Durante el entrenamiento). Cada una se prende o apaga
  con su interruptor; tocándola se cambia a quién le llega (planes, o profe
  / Admin), la hora o los días, y los textos con datos como `{nombre}` o
  `{rutina}` (vista previa, "Volver al texto original" y "Enviarme una
  prueba"). "Enviadas" muestra las últimas 100 con su estado. Cada cambio
  queda en el Historial de cambios.
- **Base** (`supabase/sql/030`): tabla `tipos_aviso` (el catálogo) y
  `avisar()`, la única puerta para mandar una notificación (mira si está
  prendida y el plan, arma el texto y la pone en la cola `avisos`). Las
  programadas salen cada una a su hora (`generar_avisos_programados`, cada
  5 minutos); la cola se manda cada 10 segundos (`disparar_envio_de_avisos`
  → función `supabase/functions/enviar-avisos`, que "reclama" los avisos
  para no mandar ninguno dos veces). Un aviso puede salir más tarde
  (`enviar_desde`): fin del descanso y "rutina actualizada" (10 minutos
  después del último cambio).
- **Alumno**: Perfil → Recordatorio para entrenar (hora propia de "Hoy te
  toca", `components/RecordatorioEntreno.jsx`) y, en el descanso,
  "Avisarme al terminar" (`components/entrenar/InterruptorAvisoDescanso.jsx`
  + `useAvisoDeDescanso.js`): si sale de DREY mientras descansa, le llega
  una notificación al terminar. Se recuerda en el celular.
- Activar en el celular: `src/services/notificaciones.js`; mostrarlas:
  `public/sw.js`. La clave pública está en `src/data/notificaciones.js`.

## Instalar DREY en el celular

- **Inicio del alumno**: tarjeta "Instalá DREY en tu celular" mientras no
  la tenga instalada (solo en el celular). "Ahora no" la esconde 14 días
  en ese celular. Mientras se ve, no aparece la invitación a los avisos
  (una invitación por vez).
- **Perfil (alumno) y Mi cuenta (profe)**: opción fija "Instalar DREY en
  este celular" (en la compu, "en esta compu", solo si el navegador lo
  permite). No aparece si ya se usa como app.
- **Android con Chrome y la compu**: el botón la instala con un toque.
  **iPhone**: Apple no lo permite; se abre una guía paso a paso con
  dibujos (Safari 26 con el menú "···" o Safari de antes). Dentro de
  Instagram/Facebook, o en iPhone con Chrome, la guía explica cómo abrirla
  en el navegador correcto y copia el link.
- En iPhone sin instalar, la tarjeta "Notificaciones" de Perfil abre la
  misma guía (sin instalar no pueden llegar avisos).
- Cómo está hecho: `src/services/instalacion.js` (detecta celular y
  navegador, guarda el aviso de Chrome desde que abre la app en
  `main.jsx`) y `src/components/instalar/` (tarjeta, opción, guía y
  dibujos). `public/manifest.json`: la app instalada abre en "/" (cada uno
  va a su pantalla: alumno al Inicio, profe al panel); el `"id"` quedó en
  "/inicio" para que las instalaciones viejas se sigan reconociendo.

## Funciona sin señal

`public/sw.js` guarda la app en el celular (la lista de archivos la arma
`vite.config.js` en cada publicación) y `src/services/copiaLocal.js`,
`datosCliente.js` y `colaEntrenamientos.js` guardan las rutinas y los
entrenamientos hechos sin señal, que se envían solos al volver la conexión.

Al tocar "Guardar entrenamiento" el entrenamiento se anota PRIMERO en el
celular (bandeja de salida) y recién después se manda a la base: si el
alumno cierra la app mientras se envía, no se pierde. Si la sesión venció
se renueva sola; si el profe borró la rutina, se guarda igual sin rutina.
Si la base lo rechaza por otro motivo, queda en el celular, la franja de
arriba (`components/EstadoConexion.jsx`) muestra "sin enviar · Reintentar"
y llega el aviso de Sentry con el motivo.

## Rendimiento (que cambiar de pantalla sea instantáneo)

- Las pantallas muestran al instante lo último cargado y se actualizan por
  detrás: el alumno con la copia del celular (`services/datosCliente.js`),
  el profe con la memoria de la sesión (`services/memoriaSesion.js`).
- "¿Es profe?" se consulta una vez por sesión (`services/accesoProfe.js`).
- Mientras llegan los datos se ven siluetas grises (`components/Esqueleto.jsx`).
- Las pantallas diferidas se descargan por adelantado (`pantallasDiferidas.js`).
- Supabase corta en 1000 filas: las consultas que pueden crecer usan
  `services/paginado.js`. El historial del alumno se baja una vez y
  después solo lo nuevo y lo corregido (`editado_en`, SQL 029).
- La actividad de los clientes la calcula la base (`services/actividad.js`
  + función `actividad_clientes`, SQL 019, que también agrega índices).

## Estructura de carpetas

- `src/pages` — una carpeta por pantalla completa (Página de inicio, Login, Inicio, Rutinas, Suscripción, Comunidad, Mis datos, Panel del profe).
- `src/components` — piezas reutilizables (botones, tarjetas, barra de progreso, temporizador).
- `src/services` — conexión con Supabase, copia sin señal, cierre de sesión y aviso de errores.
- `src/data` — datos fijos (métodos, textos legales en `legal.js`, versión en `versionLegal.js`) y la configuración del negocio que maneja el Admin (`configuracion.js`), con sus lecturas: planes (`planes.js`), vencimiento (`vencimiento.js`), datos de pago (`pagos.js`) y comunidad (`comunidad.js`).
- `src/utils` — cálculos que no leen la base (fechas, progreso, tareas del profe).
- `src/styles` — colores (negro, gris, blanco, verde) y tipografía.
- `supabase/` — definición de las tablas de la base de datos.

El plan completo del proyecto está en el documento "DREY — Plan de la web app de entrenamiento" del Proyecto de Claude.
