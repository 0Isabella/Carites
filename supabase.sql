


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE OR REPLACE FUNCTION "public"."aceitar_indicacao"("p_id" "uuid") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v indicacoes;
  v_midia uuid;
begin
  update public.indicacoes
  set situacao = 'adicionada'
  where id = p_id
    and destinataria_id = auth.uid()
    and situacao = 'pendente'
  returning * into v;

  if not found then
    raise exception 'Indicação não encontrada';
  end if;

  insert into public.midias (
    dona_id, titulo, categoria, status, indicada_por
  )
  values (
    v.destinataria_id,
    v.titulo,
    v.categoria,
    'quero ver',
    v.remetente_id
  )
  returning id into v_midia;

  return v_midia;
end;
$$;


ALTER FUNCTION "public"."aceitar_indicacao"("p_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."eh_participante"() RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
  select exists (
    select 1
    from public.perfis
    where id = auth.uid()
  );
$$;


ALTER FUNCTION "public"."eh_participante"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."guardar_planta_jardim"("p_planta_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_planta public.jardim_plantas%rowtype;
begin
  select * into v_planta from public.jardim_plantas
  where id = p_planta_id and colhida_em is null for update;

  if not found then raise exception 'planta_nao_encontrada'; end if;
  if v_planta.plantador_id <> auth.uid() then raise exception 'nao_e_a_dona'; end if;
  if v_planta.regas < 3 then raise exception 'nao_florida'; end if;

  insert into public.jardim_inventario (dono_id, flor) values (auth.uid(), v_planta.flor);
  update public.jardim_plantas set colhida_em = now() where id = p_planta_id;
end;
$$;


ALTER FUNCTION "public"."guardar_planta_jardim"("p_planta_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."presentear_guardada_jardim"("p_item_id" "uuid", "p_para_id" "uuid", "p_bilhete" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_item public.jardim_inventario%rowtype;
begin
  select * into v_item from public.jardim_inventario
  where id = p_item_id and dono_id = auth.uid() and usada_em is null for update;

  if not found then raise exception 'item_nao_encontrado'; end if;
  if p_para_id = auth.uid() then raise exception 'destinatario_invalido'; end if;

  insert into public.jardim_presentes (flor, de_id, para_id, bilhete)
  values (v_item.flor, auth.uid(), p_para_id, nullif(trim(p_bilhete), ''));

  update public.jardim_inventario set usada_em = now() where id = p_item_id;
end;
$$;


ALTER FUNCTION "public"."presentear_guardada_jardim"("p_item_id" "uuid", "p_para_id" "uuid", "p_bilhete" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."presentear_planta_jardim"("p_planta_id" "uuid", "p_para_id" "uuid", "p_bilhete" "text" DEFAULT NULL::"text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  planta public.jardim_plantas%rowtype;
  presente_id uuid;
begin
  if p_para_id = auth.uid() then raise exception 'nao_pode_presentear_a_si'; end if;
  if p_bilhete is not null and char_length(p_bilhete) > 140 then raise exception 'bilhete_muito_longo'; end if;
  select * into planta from public.jardim_plantas
    where id = p_planta_id and colhida_em is null for update;
  if not found then raise exception 'planta_nao_encontrada'; end if;
  if planta.plantador_id <> auth.uid() then raise exception 'somente_quem_plantou_pode_colher'; end if;
  if planta.regas < 3 then raise exception 'flor_ainda_nao_abriu'; end if;
  insert into public.jardim_presentes (flor, de_id, para_id, bilhete)
    values (planta.flor, auth.uid(), p_para_id, nullif(trim(p_bilhete), ''))
    returning id into presente_id;
  update public.jardim_plantas set colhida_em = now() where id = p_planta_id;
  return presente_id;
end;
$$;


ALTER FUNCTION "public"."presentear_planta_jardim"("p_planta_id" "uuid", "p_para_id" "uuid", "p_bilhete" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."regar_planta_jardim"("p_planta_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  planta public.jardim_plantas%rowtype;
begin
  select * into planta from public.jardim_plantas
    where id = p_planta_id and colhida_em is null for update;
  if not found then raise exception 'planta_nao_encontrada'; end if;
  if planta.regas >= 3 then raise exception 'planta_ja_florida'; end if;
  if planta.ultima_rega = (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'ja_regada_hoje';
  end if;
  update public.jardim_plantas
    set regas = regas + 1,
        ultima_rega = (now() at time zone 'America/Sao_Paulo')::date
    where id = p_planta_id
    returning * into planta;
  return jsonb_build_object('id', planta.id, 'regas', planta.regas, 'florida', planta.regas = 3);
end;
$$;


ALTER FUNCTION "public"."regar_planta_jardim"("p_planta_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."registrar_carinho_pet"("p_quarto" "text", "p_pet_id" "text", "p_nome_inicial" "text", "p_contar" boolean DEFAULT false) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  v_uid text;
begin
  if auth.uid() is null then
    raise exception 'É necessário estar autenticado.';
  end if;

  if p_quarto not in ('sala', 'lisa', 'moony', 'nyx') then
    raise exception 'Quarto inválido.';
  end if;

  v_uid := auth.uid()::text;

  insert into public.pets_publicos (quarto, pet_id, nome)
  values (p_quarto, p_pet_id, p_nome_inicial)
  on conflict (quarto, pet_id) do nothing;

  if p_contar then
    if p_quarto <> 'sala' then
      raise exception 'Contagem de carinho habilitada apenas para os gatos da sala.';
    end if;

    update public.pets_publicos
    set carinhos = jsonb_set(
      coalesce(carinhos, '{}'::jsonb),
      array[v_uid],
      to_jsonb(coalesce((carinhos ->> v_uid)::integer, 0) + 1),
      true
    ),
    atualizado_em = now()
    where quarto = p_quarto and pet_id = p_pet_id;
  end if;
end;
$$;


ALTER FUNCTION "public"."registrar_carinho_pet"("p_quarto" "text", "p_pet_id" "text", "p_nome_inicial" "text", "p_contar" boolean) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."renomear_pet_publico"("p_quarto" "text", "p_pet_id" "text", "p_nome" "text", "p_nome_inicial" "text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
begin
  if auth.uid() is null then
    raise exception 'É necessário estar autenticado.';
  end if;

  if p_quarto not in ('sala', 'lisa', 'moony', 'nyx') then
    raise exception 'Quarto inválido.';
  end if;

  if length(trim(p_nome)) = 0 or length(trim(p_nome)) > 30 then
    raise exception 'O nome deve ter entre 1 e 30 caracteres.';
  end if;

  insert into public.pets_publicos (quarto, pet_id, nome)
  values (p_quarto, p_pet_id, trim(p_nome))
  on conflict (quarto, pet_id)
  do update set
    nome = excluded.nome,
    atualizado_em = now();
end;
$$;


ALTER FUNCTION "public"."renomear_pet_publico"("p_quarto" "text", "p_pet_id" "text", "p_nome" "text", "p_nome_inicial" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."retirar_planta_jardim"("p_planta_id" "uuid") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
declare
  planta public.jardim_plantas%rowtype;
begin
  select * into planta
    from public.jardim_plantas
    where id = p_planta_id and colhida_em is null
    for update;

  if not found then
    raise exception 'planta_nao_encontrada';
  end if;

  if planta.plantador_id <> auth.uid() then
    raise exception 'somente_quem_plantou_pode_retirar';
  end if;

  update public.jardim_plantas
    set colhida_em = now()
    where id = p_planta_id;

  return p_planta_id;
end;
$$;


ALTER FUNCTION "public"."retirar_planta_jardim"("p_planta_id" "uuid") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."anotacoes_mural" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "autora_id" "uuid" NOT NULL,
    "texto" "text" NOT NULL,
    "criado_em" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."anotacoes_mural" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."anotacoes_pessoais" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "dona_id" "uuid" NOT NULL,
    "bloco_notas" "text" DEFAULT ''::"text" NOT NULL,
    "nao_esquecer" "text" DEFAULT ''::"text" NOT NULL,
    "criado_em" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."anotacoes_pessoais" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."cartinhas" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "remetente_id" "uuid" NOT NULL,
    "destinataria_id" "uuid" NOT NULL,
    "texto" "text" NOT NULL,
    "aberta_em" timestamp with time zone,
    "favorita" boolean DEFAULT false NOT NULL,
    "criado_em" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "cartinhas_check" CHECK (("remetente_id" <> "destinataria_id"))
);


ALTER TABLE "public"."cartinhas" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."cartinhas_casa" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "de_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "para_id" "uuid" NOT NULL,
    "texto" "text" NOT NULL,
    "lida" boolean DEFAULT false NOT NULL,
    "favorita" boolean DEFAULT false NOT NULL,
    "criado_em" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "cartinhas_casa_check" CHECK (("de_id" <> "para_id")),
    CONSTRAINT "cartinhas_casa_texto_check" CHECK ((("char_length"("texto") >= 1) AND ("char_length"("texto") <= 2000)))
);


ALTER TABLE "public"."cartinhas_casa" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."compromissos" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "dona_id" "uuid" NOT NULL,
    "titulo" "text" NOT NULL,
    "dia" "date" NOT NULL,
    "horario" time without time zone,
    "criado_em" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."compromissos" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."eventos" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "criadora_id" "uuid" NOT NULL,
    "titulo" "text" NOT NULL,
    "data" "date" NOT NULL,
    "horario" time without time zone,
    "criado_em" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."eventos" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."indicacoes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "remetente_id" "uuid" NOT NULL,
    "destinataria_id" "uuid" NOT NULL,
    "titulo" "text" NOT NULL,
    "categoria" "text" NOT NULL,
    "situacao" "text" DEFAULT 'pendente'::"text" NOT NULL,
    "criado_em" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "indicacoes_categoria_check" CHECK (("categoria" = ANY (ARRAY['livro'::"text", 'filme'::"text"]))),
    CONSTRAINT "indicacoes_check" CHECK (("remetente_id" <> "destinataria_id")),
    CONSTRAINT "indicacoes_situacao_check" CHECK (("situacao" = ANY (ARRAY['pendente'::"text", 'adicionada'::"text", 'ignorada'::"text"])))
);


ALTER TABLE "public"."indicacoes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."jardim_inventario" (
    "flor" "text" NOT NULL,
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "dono_id" "uuid" NOT NULL,
    "criado_em" timestamp with time zone DEFAULT "now"() NOT NULL,
    "usada_em" timestamp with time zone
);


ALTER TABLE "public"."jardim_inventario" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."jardim_plantas" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "canteiro" smallint NOT NULL,
    "plantador_id" "uuid" NOT NULL,
    "flor" "text" NOT NULL,
    "regas" smallint DEFAULT 0 NOT NULL,
    "ultima_rega" "date",
    "criada_em" timestamp with time zone DEFAULT "now"() NOT NULL,
    "colhida_em" timestamp with time zone,
    CONSTRAINT "jardim_plantas_canteiro_check" CHECK ((("canteiro" >= 1) AND ("canteiro" <= 9))),
    CONSTRAINT "jardim_plantas_flor_check" CHECK (("flor" = ANY (ARRAY['miosotis'::"text", 'gladiolo'::"text", 'mosquitinho'::"text", 'violeta'::"text", 'clematite'::"text"]))),
    CONSTRAINT "jardim_plantas_regas_check" CHECK ((("regas" >= 0) AND ("regas" <= 3)))
);


ALTER TABLE "public"."jardim_plantas" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."jardim_presentes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "flor" "text" NOT NULL,
    "de_id" "uuid" NOT NULL,
    "para_id" "uuid" NOT NULL,
    "bilhete" "text",
    "criado_em" timestamp with time zone DEFAULT "now"() NOT NULL,
    "lido" boolean DEFAULT false NOT NULL,
    CONSTRAINT "jardim_presentes_bilhete_check" CHECK ((("bilhete" IS NULL) OR ("char_length"("bilhete") <= 140))),
    CONSTRAINT "jardim_presentes_check" CHECK (("de_id" <> "para_id")),
    CONSTRAINT "jardim_presentes_flor_check" CHECK (("flor" = ANY (ARRAY['miosotis'::"text", 'gladiolo'::"text", 'mosquitinho'::"text", 'violeta'::"text", 'clematite'::"text"])))
);


ALTER TABLE "public"."jardim_presentes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."midias" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "dona_id" "uuid" NOT NULL,
    "titulo" "text" NOT NULL,
    "categoria" "text" NOT NULL,
    "status" "text" NOT NULL,
    "autor" "text",
    "capa" "text",
    "nota" smallint,
    "comentario" "text",
    "concluida_em" "date",
    "favorita" boolean DEFAULT false NOT NULL,
    "indicada_por" "uuid",
    "criado_em" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "midias_categoria_check" CHECK (("categoria" = ANY (ARRAY['livro'::"text", 'filme'::"text", 'série'::"text", 'anime'::"text", 'musica'::"text", 'outro'::"text"]))),
    CONSTRAINT "midias_nota_check" CHECK ((("nota" >= 1) AND ("nota" <= 5))),
    CONSTRAINT "midias_status_check" CHECK (("status" = ANY (ARRAY['quero ver'::"text", 'em andamento'::"text", 'concluído'::"text", 'abandonado'::"text"])))
);


ALTER TABLE "public"."midias" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."musicas_salvas" (
    "usuario_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "video_id" "text" NOT NULL,
    "titulo" "text" NOT NULL,
    "artista" "text" DEFAULT ''::"text" NOT NULL,
    "tocada_em" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."musicas_salvas" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."perfis" (
    "id" "uuid" NOT NULL,
    "nome" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "frase" "text" DEFAULT ''::"text" NOT NULL,
    "frase_boas_vindas" "text" DEFAULT ''::"text" NOT NULL,
    "status" "text" DEFAULT ''::"text" NOT NULL,
    "musica" "text" DEFAULT ''::"text" NOT NULL,
    "comidas" "text" DEFAULT ''::"text" NOT NULL,
    "desejos" "text" DEFAULT ''::"text" NOT NULL,
    "criado_em" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "perfis_status_check" CHECK (("char_length"("status") <= 60))
);


ALTER TABLE "public"."perfis" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."pets_publicos" (
    "quarto" "text" NOT NULL,
    "pet_id" "text" NOT NULL,
    "nome" "text" DEFAULT ''::"text" NOT NULL,
    "carinhos" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "atualizado_em" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "pets_publicos_quarto_check" CHECK (("quarto" = ANY (ARRAY['sala'::"text", 'lisa'::"text", 'moony'::"text", 'nyx'::"text"])))
);


ALTER TABLE "public"."pets_publicos" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."quarto_privado" (
    "usuario_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "dados" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "atualizado_em" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."quarto_privado" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."quarto_publico" (
    "usuario_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "dados" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "atualizado_em" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."quarto_publico" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."recomendacoes_midia" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "de_id" "uuid" DEFAULT "auth"."uid"() NOT NULL,
    "para_id" "uuid" NOT NULL,
    "tipo" "text" NOT NULL,
    "titulo" "text" NOT NULL,
    "recado" "text" DEFAULT ''::"text" NOT NULL,
    "status" "text" DEFAULT 'pendente'::"text" NOT NULL,
    "criado_em" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "recomendacoes_midia_check" CHECK (("de_id" <> "para_id")),
    CONSTRAINT "recomendacoes_midia_status_check" CHECK (("status" = ANY (ARRAY['pendente'::"text", 'aceita'::"text", 'ignorada'::"text"])))
);


ALTER TABLE "public"."recomendacoes_midia" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."recordacao_fotos" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "recordacao_id" "uuid" NOT NULL,
    "caminho" "text" NOT NULL,
    "criado_em" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."recordacao_fotos" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."recordacoes" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "autora_id" "uuid" NOT NULL,
    "titulo" "text" NOT NULL,
    "texto" "text" NOT NULL,
    "data" "date" NOT NULL,
    "criado_em" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."recordacoes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tarefas" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "dona_id" "uuid" NOT NULL,
    "titulo" "text" NOT NULL,
    "prazo" "date",
    "concluida" boolean DEFAULT false NOT NULL,
    "criado_em" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."tarefas" OWNER TO "postgres";


ALTER TABLE ONLY "public"."anotacoes_mural"
    ADD CONSTRAINT "anotacoes_mural_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."anotacoes_pessoais"
    ADD CONSTRAINT "anotacoes_pessoais_dona_id_key" UNIQUE ("dona_id");



ALTER TABLE ONLY "public"."anotacoes_pessoais"
    ADD CONSTRAINT "anotacoes_pessoais_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."cartinhas_casa"
    ADD CONSTRAINT "cartinhas_casa_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."cartinhas"
    ADD CONSTRAINT "cartinhas_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."compromissos"
    ADD CONSTRAINT "compromissos_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."eventos"
    ADD CONSTRAINT "eventos_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."indicacoes"
    ADD CONSTRAINT "indicacoes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."jardim_inventario"
    ADD CONSTRAINT "jardim_inventario_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."jardim_plantas"
    ADD CONSTRAINT "jardim_plantas_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."jardim_presentes"
    ADD CONSTRAINT "jardim_presentes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."midias"
    ADD CONSTRAINT "midias_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."musicas_salvas"
    ADD CONSTRAINT "musicas_salvas_pkey" PRIMARY KEY ("usuario_id", "video_id");



ALTER TABLE ONLY "public"."perfis"
    ADD CONSTRAINT "perfis_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."perfis"
    ADD CONSTRAINT "perfis_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."pets_publicos"
    ADD CONSTRAINT "pets_publicos_pkey" PRIMARY KEY ("quarto", "pet_id");



ALTER TABLE ONLY "public"."quarto_privado"
    ADD CONSTRAINT "quarto_privado_pkey" PRIMARY KEY ("usuario_id");



ALTER TABLE ONLY "public"."quarto_publico"
    ADD CONSTRAINT "quarto_publico_pkey" PRIMARY KEY ("usuario_id");



ALTER TABLE ONLY "public"."recomendacoes_midia"
    ADD CONSTRAINT "recomendacoes_midia_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."recordacao_fotos"
    ADD CONSTRAINT "recordacao_fotos_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."recordacoes"
    ADD CONSTRAINT "recordacoes_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tarefas"
    ADD CONSTRAINT "tarefas_pkey" PRIMARY KEY ("id");



CREATE UNIQUE INDEX "jardim_um_ativo_por_canteiro" ON "public"."jardim_plantas" USING "btree" ("canteiro") WHERE ("colhida_em" IS NULL);



CREATE INDEX "musicas_salvas_recentes" ON "public"."musicas_salvas" USING "btree" ("usuario_id", "tocada_em" DESC);



CREATE INDEX "recomendacoes_midia_para" ON "public"."recomendacoes_midia" USING "btree" ("para_id", "status", "criado_em" DESC);



ALTER TABLE ONLY "public"."anotacoes_mural"
    ADD CONSTRAINT "anotacoes_mural_autora_id_fkey" FOREIGN KEY ("autora_id") REFERENCES "public"."perfis"("id");



ALTER TABLE ONLY "public"."anotacoes_pessoais"
    ADD CONSTRAINT "anotacoes_pessoais_dona_id_fkey" FOREIGN KEY ("dona_id") REFERENCES "public"."perfis"("id");



ALTER TABLE ONLY "public"."cartinhas_casa"
    ADD CONSTRAINT "cartinhas_casa_de_id_fkey" FOREIGN KEY ("de_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."cartinhas_casa"
    ADD CONSTRAINT "cartinhas_casa_para_id_fkey" FOREIGN KEY ("para_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."cartinhas"
    ADD CONSTRAINT "cartinhas_destinataria_id_fkey" FOREIGN KEY ("destinataria_id") REFERENCES "public"."perfis"("id");



ALTER TABLE ONLY "public"."cartinhas"
    ADD CONSTRAINT "cartinhas_remetente_id_fkey" FOREIGN KEY ("remetente_id") REFERENCES "public"."perfis"("id");



ALTER TABLE ONLY "public"."compromissos"
    ADD CONSTRAINT "compromissos_dona_id_fkey" FOREIGN KEY ("dona_id") REFERENCES "public"."perfis"("id");



ALTER TABLE ONLY "public"."eventos"
    ADD CONSTRAINT "eventos_criadora_id_fkey" FOREIGN KEY ("criadora_id") REFERENCES "public"."perfis"("id");



ALTER TABLE ONLY "public"."indicacoes"
    ADD CONSTRAINT "indicacoes_destinataria_id_fkey" FOREIGN KEY ("destinataria_id") REFERENCES "public"."perfis"("id");



ALTER TABLE ONLY "public"."indicacoes"
    ADD CONSTRAINT "indicacoes_remetente_id_fkey" FOREIGN KEY ("remetente_id") REFERENCES "public"."perfis"("id");



ALTER TABLE ONLY "public"."jardim_inventario"
    ADD CONSTRAINT "jardim_inventario_dono_id_fkey" FOREIGN KEY ("dono_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."jardim_plantas"
    ADD CONSTRAINT "jardim_plantas_plantador_id_fkey" FOREIGN KEY ("plantador_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."jardim_presentes"
    ADD CONSTRAINT "jardim_presentes_de_id_fkey" FOREIGN KEY ("de_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."jardim_presentes"
    ADD CONSTRAINT "jardim_presentes_para_id_fkey" FOREIGN KEY ("para_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."midias"
    ADD CONSTRAINT "midias_dona_id_fkey" FOREIGN KEY ("dona_id") REFERENCES "public"."perfis"("id");



ALTER TABLE ONLY "public"."midias"
    ADD CONSTRAINT "midias_indicada_por_fkey" FOREIGN KEY ("indicada_por") REFERENCES "public"."perfis"("id");



ALTER TABLE ONLY "public"."musicas_salvas"
    ADD CONSTRAINT "musicas_salvas_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."perfis"
    ADD CONSTRAINT "perfis_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."quarto_privado"
    ADD CONSTRAINT "quarto_privado_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."quarto_publico"
    ADD CONSTRAINT "quarto_publico_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."recomendacoes_midia"
    ADD CONSTRAINT "recomendacoes_midia_de_id_fkey" FOREIGN KEY ("de_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."recomendacoes_midia"
    ADD CONSTRAINT "recomendacoes_midia_para_id_fkey" FOREIGN KEY ("para_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."recordacao_fotos"
    ADD CONSTRAINT "recordacao_fotos_recordacao_id_fkey" FOREIGN KEY ("recordacao_id") REFERENCES "public"."recordacoes"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."recordacoes"
    ADD CONSTRAINT "recordacoes_autora_id_fkey" FOREIGN KEY ("autora_id") REFERENCES "public"."perfis"("id");



ALTER TABLE ONLY "public"."tarefas"
    ADD CONSTRAINT "tarefas_dona_id_fkey" FOREIGN KEY ("dona_id") REFERENCES "public"."perfis"("id");



CREATE POLICY "abrir e favoritar" ON "public"."cartinhas" FOR UPDATE TO "authenticated" USING (("destinataria_id" = "auth"."uid"())) WITH CHECK (("destinataria_id" = "auth"."uid"()));



CREATE POLICY "adicionar fotos" ON "public"."recordacao_fotos" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."recordacoes" "r"
  WHERE (("r"."id" = "recordacao_fotos"."recordacao_id") AND ("r"."autora_id" = "auth"."uid"())))));



ALTER TABLE "public"."anotacoes_mural" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."anotacoes_pessoais" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "apagar enviadas" ON "public"."cartinhas_casa" FOR DELETE TO "authenticated" USING (("de_id" = "auth"."uid"()));



CREATE POLICY "apagar recomendacao" ON "public"."recomendacoes_midia" FOR DELETE TO "authenticated" USING ((("auth"."uid"() = "de_id") OR ("auth"."uid"() = "para_id")));



CREATE POLICY "atualizar as proprias musicas" ON "public"."musicas_salvas" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "usuario_id")) WITH CHECK (("auth"."uid"() = "usuario_id"));



CREATE POLICY "cada pessoa planta em seu nome" ON "public"."jardim_plantas" FOR INSERT TO "authenticated" WITH CHECK (("plantador_id" = "auth"."uid"()));



ALTER TABLE "public"."cartinhas" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."cartinhas_casa" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."compromissos" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "criar eventos" ON "public"."eventos" FOR INSERT TO "authenticated" WITH CHECK (("public"."eh_participante"() AND ("criadora_id" = "auth"."uid"())));



CREATE POLICY "criar meu quarto" ON "public"."quarto_privado" FOR INSERT TO "authenticated" WITH CHECK (("usuario_id" = "auth"."uid"()));



CREATE POLICY "criar minha porta" ON "public"."quarto_publico" FOR INSERT TO "authenticated" WITH CHECK (("usuario_id" = "auth"."uid"()));



CREATE POLICY "criar no mural" ON "public"."anotacoes_mural" FOR INSERT TO "authenticated" WITH CHECK (("public"."eh_participante"() AND ("autora_id" = "auth"."uid"())));



CREATE POLICY "criar recordacoes" ON "public"."recordacoes" FOR INSERT TO "authenticated" WITH CHECK (("public"."eh_participante"() AND ("autora_id" = "auth"."uid"())));



CREATE POLICY "destinataria marca presente como lido" ON "public"."jardim_presentes" FOR UPDATE TO "authenticated" USING (("para_id" = "auth"."uid"())) WITH CHECK (("para_id" = "auth"."uid"()));



CREATE POLICY "editar eventos" ON "public"."eventos" FOR UPDATE TO "authenticated" USING ("public"."eh_participante"()) WITH CHECK ("public"."eh_participante"());



CREATE POLICY "editar meu quarto" ON "public"."quarto_privado" FOR UPDATE TO "authenticated" USING (("usuario_id" = "auth"."uid"())) WITH CHECK (("usuario_id" = "auth"."uid"()));



CREATE POLICY "editar minha porta" ON "public"."quarto_publico" FOR UPDATE TO "authenticated" USING (("usuario_id" = "auth"."uid"())) WITH CHECK (("usuario_id" = "auth"."uid"()));



CREATE POLICY "editar mural" ON "public"."anotacoes_mural" FOR UPDATE TO "authenticated" USING ("public"."eh_participante"()) WITH CHECK ("public"."eh_participante"());



CREATE POLICY "editar o proprio perfil" ON "public"."perfis" FOR UPDATE TO "authenticated" USING (("id" = "auth"."uid"())) WITH CHECK (("id" = "auth"."uid"()));



CREATE POLICY "editar recordacoes" ON "public"."recordacoes" FOR UPDATE TO "authenticated" USING (("autora_id" = "auth"."uid"())) WITH CHECK (("autora_id" = "auth"."uid"()));



CREATE POLICY "enviar cartinha" ON "public"."cartinhas" FOR INSERT TO "authenticated" WITH CHECK (("public"."eh_participante"() AND ("remetente_id" = "auth"."uid"())));



CREATE POLICY "enviar cartinha" ON "public"."cartinhas_casa" FOR INSERT TO "authenticated" WITH CHECK (("de_id" = "auth"."uid"()));



ALTER TABLE "public"."eventos" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "excluir do mural" ON "public"."anotacoes_mural" FOR DELETE TO "authenticated" USING ("public"."eh_participante"());



CREATE POLICY "excluir eventos" ON "public"."eventos" FOR DELETE TO "authenticated" USING ("public"."eh_participante"());



CREATE POLICY "excluir fotos" ON "public"."recordacao_fotos" FOR DELETE TO "authenticated" USING ((EXISTS ( SELECT 1
   FROM "public"."recordacoes" "r"
  WHERE (("r"."id" = "recordacao_fotos"."recordacao_id") AND ("r"."autora_id" = "auth"."uid"())))));



CREATE POLICY "excluir recordacoes" ON "public"."recordacoes" FOR DELETE TO "authenticated" USING (("autora_id" = "auth"."uid"()));



CREATE POLICY "guardar as proprias musicas" ON "public"."musicas_salvas" FOR INSERT TO "authenticated" WITH CHECK (("auth"."uid"() = "usuario_id"));



CREATE POLICY "ignorar indicacao" ON "public"."indicacoes" FOR UPDATE TO "authenticated" USING ((("destinataria_id" = "auth"."uid"()) AND ("situacao" = 'pendente'::"text"))) WITH CHECK ((("destinataria_id" = "auth"."uid"()) AND ("situacao" = 'ignorada'::"text")));



ALTER TABLE "public"."indicacoes" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "indicar" ON "public"."indicacoes" FOR INSERT TO "authenticated" WITH CHECK (("public"."eh_participante"() AND ("remetente_id" = "auth"."uid"())));



CREATE POLICY "inventario_ver_proprio" ON "public"."jardim_inventario" FOR SELECT TO "authenticated" USING (("dono_id" = "auth"."uid"()));



ALTER TABLE "public"."jardim_inventario" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."jardim_plantas" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."jardim_presentes" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "mandar recomendacao" ON "public"."recomendacoes_midia" FOR INSERT TO "authenticated" WITH CHECK ((("auth"."uid"() = "de_id") AND ("status" = 'pendente'::"text")));



CREATE POLICY "marcar minhas recebidas" ON "public"."cartinhas_casa" FOR UPDATE TO "authenticated" USING (("para_id" = "auth"."uid"())) WITH CHECK (("para_id" = "auth"."uid"()));



ALTER TABLE "public"."midias" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."musicas_salvas" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."perfis" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."pets_publicos" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "pets_publicos_leitura_autenticada" ON "public"."pets_publicos" FOR SELECT TO "authenticated" USING (true);



ALTER TABLE "public"."quarto_privado" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."quarto_publico" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."recomendacoes_midia" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."recordacao_fotos" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."recordacoes" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "responder recomendacao" ON "public"."recomendacoes_midia" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "para_id")) WITH CHECK (("auth"."uid"() = "para_id"));



CREATE POLICY "somente a dona" ON "public"."anotacoes_pessoais" TO "authenticated" USING (("dona_id" = "auth"."uid"())) WITH CHECK (("dona_id" = "auth"."uid"()));



CREATE POLICY "somente a dona" ON "public"."compromissos" TO "authenticated" USING (("dona_id" = "auth"."uid"())) WITH CHECK (("dona_id" = "auth"."uid"()));



CREATE POLICY "somente a dona" ON "public"."midias" TO "authenticated" USING (("dona_id" = "auth"."uid"())) WITH CHECK (("dona_id" = "auth"."uid"()));



CREATE POLICY "somente a dona" ON "public"."tarefas" TO "authenticated" USING (("dona_id" = "auth"."uid"())) WITH CHECK (("dona_id" = "auth"."uid"()));



ALTER TABLE "public"."tarefas" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "tirar as proprias musicas" ON "public"."musicas_salvas" FOR DELETE TO "authenticated" USING (("auth"."uid"() = "usuario_id"));



CREATE POLICY "todas veem as plantas do jardim" ON "public"."jardim_plantas" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "ver as proprias musicas" ON "public"."musicas_salvas" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "usuario_id"));



CREATE POLICY "ver cartinhas" ON "public"."cartinhas" FOR SELECT TO "authenticated" USING ((("auth"."uid"() = "remetente_id") OR ("auth"."uid"() = "destinataria_id")));



CREATE POLICY "ver eventos" ON "public"."eventos" FOR SELECT TO "authenticated" USING ("public"."eh_participante"());



CREATE POLICY "ver fotos" ON "public"."recordacao_fotos" FOR SELECT TO "authenticated" USING ("public"."eh_participante"());



CREATE POLICY "ver indicacoes" ON "public"."indicacoes" FOR SELECT TO "authenticated" USING ((("auth"."uid"() = "remetente_id") OR ("auth"."uid"() = "destinataria_id")));



CREATE POLICY "ver meu quarto" ON "public"."quarto_privado" FOR SELECT TO "authenticated" USING (("usuario_id" = "auth"."uid"()));



CREATE POLICY "ver minhas cartinhas" ON "public"."cartinhas_casa" FOR SELECT TO "authenticated" USING ((("auth"."uid"() = "de_id") OR ("auth"."uid"() = "para_id")));



CREATE POLICY "ver mural" ON "public"."anotacoes_mural" FOR SELECT TO "authenticated" USING ("public"."eh_participante"());



CREATE POLICY "ver perfis" ON "public"."perfis" FOR SELECT TO "authenticated" USING ("public"."eh_participante"());



CREATE POLICY "ver porta de todas" ON "public"."quarto_publico" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "ver presentes recebidos ou enviados" ON "public"."jardim_presentes" FOR SELECT TO "authenticated" USING ((("auth"."uid"() = "de_id") OR ("auth"."uid"() = "para_id")));



CREATE POLICY "ver recomendacoes" ON "public"."recomendacoes_midia" FOR SELECT TO "authenticated" USING ((("auth"."uid"() = "de_id") OR ("auth"."uid"() = "para_id")));



CREATE POLICY "ver recordacoes" ON "public"."recordacoes" FOR SELECT TO "authenticated" USING ("public"."eh_participante"());





ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";






ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."jardim_inventario";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."jardim_plantas";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."jardim_presentes";



ALTER PUBLICATION "supabase_realtime" ADD TABLE ONLY "public"."pets_publicos";



GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";






















































































































































REVOKE ALL ON FUNCTION "public"."aceitar_indicacao"("p_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."aceitar_indicacao"("p_id" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."eh_participante"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."eh_participante"() TO "authenticated";



GRANT ALL ON FUNCTION "public"."guardar_planta_jardim"("p_planta_id" "uuid") TO "authenticated";



GRANT ALL ON FUNCTION "public"."presentear_guardada_jardim"("p_item_id" "uuid", "p_para_id" "uuid", "p_bilhete" "text") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."presentear_planta_jardim"("p_planta_id" "uuid", "p_para_id" "uuid", "p_bilhete" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."presentear_planta_jardim"("p_planta_id" "uuid", "p_para_id" "uuid", "p_bilhete" "text") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."regar_planta_jardim"("p_planta_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."regar_planta_jardim"("p_planta_id" "uuid") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."registrar_carinho_pet"("p_quarto" "text", "p_pet_id" "text", "p_nome_inicial" "text", "p_contar" boolean) FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."registrar_carinho_pet"("p_quarto" "text", "p_pet_id" "text", "p_nome_inicial" "text", "p_contar" boolean) TO "authenticated";



REVOKE ALL ON FUNCTION "public"."renomear_pet_publico"("p_quarto" "text", "p_pet_id" "text", "p_nome" "text", "p_nome_inicial" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."renomear_pet_publico"("p_quarto" "text", "p_pet_id" "text", "p_nome" "text", "p_nome_inicial" "text") TO "authenticated";



REVOKE ALL ON FUNCTION "public"."retirar_planta_jardim"("p_planta_id" "uuid") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."retirar_planta_jardim"("p_planta_id" "uuid") TO "authenticated";


















GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."anotacoes_mural" TO "service_role";
GRANT SELECT,DELETE ON TABLE "public"."anotacoes_mural" TO "authenticated";



GRANT INSERT("autora_id") ON TABLE "public"."anotacoes_mural" TO "authenticated";



GRANT INSERT("texto"),UPDATE("texto") ON TABLE "public"."anotacoes_mural" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."anotacoes_pessoais" TO "service_role";
GRANT SELECT,DELETE ON TABLE "public"."anotacoes_pessoais" TO "authenticated";



GRANT INSERT("dona_id") ON TABLE "public"."anotacoes_pessoais" TO "authenticated";



GRANT INSERT("bloco_notas"),UPDATE("bloco_notas") ON TABLE "public"."anotacoes_pessoais" TO "authenticated";



GRANT INSERT("nao_esquecer"),UPDATE("nao_esquecer") ON TABLE "public"."anotacoes_pessoais" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."cartinhas" TO "service_role";
GRANT SELECT ON TABLE "public"."cartinhas" TO "authenticated";



GRANT INSERT("remetente_id") ON TABLE "public"."cartinhas" TO "authenticated";



GRANT INSERT("destinataria_id") ON TABLE "public"."cartinhas" TO "authenticated";



GRANT INSERT("texto") ON TABLE "public"."cartinhas" TO "authenticated";



GRANT UPDATE("aberta_em") ON TABLE "public"."cartinhas" TO "authenticated";



GRANT UPDATE("favorita") ON TABLE "public"."cartinhas" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."cartinhas_casa" TO "anon";
GRANT SELECT,INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."cartinhas_casa" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."cartinhas_casa" TO "service_role";



GRANT UPDATE("lida") ON TABLE "public"."cartinhas_casa" TO "authenticated";



GRANT UPDATE("favorita") ON TABLE "public"."cartinhas_casa" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."compromissos" TO "service_role";
GRANT SELECT,DELETE ON TABLE "public"."compromissos" TO "authenticated";



GRANT INSERT("dona_id") ON TABLE "public"."compromissos" TO "authenticated";



GRANT INSERT("titulo"),UPDATE("titulo") ON TABLE "public"."compromissos" TO "authenticated";



GRANT INSERT("dia"),UPDATE("dia") ON TABLE "public"."compromissos" TO "authenticated";



GRANT INSERT("horario"),UPDATE("horario") ON TABLE "public"."compromissos" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."eventos" TO "service_role";
GRANT SELECT,DELETE ON TABLE "public"."eventos" TO "authenticated";



GRANT INSERT("criadora_id") ON TABLE "public"."eventos" TO "authenticated";



GRANT INSERT("titulo"),UPDATE("titulo") ON TABLE "public"."eventos" TO "authenticated";



GRANT INSERT("data"),UPDATE("data") ON TABLE "public"."eventos" TO "authenticated";



GRANT INSERT("horario"),UPDATE("horario") ON TABLE "public"."eventos" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."indicacoes" TO "service_role";
GRANT SELECT ON TABLE "public"."indicacoes" TO "authenticated";



GRANT INSERT("remetente_id") ON TABLE "public"."indicacoes" TO "authenticated";



GRANT INSERT("destinataria_id") ON TABLE "public"."indicacoes" TO "authenticated";



GRANT INSERT("titulo") ON TABLE "public"."indicacoes" TO "authenticated";



GRANT INSERT("categoria") ON TABLE "public"."indicacoes" TO "authenticated";



GRANT UPDATE("situacao") ON TABLE "public"."indicacoes" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."jardim_inventario" TO "anon";
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."jardim_inventario" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."jardim_inventario" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."jardim_plantas" TO "service_role";
GRANT SELECT,INSERT ON TABLE "public"."jardim_plantas" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."jardim_presentes" TO "service_role";
GRANT SELECT ON TABLE "public"."jardim_presentes" TO "authenticated";



GRANT UPDATE("lido") ON TABLE "public"."jardim_presentes" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."midias" TO "service_role";
GRANT SELECT,DELETE ON TABLE "public"."midias" TO "authenticated";



GRANT INSERT("dona_id") ON TABLE "public"."midias" TO "authenticated";



GRANT INSERT("titulo"),UPDATE("titulo") ON TABLE "public"."midias" TO "authenticated";



GRANT INSERT("categoria"),UPDATE("categoria") ON TABLE "public"."midias" TO "authenticated";



GRANT INSERT("status"),UPDATE("status") ON TABLE "public"."midias" TO "authenticated";



GRANT INSERT("autor"),UPDATE("autor") ON TABLE "public"."midias" TO "authenticated";



GRANT INSERT("capa"),UPDATE("capa") ON TABLE "public"."midias" TO "authenticated";



GRANT INSERT("nota"),UPDATE("nota") ON TABLE "public"."midias" TO "authenticated";



GRANT INSERT("comentario"),UPDATE("comentario") ON TABLE "public"."midias" TO "authenticated";



GRANT INSERT("concluida_em"),UPDATE("concluida_em") ON TABLE "public"."midias" TO "authenticated";



GRANT INSERT("favorita"),UPDATE("favorita") ON TABLE "public"."midias" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."musicas_salvas" TO "anon";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."musicas_salvas" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."musicas_salvas" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."perfis" TO "service_role";
GRANT SELECT ON TABLE "public"."perfis" TO "authenticated";



GRANT UPDATE("nome") ON TABLE "public"."perfis" TO "authenticated";



GRANT UPDATE("frase") ON TABLE "public"."perfis" TO "authenticated";



GRANT UPDATE("frase_boas_vindas") ON TABLE "public"."perfis" TO "authenticated";



GRANT UPDATE("status") ON TABLE "public"."perfis" TO "authenticated";



GRANT UPDATE("musica") ON TABLE "public"."perfis" TO "authenticated";



GRANT UPDATE("comidas") ON TABLE "public"."perfis" TO "authenticated";



GRANT UPDATE("desejos") ON TABLE "public"."perfis" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."pets_publicos" TO "anon";
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."pets_publicos" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."pets_publicos" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."quarto_privado" TO "anon";
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "public"."quarto_privado" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."quarto_privado" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."quarto_publico" TO "anon";
GRANT SELECT,INSERT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE "public"."quarto_publico" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."quarto_publico" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."recomendacoes_midia" TO "anon";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."recomendacoes_midia" TO "authenticated";
GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."recomendacoes_midia" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."recordacao_fotos" TO "service_role";
GRANT SELECT,DELETE ON TABLE "public"."recordacao_fotos" TO "authenticated";



GRANT INSERT("recordacao_id") ON TABLE "public"."recordacao_fotos" TO "authenticated";



GRANT INSERT("caminho") ON TABLE "public"."recordacao_fotos" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."recordacoes" TO "service_role";
GRANT SELECT,DELETE ON TABLE "public"."recordacoes" TO "authenticated";



GRANT INSERT("autora_id") ON TABLE "public"."recordacoes" TO "authenticated";



GRANT INSERT("titulo"),UPDATE("titulo") ON TABLE "public"."recordacoes" TO "authenticated";



GRANT INSERT("texto"),UPDATE("texto") ON TABLE "public"."recordacoes" TO "authenticated";



GRANT INSERT("data"),UPDATE("data") ON TABLE "public"."recordacoes" TO "authenticated";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."tarefas" TO "service_role";
GRANT SELECT,DELETE ON TABLE "public"."tarefas" TO "authenticated";



GRANT INSERT("dona_id") ON TABLE "public"."tarefas" TO "authenticated";



GRANT INSERT("titulo"),UPDATE("titulo") ON TABLE "public"."tarefas" TO "authenticated";



GRANT INSERT("prazo"),UPDATE("prazo") ON TABLE "public"."tarefas" TO "authenticated";



GRANT INSERT("concluida"),UPDATE("concluida") ON TABLE "public"."tarefas" TO "authenticated";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "service_role";































