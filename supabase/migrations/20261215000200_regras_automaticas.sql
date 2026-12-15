-- =====================================================================
-- Regras automáticas que eram hooks do PocketBase (pocketbase/hooks)
--
-- Valem para quem usa o app (anon/authenticated). Chamadas com a chave de
-- serviço (importação do backup do Skip) gravam os dados como vieram.
-- =====================================================================

create or replace function public.e_importacao() returns boolean
language sql stable as $$
  -- current_setting('role') e o claim do JWT não mudam dentro de funções SECURITY DEFINER
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'service_role'
      or coalesce(current_setting('role', true), '') = 'service_role'
$$;

-- ---------------------------------------------------------------------
-- handle_disqualified.js → ao marcar "Desqualificado", move o terreno
-- para a fase de descarte da origem (fase_origem_descarte sem "Descarte").
-- ---------------------------------------------------------------------
create or replace function public.terreno_desqualificado() returns trigger
language plpgsql as $$
declare
  origem text;
  destino text := 'Descarte – Qualificação';
begin
  if public.e_importacao() then
    return new;
  end if;
  if new.qualificacao_resultado = 'Desqualificado' then
    origem := case
      when coalesce(new.fase_origem_descarte, '') <> '' and new.fase_origem_descarte not like 'Descarte%'
        then new.fase_origem_descarte
      else new.fase
    end;
    if origem like '%Pré-Qualificação%' or origem like '%Pré-qualificação%' then
      destino := 'Descarte – Pré-qualificação';
    elsif origem like '%Estudo%' then
      destino := 'Descarte – Estudo de Implantação';
    elsif origem like '%Proposta%' then
      destino := 'Descarte – Proposta';
    elsif origem like '%Contrato%' then
      destino := 'Descarte – Contrato';
    end if;
    new.fase := destino;
    if coalesce(origem, '') <> '' and origem not like 'Descarte%' then
      new.fase_origem_descarte := origem;
    end if;
    if new.descartado_em is null then
      new.descartado_em := now();
    end if;
  end if;
  return new;
end $$;

create trigger terrenos_desqualificado before update on public.terrenos
  for each row execute function public.terreno_desqualificado();

-- ---------------------------------------------------------------------
-- log_phase_create.js / log_phase_update.js → histórico de fases
-- (não registra cargas em lote: origem_lead 'Planilha Report' / 'Relatório Skipe')
-- ---------------------------------------------------------------------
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
    insert into public.historico_fases (terreno, fase_anterior, fase_nova, alterado_por)
    values (new.id, old.fase, new.fase, auth.uid());
  end if;
  return new;
end $$;

-- sem lista de colunas: a fase também muda pelo trigger de desqualificação
create trigger terrenos_historico after insert or update on public.terrenos
  for each row execute function public.registrar_historico_fase();

-- ---------------------------------------------------------------------
-- prospeccao_cadastro_manual.js → origem_cadastro padrão 'automatico'
-- ---------------------------------------------------------------------
alter table public.terrenos_prospeccao alter column origem_cadastro set default 'automatico';

-- ---------------------------------------------------------------------
-- bloquear_usuario_inativo.js → feito pelas políticas RLS (is_ativo) e pela
-- tela de login, que encerra a sessão de quem está com ativo = false.
-- ---------------------------------------------------------------------

-- ---------------------------------------------------------------------
-- prospeccao_ativa_qualificar.js → card da Prospecção Ativa que chega em
-- "Qualificado" cria (ou atualiza, sem duplicar) o terreno no Pipeline.
-- ---------------------------------------------------------------------
create or replace function public.promover_prospeccao_ativa() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_fase constant text := 'Qualificação';   -- "Qualificado" não existe no Pipeline
  t_id text;
  v_parceiro_nome text := coalesce(nullif(new.parceiro_2_nome, ''), nullif(new.parceiro_1_nome, ''),
                                 nullif(new.nome_completo, ''), 'Prospecção Ativa');
  v_parceiro_cel text := coalesce(nullif(new.parceiro_2_celular, ''), nullif(new.parceiro_1_celular, ''),
                                nullif(new.telefone, ''), '');
  v_municipio text := coalesce(nullif(new.municipio, ''), 'Londrina');
  v_titulo text := coalesce(nullif(new.titulo, ''), 'Terreno Qualificado - Prospecção Ativa');
  v_area numeric := coalesce(nullif(new.area_total_m2, 0), nullif(new.area_m2, 0));
  v_doc text := coalesce(nullif(new.documentacao_completa, ''), 'Sim');
  v_qualif text := coalesce(nullif(new.terreno_qualificado, ''), 'Sim');
  v_num_uh numeric := nullif(substring(coalesce(new.quantidade_unidades, '') from '\d+'), '')::numeric;
  v_endereco text := coalesce(new.endereco, '');
  v_descricao text;
  v_obs text;
