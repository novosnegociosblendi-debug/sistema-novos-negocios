-- =====================================================================
-- Blendi · Gestão de Terrenos — esquema inicial no Supabase
-- Origem: coleções PocketBase (src/lib/pocketbase/schema.json, 15/12/2026)
--
-- Convenções da migração:
--  * IDs das tabelas de negócio continuam TEXT (15 caracteres, como no
--    PocketBase) para os dados exportados do Skip entrarem sem remapear.
--  * Usuários passam a ser auth.users (uuid). A tabela public.usuarios guarda
--    o perfil e o id antigo do PocketBase (pb_id) para a importação.
--  * select simples → text · select múltiplo → text[] · file → nome(s) do
--    arquivo no bucket "anexos" (caminho: <tabela>/<id>/<arquivo>).
--  * created / updated mantêm os nomes do PocketBase para reduzir mudanças
--    no frontend.
-- =====================================================================

-- ---------- utilitários ----------------------------------------------
create or replace function public.gerar_id() returns text
language sql volatile as $$
  select string_agg(substr('abcdefghijklmnopqrstuvwxyz0123456789',
         (floor(random() * 36) + 1)::int, 1), '')
  from generate_series(1, 15)
$$;

create or replace function public.tocar_updated() returns trigger
language plpgsql as $$
begin
  new.updated := now();
  return new;
end $$;

-- ---------- usuários -------------------------------------------------
create table public.usuarios (
  id        uuid primary key references auth.users (id) on delete cascade,
  pb_id     text unique,
  email     text,
  name      text,
  avatar    text,
  role      text not null default 'usuario' check (role in ('admin', 'usuario')),
  ativo     boolean not null default true,
  created   timestamptz not null default now(),
  updated   timestamptz not null default now()
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.usuarios
    where id = auth.uid() and role = 'admin' and ativo
  )
$$;

create or replace function public.is_ativo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.usuarios where id = auth.uid() and ativo)
$$;

-- Cria o perfil automaticamente quando um usuário é criado no Auth
create or replace function public.criar_perfil_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.usuarios (id, email, name, role, pb_id)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    'usuario',  -- papel nunca vem do metadata (o usuário controla); admin define depois
    new.raw_user_meta_data ->> 'pb_id'
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.criar_perfil_usuario();

-- Usuário comum não pode se promover a admin nem se reativar
create or replace function public.proteger_campos_usuario() returns trigger
language plpgsql set search_path = public as $$
begin
  -- só vale para chamadas do app (anon/authenticated); service role e SQL do painel passam
  if current_user in ('anon', 'authenticated') and not public.is_admin() then
    new.role  := old.role;
    new.ativo := old.ativo;
  end if;
  return new;
end $$;

create trigger usuarios_protecao before update on public.usuarios
  for each row execute function public.proteger_campos_usuario();
create trigger usuarios_updated before update on public.usuarios
  for each row execute function public.tocar_updated();

