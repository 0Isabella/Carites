import { useCallback, useEffect, useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase";
import { nomeExibicaoPorNomeBase, useIdentidades } from "../lib/identidade";

interface Carta {
  id: string;
  de_id: string;
  para_id: string;
  texto: string;
  lida: boolean;
  favorita: boolean;
  criado_em: string;
}

interface Perfil {
  id: string;
  nome: string;
}

type Aba = "recebidas" | "favoritas" | "enviadas" | "escrever";

interface CorreioProps {
  aoMudarNaoLidas?: (quantidade: number) => void;
  iniciarEscrevendo?: boolean;
}

const dataBonita = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });

export default function Correio({ aoMudarNaoLidas, iniciarEscrevendo = false }: CorreioProps) {
  const { identidades } = useIdentidades();
  const [meuId, setMeuId] = useState<string | null>(null);
  const [perfis, setPerfis] = useState<Perfil[]>([]);
  const [cartas, setCartas] = useState<Carta[]>([]);
  const [aba, setAba] = useState<Aba>(iniciarEscrevendo ? "escrever" : "recebidas");
  const [aberta, setAberta] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [paraId, setParaId] = useState("");
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [enviada, setEnviada] = useState(false);

  const carregar = useCallback(async () => {
    setErro("");
    const { data: u } = await supabase.auth.getUser();
    const id = u.user?.id ?? null;
    setMeuId(id);

    const [cartasRes, perfisRes] = await Promise.all([
      supabase
        .from("cartinhas_casa")
        .select("id, de_id, para_id, texto, lida, favorita, criado_em")
        .order("criado_em", { ascending: false }),
      supabase.from("perfis").select("id, nome"),
    ]);

    if (cartasRes.error) {
      console.error(cartasRes.error);
      setErro(
        "não consegui abrir a caixa de correio. a tabela cartinhas_casa já foi criada no Supabase?",
      );
    } else {
      setCartas((cartasRes.data ?? []) as Carta[]);
    }
    if (perfisRes.error) {
      console.error(perfisRes.error);
      setErro(`não consegui ler a tabela perfis: ${perfisRes.error.message}`);
    } else {
      const lista = (perfisRes.data ?? []) as Perfil[];
      setPerfis(lista);
      setParaId((atual) => atual || lista.find((p) => p.id !== id)?.id || "");
    }
    setCarregando(false);
  }, []);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const recebidas = cartas.filter((c) => c.para_id === meuId);
  const naoLidas = recebidas.filter((c) => !c.lida).length;

  useEffect(() => {
    if (!carregando) aoMudarNaoLidas?.(naoLidas);
  }, [naoLidas, carregando, aoMudarNaoLidas]);

  const nome = (id: string) => {
    const perfil = perfis.find((p) => p.id === id);
    return perfil ? nomeExibicaoPorNomeBase(perfil.nome, identidades) : "alguém da casa";
  };

  async function abrirCarta(carta: Carta) {
    setAberta((atual) => (atual === carta.id ? null : carta.id));
    if (carta.para_id === meuId && !carta.lida) {
      setCartas((l) => l.map((c) => (c.id === carta.id ? { ...c, lida: true } : c)));
      const { error } = await supabase.from("cartinhas_casa").update({ lida: true }).eq("id", carta.id);
      if (error) console.error(error);
    }
  }

  async function favoritar(carta: Carta) {
    const nova = !carta.favorita;
    setCartas((l) => l.map((c) => (c.id === carta.id ? { ...c, favorita: nova } : c)));
    const { error } = await supabase.from("cartinhas_casa").update({ favorita: nova }).eq("id", carta.id);
    if (error) {
      console.error(error);
      setCartas((l) => l.map((c) => (c.id === carta.id ? { ...c, favorita: !nova } : c)));
    }
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    const limpo = texto.trim();
    if (!limpo || !paraId || !meuId) return;
    setEnviando(true);
    setErro("");
    const { error } = await supabase.from("cartinhas_casa").insert({ de_id: meuId, para_id: paraId, texto: limpo });
    setEnviando(false);
    if (error) {
      console.error(error);
      setErro(`não deu para enviar a cartinha: ${error.message}${error.code ? ` (${error.code})` : ""}`);
      return;
    }
    setTexto("");
    setEnviada(true);
    await carregar();
    setAba("enviadas");
  }

  const lista =
    aba === "recebidas"
      ? recebidas
      : aba === "favoritas"
        ? recebidas.filter((c) => c.favorita)
        : cartas.filter((c) => c.de_id === meuId);

  const abas: Aba[] = ["recebidas", "favoritas", "enviadas", "escrever"];

  return (
    <>
      <div className="lr-linha lr-linha--quebra" role="tablist">
        {abas.map((a) => (
          <button
            key={a}
            role="tab"
            aria-selected={aba === a}
            className={`lr-btn ${aba === a ? "lr-btn--ativo" : ""}`}
            onClick={() => {
              setAba(a);
              setAberta(null);
              setEnviada(false);
            }}
          >
            {a === "escrever" ? "+ escrever" : a}
            {a === "recebidas" && naoLidas > 0 ? ` (${naoLidas})` : ""}
          </button>
        ))}
      </div>

      {erro && <p role="alert" className="lr-erro">{erro}</p>}
      {carregando && <p>abrindo a caixa...</p>}
      {enviada && aba !== "escrever" && <p role="status">✉ cartinha enviada!</p>}

      {aba === "escrever" ? (
        <form className="lr-form" onSubmit={enviar}>
          {!carregando && perfis.filter((p) => p.id !== meuId).length === 0 && (
            <p role="alert" className="lr-erro">
              não encontrei as suas amigas na tabela perfis. ela precisa ter uma linha para cada uma e permitir que
              todas as contas leiam os perfis (veja o supabase/perfis-leitura.sql).
            </p>
          )}
          <label htmlFor="lr-para">para quem?</label>
          <select id="lr-para" className="lr-campo" value={paraId} onChange={(e) => setParaId(e.target.value)}>
            {perfis
              .filter((p) => p.id !== meuId)
              .map((p) => (
                <option key={p.id} value={p.id}>{nome(p.id)}</option>
              ))}
          </select>
          <label htmlFor="lr-texto-carta">sua cartinha</label>
          <textarea
            id="lr-texto-carta"
            className="lr-notas"
            value={texto}
            maxLength={2000}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="escreva com carinho..."
          />
          <button className="lr-btn lr-btn--ativo" type="submit" disabled={enviando || !texto.trim() || !paraId}>
            {enviando ? "enviando..." : "enviar cartinha ✉"}
          </button>
        </form>
      ) : (
        <>
          {!carregando && lista.length === 0 && !erro && <p className="lr-ajuda">nenhuma cartinha aqui ainda.</p>}
          <div className="lr-lista">
            {lista.map((c) => (
              <div key={c.id} className="lr-cartao">
                <button className="lr-carta-topo" onClick={() => abrirCarta(c)} aria-expanded={aberta === c.id}>
                  <span>
                    {c.para_id === meuId ? `de ${nome(c.de_id)}` : `para ${nome(c.para_id)}`}
                    {c.para_id === meuId && !c.lida ? " ● nova" : ""}
                  </span>
                  <span className="lr-ajuda">{dataBonita(c.criado_em)}</span>
                </button>
                {aberta === c.id && (
                  <div className="lr-carta-corpo">
                    <p>{c.texto}</p>
                    {c.para_id === meuId && (
                      <button className="lr-link-btn" onClick={() => favoritar(c)}>
                        {c.favorita ? "★ tirar das favoritas" : "☆ guardar nas favoritas"}
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}