begin
  if public.e_importacao() or new.fase is distinct from 'Qualificado' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.fase = 'Qualificado'
     and new.promovido_pipeline_id is not distinct from old.promovido_pipeline_id then
    return new;   -- já estava qualificado: evita reprocessar a cada edição
  end if;

  -- reaproveita o terreno já vinculado ou um com o mesmo título vindo da Prospecção Ativa
  if coalesce(new.promovido_pipeline_id, '') <> '' then
    select id into t_id from public.terrenos where id = new.promovido_pipeline_id;
  end if;
  if t_id is null then
    select id into t_id from public.terrenos
    where origem_lead = 'Prospecção Ativa' and titulo = v_titulo
    order by created limit 1;
  end if;

  if t_id is not null then
    update public.terrenos set
      fase = v_fase,
      qualificacao_resultado = 'Pré-Qualificado',
      terreno_qualificado = v_qualif,
      reciclado = false,
      descartado_definitivo = false,
      entorno = coalesce(nullif(new.entorno_terreno, ''), entorno),
      documentacao_completa = v_doc,
      viabilidade_previa = coalesce(nullif(new.viabilidade, ''), viabilidade_previa),
      num_uh = coalesce(nullif(v_num_uh, 0), num_uh),
      observacao = case
        when coalesce(new.observacoes_terreno, '') <> '' or coalesce(new.documentacao_observacoes, '') <> ''
        then concat_ws(E'\n', nullif(observacao, ''), nullif(new.observacoes_terreno, ''),
                       case when coalesce(new.documentacao_observacoes, '') <> ''
                            then 'Doc: ' || new.documentacao_observacoes end)
        else observacao end,
      passou_reciclagem = passou_reciclagem or new.passou_reciclagem,
      ciclo_reciclagem = case when new.passou_reciclagem
        then greatest(coalesce(new.ciclo_reciclagem, 0), coalesce(ciclo_reciclagem, 0), 1)
        else ciclo_reciclagem end,
      historico_reciclagem = case when new.passou_reciclagem
        then coalesce(new.historico_reciclagem, historico_reciclagem) else historico_reciclagem end,
      recuperado_em = case when new.passou_reciclagem
        then coalesce(new.recuperado_em, recuperado_em) else recuperado_em end,
      recuperado_motivo = case when new.passou_reciclagem
        then coalesce(nullif(new.recuperado_motivo, ''), recuperado_motivo) else recuperado_motivo end
    where id = t_id;
  else
    if v_endereco = '' then
      v_endereco := v_municipio || ' - PR';
    elsif position(lower(v_municipio) in lower(v_endereco)) = 0 then
      v_endereco := v_endereco || ', ' || v_municipio || ' - PR';
    end if;
    v_descricao := 'Terreno qualificado vindo da Prospecção Ativa.'
      || case when coalesce(new.link_anuncio, '') <> '' then ' Link: ' || new.link_anuncio else '' end
      || case when coalesce(new.bairro, '') <> '' then ' Bairro: ' || new.bairro else '' end;
    v_obs := concat_ws(E'\n',
      'Origem: Prospecção Ativa. Promovido para a coluna Qualificado no Pipeline.',
      case when coalesce(new.observacoes_terreno, '') <> '' then 'Obs: ' || new.observacoes_terreno end,
      case when coalesce(new.documentacao_observacoes, '') <> '' then 'Documentação: ' || new.documentacao_observacoes end,
      case when coalesce(new.quantidade_unidades, '') <> '' then 'Qtd unidades: ' || new.quantidade_unidades end);

    insert into public.terrenos (
      titulo, fase, prioridade, origem_lead, corretor_nome, corretor_empresa, corretor_email,
      telefone, cidade, estado, area_parana, endereco, area_m2, preco, terreno_qualificado,
      qualificacao_resultado, entorno, documentacao_completa, viabilidade_previa, num_uh,
      descricao, observacao, passou_reciclagem, ciclo_reciclagem, historico_reciclagem,
      recuperado_em, recuperado_motivo)
    values (
      v_titulo, v_fase, 'Alta', 'Prospecção Ativa', v_parceiro_nome, coalesce(new.empresa, ''),
      coalesce(new.email, ''), v_parceiro_cel, v_municipio, 'PR', true, v_endereco, v_area,
      nullif(new.valor_terreno, 0), v_qualif, 'Pré-Qualificado', nullif(new.entorno_terreno, ''), v_doc,
      nullif(new.viabilidade, ''), nullif(v_num_uh, 0), v_descricao, v_obs,
      new.passou_reciclagem,
      case when new.passou_reciclagem then greatest(coalesce(new.ciclo_reciclagem, 1), 1) end,
      case when new.passou_reciclagem then new.historico_reciclagem end,
      case when new.passou_reciclagem then new.recuperado_em end,
      case when new.passou_reciclagem then new.recuperado_motivo end)
    returning id into t_id;
  end if;

  if new.promovido_pipeline_id is distinct from t_id then
    new.promovido_pipeline_id := t_id;
    new.promovido_pipeline_em := coalesce(new.promovido_pipeline_em, now());
  end if;
  return new;
end $$;

-- BEFORE: assim o vínculo (promovido_pipeline_id) é gravado na mesma operação
create trigger tpa_promover before insert or update of fase on public.terrenos_prospeccao_ativa
  for each row execute function public.promover_prospeccao_ativa();
