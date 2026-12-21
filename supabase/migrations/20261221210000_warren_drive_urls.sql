-- Enlaces de Drive por empresa para la ficha Warren.
-- analisis_url: PDF del informe. plantilla_url: Excel de la plantilla.
-- Vacío = el botón azul queda deshabilitado. Solo una sesión iniciada lee estas columnas (RLS de warren_companies).
-- Alberto pega cada URL en la ficha, con sesión iniciada: botón vacío o «Editar enlaces».
-- No guardar contraseñas. El archivo de Drive debe estar restringido, nunca «cualquiera con el enlace».

alter table public.warren_companies
  add column if not exists analisis_url text,
  add column if not exists plantilla_url text;

comment on column public.warren_companies.analisis_url is
  'URL https del PDF de Análisis en Drive. Null si aún no hay enlace.';
comment on column public.warren_companies.plantilla_url is
  'URL https de la Plantilla Excel en Drive. Null si aún no hay enlace.';
