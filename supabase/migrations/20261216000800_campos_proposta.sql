-- Desenvolvimento de Proposta: campos próprios da fase
alter table public.terrenos
  add column if not exists percentual_liquido_vgv_proposta numeric,
  add column if not exists margem_liquida_proposta numeric,
  add column if not exists observacoes_proposta text;
