-- 045 · Entrenamiento funcional (diciembre 2026)
--
-- Qué agrega:
--   Cada rutina y cada plantilla pasa a tener un tipo:
--     'sala'      → musculación, como hasta ahora.
--     'funcional' → bloques AMRAP, EMOM y TABATA.
--   Todas las que ya existen quedan como 'sala': no cambia nada en ellas.
--
-- Qué arregla:
--   Crear una plantilla (o "Guardar como plantilla") daba error. La regla
--   que decide qué plantillas ve cada profe buscaba la plantilla en la
--   tabla, y la recién creada todavía no estaba. Ahora mira sus propios
--   datos. Quién ve qué queda exactamente igual.
--
-- Los bloques funcionales se guardan en las mismas tablas de siempre
-- (rutina_ejercicios y plantilla_ejercicios: metodo, grupo y config), y el
-- resultado del alumno, en sesiones.detalle. Por eso no hacen falta tablas
-- nuevas.
--
-- Hay que correrlo ANTES de subir la app nueva.
-- Se puede correr más de una vez sin romper nada.

-- 1) Tipo de entrenamiento ----------------------------------------------------
alter table public.rutinas
  add column if not exists tipo text not null default 'sala'
  check (tipo in ('sala', 'funcional'));

alter table public.plantillas
  add column if not exists tipo text not null default 'sala'
  check (tipo in ('sala', 'funcional'));

-- 2) Crear plantillas ---------------------------------------------------------
-- Las suyas, las compartidas (sin profe) y, el Admin, todas: lo mismo que
-- puede_ver_plantilla(), que se sigue usando para sus ejercicios.
alter policy "plantillas: el profe ve las suyas"
  on public.plantillas
  using (
    public.es_profe()
    and (profe_id = auth.uid() or profe_id is null or public.es_admin())
  );

-- Para que la app vea enseguida las columnas nuevas.
notify pgrst, 'reload schema';
