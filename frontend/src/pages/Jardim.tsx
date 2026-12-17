import { useCallback, useEffect, useMemo, useState } from "react";
import { usuarios } from "../config/usuarios";
import { supabase } from "../lib/supabase";
import { useIdentidades } from "../lib/identidade";
import { useMovel } from "../lib/useMovel";
import PalcoRolavel from "../components/PalcoRolavel";
import Buque, { type ItemBuque } from "../components/Buque";
import "../styles/lisa-room.css";
import "../styles/jardim.css";

type FlorId = "miosotis" | "gladiolo" | "gipso" | "violeta" | "clematis";
type Planta = {
  id: string; canteiro: number; plantador_id: string; flor: FlorId;
  regas: number; ultima_rega: string | null; criada_em: string;
};
type Perfil = { id: string; nome: string };
type Presente = { id: string; flor: FlorId; de_id: string; para_id: string; bilhete: string | null; criado_em: string; lido: boolean };
type Guardada = { id: string; flor: FlorId; criado_em: string };
type BuqueSalvo = { id: string; nome: string; itens: ItemBuque[]; criado_em: string };
type PresenteBuque = { id: string; nome: string; itens: ItemBuque[]; de_id: string; bilhete: string | null; criado_em: string; lido: boolean };
type Canteiro = { n: number; x: number; y: number; w: number; h: number };
type Modal = { tipo: "plantar"; canteiro: number } | { tipo: "presente"; planta: Planta } | { tipo: "presente_guardada"; item: Guardada } | null;

const FLORES: { id: FlorId; nome: string; frase: string }[] = [
  {
    id: "miosotis",
    nome: "miosótis",
    frase: "Lhe enviando miosótis\nPara me ajudar a lembrar\nQuerida, por favor não me esqueças\nEu quero que você se lembre"
  },
  {
    id: "gladiolo",
    nome: "gladíolo",
    frase: "Gladíolo, o nome de uma flor\nLembre-se dela, está bem?\nMesmo que todo o resto mude\nEla renascerá"
  },
  {
    id: "gipso",
    nome: "gipso",
    frase: "Abra os braços e cruze o caminho\nDe repente, aquele sol que brilha\nSe projeta no seu coração\nVocê é como um pequeno gipso que não murcha"
  },
  {
    id: "violeta",
    nome: "violeta",
    frase: "Violeta, adorável criatura\nMinha deusa em miniatura\nVou te abrir meu coração"
  },
  {
    id: "clematis",
    nome: "clemátis",
    frase: "Ó minha clematis\nA esperança que floresceu no abismo\nÓ minha clematis\nEsteja sempre ao meu lado"
  },
];

// posições em % da imagem do jardim (1600 × 1018)
const CANTEIROS: Canteiro[] = [
  { n: 1, x: 14.94, y: 42.93, w: 15.56, h: 10.12 },
  { n: 2, x: 42.25, y: 42.93, w: 15.56, h: 10.12 },
  { n: 3, x: 69.5, y: 42.93, w: 15.56, h: 10.12 },
  { n: 4, x: 14.94, y: 64.64, w: 15.56, h: 10.12 },
  { n: 5, x: 42.25, y: 64.64, w: 15.56, h: 10.12 },
  { n: 6, x: 69.5, y: 64.64, w: 15.56, h: 10.12 },
  { n: 7, x: 25.13, y: 82.91, w: 16.71, h: 15.32 },
  { n: 8, x: 41.84, y: 82.91, w: 16.71, h: 15.32 },
  { n: 9, x: 58.55, y: 82.91, w: 16.71, h: 15.32 },
];

const ESTAGIOS = ["semente", "broto", "botao", "florida"] as const;
const caminhoSprite = (flor: FlorId, regas: number) => `/jardim/flores/${flor}-${ESTAGIOS[Math.min(regas, 3)]}.png`;
const hojeLocal = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

interface JardimProps { voltarParaSala: () => void }

