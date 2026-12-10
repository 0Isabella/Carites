import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "./supabase";
import { usuarios } from "../config/usuarios";

export type Pronome = "ela/dela" | "ele/dele" | "elu/delu";
export interface Identidade { nome: string; pronome: Pronome }
export type MapaIdentidades = Record<string, Identidade>;

const PADRAO: Record<string, Pronome> = { lisa: "ela/dela", nyx: "ele/dele", moony: "ela/dela" };
const Contexto = createContext<{ identidades: MapaIdentidades; atualizar: (id: string, dados: Partial<Identidade>) => void } | null>(null);

export function preposicaoDo(pronome: Pronome): string {
  return pronome === "ela/dela" ? "da" : pronome === "ele/dele" ? "do" : "de";
}

/** Converte o nome original do perfil do Supabase para a chave interna estável. */
export function idIdentidadePorNomeBase(nome: string): string | undefined {
  return usuarios.find((u) => u.nome.toLocaleLowerCase("pt-BR") === nome.toLocaleLowerCase("pt-BR"))?.id;
}

/** Retorna o nome escolhido em Sobre mim sem alterar os nomes-base do Supabase. */
export function nomeExibicaoPorNomeBase(nome: string, identidades: MapaIdentidades): string {
  const id = idIdentidadePorNomeBase(nome);
  return (id && identidades[id]?.nome.trim()) || nome;
}

export function IdentidadeProvider({ children }: { children: ReactNode }) {
  const [identidades, setIdentidades] = useState<MapaIdentidades>(() => Object.fromEntries(
    usuarios.map((u) => [u.id, { nome: u.nome, pronome: PADRAO[u.id] ?? "elu/delu" }]),
  ));

  useEffect(() => {
    let ativo = true;
    (async () => {
      const { data: perfis, error } = await supabase.from("perfis").select("id, nome");
      if (error || !perfis) return;
      const ids = perfis.map((p: { id: string }) => p.id);
      if (!ids.length) return;
      const { data: quartos } = await supabase.from("quarto_publico").select("usuario_id, dados").in("usuario_id", ids);
      if (!ativo) return;
      const porNomeBase = new Map(usuarios.map((u) => [u.nome.toLocaleLowerCase("pt-BR"), u.id]));
      const proximo: MapaIdentidades = {};
      for (const perfil of perfis as { id: string; nome: string }[]) {
        const chave = porNomeBase.get(perfil.nome.toLocaleLowerCase("pt-BR"));
        if (!chave) continue;
        const dados = (quartos ?? []).find((q: any) => q.usuario_id === perfil.id)?.dados as any;
        const pronome = (dados?.pronome as Pronome) || PADRAO[chave] || "elu/delu";
        proximo[chave] = { nome: (dados?.nomeExibicao as string)?.trim() || perfil.nome, pronome };
      }
      if (ativo) setIdentidades((atual) => ({ ...atual, ...proximo }));
    })();
    return () => { ativo = false; };
  }, []);

  const atualizar = useCallback((id: string, dados: Partial<Identidade>) => {
    setIdentidades((atual) => ({ ...atual, [id]: { ...atual[id], ...dados } }));
  }, []);
  const valor = useMemo(() => ({ identidades, atualizar }), [identidades, atualizar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useIdentidades() {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error("useIdentidades precisa estar dentro de IdentidadeProvider");
  return contexto;
}

export function useIdentidade(usuarioId: string, fallback?: string): Identidade {
  const { identidades } = useIdentidades();
  return identidades[usuarioId] ?? { nome: fallback ?? "", pronome: PADRAO[usuarioId] ?? "elu/delu" };
}
