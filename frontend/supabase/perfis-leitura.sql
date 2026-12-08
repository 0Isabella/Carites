-- Deixa qualquer conta logada ler a lista de perfis (id e nome), para escolher a destinatária da cartinha.
-- Só rode se a tabela perfis hoje só mostra a linha da própria pessoa.
drop policy if exists "perfis visiveis para a casa" on public.perfis;
create policy "perfis visiveis para a casa" on public.perfis
  for select to authenticated
  using (true);
