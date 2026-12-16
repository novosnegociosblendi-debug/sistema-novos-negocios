-- Campos do formulário da fase Estudo de Implantação (modelo do Pipefy)
alter table public.terrenos
  add column if not exists enviado_estudo text,          -- "Enviado para estudo?" (Sim/Não)
  add column if not exists resumo_estudo text,           -- "Resumo Estudo"
  add column if not exists num_unidades_estudo numeric;  -- "Número de Unidades Estudo - PRODUTO"
