-- Estudo de Mercado: endereço detalhado (CEP, rua, número) para localizar o pin
alter table public.empreendimentos_mercado
  add column if not exists cep text,
  add column if not exists logradouro text,
  add column if not exists numero text;
