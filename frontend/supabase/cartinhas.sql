-- Cartinhas entre as moradoras da casa (tabela nova: cartinhas_casa). Rode uma vez no SQL Editor do Supabase.
create table if not exists public.cartinhas_casa (
  id uuid primary key default gen_random_uuid(),
  de_id uuid not null references auth.users(id) default auth.uid(),
  para_id uuid not null references auth.users(id),
  texto text not null check (char_length(texto) between 1 and 2000),
  lida boolean not null default false,
  favorita boolean not null default false,
  criado_em timestamptz not null default now(),
  check (de_id <> para_id)
);

alter table public.cartinhas_casa enable row level security;

-- só quem enviou ou recebeu enxerga a cartinha
create policy "ver minhas cartinhas" on public.cartinhas_casa
  for select to authenticated
  using (auth.uid() in (de_id, para_id));

-- só dá para enviar como você mesma
create policy "enviar cartinha" on public.cartinhas_casa
  for insert to authenticated
  with check (de_id = auth.uid());

-- quem recebe pode marcar como lida/favorita (e só isso, ver o grant abaixo)
create policy "marcar minhas recebidas" on public.cartinhas_casa
  for update to authenticated
  using (para_id = auth.uid())
  with check (para_id = auth.uid());

-- quem enviou pode apagar a própria cartinha
create policy "apagar enviadas" on public.cartinhas_casa
  for delete to authenticated
  using (de_id = auth.uid());

revoke update on public.cartinhas_casa from authenticated;
grant update (lida, favorita) on public.cartinhas_casa to authenticated;

-- Permissões da tabela (necessárias em projetos em que o Supabase não concede acesso automático).
grant usage on schema public to authenticated;
grant select, insert, delete on public.cartinhas_casa to authenticated;
