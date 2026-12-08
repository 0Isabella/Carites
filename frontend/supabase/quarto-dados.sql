-- Dados do quarto de cada moradora. Rode uma vez no SQL Editor do Supabase.
-- quarto_publico: o que aparece na porta de visita (frase, status, música, comidas, desejos).
-- quarto_privado: só a dona enxerga (to-do, planner, notas, diário, pedidos, layout).
create table if not exists public.quarto_publico (
  usuario_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);
create table if not exists public.quarto_privado (
  usuario_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);

alter table public.quarto_publico enable row level security;
alter table public.quarto_privado enable row level security;

drop policy if exists "ver porta de todas" on public.quarto_publico;
create policy "ver porta de todas" on public.quarto_publico
  for select to authenticated using (true);
drop policy if exists "criar minha porta" on public.quarto_publico;
create policy "criar minha porta" on public.quarto_publico
  for insert to authenticated with check (usuario_id = auth.uid());
drop policy if exists "editar minha porta" on public.quarto_publico;
create policy "editar minha porta" on public.quarto_publico
  for update to authenticated using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

drop policy if exists "ver meu quarto" on public.quarto_privado;
create policy "ver meu quarto" on public.quarto_privado
  for select to authenticated using (usuario_id = auth.uid());
drop policy if exists "criar meu quarto" on public.quarto_privado;
create policy "criar meu quarto" on public.quarto_privado
  for insert to authenticated with check (usuario_id = auth.uid());
drop policy if exists "editar meu quarto" on public.quarto_privado;
create policy "editar meu quarto" on public.quarto_privado
  for update to authenticated using (usuario_id = auth.uid()) with check (usuario_id = auth.uid());

grant usage on schema public to authenticated;
grant select, insert, update on public.quarto_publico to authenticated;
grant select, insert, update on public.quarto_privado to authenticated;
grant select on public.perfis to authenticated;
