-- Propostas realizadas: cada clique em "Registrar proposta" guarda uma cópia
-- dos campos da fase Proposta. As anteriores nunca são sobrescritas.
create table if not exists public.propostas_terreno (
  id text primary key default public.gerar_id(),
  terreno text not null references public.terrenos (id) on delete cascade,
  numero integer not null default 0,
  dados jsonb not null default '{}'::jsonb,
  criado_por uuid default auth.uid() references public.usuarios (id) on delete set null,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index if not exists idx_propostas_terreno on public.propostas_terreno (terreno, numero);

-- número sequencial por terreno (Proposta 1, 2, 3…)
create or replace function public.numerar_proposta() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('propostas_terreno:' || new.terreno));
  select coalesce(max(numero), 0) + 1 into new.numero
  from public.propostas_terreno where terreno = new.terreno;
  return new;
end $$;

drop trigger if exists propostas_terreno_numero on public.propostas_terreno;
create trigger propostas_terreno_numero before insert on public.propostas_terreno
  for each row execute function public.numerar_proposta();
drop trigger if exists propostas_terreno_updated on public.propostas_terreno;
create trigger propostas_terreno_updated before update on public.propostas_terreno
  for each row execute function public.tocar_updated();

alter table public.propostas_terreno enable row level security;
create policy propostas_select on public.propostas_terreno for select to authenticated
  using (public.is_ativo());
create policy propostas_insert on public.propostas_terreno for insert to authenticated
  with check (public.is_ativo() and criado_por = auth.uid());
create policy propostas_delete on public.propostas_terreno for delete to authenticated
  using (public.is_admin());
