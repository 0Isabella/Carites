import {
  createContext, useCallback, useContext, useEffect, useMemo, useRef, useState,
  type Dispatch, type ReactNode, type SetStateAction,
} from "react";
import { supabase } from "./supabase";

// Chaves que quem visita a porta pode ver. O resto é só da dona do quarto.
const CHAVES_PUBLICAS = ["frase", "status", "musica", "comidas", "desejos", "nomeExibicao", "pronome"];
const CHAVES_PRIVADAS = ["tarefas", "planner", "diario", "notas", "pedidos", "luz-apagada", "layout", "layout-sala", "layout-moony-v2", "layout-nyx-v2", "layout-sala-v2", "camadas-lisa", "camadas-moony", "camadas-nyx", "camadas-sala-v2", "nome-gato-1", "nome-gato-2"];

type Escopo = "publico" | "privado";
type Mapa = Record<string, unknown>;
type Dados = Record<Escopo, Mapa>;

export type EstadoSalvar = "carregando" | "salvo" | "salvando" | "erro" | "offline";

const TABELA: Record<Escopo, string> = { publico: "quarto_publico", privado: "quarto_privado" };
const escopoDe = (chave: string): Escopo => (CHAVES_PUBLICAS.includes(chave) ? "publico" : "privado");

interface Contexto {
  dados: Dados;
  carregado: boolean;
  estado: EstadoSalvar;
  atualizar: (chave: string, fn: (atual: unknown) => unknown) => void;
}

const Ctx = createContext<Contexto | null>(null);

const chaveLocal = (usuarioId: string, chave: string) => `cantinho:${usuarioId}:${chave}`;

function lerLocal(usuarioId: string, chave: string): unknown {
  try {
    const bruto = localStorage.getItem(chaveLocal(usuarioId, chave));
    return bruto === null ? undefined : JSON.parse(bruto);
  } catch {
    return undefined;
  }
}

function gravarLocal(usuarioId: string, chave: string, valor: unknown) {
  try {
    localStorage.setItem(chaveLocal(usuarioId, chave), JSON.stringify(valor));
  } catch {
    /* sem armazenamento: tudo bem */
  }
}

function lerTudoLocal(usuarioId: string): Dados {
  const dados: Dados = { publico: {}, privado: {} };
  for (const c of CHAVES_PUBLICAS) {
    const v = lerLocal(usuarioId, c);
    if (v !== undefined) dados.publico[c] = v;
  }
  for (const c of CHAVES_PRIVADAS) {
    const v = lerLocal(usuarioId, c);
    if (v !== undefined) dados.privado[c] = v;
  }
  return dados;
}

