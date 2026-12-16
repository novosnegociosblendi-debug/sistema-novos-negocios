-- Campos do formulário da fase Qualificação (modelo do Pipefy)
alter table public.terrenos
  add column if not exists doc_completa_qualificacao text,   -- "DOCUMENTAÇÃO ESTÁ COMPLETA" (Qualificação; a da Pré-Qualificação é documentacao_completa)
  add column if not exists documentacao_observacoes text,    -- "DOCUMENTAÇÃO - OBSERVAÇÕES"
  add column if not exists observacoes_terreno text;         -- "Observações sobre o Terreno"

-- Anexos da Qualificação ("Copy of Anexos")
alter table public.documentos drop constraint if exists documentos_tipo_check;
alter table public.documentos
  add constraint documentos_tipo_check
  check (tipo in ('parametros_urbanisticos', 'kmz', 'matricula', 'fotos', 'qualificacao', 'outros'));
