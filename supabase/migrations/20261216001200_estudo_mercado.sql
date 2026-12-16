-- Estudo de Mercado: empreendimentos concorrentes com endereço (pin no mapa)
-- e tabela de vendas (linhas em JSON: tipologia, área privativa, preço, quantidade).
create table if not exists public.empreendimentos_mercado (
  id text primary key default public.gerar_id(),
  nome text not null,
  construtora text,
  cidade text not null,
  bairro text,
  endereco text,
  latitude numeric,
  longitude numeric,
  status text,
  padrao text,
  lancamento timestamptz,
  entrega timestamptz,
  total_unidades numeric,
  unidades_disponiveis numeric,
  data_tabela timestamptz,
  tabela_vendas jsonb not null default '[]'::jsonb,
  fonte text,
  observacoes text,
  anexos text[] not null default '{}',
  criado_por uuid default auth.uid() references public.usuarios (id) on delete set null,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index if not exists idx_empreendimentos_mercado_cidade
  on public.empreendimentos_mercado (lower(cidade));

drop trigger if exists empreendimentos_mercado_updated on public.empreendimentos_mercado;
create trigger empreendimentos_mercado_updated before update on public.empreendimentos_mercado
  for each row execute function public.tocar_updated();

alter table public.empreendimentos_mercado enable row level security;
create policy mercado_select on public.empreendimentos_mercado for select to authenticated
  using (public.is_ativo());
create policy mercado_insert on public.empreendimentos_mercado for insert to authenticated
  with check (public.is_ativo());
create policy mercado_update on public.empreendimentos_mercado for update to authenticated
  using (public.is_ativo());
create policy mercado_delete on public.empreendimentos_mercado for delete to authenticated
  using (public.is_admin());

-- lista atualiza ao vivo para todos
alter publication supabase_realtime add table public.empreendimentos_mercado;
