-- Corrige "permission denied for table cartinhas_casa (42501)".
-- Rode no SQL Editor se você já criou a tabela com a versão anterior do script.
grant usage on schema public to authenticated;
grant select, insert, delete on public.cartinhas_casa to authenticated;
grant update (lida, favorita) on public.cartinhas_casa to authenticated;
-- a leitura de perfis também precisa de permissão:
grant select on public.perfis to authenticated;
