-- Nomes dos colegas (autor de comentários e do histórico). A tabela usuarios
-- só mostra o próprio perfil a quem não é admin, então usamos uma função
-- restrita a usuários logados e ativos.
create or replace function public.nomes_usuarios(ids uuid[])
returns table (id uuid, name text, email text)
language sql stable security definer set search_path = public as $$
  select u.id, u.name, u.email
  from public.usuarios u
  where u.id = any(ids) and u.ativo and public.is_ativo()
$$;

-- search_path fixo (recomendação do Supabase)
alter function public.gerar_id() set search_path = public;
alter function public.tocar_updated() set search_path = public;
alter function public.e_importacao() set search_path = public;
alter function public.terreno_desqualificado() set search_path = public;

-- Funções de trigger não podem ser chamadas pela API
revoke execute on function public.criar_perfil_usuario() from public, anon, authenticated;
revoke execute on function public.promover_prospeccao_ativa() from public, anon, authenticated;
revoke execute on function public.registrar_historico_fase() from public, anon, authenticated;

-- Funções de permissão: só para usuários logados (usadas nas regras RLS)
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_ativo() from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_ativo() to authenticated;
revoke execute on function public.nomes_usuarios(uuid[]) from public, anon;
grant execute on function public.nomes_usuarios(uuid[]) to authenticated;
