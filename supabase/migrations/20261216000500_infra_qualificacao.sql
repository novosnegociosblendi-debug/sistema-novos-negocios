-- Qualificação: bloco "Infra" (cartas de viabilidade Copel/Sanepar/Drenagem,
-- solicitações livres, extensões de rede e diretriz viária)
alter table public.terrenos add column if not exists infra jsonb;