export function DadosQuartoProvider({ usuarioId, children }: { usuarioId: string; children: ReactNode }) {
  const [dados, setDados] = useState<Dados>(() => lerTudoLocal(usuarioId));
  const [carregado, setCarregado] = useState(false);
  const [estado, setEstado] = useState<EstadoSalvar>("carregando");

  const dadosRef = useRef(dados);
  const uidRef = useRef<string | null>(null);
  const podeSalvarRef = useRef(false);
  const pendente = useRef<Record<Escopo, boolean>>({ publico: false, privado: false });
  const timer = useRef<number | undefined>(undefined);

  const salvar = useCallback(async () => {
    window.clearTimeout(timer.current);
    const uid = uidRef.current;
    if (!uid || !podeSalvarRef.current) return;
    const escopos = (["publico", "privado"] as Escopo[]).filter((e) => pendente.current[e]);
    if (escopos.length === 0) return;
    setEstado("salvando");
    let falhou = false;
    for (const e of escopos) {
      pendente.current[e] = false;
      const { error } = await supabase
        .from(TABELA[e])
        .upsert({ usuario_id: uid, dados: dadosRef.current[e], atualizado_em: new Date().toISOString() }, { onConflict: "usuario_id" });
      if (error) {
        console.error(error);
        pendente.current[e] = true;
        falhou = true;
      }
    }
    setEstado(falhou ? "erro" : "salvo");
  }, []);

  // carrega do Supabase; o que só existe neste navegador sobe junto (migração)
  useEffect(() => {
    let ativo = true;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      const uid = u.user?.id ?? null;
      uidRef.current = uid;
      if (!uid) {
        if (ativo) { setEstado("offline"); setCarregado(true); }
        return;
      }
      const lidos: Partial<Dados> = {};
      let leituraOk = true;
      for (const e of ["publico", "privado"] as Escopo[]) {
        const { data, error } = await supabase.from(TABELA[e]).select("dados").eq("usuario_id", uid).maybeSingle();
        if (error) {
          console.error(error);
          leituraOk = false;
        } else {
          lidos[e] = (data?.dados as Mapa | undefined) ?? {};
        }
      }
      if (!ativo) return;
      const local = dadosRef.current;
      const mesclado: Dados = { publico: { ...local.publico }, privado: { ...local.privado } };
      for (const e of ["publico", "privado"] as Escopo[]) {
        const remoto = lidos[e];
        if (!remoto) continue;
        for (const chave of Object.keys(remoto)) mesclado[e][chave] = remoto[chave];
        // chaves que só existem aqui precisam subir
        if (Object.keys(local[e]).some((c) => !(c in remoto))) pendente.current[e] = true;
      }
      dadosRef.current = mesclado;
      setDados(mesclado);
      podeSalvarRef.current = leituraOk;
      setEstado(leituraOk ? "salvo" : "erro");
      setCarregado(true);
      if (leituraOk) void salvar();
    })();
    return () => {
      ativo = false;
    };
  }, [salvar]);

  // salva o que faltar ao sair da tela
  useEffect(() => {
    const aoSair = () => void salvar();
    window.addEventListener("pagehide", aoSair);
    return () => {
      window.removeEventListener("pagehide", aoSair);
      void salvar();
    };
  }, [salvar]);

  const atualizar = useCallback(
    (chave: string, fn: (atual: unknown) => unknown) => {
      const escopo = escopoDe(chave);
      const novo = fn(dadosRef.current[escopo][chave]);
      const proximo: Dados = { ...dadosRef.current, [escopo]: { ...dadosRef.current[escopo], [chave]: novo } };
      dadosRef.current = proximo;
      setDados(proximo);
      gravarLocal(usuarioId, chave, novo);
      pendente.current[escopo] = true;
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => void salvar(), 700);
    },
    [salvar, usuarioId],
  );

  const valor = useMemo(() => ({ dados, carregado, estado, atualizar }), [dados, carregado, estado, atualizar]);
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

function useCtx() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useDado precisa estar dentro de <DadosQuartoProvider>");
  return c;
}

export function useEstadoDados() {
  const { estado, carregado } = useCtx();
  return { estado, carregado };
}

// Igual ao useState, mas salvo no Supabase (e em cache no navegador).
export function useDado<T>(chave: string, inicial: T): readonly [T, Dispatch<SetStateAction<T>>] {
  const { dados, atualizar } = useCtx();
  const bruto = dados[escopoDe(chave)][chave];
  const valor = (bruto === undefined ? inicial : bruto) as T;
  const inicialRef = useRef(inicial);
  inicialRef.current = inicial;
  const definir: Dispatch<SetStateAction<T>> = useCallback(
    (v) =>
      atualizar(chave, (atual) => {
        const base = (atual === undefined ? inicialRef.current : atual) as T;
        return typeof v === "function" ? (v as (a: T) => T)(base) : v;
      }),
    [atualizar, chave],
  );
  return [valor, definir] as const;
}

// Parte pública do quarto de alguém (usada na porta de visita).
export interface QuartoPublico {
  frase?: string;
  status?: string;
  musica?: string;
  comidas?: string;
  desejos?: string;
  nomeExibicao?: string;
  pronome?: "ela/dela" | "ele/dele" | "elu/delu";
}

export async function lerQuartoPublico(nome: string): Promise<{ dados: QuartoPublico; erro: string }> {
  const { data: perfil, error: erroPerfil } = await supabase
    .from("perfis")
    .select("id")
    .ilike("nome", nome)
    .maybeSingle();
  if (erroPerfil) return { dados: {}, erro: erroPerfil.message };
  if (!perfil) return { dados: {}, erro: "" };
  const { data, error } = await supabase
    .from("quarto_publico")
    .select("dados")
    .eq("usuario_id", perfil.id)
    .maybeSingle();
  if (error) return { dados: {}, erro: error.message };
  return { dados: (data?.dados as QuartoPublico | undefined) ?? {}, erro: "" };
}
