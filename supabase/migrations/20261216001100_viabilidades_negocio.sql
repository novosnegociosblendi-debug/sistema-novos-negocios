-- Negócio Fechado: Viabilidade Negócio Fechado e Viabilidade Empreendimento
-- (data de cada uma + planilha Excel anexada em documentos)
alter table public.terrenos
  add column if not exists data_viabilidade_negocio timestamptz,
  add column if not exists data_viabilidade_empreendimento timestamptz;

alter table public.documentos drop constraint if exists documentos_tipo_check;
alter table public.documentos
  add constraint documentos_tipo_check
  check (tipo in ('parametros_urbanisticos', 'kmz', 'matricula', 'fotos', 'qualificacao',
                  'viabilidade_negocio', 'viabilidade_empreendimento', 'outros'));
