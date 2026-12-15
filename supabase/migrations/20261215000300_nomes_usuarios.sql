-- Nomes dos colegas para exibir autor de comentários e do histórico
-- (a tabela usuarios só mostra o próprio perfil a quem não é admin).
create view public.usuarios_nomes as
  select id, name, email from public.usuarios where ativo;

revoke all on public.usuarios_nomes from anon;
grant select on public.usuarios_nomes to authenticated;
