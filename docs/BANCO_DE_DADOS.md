# 🗄️ Cárites - Banco de Dados

> PostgreSQL no Supabase. Complementa os documentos de requisitos e arquitetura.

## Sumário

1. [Convenções](#1-convenções)
2. [Diagrama](#2-diagrama)
3. [Tabelas](#3-tabelas)
4. [Permissões e RLS](#4-permissões-e-rls)
5. [Aceitar indicação](#5-aceitar-indicação)
6. [Arquivos](#6-arquivos)
7. [Cadastro das três contas](#7-cadastro-das-três-contas)
8. [Consultas do planner](#8-consultas-do-planner)
9. [Como executar](#9-como-executar)

---

## 1. Convenções

- Nomes em português, minúsculos, sem acento.
- Toda tabela tem `id` e `criado_em`.
- Em `perfis`, o `id` é o mesmo de `auth.users`.
- Avatar, imagem de capa e cores dos quartos ficam no código, não no banco.

## 2. Diagrama

```mermaid
erDiagram
    perfis ||--o{ anotacoes_mural : escreve
    perfis ||--o{ eventos : cria
    perfis ||--o{ recordacoes : publica
    recordacoes ||--o{ recordacao_fotos : possui
    perfis ||--o{ cartinhas : "envia e recebe"
    perfis ||--o{ tarefas : tem
    perfis ||--o{ compromissos : tem
    perfis ||--o| anotacoes_pessoais : tem
    perfis ||--o{ midias : registra
    perfis ||--o{ indicacoes : "envia e recebe"
```

## 3. Tabelas

### 3.1 Perfis

Guarda somente o que pode aparecer na porta de visita.

```sql
create table perfis (
  id                uuid primary key references auth.users (id) on delete cascade,
  nome              text not null,
  slug              text not null unique,
  frase             text not null default '',
  frase_boas_vindas text not null default '',
  status            text not null default '' check (char_length(status) <= 60),
  musica            text not null default '',
  comidas           text not null default '',
  desejos           text not null default '',
  criado_em         timestamptz not null default now()
);
```

### 3.2 Sala

```sql
create table anotacoes_mural (
  id        uuid primary key default gen_random_uuid(),
  autora_id uuid not null references perfis (id),
  texto     text not null,
  criado_em timestamptz not null default now()
);

create table eventos (
  id          uuid primary key default gen_random_uuid(),
  criadora_id uuid not null references perfis (id),
  titulo      text not null,
  data        date not null,
  horario     time,
  criado_em   timestamptz not null default now()
);

create table recordacoes (
  id        uuid primary key default gen_random_uuid(),
  autora_id uuid not null references perfis (id),
  titulo    text not null,
  texto     text not null,
  data      date not null,
  criado_em timestamptz not null default now()
);

create table recordacao_fotos (
  id            uuid primary key default gen_random_uuid(),
  recordacao_id uuid not null references recordacoes (id) on delete cascade,
  caminho       text not null,
  criado_em     timestamptz not null default now()
);
```

### 3.3 Cartinhas

```sql
create table cartinhas (
  id              uuid primary key default gen_random_uuid(),
  remetente_id    uuid not null references perfis (id),
  destinataria_id uuid not null references perfis (id),
  texto           text not null,
  aberta_em       timestamptz,
  favorita        boolean not null default false,
  criado_em       timestamptz not null default now(),
  check (remetente_id <> destinataria_id)
);
```

### 3.4 Quarto

```sql
create table tarefas (
  id        uuid primary key default gen_random_uuid(),
  dona_id   uuid not null references perfis (id),
  titulo    text not null,
  prazo     date,
  concluida boolean not null default false,
  criado_em timestamptz not null default now()
);

create table compromissos (
  id        uuid primary key default gen_random_uuid(),
  dona_id   uuid not null references perfis (id),
  titulo    text not null,
  dia       date not null,
  horario   time,
  criado_em timestamptz not null default now()
);

create table anotacoes_pessoais (
  id           uuid primary key default gen_random_uuid(),
  dona_id      uuid not null unique references perfis (id),
  bloco_notas  text not null default '',
  nao_esquecer text not null default '',
  criado_em    timestamptz not null default now()
);

create table midias (
  id           uuid primary key default gen_random_uuid(),
  dona_id      uuid not null references perfis (id),
  titulo       text not null,
  categoria    text not null check (categoria in ('livro', 'filme', 'série', 'música')),
  status       text not null check (status in ('quero ver', 'em andamento', 'concluído', 'abandonado')),
  autor        text,
  capa         text,
  nota         smallint check (nota between 1 and 5),
  comentario   text,
  concluida_em date,
  favorita     boolean not null default false,
  indicada_por uuid references perfis (id),
  criado_em    timestamptz not null default now()
);
```

### 3.5 Indicações

```sql
create table indicacoes (
  id              uuid primary key default gen_random_uuid(),
  remetente_id    uuid not null references perfis (id),
  destinataria_id uuid not null references perfis (id),
  titulo          text not null,
  categoria       text not null check (categoria in ('livro', 'filme')),
  situacao        text not null default 'pendente'
                  check (situacao in ('pendente', 'adicionada', 'ignorada')),
  criado_em       timestamptz not null default now(),
  check (remetente_id <> destinataria_id)
);
```

## 4. Permissões e RLS

| Tabela | Ver | Criar | Editar | Excluir |
|---|---|---|---|---|
| `perfis` | as três | manual | dona | não |
| `anotacoes_mural` | as três | as três | as três (só o texto) | as três |
| `eventos` | as três | as três | as três | as três |
| `recordacoes` e fotos | as três | as três | autora | autora |
| `cartinhas` | remetente e destinatária | remetente | destinatária | não |
| `tarefas`, `compromissos`, `anotacoes_pessoais`, `midias` | dona | dona | dona | dona |
| `indicacoes` | remetente e destinatária | remetente | destinatária | não |

### 4.1 Quem é participante

```sql
create or replace function eh_participante()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.perfis
    where id = auth.uid()
  );
$$;

revoke all on function eh_participante() from public;
grant execute on function eh_participante() to authenticated;
```

### 4.2 Ativar RLS e definir colunas permitidas

```sql
alter table perfis             enable row level security;
alter table anotacoes_mural    enable row level security;
alter table eventos            enable row level security;
alter table recordacoes        enable row level security;
alter table recordacao_fotos   enable row level security;
alter table cartinhas          enable row level security;
alter table tarefas            enable row level security;
alter table compromissos       enable row level security;
alter table anotacoes_pessoais enable row level security;
alter table midias             enable row level security;
alter table indicacoes         enable row level security;

revoke all on perfis, anotacoes_mural, eventos, recordacoes, recordacao_fotos,
  cartinhas, tarefas, compromissos, anotacoes_pessoais, midias, indicacoes
  from anon, authenticated;

grant select on perfis, anotacoes_mural, eventos, recordacoes, recordacao_fotos,
  cartinhas, tarefas, compromissos, anotacoes_pessoais, midias, indicacoes
  to authenticated;

grant update (nome, frase, frase_boas_vindas, status, musica, comidas, desejos)
  on perfis to authenticated;

grant insert (autora_id, texto), update (texto), delete
  on anotacoes_mural to authenticated;

grant insert (criadora_id, titulo, data, horario), update (titulo, data, horario), delete
  on eventos to authenticated;

grant insert (autora_id, titulo, texto, data), update (titulo, texto, data), delete
  on recordacoes to authenticated;

grant insert (recordacao_id, caminho), delete
  on recordacao_fotos to authenticated;

grant insert (remetente_id, destinataria_id, texto), update (aberta_em, favorita)
  on cartinhas to authenticated;

grant insert (dona_id, titulo, prazo, concluida), update (titulo, prazo, concluida), delete
  on tarefas to authenticated;

grant insert (dona_id, titulo, dia, horario), update (titulo, dia, horario), delete
  on compromissos to authenticated;

grant insert (dona_id, bloco_notas, nao_esquecer), update (bloco_notas, nao_esquecer), delete
  on anotacoes_pessoais to authenticated;

grant insert (dona_id, titulo, categoria, status, autor, capa, nota, comentario, concluida_em, favorita),
      update (titulo, categoria, status, autor, capa, nota, comentario, concluida_em, favorita),
      delete
  on midias to authenticated;

grant insert (remetente_id, destinataria_id, titulo, categoria), update (situacao)
  on indicacoes to authenticated;
```

### 4.3 Políticas

```sql
-- Perfis
create policy "ver perfis" on perfis for select to authenticated
  using (eh_participante());
create policy "editar o proprio perfil" on perfis for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Mural
create policy "ver mural" on anotacoes_mural for select to authenticated
  using (eh_participante());
create policy "criar no mural" on anotacoes_mural for insert to authenticated
  with check (eh_participante() and autora_id = auth.uid());
create policy "editar mural" on anotacoes_mural for update to authenticated
  using (eh_participante()) with check (eh_participante());
create policy "excluir do mural" on anotacoes_mural for delete to authenticated
  using (eh_participante());

-- Calendário
create policy "ver eventos" on eventos for select to authenticated
  using (eh_participante());
create policy "criar eventos" on eventos for insert to authenticated
  with check (eh_participante() and criadora_id = auth.uid());
create policy "editar eventos" on eventos for update to authenticated
  using (eh_participante()) with check (eh_participante());
create policy "excluir eventos" on eventos for delete to authenticated
  using (eh_participante());

-- Recordações
create policy "ver recordacoes" on recordacoes for select to authenticated
  using (eh_participante());
create policy "criar recordacoes" on recordacoes for insert to authenticated
  with check (eh_participante() and autora_id = auth.uid());
create policy "editar recordacoes" on recordacoes for update to authenticated
  using (autora_id = auth.uid()) with check (autora_id = auth.uid());
create policy "excluir recordacoes" on recordacoes for delete to authenticated
  using (autora_id = auth.uid());

create policy "ver fotos" on recordacao_fotos for select to authenticated
  using (eh_participante());
create policy "adicionar fotos" on recordacao_fotos for insert to authenticated
  with check (exists (select 1 from recordacoes r
                      where r.id = recordacao_id and r.autora_id = auth.uid()));
create policy "excluir fotos" on recordacao_fotos for delete to authenticated
  using (exists (select 1 from recordacoes r
                 where r.id = recordacao_id and r.autora_id = auth.uid()));

-- Cartinhas
create policy "ver cartinhas" on cartinhas for select to authenticated
  using (auth.uid() in (remetente_id, destinataria_id));
create policy "enviar cartinha" on cartinhas for insert to authenticated
  with check (eh_participante() and remetente_id = auth.uid());
create policy "abrir e favoritar" on cartinhas for update to authenticated
  using (destinataria_id = auth.uid()) with check (destinataria_id = auth.uid());

-- Quarto
create policy "somente a dona" on tarefas for all to authenticated
  using (dona_id = auth.uid()) with check (dona_id = auth.uid());
create policy "somente a dona" on compromissos for all to authenticated
  using (dona_id = auth.uid()) with check (dona_id = auth.uid());
create policy "somente a dona" on anotacoes_pessoais for all to authenticated
  using (dona_id = auth.uid()) with check (dona_id = auth.uid());
create policy "somente a dona" on midias for all to authenticated
  using (dona_id = auth.uid()) with check (dona_id = auth.uid());

-- Indicações
create policy "ver indicacoes" on indicacoes for select to authenticated
  using (auth.uid() in (remetente_id, destinataria_id));
create policy "indicar" on indicacoes for insert to authenticated
  with check (eh_participante() and remetente_id = auth.uid());
create policy "ignorar indicacao" on indicacoes for update to authenticated
  using (destinataria_id = auth.uid() and situacao = 'pendente')
  with check (destinataria_id = auth.uid() and situacao = 'ignorada');
```

> [!WARNING]
> A troca de senha sem verificação, descrita na arquitetura, permite que alguém entre na conta de outra pessoa. Nesse caso, o RLS tratará essa pessoa como a dona.

## 5. Aceitar indicação

Cria a mídia no diário e registra quem indicou.

```sql
create function aceitar_indicacao(p_id uuid) returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v indicacoes;
  v_midia uuid;
begin
  update indicacoes set situacao = 'adicionada'
   where id = p_id and destinataria_id = auth.uid() and situacao = 'pendente'
   returning * into v;

  if not found then
    raise exception 'Indicação não encontrada';
  end if;

  insert into midias (dona_id, titulo, categoria, status, indicada_por)
  values (v.destinataria_id, v.titulo, v.categoria, 'quero ver', v.remetente_id)
  returning id into v_midia;

  return v_midia;
end;
$$;

revoke execute on function aceitar_indicacao(uuid) from public, anon;
grant execute on function aceitar_indicacao(uuid) to authenticated;
```

No front-end:

```ts
await supabase.rpc("aceitar_indicacao", { p_id: indicacao.id });
```

## 6. Arquivos

Dois buckets privados. Cada arquivo fica em uma pasta com o `id` de quem enviou: `<id da usuária>/foto.jpg`.

```sql
insert into storage.buckets (id, name, public)
values ('recordacoes', 'recordacoes', false), ('capas', 'capas', false);

create policy "ver fotos das recordacoes" on storage.objects for select to authenticated
  using (bucket_id = 'recordacoes' and public.eh_participante());

create policy "ver as proprias capas" on storage.objects for select to authenticated
  using (bucket_id = 'capas' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "enviar na propria pasta" on storage.objects for insert to authenticated
  with check (bucket_id in ('recordacoes', 'capas')
              and (storage.foldername(name))[1] = auth.uid()::text
              and public.eh_participante());

create policy "excluir da propria pasta" on storage.objects for delete to authenticated
  using (bucket_id in ('recordacoes', 'capas')
         and (storage.foldername(name))[1] = auth.uid()::text);
```

> [!NOTE]
> Excluir uma recordação apaga os registros das fotos, mas não os arquivos. O site deve removê-los do Storage antes.

## 7. Cadastro das três contas

1. No painel do Supabase, crie os três usuários em **Authentication**.
2. Desative novos cadastros.
3. Troque os e-mails e nomes abaixo e execute:

```sql
insert into perfis (id, nome, slug)
select u.id, d.nome, d.slug
from auth.users u
join (values
  ('voce@exemplo.com',   'Você',    'voce'),
  ('amiga1@exemplo.com', 'Amiga 1', 'amiga1'),
  ('amiga2@exemplo.com', 'Amiga 2', 'amiga2')
) as d (email, nome, slug) on u.email = d.email;

insert into anotacoes_pessoais (dona_id)
select id from perfis;
```

## 8. Consultas do planner

O planner reúne três tabelas para a semana exibida:

```ts
const [compromissos, tarefas, eventos] = await Promise.all([
  supabase.from("compromissos").select("*").gte("dia", inicio).lte("dia", fim),
  supabase.from("tarefas").select("*").gte("prazo", inicio).lte("prazo", fim),
  supabase.from("eventos").select("*").gte("data", inicio).lte("data", fim),
]);
```

## 9. Como executar

No **SQL Editor** do Supabase, execute os blocos SQL nesta ordem:

- [ ] Tabelas (seção 3)
- [ ] Função, RLS, permissões e políticas (seção 4)
- [ ] Aceitar indicação (seção 5)
- [ ] Buckets e políticas de arquivos (seção 6)
- [ ] Contas e perfis (seção 7)
