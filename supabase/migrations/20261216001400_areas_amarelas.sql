-- Mapa Blendi Terrenos: todas as áreas demarcadas passam a amarelo (cor padrão).
-- Depois disso, cada área pode ganhar outra cor pelo próprio mapa.
update public.terrenos_geo set cor = '#ffff00' where cor is distinct from '#ffff00';
alter table public.terrenos_geo alter column cor set default '#ffff00';