-- ---------- terrenos (pipeline) -------------------------------------
create table public.terrenos (
  id text primary key default public.gerar_id(),
  titulo text not null,
  corretor_nome text not null,
  corretor_empresa text,
  corretor_email text,
  telefone text,
  area_parana boolean not null default false,
  cidade text,
  estado text,
  endereco text not null,
  area_m2 numeric,
  preco numeric,
  descricao text,
  fase text not null,
  prioridade text,
  origem_lead text,
  primeira_vez text,
  cidade_estrategica text,
  zoneamento text,
  max_pavimentos text,
  condicao_comercial text,
  area_liquida_minima text,
  area_liquida_obs text,
  topografia text,
  entorno text,
  infra_nao_incidente text,
  valor_medio_regiao numeric,
  documentacao_completa text,
  qualificacao_resultado text,
  observacao text,
  descartado_em timestamptz,
  viabilidade_previa text,
  num_uh numeric,
  valor_venda_medio_blendi numeric,
  custo_obra_m2 numeric,
  margem_liquida_percentual numeric,
  data_solicitacao_viabilidade_concessionarias timestamptz,
  pasta_servidor_onedrive text,
  terreno_qualificado text,
  motivo_descarte_qualificacao text,
  data_envio_estudo timestamptz,
  data_entrega_estudo timestamptz,
  tipologia text,
  link_trello text,
  data_envio_proposta timestamptz,
  valor_proposta numeric,
  valor_m2_terreno numeric,
  formato_pagamento text[] not null default '{}',
  ticket_medio_proprietario numeric,
  ticket_medio_blendi numeric,
  vgv_empreendimento_blendi numeric,
  proposta_aceita text,
  motivo_descarte_proposta text,
  data_envio_proprietario timestamptz,
  data_assinatura_contrato timestamptz,
  formato_garantia_caixa text[] not null default '{}',
  percentual_vgv numeric,
  valor_proposta_contrato numeric,
  resumo_negocio_fechado text,
  percentual_permuta numeric,
  formato_garantia text,
  valor_final_terreno numeric,
  valor_final_m2 numeric,
  valor_final_proposta_negocio numeric,
  data_descarte timestamptz,
  fase_origem_descarte text,
  motivo_descarte text,
  motivo_descarte_estudo text,
  motivo_descarte_contrato text,
  estudo_aprovado text,
  contrato_assinado text,
  reciclado boolean not null default false,
  reciclado_em timestamptz,
  descartado_definitivo boolean not null default false,
  descartado_definitivo_em timestamptz,
  passou_reciclagem boolean not null default false,
  ciclo_reciclagem numeric,
  historico_reciclagem jsonb,
  recuperado_em timestamptz,
  recuperado_motivo text,
  condicao_negociacao text[] not null default '{}',
  ano_fechamento numeric,
  data_cadastro timestamptz,
  data_cadastro_original timestamptz,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index idx_terrenos_fase on public.terrenos (fase);
create index idx_terrenos_corretor on public.terrenos (corretor_nome);
create index idx_terrenos_created on public.terrenos (created desc);
create trigger terrenos_updated before update on public.terrenos
  for each row execute function public.tocar_updated();

create table public.comentarios (
  id text primary key default public.gerar_id(),
  terreno text not null references public.terrenos (id) on delete cascade,
  "user" uuid not null default auth.uid() references public.usuarios (id),
  conteudo text not null,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index idx_comentarios_terreno_created on public.comentarios (terreno, created desc);
create trigger comentarios_updated before update on public.comentarios
  for each row execute function public.tocar_updated();

create table public.documentos (
  id text primary key default public.gerar_id(),
  terreno text not null references public.terrenos (id) on delete cascade,
  arquivo text[] not null default '{}',
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index idx_documentos_terreno on public.documentos (terreno);
create trigger documentos_updated before update on public.documentos
  for each row execute function public.tocar_updated();

create table public.historico_fases (
  id text primary key default public.gerar_id(),
  terreno text not null references public.terrenos (id) on delete cascade,
  fase_anterior text,
  fase_nova text not null,
  alterado_por uuid references public.usuarios (id) on delete set null,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index idx_historico_terreno_created on public.historico_fases (terreno, created desc);

-- ---------- mapa ----------------------------------------------------
create table public.terrenos_geo (
  id text primary key default public.gerar_id(),
  nome text not null,
  descricao text,
  tipo text not null check (tipo in ('kmz', 'manual', 'pipeline')),
  area_m2 numeric,
  perimetro_m numeric,
  cor text,
  centro_lat numeric,
  centro_lng numeric,
  geojson jsonb not null,
  terreno_id text,
  arquivo_origem text,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index idx_terrenos_geo_tipo on public.terrenos_geo (tipo);
create index idx_terrenos_geo_terreno_id on public.terrenos_geo (terreno_id);
create trigger terrenos_geo_updated before update on public.terrenos_geo
  for each row execute function public.tocar_updated();

-- ---------- prospecção web ------------------------------------------
create table public.terrenos_prospeccao (
  id text primary key default public.gerar_id(),
  titulo text not null,
  preco numeric,
  area_m2 numeric,
  cidade text not null,
  estado text,
  link_anuncio text,
  fonte text not null,
  data_captura timestamptz,
  status text,
  promovido_terreno_id text,
  promovido_em timestamptz,
  motivo_descarte text,
  descartado_em timestamptz,
  reciclado boolean not null default false,
  reciclado_em timestamptz,
  descartado_definitivo boolean not null default false,
  descartado_definitivo_em timestamptz,
  passou_reciclagem boolean not null default false,
  ciclo_reciclagem numeric,
  historico_reciclagem jsonb,
  recuperado_em timestamptz,
  recuperado_motivo text,
  link_suspeito boolean not null default false,
  link_motivo_suspeito text,
  origem_cadastro text,
  observacoes text,
  bairro text,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index idx_prospeccao_cidade on public.terrenos_prospeccao (cidade);
create index idx_prospeccao_area on public.terrenos_prospeccao (area_m2);
create index idx_prospeccao_status on public.terrenos_prospeccao (status);
create index idx_prospeccao_link on public.terrenos_prospeccao (link_anuncio);
create trigger terrenos_prospeccao_updated before update on public.terrenos_prospeccao
  for each row execute function public.tocar_updated();

-- ---------- prospecção ativa ----------------------------------------
create table public.terrenos_prospeccao_ativa (
  id text primary key default public.gerar_id(),
  titulo text not null,
  fase text not null,
  nome_completo text,
  empresa text,
  email text,
  telefone text,
  municipio text,
  area_m2 numeric,
  valor_terreno numeric,
  valor_m2 numeric,
  link_anuncio text,
  origem text,
  promovido_pipeline_id text,
  promovido_pipeline_em timestamptz,
  observacoes text,
  fase_anterior text,
  reciclado boolean not null default false,
  reciclado_em timestamptz,
  descartado_definitivo boolean not null default false,
  descartado_definitivo_em timestamptz,
  motivo_descarte text,
  descartado_em timestamptz,
  passou_reciclagem boolean not null default false,
  ciclo_reciclagem numeric,
  historico_reciclagem jsonb,
  recuperado_em timestamptz,
  recuperado_motivo text,
  endereco text,
  bairro text,
  area_total_m2 numeric,
  data_mapeamento timestamptz,
  arquivo_kmz text,
  parceiro_1_nome text,
  parceiro_1_celular text,
  parceiro_1_data_envio timestamptz,
  parceiro_1_data_limite_retorno timestamptz,
  parceiro_1_retornou text,
  parceiro_1_data_retorno timestamptz,
  parceiro_2_nome text,
  parceiro_2_celular text,
  parceiro_2_data_envio timestamptz,
  parceiro_2_data_limite_retorno timestamptz,
  parceiro_2_retornou text,
  parceiro_2_data_retorno timestamptz,
  quantidade_unidades text,
  entorno_terreno text,
  documentacao_completa text,
  documentacao_observacoes text,
  viabilidade text,
  anexos text[] not null default '{}',
  terreno_qualificado text,
  observacoes_terreno text,
  motivo_descarte_detalhe text,
  anexos_metadata jsonb,
  parceiro_que_retornou text,
  etiquetas text[] not null default '{}',
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index idx_tpa_fase on public.terrenos_prospeccao_ativa (fase);
create index idx_tpa_municipio on public.terrenos_prospeccao_ativa (municipio);
create index idx_tpa_created on public.terrenos_prospeccao_ativa (created desc);
create trigger tpa_updated before update on public.terrenos_prospeccao_ativa
  for each row execute function public.tocar_updated();

-- ---------- CRM -----------------------------------------------------
create table public.crm_agendas (
  id text primary key default public.gerar_id(),
  titulo text not null,
  parceiro_nome text not null,
  parceiro_empresa text,
  parceiro_email text,
  parceiro_telefone text,
  parceiro_chave text,
  data_inicio timestamptz not null,
  data_fim timestamptz,
  status text not null check (status in ('agendada', 'realizada', 'cancelada')),
  assunto text,
  local_ou_link text,
  observacoes text,
  origem text,
  outlook_event_id text,
  dono_agenda text,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index idx_crm_agendas_data on public.crm_agendas (data_inicio desc);
create index idx_crm_agendas_status on public.crm_agendas (status);
create index idx_crm_agendas_chave on public.crm_agendas (parceiro_chave);
create index idx_crm_agendas_dono on public.crm_agendas (dono_agenda);
create trigger crm_agendas_updated before update on public.crm_agendas
  for each row execute function public.tocar_updated();

-- Tokens OAuth do Outlook: só as funções do servidor (service role) acessam
create table public.crm_integracoes_oauth (
  id text primary key default public.gerar_id(),
  provedor text not null,
  user_email text,
  account_name text,
  access_token text not null,
  refresh_token text,
  token_type text,
  scope text,
  expires_at numeric,
  ultima_sincronizacao timestamptz,
  dono_agenda text,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create unique index idx_crm_integracoes_prov_dono on public.crm_integracoes_oauth (provedor, dono_agenda);
create trigger crm_integracoes_updated before update on public.crm_integracoes_oauth
  for each row execute function public.tocar_updated();

create table public.parceiros (
  id text primary key default public.gerar_id(),
  nome text not null,
  empresa text,
  municipio text,
  email text,
  telefone text,
  nivel text,
  status_do_contato text,
  teve_resposta text,
  data_ultimo_contato timestamptz,
  anotacao_ultimo_contato text,
  quantidade_terrenos numeric,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index idx_parceiros_telefone on public.parceiros (telefone);
create index idx_parceiros_email on public.parceiros (email);
create index idx_parceiros_status on public.parceiros (status_do_contato);
create index idx_parceiros_data_contato on public.parceiros (data_ultimo_contato);
create trigger parceiros_updated before update on public.parceiros
  for each row execute function public.tocar_updated();

create table public.crm_configuracoes_alerta (
  id text primary key default public.gerar_id(),
  chave text not null unique,
  destinatarios jsonb,
  ultimo_envio_data text,
  ultimo_envio_status text,
  ultimo_envio_total numeric,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create trigger crm_config_updated before update on public.crm_configuracoes_alerta
  for each row execute function public.tocar_updated();

create table public.motivos_descarte (
  id text primary key default public.gerar_id(),
  nome text not null unique,
  ordem numeric,
  criado_por text,
  created timestamptz not null default now(),
  updated timestamptz not null default now()
);
create index idx_motivos_descarte_ordem on public.motivos_descarte (ordem);
create trigger motivos_descarte_updated before update on public.motivos_descarte
  for each row execute function public.tocar_updated();

-- =====================================================================
-- Segurança (RLS) — equivalente às regras do PocketBase
-- Regra geral: usuário logado E ativo lê e escreve; exclusões sensíveis só admin.
-- =====================================================================
alter table public.usuarios                  enable row level security;
alter table public.terrenos                  enable row level security;
alter table public.comentarios               enable row level security;
alter table public.documentos                enable row level security;
alter table public.historico_fases           enable row level security;
alter table public.terrenos_geo              enable row level security;
alter table public.terrenos_prospeccao       enable row level security;
alter table public.terrenos_prospeccao_ativa enable row level security;
alter table public.crm_agendas               enable row level security;
alter table public.crm_integracoes_oauth     enable row level security;  -- sem políticas: só service role
alter table public.parceiros                 enable row level security;
alter table public.crm_configuracoes_alerta  enable row level security;
alter table public.motivos_descarte          enable row level security;

-- usuarios
create policy usuarios_select on public.usuarios for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy usuarios_update on public.usuarios for update to authenticated
  using (id = auth.uid() or public.is_admin());
create policy usuarios_delete on public.usuarios for delete to authenticated
  using (public.is_admin() and id <> auth.uid());
-- criação de usuários: Netlify Function admin-usuarios (service role)

-- terrenos: formulário público (/publico) pode CRIAR; resto exige login
create policy terrenos_select on public.terrenos for select to authenticated using (public.is_ativo());
create policy terrenos_insert_publico on public.terrenos for insert to anon, authenticated with check (true);
create policy terrenos_update on public.terrenos for update to authenticated using (public.is_ativo());
create policy terrenos_delete on public.terrenos for delete to authenticated using (public.is_admin());

-- documentos: formulário público pode anexar
create policy documentos_select on public.documentos for select to authenticated using (public.is_ativo());
create policy documentos_insert_publico on public.documentos for insert to anon, authenticated with check (true);
create policy documentos_update on public.documentos for update to authenticated using (public.is_ativo());
create policy documentos_delete on public.documentos for delete to authenticated using (public.is_admin());

-- comentarios: autor edita/exclui o próprio
create policy comentarios_select on public.comentarios for select to authenticated using (public.is_ativo());
create policy comentarios_insert on public.comentarios for insert to authenticated
  with check (public.is_ativo() and "user" = auth.uid());
create policy comentarios_update on public.comentarios for update to authenticated using ("user" = auth.uid());
create policy comentarios_delete on public.comentarios for delete to authenticated using ("user" = auth.uid());

-- historico_fases: só leitura e inserção (gravado também por trigger)
create policy historico_select on public.historico_fases for select to authenticated using (public.is_ativo());
create policy historico_insert on public.historico_fases for insert to authenticated with check (public.is_ativo());

-- motivos_descarte: leitura geral, escrita admin
create policy motivos_select on public.motivos_descarte for select to authenticated using (public.is_ativo());
create policy motivos_admin on public.motivos_descarte for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Tabelas de acesso total para usuário logado e ativo.
-- (No PocketBase, parceiros e crm_configuracoes_alerta estavam ABERTAS ao público;
--  aqui passam a exigir login.)
do $$
declare t text;
begin
  foreach t in array array['terrenos_geo', 'terrenos_prospeccao', 'terrenos_prospeccao_ativa',
                           'crm_agendas', 'parceiros', 'crm_configuracoes_alerta']
  loop
    execute format('create policy %I on public.%I for all to authenticated
                    using (public.is_ativo()) with check (public.is_ativo())', t || '_logado', t);
  end loop;
end $$;

-- =====================================================================
-- Arquivos (Storage): bucket privado "anexos"
-- Caminho: <tabela>/<id do registro>/<nome do arquivo>
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit)
values ('anexos', 'anexos', false, 20971520)
on conflict (id) do nothing;

create policy anexos_ler on storage.objects for select to authenticated
  using (bucket_id = 'anexos' and public.is_ativo());
create policy anexos_enviar on storage.objects for insert to authenticated
  with check (bucket_id = 'anexos' and public.is_ativo());
create policy anexos_enviar_publico on storage.objects for insert to anon
  with check (bucket_id = 'anexos' and (storage.foldername(name))[1] = 'documentos');
create policy anexos_alterar on storage.objects for update to authenticated
  using (bucket_id = 'anexos' and public.is_ativo());
create policy anexos_excluir on storage.objects for delete to authenticated
  using (bucket_id = 'anexos' and public.is_ativo());

-- Realtime nas tabelas que a tela acompanha ao vivo
alter publication supabase_realtime add table
  public.terrenos, public.comentarios, public.historico_fases,
  public.terrenos_prospeccao_ativa, public.crm_agendas, public.parceiros;
