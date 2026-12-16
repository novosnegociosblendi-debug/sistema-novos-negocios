-- Anexos separados por tipo, como no Formulário Inicial do Pipefy.
-- Anexos antigos (sem tipo) ficam como 'outros'.
alter table public.documentos
  add column if not exists tipo text not null default 'outros'
  check (tipo in ('parametros_urbanisticos', 'kmz', 'matricula', 'fotos', 'outros'));
