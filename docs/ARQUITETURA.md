# 🏡 Cárites - Documento de Arquitetura

> Um cantinho digital privado para três amigas.

## Sumário

1. [Visão geral](#1-visão-geral)
2. [Tecnologias](#2-tecnologias)
3. [Telas e navegação](#3-telas-e-navegação)
4. [Estrutura de pastas](#4-estrutura-de-pastas)
5. [Modelo de dados](#5-modelo-de-dados)
6. [Segurança](#6-segurança)
7. [Autenticação](#7-autenticação)
8. [Interface](#8-interface)
9. [Implantação](#9-implantação)
10. [Ordem de implementação](#10-ordem-de-implementação)

---

## 1. Visão geral

Aplicação web de página única (SPA), privada, para três usuárias. O front-end conversa diretamente com o Supabase, sem servidor próprio.

```mermaid
flowchart TD
    N["Navegador<br>React + TypeScript<br>(hospedado na Vercel)"] -->|HTTPS| S
    subgraph S[Supabase]
        A["Auth<br>login, sessão e senha"]
        P[("PostgreSQL<br>dados com RLS")]
        F["Storage<br>fotos e capas"]
    end
```

## 2. Tecnologias

| Camada | Escolha |
|---|---|
| Interface | React |
| Linguagem | TypeScript |
| Estilo | CSS tradicional |
| Backend | Supabase |
| Banco | PostgreSQL |
| Hospedagem | Vercel |

O Vite é usado apenas como ferramenta para criar, rodar e gerar a versão final do projeto React.

## 3. Telas e navegação

| Tela | Acesso | Conteúdo |
|---|---|---|
| Entrada | Público | Avatares, porta, senha, "esqueceu a chave?" |
| Trocar senha | Pública, a partir da entrada | Avatar, nova senha e confirmação |
| Sala de estar | Autenticada | Mural, calendário, recordações |
| Quarto privado | Autenticada | Correio, to-do, planner, notas, diário, indicações, sobre mim, status |
| Porta de visita | Autenticada | Perfil público, deixar cartinha, indicar |

A troca de telas é controlada por um estado no `App.tsx`:

```tsx
type Tela =
  | { nome: "sala" }
  | { nome: "quarto" }
  | { nome: "porta"; usuariaId: string };

const [tela, setTela] = useState<Tela>({ nome: "sala" });
```

Sem sessão, aparece a Entrada. O quarto sempre mostra o conteúdo de quem está logada. Nesta solução, o endereço do site não muda entre as telas e recarregar a página volta para a sala.

## 4. Estrutura de pastas

```text
carites/
├── public/              # imagens da casa, da sala e dos quartos
├── src/
│   ├── pages/           # Entrada, TrocarSenha, Sala, Quarto, Porta
│   ├── features/
│   │   ├── auth/
│   │   ├── mural/
│   │   ├── calendario/
│   │   ├── recordacoes/
│   │   ├── cartinhas/
│   │   ├── tarefas/
│   │   ├── planner/
│   │   ├── notas/
│   │   ├── diario/
│   │   ├── indicacoes/
│   │   └── perfil/
│   ├── components/      # Janela, Botao, Modal, Envelope
│   ├── lib/             # supabase.ts
│   ├── config/          # usuarias.ts (e-mail, cores e imagens)
│   ├── styles/          # global.css e um .css por tela
│   ├── types/           # banco.ts
│   └── App.tsx          # troca de telas e proteção de acesso
└── supabase/
    ├── functions/       # trocar-senha
    └── migrations/      # tabelas e políticas RLS
```

Cada pasta em `features/` reúne seus componentes, estilos e um arquivo `api.ts`. Os componentes não chamam o Supabase diretamente.

## 5. Modelo de dados

Todas as tabelas têm `id` e `criado_em`. Em `perfis`, o `id` é o mesmo de `auth.users`.

| Tabela | Campos principais | Campos opcionais |
|---|---|---|
| `perfis` | `nome`, `slug`, `frase`, `frase_boas_vindas`, `status`, `musica`, `comidas`, `desejos` | - |
| `anotacoes_mural` | `autora_id`, `texto` | - |
| `eventos` | `criadora_id`, `titulo`, `data` | `horario` |
| `recordacoes` | `autora_id`, `titulo`, `texto`, `data` | - |
| `recordacao_fotos` | `recordacao_id`, `caminho` | - |
| `cartinhas` | `remetente_id`, `destinataria_id`, `texto`, `favorita` | `aberta_em` |
| `tarefas` | `dona_id`, `titulo`, `concluida` | `prazo` |
| `compromissos` | `dona_id`, `titulo`, `dia` | `horario` |
| `anotacoes_pessoais` | `dona_id`, `bloco_notas`, `nao_esquecer` | - |
| `midias` | `dona_id`, `titulo`, `categoria`, `status`, `favorita` | `autor`, `capa`, `nota`, `comentario`, `concluida_em`, `indicada_por` |
| `indicacoes` | `remetente_id`, `destinataria_id`, `titulo`, `categoria`, `situacao` | - |

### Relacionamentos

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

### Valores permitidos

- `midias.categoria`: livro, filme, série, música
- `midias.status`: quero ver, em andamento, concluído, abandonado
- `midias.nota`: 1 a 5
- `indicacoes.categoria`: livro, filme
- `indicacoes.situacao`: pendente, adicionada, ignorada

O planner não duplica dados: ele consulta `compromissos`, `tarefas` (pelo prazo) e `eventos` (somente leitura).

## 6. Segurança

### 6.1 Políticas de acesso (RLS)

RLS ativado em todas as tabelas. Toda política exige que a pessoa esteja autenticada e tenha um registro em `perfis`.

| Tabela | Ver | Criar | Editar | Excluir |
|---|---|---|---|---|
| `perfis` | as três | manual | dona | não |
| `anotacoes_mural` | as três | as três, como autora | as três (só o texto) | as três |
| `eventos` | as três | as três | as três | as três |
| `recordacoes` e fotos | as três | as três, como autora | autora | autora |
| `cartinhas` | remetente e destinatária | remetente | destinatária (só `aberta_em` e `favorita`) | não |
| `tarefas`, `compromissos`, `anotacoes_pessoais` | dona | dona | dona | dona |
| `midias` | dona | dona | dona | dona |
| `indicacoes` | remetente e destinatária | remetente | destinatária (só `situacao`) | não |

Restrições por coluna (como preservar `autora_id` no mural) são feitas com permissões de coluna (`grant update (texto)`), pois o RLS filtra apenas linhas.

Exemplo:

```sql
alter table tarefas enable row level security;

create policy "somente a dona" on tarefas
  for all to authenticated
  using (dona_id = auth.uid())
  with check (dona_id = auth.uid());
```

### 6.2 Indicações

Aceitar uma indicação chama uma função no banco (`aceitar_indicacao`) que confere se quem chamou é a destinatária, cria a mídia com `indicada_por` e marca a indicação como adicionada. O campo `indicada_por` não pode ser preenchido pelo front-end.

### 6.3 Porta de visita

A tabela `perfis` contém apenas o que pode aparecer na porta. Conteúdo privado fica em outras tabelas, restritas à dona.

### 6.4 Arquivos

| Bucket (privado) | Ver | Enviar e excluir |
|---|---|---|
| `recordacoes` | as três | autora |
| `capas` | dona | dona |

> [!WARNING]
> Imagens da casa e dos quartos ficam em `public/` e são acessíveis a quem tiver o endereço. Fotos pessoais não devem ir para essa pasta.

## 7. Autenticação

Três contas criadas manualmente no Supabase Authentication.

Novos cadastros desativados.

Cada conta possui um e-mail vinculado, utilizado no login e na recuperação de senha.

Na entrada, a usuária escolhe seu avatar e informa a senha.

O e-mail correspondente ao avatar é identificado pela configuração config/usuarias.ts.

Após o login, a usuária é direcionada à sala compartilhada.

## 7.1 Recuperação de senha

A recuperação será realizada pelo mecanismo nativo do Supabase Auth, com autorização por e-mail.

Fluxo:

Na tela de entrada, a usuária escolhe seu avatar e clica em "esqueceu a chave?".

O sistema identifica o e-mail associado ao avatar.

O front-end chama supabase.auth.resetPasswordForEmail(), solicitando o envio do link de recuperação.

O site informa que o link foi enviado e que a alteração ainda depende da autorização pelo e-mail.

Ao clicar no link, a usuária retorna ao Cárites por meio de uma URL de redirecionamento previamente autorizada no Supabase.

O sistema identifica a sessão de recuperação e apresenta a tela para cadastrar e confirmar a nova senha.

O front-end chama supabase.auth.updateUser({ password }) para atualizar a senha.

Após a conclusão, a usuária retorna à tela de entrada.

A tela de cadastro da nova senha somente deverá ser apresentada depois que o link de recuperação tiver sido validado pelo Supabase.

7.2 Configuração necessária

Configurar a URL de redirecionamento do Cárites nas configurações de Authentication do Supabase.

Utilizar a função resetPasswordForEmail() para solicitar o e-mail de recuperação.

Utilizar updateUser() somente após a validação do link.

Manter os e-mails associados aos avatares na configuração do projeto.

A recuperação não exige a criação de tabelas adicionais nem o uso de uma Edge Function.

A chave service_role não deverá ser utilizada no front-end.

### Troca de senha

Feita na tela de entrada, sem e-mail e sem senha atual:

1. Escolher o avatar e clicar em "esqueceu a chave?".
2. Informar a nova senha duas vezes.
3. O site chama a Edge Function `trocar-senha` do Supabase, que atualiza a senha com `auth.admin.updateUserById`.
4. A usuária volta para a porta e entra com a senha nova.

A função é necessária porque, sem sessão, o front-end não pode alterar senhas. A chave `service_role` fica somente dentro dela.

> [!WARNING]
> Risco conhecido: como não há verificação, qualquer pessoa com o endereço do site pode trocar a senha de uma conta e acessar o quarto e as cartinhas. Nesse formato, os requisitos de privacidade (RF06 e RNF01) não são garantidos.

## 8. Interface

- Cores e fontes comuns definidas como variáveis em `styles/global.css`.
- Personalização de cada quarto definida no código, em `config/usuarias.ts`.
- Layout responsivo para computador e celular.
- Animação do envelope e da porta em CSS.

## 9. Implantação

- Repositório conectado à Vercel.
- Variáveis: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.

> [!CAUTION]
> A chave `service_role` nunca vai para o front-end nem para o repositório.

## 10. Ordem de implementação

- [ ] Projeto, navegação e telas com dados de exemplo
- [ ] Banco, autenticação e RLS
- [ ] Sala: mural, calendário e recordações
- [ ] Quarto: to-do, notas, planner e diário
- [ ] Cartinhas, porta de visita, status e indicações
- [ ] Visual final, responsividade e testes de acesso com as três contas