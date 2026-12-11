import { useCallback, useEffect, useMemo, useState } from "react";
import { usuarios } from "../config/usuarios";
import { supabase } from "../lib/supabase";
import { useIdentidades } from "../lib/identidade";
import "../styles/jardim.css";

type FlorId = "miosotis" | "gladiolo" | "mosquitinho" | "violeta" | "clematite";
type Planta = {
  id: string; canteiro: number; plantador_id: string; flor: FlorId;
  regas: number; ultima_rega: string | null; criada_em: string;
};
type Perfil = { id: string; nome: string };
type Presente = { id: string; flor: FlorId; de_id: string; para_id: string; bilhete: string | null; criado_em: string; lido: boolean };

const FLORES: { id: FlorId; nome: string; frase: string }[] = [
  { id: "miosotis", nome: "miosótis", frase: "para lembrar de você" },
  { id: "gladiolo", nome: "gladíolo", frase: "você é uma pessoa e tanto" },
  { id: "mosquitinho", nome: "mosquitinho", frase: "carinho sem motivo nenhum" },
  { id: "violeta", nome: "violeta", frase: "amizade para a vida toda" },
  { id: "clematite", nome: "clematite", frase: "coragem e brilho" },
];
const CANTEIROS = [1, 2, 3, 4, 5, 6];
const ESTAGIOS = ["semente", "broto", "botao", "florida"] as const;
const caminhoSprite = (flor: FlorId, regas: number) => `/jardim/flores/${flor}-${ESTAGIOS[Math.min(regas, 3)]}.png`;
const hojeLocal = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

interface JardimProps { voltarParaSala: () => void }

