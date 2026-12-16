-- Histórico de fases: observação da movimentação.
-- Ao entrar em "Estudo de Implantação" sem nada preenchido no bloco Infra
-- (preenchido na Qualificação), registra "Movido sem preencher Infra".
alter table public.historico_fases add column if not exists observacao text;

create or replace function public.infra_vazia(j jsonb) returns boolean
language sql immutable set search_path = public as $$
  select j is null or jsonb_typeof(j) <> 'object' or not exists (
    select 1
    from jsonb_each(j) e
    where case jsonb_typeof(e.value)
      when 'null' then false
      when 'string' then btrim(e.value #>> '{}') <> ''
      when 'array' then exists (
        select 1 from jsonb_array_elements_text(e.value) x where btrim(x) <> ''
      )
      else true
    end
  )
$$;

create or replace function public.registrar_historico_fase() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if public.e_importacao() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    if coalesce(new.origem_lead, '') in ('Planilha Report', 'Relatório Skipe') then
      return new;
    end if;
    insert into public.historico_fases (terreno, fase_anterior, fase_nova, alterado_por)
    values (new.id, '', coalesce(nullif(new.fase, ''), 'Recebimento'), auth.uid());
  elsif new.fase is distinct from old.fase then
    insert into public.historico_fases (terreno, fase_anterior, fase_nova, alterado_por, observacao)
    values (
      new.id, old.fase, new.fase, auth.uid(),
      case when new.fase = 'Estudo de Implantação' and public.infra_vazia(new.infra)
        then 'Movido sem preencher Infra' end
    );
  end if;
  return new;
end $$;