export default function Jardim({ voltarParaSala }: JardimProps) {
  const movel = useMovel();
  const { identidades } = useIdentidades();
  const [minhaAuthId, setMinhaAuthId] = useState("");
  const [perfis, setPerfis] = useState<Perfil[]>([]);
  const [plantas, setPlantas] = useState<Planta[]>([]);
  const [presentes, setPresentes] = useState<Presente[]>([]);
  const [guardadas, setGuardadas] = useState<Guardada[]>([]);
  const [buques, setBuques] = useState<BuqueSalvo[]>([]);
  const [buquesRecebidos, setBuquesRecebidos] = useState<PresenteBuque[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [menu, setMenu] = useState<number | null>(null);
  const [confirmandoRetirar, setConfirmandoRetirar] = useState(false);
  const [modal, setModal] = useState<Modal>(null);
  const [florEscolhida, setFlorEscolhida] = useState<FlorId | null>(null);
  const [destinatario, setDestinatario] = useState("");
  const [bilhete, setBilhete] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [abaInventario, setAbaInventario] = useState(false);
  const [montandoBuque, setMontandoBuque] = useState(false);
  const [itensBuque, setItensBuque] = useState<ItemBuque[]>([]);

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
    const [{ data: auth }, { data: ps, error: erroPerfis }, { data: flores, error: erroFlores }, { data: recebidos, error: erroPresentes }, { data: guardadasDb, error: erroGuardadas }, { data: buquesDb, error: erroBuques }, { data: buquesPresentesDb, error: erroBuquesPresentes }] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from("perfis").select("id, nome"),
      supabase.from("jardim_plantas").select("id, canteiro, plantador_id, flor, regas, ultima_rega, criada_em").is("colhida_em", null).order("canteiro"),
      supabase.from("jardim_presentes").select("id, flor, de_id, para_id, bilhete, criado_em, lido").eq("para_id", (await supabase.auth.getUser()).data.user?.id ?? "").order("criado_em", { ascending: false }),
      supabase.from("jardim_inventario").select("id, flor, criado_em").is("usada_em", null).order("criado_em", { ascending: false }),
      supabase.from("jardim_buques").select("id, nome, itens, criado_em").eq("dono_id", (await supabase.auth.getUser()).data.user?.id ?? "").is("usado_em", null).order("criado_em", { ascending: false }),
      supabase.from("jardim_presentes_buques").select("id, nome, itens, de_id, bilhete, criado_em, lido").eq("para_id", (await supabase.auth.getUser()).data.user?.id ?? "").order("criado_em", { ascending: false }),
    ]);
    if (erroPerfis || erroFlores || erroPresentes || erroGuardadas || erroBuques || erroBuquesPresentes) {
      setErro("Não foi possível carregar o jardim. Confira se o script do jardim já foi executado no Supabase.");
      console.error(erroPerfis || erroFlores || erroPresentes || erroGuardadas);
    }
    setMinhaAuthId(auth.user?.id ?? "");
    setPerfis((ps ?? []) as Perfil[]);
    setPlantas((flores ?? []) as Planta[]);
    setPresentes((recebidos ?? []) as Presente[]);
    setGuardadas((guardadasDb ?? []) as Guardada[]);
    setBuques((buquesDb ?? []) as BuqueSalvo[]);
    setBuquesRecebidos((buquesPresentesDb ?? []) as PresenteBuque[]);
    setCarregando(false);
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  // flor que saiu do inventário (presenteada em outra aba, por exemplo) sai também do buquê
  useEffect(() => {
    if (carregando) return;
    setItensBuque((a) => (a.every((i) => guardadas.some((g) => g.id === i.id)) ? a : a.filter((i) => guardadas.some((g) => g.id === i.id))));
  }, [guardadas, carregando]);

  useEffect(() => {
    const canal = supabase.channel("jardim-compartilhado")
      .on("postgres_changes", { event: "*", schema: "public", table: "jardim_plantas" }, () => { void carregar(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "jardim_presentes" }, () => { void carregar(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "jardim_inventario" }, () => { void carregar(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "jardim_buques" }, () => { void carregar(); })
      .on("postgres_changes", { event: "*", schema: "public", table: "jardim_presentes_buques" }, () => { void carregar(); })
      .subscribe();
    return () => { void supabase.removeChannel(canal); };
  }, [carregar]);

  useEffect(() => {
    if (menu === null) return;
    const fora = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest(".jardim-menu, .jardim-canteiro")) setMenu(null);
    };
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(null); };
    document.addEventListener("pointerdown", fora);
    window.addEventListener("keydown", tecla);
    return () => { document.removeEventListener("pointerdown", fora); window.removeEventListener("keydown", tecla); };
  }, [menu]);

  useEffect(() => { setConfirmandoRetirar(false); }, [menu]);

  const plantaDoCanteiro = (n: number) => plantas.find((p) => p.canteiro === n);
  const podeRegar = (p: Planta) => p.regas < 3 && p.ultima_rega !== hojeLocal();
  const nomeFlor = (id: FlorId) => FLORES.find((f) => f.id === id)?.nome ?? id;
  const comSede = plantas.filter(podeRegar).length;
  const novos = presentes.filter((p) => !p.lido).length;
  const canteiroDoMenu = CANTEIROS.find((c) => c.n === menu);
  const plantaDoMenu = menu ? plantaDoCanteiro(menu) : undefined;
  const fecharModal = () => { setModal(null); setFlorEscolhida(null); setDestinatario(""); setBilhete(""); setErro(""); };

  function clicarCanteiro(n: number) {
    setErro("");
    if (plantaDoCanteiro(n)) { setMenu(menu === n ? null : n); return; }
    setMenu(null); setFlorEscolhida(null); setModal({ tipo: "plantar", canteiro: n });
  }

  async function plantar(flor: FlorId) {
    if (modal?.tipo !== "plantar" || !minhaAuthId) return;
    setEnviando(true); setErro("");
    const { error: e } = await supabase.from("jardim_plantas").insert({ canteiro: modal.canteiro, plantador_id: minhaAuthId, flor, regas: 0 });
    setEnviando(false);
    if (e) { setErro(e.code === "23505" ? "Este canteiro acabou de ser ocupado." : "Não foi possível plantar. Tente novamente."); console.error(e); return; }
    fecharModal(); await carregar();
  }

  async function regar(p: Planta) {
    setEnviando(true); setErro("");
    const { data, error: e } = await supabase.rpc("regar_planta_jardim", { p_planta_id: p.id });
    setEnviando(false); setMenu(null);
    if (e) { setErro(e.message.includes("ja_regada") ? "Essa flor já recebeu água hoje. Volte amanhã!" : "Não foi possível regar a flor."); console.error(e); return; }
    await carregar();
    if (data?.regas === 3) setErro("A flor abriu! Que linda.");
  }

  async function retirar(p: Planta) {
    setEnviando(true); setErro("");
    const { error: e } = await supabase.rpc("retirar_planta_jardim", { p_planta_id: p.id });
    setEnviando(false); setMenu(null);
    if (e) { setErro("Não foi possível retirar a planta. Só quem plantou pode retirar."); console.error(e); return; }
    await carregar();
  }

  async function guardar(p: Planta) {
    setEnviando(true); setErro("");
    const { error: e } = await supabase.rpc("guardar_planta_jardim", { p_planta_id: p.id });
    setEnviando(false); setMenu(null);
    if (e) {
      const msg = e.message ?? "";
      setErro(
        msg.includes("nao_florida") ? "Essa flor ainda não abriu." :
        msg.includes("nao_e_a_dona") ? "Só quem plantou pode guardar a flor." :
        msg.includes("guardar_planta_jardim") || e.code === "PGRST202" ? "A função de guardar ainda não existe no Supabase. Rode o script guardar_planta_jardim.sql." :
        `Não foi possível guardar a flor: ${msg}`
      );
      console.error(e);
      return;
    }
    await carregar();
    setErro("Flor guardada no inventário.");
  }

  function abrirPresente(p: Planta) {
    setMenu(null); setErro("");
    setDestinatario(perfis.find((x) => x.id !== minhaAuthId)?.id ?? "");
    setModal({ tipo: "presente", planta: p });
  }

  function abrirPresenteGuardada(item: Guardada) {
    setAbaInventario(false); setErro("");
    setDestinatario(perfis.find((x) => x.id !== minhaAuthId)?.id ?? "");
    setModal({ tipo: "presente_guardada", item });
  }

  async function presentear() {
    if ((modal?.tipo !== "presente" && modal?.tipo !== "presente_guardada") || !destinatario) return;
    setEnviando(true); setErro("");
    const { error: e } = modal.tipo === "presente"
      ? await supabase.rpc("presentear_planta_jardim", { p_planta_id: modal.planta.id, p_para_id: destinatario, p_bilhete: bilhete.trim() || null })
      : await supabase.rpc("presentear_guardada_jardim", { p_item_id: modal.item.id, p_para_id: destinatario, p_bilhete: bilhete.trim() || null });
    setEnviando(false);
    if (e) { setErro("Não foi possível enviar o presente. Tente novamente."); console.error(e); return; }
    fecharModal(); await carregar();
  }

  async function guardarBuque(nome: string, itens: ItemBuque[]) {
    if (!itens.length) return;
    setErro("");
    setEnviando(true);
    const { error: e } = await supabase.rpc("guardar_buque_jardim", {
      p_nome: nome,
      p_itens: itens,
      p_item_ids: itens.map((i) => i.id),
    });
    setEnviando(false);
    if (e) {
      console.error(e);
      setErro(e.message.includes("flores_insuficientes") ? "Algumas flores não estão mais disponíveis. Atualize o inventário." : "Não foi possível guardar o buquê. Confira se o SQL dos buquês foi executado.");
      return;
    }
    setItensBuque([]);
    setMontandoBuque(false);
    await carregar();
    setErro("Seu buquê foi guardado! As flores foram usadas na montagem.");
  }

  function abrirPresenteBuque(item: BuqueSalvo) {
    setAbaInventario(false);
    setDestinatario(perfis.find((x) => x.id !== minhaAuthId)?.id ?? "");
    setBilhete("");
    setModalBuquePresente(item);
  }

  const [modalBuquePresente, setModalBuquePresente] = useState<BuqueSalvo | null>(null);

  async function presentearBuque() {
    if (!modalBuquePresente || !destinatario) return;
    setEnviando(true); setErro("");
    const { error: e } = await supabase.rpc("presentear_buque_jardim", {
      p_buque_id: modalBuquePresente.id,
      p_para_id: destinatario,
      p_bilhete: bilhete.trim() || null,
    });
    setEnviando(false);
    if (e) { setErro("Não foi possível enviar o buquê. Ele pode já ter sido presenteado."); console.error(e); return; }
    setModalBuquePresente(null); setDestinatario(""); setBilhete("");
    await carregar();
  }

  async function marcarPresenteLido(presente: Presente) {
    if (presente.lido) return;
    const { error: e } = await supabase.from("jardim_presentes").update({ lido: true }).eq("id", presente.id);
    if (!e) await carregar();
  }

  const topo = (
    <header className="jardim-topo">
      <button className="jardim-inventario jardim-inventario--buque" onClick={() => setMontandoBuque(true)}> buquê</button>
      <button className="jardim-inventario" onClick={() => setAbaInventario(true)}>
        inventário{novos > 0 && <span>{novos}</span>}
      </button>
    </header>
  );

  return (
    <main className={`jardim-tela ${movel ? "jardim-tela--movel" : ""}`} aria-label="Jardim compartilhado">
      <PalcoRolavel movel={movel} proporcao={1600 / 1018}>
      <div className="jardim-palco">
        <img className="jardim-fundo" src="/comodos/jardim.png" alt="Jardim com canteiros, flores e um portão" />

        <button type="button" className="jardim-portao" onClick={voltarParaSala} aria-label="Voltar para a sala">
          <span className="jardim-rotulo">voltar para a sala</span>
        </button>

        {!movel && topo}

        {CANTEIROS.map((c) => {
          const p = plantaDoCanteiro(c.n);
          return (
            <button key={c.n} className={`jardim-canteiro ${p ? "tem-planta" : ""} ${menu === c.n ? "ativo" : ""}`}
              style={{ left: `${c.x}%`, top: `${c.y}%`, width: `${c.w}%`, height: `${c.h}%` }}
              onClick={() => clicarCanteiro(c.n)}
              aria-label={p ? `${nomeFlor(p.flor)}, plantada por ${nomeDe(p.plantador_id)}` : `canteiro ${c.n}, plantar`}>
              {p ? <img className="jardim-planta" src={caminhoSprite(p.flor, p.regas)} alt="" /> : <span className="jardim-mais">＋</span>}
              {p && <span className="jardim-dono">{nomeDe(p.plantador_id)}</span>}
              {p?.regas === 3 && <span className="jardim-pronta">✿</span>}
            </button>
          );
        })}

        {canteiroDoMenu && plantaDoMenu && (
          <div className={`jardim-menu ${canteiroDoMenu.n >= 7 ? "jardim-menu--acima" : ""}`} role="menu"
            style={{ left: `${canteiroDoMenu.x + canteiroDoMenu.w / 2}%`, top: canteiroDoMenu.n >= 7 ? `${canteiroDoMenu.y + canteiroDoMenu.h * 0.15}%` : `${canteiroDoMenu.y + canteiroDoMenu.h + 0.8}%` }}>
            <strong>{nomeFlor(plantaDoMenu.flor)}</strong>
            <small>de {nomeDe(plantaDoMenu.plantador_id)} · {plantaDoMenu.regas === 3 ? "florida" : `faltam ${3 - plantaDoMenu.regas} regas`}</small>
            <div className="jardim-menu-acoes">
              {plantaDoMenu.regas < 3 && (
                <button className="jardim-acao" role="menuitem" disabled={enviando || !podeRegar(plantaDoMenu)} onClick={() => void regar(plantaDoMenu)}>
                  {podeRegar(plantaDoMenu) ? " regar" : "regada hoje"}
                </button>
              )}
              {plantaDoMenu.regas === 3 && plantaDoMenu.plantador_id === minhaAuthId && (
                <button className="jardim-acao" role="menuitem" onClick={() => abrirPresente(plantaDoMenu)}> presentear</button>
              )}
              {plantaDoMenu.regas === 3 && plantaDoMenu.plantador_id === minhaAuthId && (
                <button className="jardim-acao" role="menuitem" disabled={enviando} onClick={() => void guardar(plantaDoMenu)}> guardar</button>
              )}
              {plantaDoMenu.plantador_id === minhaAuthId && (confirmandoRetirar
                ? <button className="jardim-acao jardim-acao--perigo" role="menuitem" disabled={enviando} onClick={() => void retirar(plantaDoMenu)}>tem certeza?</button>
                : <button className="jardim-acao" role="menuitem" onClick={() => setConfirmandoRetirar(true)}> retirar</button>)}
            </div>
            {plantaDoMenu.regas === 3 && plantaDoMenu.plantador_id !== minhaAuthId && <em>só quem plantou pode presentear</em>}
          </div>
        )}

        <div className="jardim-titulo"><h1>jardim</h1><p>{comSede} {comSede === 1 ? "planta" : "plantas"} com sede</p></div>
      </div>
      </PalcoRolavel>

      {movel && topo}

      {carregando && <div className="jardim-aviso">regando as informações do jardim...</div>}
      {erro && !modal && <div className="jardim-toast" role="status">{erro}<button onClick={() => setErro("")}>×</button></div>}

      {modal && (
        <div className="jardim-modal-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) fecharModal(); }}>
          <section className="jardim-modal" role="dialog" aria-modal="true" aria-labelledby="jardim-modal-titulo">
            <header><h2 id="jardim-modal-titulo">{modal.tipo === "plantar" ? "plantar uma semente" : `presentear ${nomeFlor(modal.tipo === "presente" ? modal.planta.flor : modal.item.flor)}`}</h2><button className="jardim-fechar" onClick={fecharModal} aria-label="Fechar">×</button></header>
            <div className="jardim-modal-corpo">
              {erro && <p className="jardim-erro" role="alert">{erro}</p>}
              {modal.tipo === "plantar" && !florEscolhida && <>
                <p>qual semente vai neste canteiro? regue uma vez por dia: com 3 regas ela abre.</p>
                <div className="jardim-sementes">{FLORES.map((f) => <button key={f.id} className="jardim-semente" onClick={() => setFlorEscolhida(f.id)}><img src={caminhoSprite(f.id, 3)} alt=""/><strong>{f.nome}</strong><span>“{f.frase}”</span></button>)}</div>
              </>}
              {modal.tipo === "plantar" && florEscolhida && <div className="jardim-confirmar-semente"><img src={caminhoSprite(florEscolhida, 3)} alt=""/><p>plantar {nomeFlor(florEscolhida)} neste canteiro?</p><button className="jardim-primario" disabled={enviando} onClick={() => void plantar(florEscolhida)}>plantar ♡</button><button className="jardim-secundario" onClick={() => setFlorEscolhida(null)}>escolher outra</button></div>}
              {modal.tipo !== "plantar" && <div className="jardim-presente-form">
                <label>para quem?<select value={destinatario} onChange={(e) => setDestinatario(e.target.value)}>{perfis.filter((p) => p.id !== minhaAuthId).map((p) => <option key={p.id} value={p.id}>{nomeDe(p.id)}</option>)}</select></label>
                <label>um bilhetinho (opcional)<textarea maxLength={140} value={bilhete} onChange={(e) => setBilhete(e.target.value)} placeholder="escreva com carinho..."/><small>{bilhete.length}/140</small></label>
                <button className="jardim-primario" disabled={enviando || !destinatario} onClick={() => void presentear()}>colher e enviar</button>
                <button className="jardim-secundario" onClick={fecharModal}>cancelar</button>
              </div>}
            </div>
          </section>
        </div>
      )}

      {modalBuquePresente && <div className="jardim-modal-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) setModalBuquePresente(null); }}><section className="jardim-modal" role="dialog" aria-modal="true"><header><h2>presentear buquê</h2><button className="jardim-fechar" onClick={() => setModalBuquePresente(null)}>×</button></header><div className="jardim-modal-corpo"><p><strong>{modalBuquePresente.nome}</strong> · {modalBuquePresente.itens.length} flores</p><label className="jardim-presente-form">para quem?<select value={destinatario} onChange={(e) => setDestinatario(e.target.value)}>{perfis.filter((p) => p.id !== minhaAuthId).map((p) => <option key={p.id} value={p.id}>{nomeDe(p.id)}</option>)}</select></label><label className="jardim-presente-form">um bilhetinho (opcional)<textarea maxLength={140} value={bilhete} onChange={(e) => setBilhete(e.target.value)} placeholder="escreva com carinho..."/></label><button className="jardim-primario" disabled={enviando || !destinatario} onClick={() => void presentearBuque()}>enviar buquê</button></div></section></div>}

      {montandoBuque && <div className="jardim-modal-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) setMontandoBuque(false); }}><section className="jardim-modal jardim-modal--buque" role="dialog" aria-modal="true" aria-labelledby="jardim-buque-titulo"><header><h2 id="jardim-buque-titulo">montar um buquê</h2><button className="jardim-fechar" onClick={() => setMontandoBuque(false)} aria-label="Fechar">×</button></header><div className="jardim-modal-corpo"><Buque colhidas={guardadas} itens={itensBuque} setItens={setItensBuque} nomeFlor={(id) => nomeFlor(id as FlorId)} fechar={() => setMontandoBuque(false)} salvar={guardarBuque} /></div></section></div>}

      {abaInventario && <div className="jardim-modal-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) setAbaInventario(false); }}><section className="jardim-modal jardim-modal--presentes" role="dialog" aria-modal="true" aria-labelledby="jardim-inventario-titulo"><header><h2 id="jardim-inventario-titulo">inventário</h2><button className="jardim-fechar" onClick={() => setAbaInventario(false)} aria-label="Fechar">×</button></header><div className="jardim-modal-corpo">{guardadas.length > 0 && <><h3 className="jardim-inv-titulo">guardadas</h3>{guardadas.map((g) => <article className="jardim-presente jardim-presente--guardada" key={g.id}><img src={caminhoSprite(g.flor, 3)} alt=""/><div><strong>{nomeFlor(g.flor)}</strong><small>{new Date(g.criado_em).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}</small><button className="jardim-acao" onClick={() => abrirPresenteGuardada(g)}> presentear</button></div></article>)}</>}{buques.length > 0 && <section className="colecao-buques"><div className="colecao-buques-cabecalho"><div><span className="colecao-kicker">FEITOS COM CARINHO</span><h3 className="jardim-inv-titulo">minha coleção</h3></div><span className="colecao-contagem">{buques.length} {buques.length === 1 ? "arranjo" : "arranjos"}</span></div><div className="colecao-buques-grade">{buques.map((b, indice) => <article className="colecao-buque-card" key={b.id}><div className="colecao-buque-arte"><span className="colecao-buque-numero">{String(indice + 1).padStart(2, "0")}</span><div className="jardim-buque-mini">{b.itens.slice(0, 7).map((i, n) => <img key={`${i.id}-${n}`} src={caminhoSprite(i.flor as FlorId, 3)} alt=""/> )}</div><span className="colecao-buque-qtd">{b.itens.length} flores</span></div><div className="colecao-buque-info"><strong>{b.nome}</strong><small>{new Date(b.criado_em).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })}</small><button className="colecao-buque-presente" onClick={() => abrirPresenteBuque(b)}>presentear <span>↗</span></button></div></article>)}</div></section>}{(presentes.length > 0 || buquesRecebidos.length > 0) && <h3 className="jardim-inv-titulo">recebidas</h3>}{guardadas.length === 0 && buques.length === 0 && presentes.length === 0 && buquesRecebidos.length === 0 ? <p>ainda não tem flores por aqui. ♡</p> : presentes.map((p) => <article className={`jardim-presente ${p.lido ? "" : "jardim-presente--novo"}`} key={p.id} onClick={() => void marcarPresenteLido(p)}><img src={caminhoSprite(p.flor, 3)} alt=""/><div><strong>{nomeFlor(p.flor)} de {nomeDe(p.de_id)}</strong>{!p.lido && <span className="jardim-novo">● novo</span>}<small>{new Date(p.criado_em).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}</small>{p.bilhete && <blockquote>{p.bilhete}</blockquote>}</div></article>)}{buquesRecebidos.map((b) => <article className={`jardim-presente jardim-presente--buque ${b.lido ? "" : "jardim-presente--novo"}`} key={b.id}><div className="jardim-buque-mini">{b.itens.slice(0, 4).map((i, n) => <img key={`${i.id}-${n}`} src={caminhoSprite(i.flor as FlorId, 3)} alt=""/> )}</div><div><strong>{b.nome} de {nomeDe(b.de_id)}</strong>{!b.lido && <span className="jardim-novo">● novo</span>}<small>{b.itens.length} flores · {new Date(b.criado_em).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}</small>{b.bilhete && <blockquote>{b.bilhete}</blockquote>}</div></article>)}</div></section></div>}
    </main>
  );
}