export default function Jardim({ voltarParaSala }: JardimProps) {
  const { identidades } = useIdentidades();
  const [minhaAuthId, setMinhaAuthId] = useState("");
  const [perfis, setPerfis] = useState<Perfil[]>([]);
  const [plantas, setPlantas] = useState<Planta[]>([]);
  const [presentes, setPresentes] = useState<Presente[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [canteiroAtivo, setCanteiroAtivo] = useState<number | null>(null);
  const [florEscolhida, setFlorEscolhida] = useState<FlorId | null>(null);
  const [destinatario, setDestinatario] = useState("");
  const [bilhete, setBilhete] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [abaPresentes, setAbaPresentes] = useState(false);

  const perfilPorId = useMemo(() => new Map(perfis.map((p) => [p.id, p])), [perfis]);
  const usuarioInternoPorAuth = useMemo(() => {
    const mapa = new Map<string, string>();
    for (const p of perfis) {
      const usuario = usuarios.find((u) => u.nome.toLocaleLowerCase("pt-BR") === p.nome.toLocaleLowerCase("pt-BR"));
      if (usuario) mapa.set(p.id, usuario.id);
    }
    return mapa;
  }, [perfis]);
  const nomeDe = (authId: string) => {
    const base = perfilPorId.get(authId)?.nome ?? "alguém da casa";
    const interno = usuarioInternoPorAuth.get(authId);
    return (interno && identidades[interno]?.nome) || base;
  };

  const carregar = useCallback(async () => {
    setErro("");
    const [{ data: auth }, { data: ps, error: erroPerfis }, { data: flores, error: erroFlores }, { data: recebidos, error: erroPresentes }] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from("perfis").select("id, nome"),
      supabase.from("jardim_plantas").select("id, canteiro, plantador_id, flor, regas, ultima_rega, criada_em").is("colhida_em", null).order("canteiro"),
      supabase.from("jardim_presentes").select("id, flor, de_id, para_id, bilhete, criado_em, lido").eq("para_id", (await supabase.auth.getUser()).data.user?.id ?? "").order("criado_em", { ascending: false }),
    ]);
    if (erroPerfis || erroFlores || erroPresentes) {
      setErro("Não foi possível carregar o jardim. Confira se o script do jardim já foi executado no Supabase.");
      console.error(erroPerfis || erroFlores || erroPresentes);
    }
    setMinhaAuthId(auth.user?.id ?? "");
    setPerfis((ps ?? []) as Perfil[]);
    setPlantas((flores ?? []) as Planta[]);
    setPresentes((recebidos ?? []) as Presente[]);
    setCarregando(false);
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  useEffect(() => {
    const canal = supabase.channel("jardim-compartilhado")
      .on("postgres_changes", { event: "*", schema: "public", table: "jardim_plantas" }, () => { void carregar(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "jardim_presentes" }, () => { void carregar(); })
      .subscribe();
    return () => { void supabase.removeChannel(canal); };
  }, [carregar]);

  const plantaDoCanteiro = (n: number) => plantas.find((p) => p.canteiro === n);
  const plantaSelecionada = canteiroAtivo ? plantaDoCanteiro(canteiroAtivo) : undefined;
  const podeRegar = (p: Planta) => p.regas < 3 && p.ultima_rega !== hojeLocal();
  const nomeFlor = (id: FlorId) => FLORES.find((f) => f.id === id)?.nome ?? id;

  async function plantar(flor: FlorId) {
    if (!canteiroAtivo || !minhaAuthId) return;
    setEnviando(true); setErro("");
    const { error: e } = await supabase.from("jardim_plantas").insert({ canteiro: canteiroAtivo, plantador_id: minhaAuthId, flor, regas: 0 });
    setEnviando(false);
    if (e) { setErro(e.code === "23505" ? "Este canteiro acabou de ser ocupado." : "Não foi possível plantar. Tente novamente."); console.error(e); return; }
    setFlorEscolhida(null); setCanteiroAtivo(null); await carregar();
  }

  async function regar(p: Planta) {
    setEnviando(true); setErro("");
    const { data, error: e } = await supabase.rpc("regar_planta_jardim", { p_planta_id: p.id });
    setEnviando(false);
    if (e) { setErro(e.message.includes("ja_regada") ? "Essa flor já recebeu água hoje. Volte amanhã!" : "Não foi possível regar a flor."); console.error(e); return; }
    await carregar();
    if (data?.regas === 3) setErro("A flor abriu! Que linda. 🌸");
  }

  async function presentear() {
    if (!plantaSelecionada || !destinatario) return;
    setEnviando(true); setErro("");
    const { error: e } = await supabase.rpc("presentear_planta_jardim", {
      p_planta_id: plantaSelecionada.id, p_para_id: destinatario, p_bilhete: bilhete.trim() || null,
    });
    setEnviando(false);
    if (e) { setErro("Não foi possível enviar o presente. Confira se a flor está florida e tente novamente."); console.error(e); return; }
    setCanteiroAtivo(null); setDestinatario(""); setBilhete(""); await carregar();
  }

  async function marcarPresenteLido(presente: Presente) {
    if (presente.lido) return;
    const { error: e } = await supabase.from("jardim_presentes").update({ lido: true }).eq("id", presente.id);
    if (!e) await carregar();
  }

  return (
    <main className="jardim-tela" aria-label="Jardim compartilhado">
      <div className="jardim-palco">
        <img className="jardim-fundo" src="/comodos/jardim.png" alt="Jardim com canteiros, flores e um portão" />
        <header className="jardim-topo">
          <button className="jardim-botao" onClick={voltarParaSala}>← voltar para a sala</button>
          <div className="jardim-acoes-topo">
            <button className="jardim-botao" onClick={async () => { for (const p of plantas.filter(podeRegar)) await regar(p); }}>💧 regar todas ({plantas.filter(podeRegar).length})</button>
            <button className="jardim-botao" onClick={() => setAbaPresentes(true)}>🎁 presentes ({presentes.filter((p) => !p.lido).length} novos)</button>
            <button className="jardim-botao" onClick={voltarParaSala}>sair do jardim</button>
          </div>
        </header>

        {CANTEIROS.map((n) => {
          const p = plantaDoCanteiro(n);
          return (
            <button key={n} className={`jardim-canteiro jardim-canteiro--${n} ${p ? "tem-planta" : ""}`} onClick={() => { setCanteiroAtivo(n); setFlorEscolhida(null); setErro(""); }} aria-label={p ? `${nomeFlor(p.flor)}, plantada por ${nomeDe(p.plantador_id)}` : `canteiro ${n}, plantar`}>
              {p ? <img className="jardim-planta" src={caminhoSprite(p.flor, p.regas)} alt="" /> : <span className="jardim-mais">＋</span>}
              {p && <span className="jardim-dono">{nomeDe(p.plantador_id)}</span>}
              {p?.regas === 3 && <span className="jardim-pronta">✿</span>}
            </button>
          );
        })}

        <div className="jardim-titulo"><h1>jardim</h1><p>{plantas.filter(podeRegar).length} {plantas.filter(podeRegar).length === 1 ? "planta" : "plantas"} com sede</p></div>
        <div className="jardim-rodape">um cantinho cultivado pelas três ♡</div>
      </div>

      {carregando && <div className="jardim-aviso">regando as informações do jardim...</div>}
      {erro && !canteiroAtivo && <div className="jardim-toast" role="status">{erro}<button onClick={() => setErro("")}>×</button></div>}

      {canteiroAtivo !== null && (
        <div className="jardim-modal-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) setCanteiroAtivo(null); }}>
          <section className="jardim-modal" role="dialog" aria-modal="true" aria-labelledby="jardim-modal-titulo">
            <header><h2 id="jardim-modal-titulo">{plantaSelecionada ? nomeFlor(plantaSelecionada.flor) : "plantar uma semente"}</h2><button className="jardim-fechar" onClick={() => setCanteiroAtivo(null)} aria-label="Fechar">×</button></header>
            <div className="jardim-modal-corpo">
              {erro && <p className="jardim-erro" role="alert">{erro}</p>}
              {!plantaSelecionada && !florEscolhida && <>
                <p>qual semente vai neste canteiro? regue uma vez por dia: com 3 regas ela abre.</p>
                <div className="jardim-sementes">{FLORES.map((f) => <button key={f.id} className="jardim-semente" onClick={() => setFlorEscolhida(f.id)}><img src={caminhoSprite(f.id, 3)} alt=""/><strong>{f.nome}</strong><span>“{f.frase}”</span></button>)}</div>
              </>}
              {!plantaSelecionada && florEscolhida && <div className="jardim-confirmar-semente"><img src={caminhoSprite(florEscolhida, 3)} alt=""/><p>plantar {nomeFlor(florEscolhida)} neste canteiro?</p><button className="jardim-primario" disabled={enviando} onClick={() => void plantar(florEscolhida)}>plantar ♡</button><button className="jardim-secundario" onClick={() => setFlorEscolhida(null)}>escolher outra</button></div>}
              {plantaSelecionada && <div className="jardim-detalhe-planta">
                <img src={caminhoSprite(plantaSelecionada.flor, plantaSelecionada.regas)} alt={nomeFlor(plantaSelecionada.flor)} />
                <div><strong>{plantaSelecionada.regas === 3 ? "florida" : `${3 - plantaSelecionada.regas} rega(s) até florescer`}</strong><p>plantada por {nomeDe(plantaSelecionada.plantador_id)}</p><p className="jardim-frase">“{FLORES.find((f) => f.id === plantaSelecionada.flor)?.frase}”</p>
                  {plantaSelecionada.regas < 3 && <button className="jardim-primario" disabled={enviando || !podeRegar(plantaSelecionada)} onClick={() => void regar(plantaSelecionada)}>{podeRegar(plantaSelecionada) ? "💧 regar" : "já regada hoje"}</button>}
                  {plantaSelecionada.regas === 3 && plantaSelecionada.plantador_id === minhaAuthId && <button className="jardim-primario" onClick={() => { setDestinatario(perfis.find((p) => p.id !== minhaAuthId)?.id ?? ""); setFlorEscolhida(null); }}>🎁 presentear alguém</button>}
                  {plantaSelecionada.regas === 3 && plantaSelecionada.plantador_id !== minhaAuthId && <p className="jardim-aviso-dono">a flor está linda! quem plantou foi {nomeDe(plantaSelecionada.plantador_id)}. só essa pessoa pode colher e presentear.</p>}
                </div>
              </div>}
              {plantaSelecionada && plantaSelecionada.regas === 3 && plantaSelecionada.plantador_id === minhaAuthId && destinatario && <div className="jardim-presente-form"><label>para quem?<select value={destinatario} onChange={(e) => setDestinatario(e.target.value)}>{perfis.filter((p) => p.id !== minhaAuthId).map((p) => <option key={p.id} value={p.id}>{nomeDe(p.id)}</option>)}</select></label><label>um bilhetinho (opcional)<textarea maxLength={140} value={bilhete} onChange={(e) => setBilhete(e.target.value)} placeholder="escreva com carinho..."/><small>{bilhete.length}/140</small></label><button className="jardim-primario" disabled={enviando || !destinatario} onClick={() => void presentear()}>colher e enviar 🎁</button><button className="jardim-secundario" onClick={() => setDestinatario("")}>voltar</button></div>}
            </div>
          </section>
        </div>
      )}

      {abaPresentes && <div className="jardim-modal-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) setAbaPresentes(false); }}><section className="jardim-modal jardim-modal--presentes" role="dialog" aria-modal="true" aria-labelledby="jardim-presentes-titulo"><header><h2 id="jardim-presentes-titulo">presentes recebidos</h2><button className="jardim-fechar" onClick={() => setAbaPresentes(false)} aria-label="Fechar">×</button></header><div className="jardim-modal-corpo">{presentes.length === 0 ? <p>ainda não chegaram flores por aqui. ♡</p> : presentes.map((p) => <article className={`jardim-presente ${p.lido ? "" : "jardim-presente--novo"}`} key={p.id} onClick={() => void marcarPresenteLido(p)}><img src={caminhoSprite(p.flor, 3)} alt=""/><div><strong>{nomeFlor(p.flor)} de {nomeDe(p.de_id)}</strong>{!p.lido && <span className="jardim-novo">● novo</span>}<small>{new Date(p.criado_em).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}</small>{p.bilhete && <blockquote>{p.bilhete}</blockquote>}</div></article>)}</div></section></div>}
    </main>
  );
}
