import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { supabase } from "../lib/supabase";
import { DadosQuartoProvider, useDado, useEstadoDados } from "../lib/dadosQuarto";
import { PROPORCAO_PADRAO, cenarioDe, layoutPadraoDe, type Area, type IdAcao, type Layout } from "../config/quartos";
import Painel, { tituloDe, type Destino, type IdObjeto } from "./PaineisQuarto";
import PetLayer from "./PetLayer";
import PalcoRolavel, { BarraAtalhos } from "./PalcoRolavel";
import { useMovel } from "../lib/useMovel";
import { preposicaoDo, useIdentidade } from "../lib/identidade";
import "../styles/lisa-room.css";

export type { Destino };

interface Objeto {
  id: IdAcao;
  abaixo?: boolean;
}

// A ordem importa: o que vem depois fica por cima (ex.: o pato fica sobre a cama).
// Os nomes de cada objeto vêm do cenário do quarto (config/quartos.ts).
const OBJETOS: Objeto[] = [
  { id: "todo" }, { id: "sobre" }, { id: "janela" }, { id: "planner" }, { id: "diario" },
  { id: "status" }, { id: "telescopio" }, { id: "pato" }, { id: "bichinhos" }, { id: "correio" },
  { id: "notas" }, { id: "musica" }, { id: "computador" }, { id: "porta" }, { id: "abajur" }, { id: "teto", abaixo: true },
];

const ATALHOS_MOVEL: { id: IdAcao | "luz"; rotulo: string; cor: string }[] = [
  { id: "correio", rotulo: "cartas", cor: "#efe8d8" },
  { id: "todo", rotulo: "tarefas", cor: "#ffd84d" },
  { id: "planner", rotulo: "planner", cor: "#c3a6ff" },
  { id: "notas", rotulo: "notas", cor: "#9a6cff" },
  { id: "diario", rotulo: "diário", cor: "#7fc8a0" },
  { id: "status", rotulo: "celular", cor: "#ff9eae" },
  { id: "sobre", rotulo: "sobre mim", cor: "#8fd3ff" },
  { id: "janela", rotulo: "janela", cor: "#b9a7ff" },
  { id: "telescopio", rotulo: "telescópio", cor: "#ffb86b" },
  { id: "luz", rotulo: "luz", cor: "#fff0a6" },
  { id: "porta", rotulo: "porta", cor: "#d6c7ff" },
];

const MIN = 0.02;
const limitar = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const pct = (n: number) => `${n * 100}%`;

function corrigir(a: Area): Area {
  const w = limitar(a.w, MIN, 1);
  const h = limitar(a.h, MIN, 1);
  return { w, h, x: limitar(a.x, 0, 1 - w), y: limitar(a.y, 0, 1 - h) };
}

interface Efeito {
  id: number;
  x: number;
  y: number;
  txt: string;
  dx: number;
}

interface Arrasto {
  id: IdAcao;
  modo: "mover" | "tamanho";
  x0: number;
  y0: number;
  area0: Area;
}

interface LisaRoomProps {
  usuarioId: string;
  nome?: string;
  imagem: string;
  imagemReserva?: string;
  /** Identidade visual do cômodo; independente do UUID usado para salvar os dados. */
  cenarioId?: "lisa" | "moony" | "nyx";
  aoNavegar?: (destino: Destino) => void;
}

export default function LisaRoom(props: LisaRoomProps) {
  return (
    <DadosQuartoProvider usuarioId={props.usuarioId}>
      <Quarto {...props} />
    </DadosQuartoProvider>
  );
}

const TEXTO_ESTADO = {
  carregando: "",
  salvo: "✓ salvo",
  salvando: "salvando...",
  erro: "não consegui salvar (tentando de novo ao mexer)",
  offline: "sem conta: salvo só neste navegador",
} as const;

function Quarto({ usuarioId, nome = "Lisa", imagem, imagemReserva, cenarioId, aoNavegar = () => {} }: LisaRoomProps) {
  const identidade = cenarioId ?? usuarioId;
  const identidadeAtual = useIdentidade(usuarioId, nome);
  const cenario = cenarioDe(identidade);
  const objetosAtivos = OBJETOS.filter((o) =>
    (identidade === "lisa" ? o.id !== "musica" : o.id !== "computador") && o.id !== "pato" && o.id !== "bichinhos",
  );
  const nomeDe = (id: IdAcao) => cenario.nomes[id];
  const { estado, carregado } = useEstadoDados();
  const [aberto, setAberto] = useState<IdObjeto | null>(null);
  const [src, setSrc] = useState(imagem);
  const [proporcao, setProporcao] = useState(PROPORCAO_PADRAO);
  const [luzApagada, setLuzApagada] = useDado("luz-apagada", false);
  const [status] = useDado("status", "estudando");
  const [frase, setFrase] = useDado("frase", "");
  const chaveLayout = identidade === "lisa" ? "layout" : `layout-${identidade}-v2`;
  const [layoutSalvo, setLayoutSalvo] = useDado<Partial<Layout>>(chaveLayout, {});
  const [camadas, setCamadas] = useDado<IdAcao[]>(`camadas-${identidade}`, objetosAtivos.filter((o) => !o.abaixo).map((o) => o.id));
  const [areaSelecionada, setAreaSelecionada] = useState<IdAcao | null>(null);
  const [rascunho, setRascunho] = useState<Partial<Layout> | null>(null);
  const [editando, setEditando] = useState(false);
  const [editandoFrase, setEditandoFrase] = useState(false);
  const [textoFrase, setTextoFrase] = useState("");
  const [naoLidas, setNaoLidas] = useState(0);
  const [efeitos, setEfeitos] = useState<Efeito[]>([]);
  const [balao, setBalao] = useState("");
  const [telaCheia, setTelaCheia] = useState(false);
  const tela = useRef<HTMLElement>(null);
  const palco = useRef<HTMLDivElement>(null);
  const botaoFechar = useRef<HTMLButtonElement>(null);
  const ultimoFoco = useRef<HTMLElement | null>(null);
  const idEfeito = useRef(0);
  const arrasto = useRef<Arrasto | null>(null);
  const movel = useMovel();

  const padrao = layoutPadraoDe(identidade);
  const layout = (id: IdAcao): Area => (rascunho ?? layoutSalvo)[id] ?? padrao[id];
  const camadasAtuais = [
    ...camadas.filter((id) => objetosAtivos.some((o) => o.id === id && !o.abaixo)),
    ...objetosAtivos.filter((o) => !o.abaixo && !camadas.includes(o.id)).map((o) => o.id),
  ];

  useEffect(() => setSrc(imagem), [imagem]);

  function abrirAtalho(id: IdAcao | "luz", elemento: HTMLElement) {
    if (id === "luz") {
      setLuzApagada((v) => !v);
      return;
    }
    ultimoFoco.current = elemento;
    setAberto(id as IdObjeto);
  }

  // cartas novas: conta as não lidas assim que o quarto abre
  useEffect(() => {
    let ativo = true;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      if (!u.user) return;
      const { count, error } = await supabase
        .from("cartinhas_casa")
        .select("id", { count: "exact", head: true })
        .eq("para_id", u.user.id)
        .eq("lida", false);
      if (ativo && !error) setNaoLidas(count ?? 0);
    })();
    return () => {
      ativo = false;
    };
  }, []);

  useEffect(() => {
    const aoMudar = () => setTelaCheia(document.fullscreenElement === tela.current);
    document.addEventListener("fullscreenchange", aoMudar);
    return () => document.removeEventListener("fullscreenchange", aoMudar);
  }, []);

  useEffect(() => {
    if (!aberto) return;
    botaoFechar.current?.focus();
    const tecla = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") fechar();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  useEffect(() => {
    if (!balao) return;
    const t = window.setTimeout(() => setBalao(""), 1400);
    return () => window.clearTimeout(t);
  }, [balao]);

  function fechar() {
    setAberto(null);
    ultimoFoco.current?.focus();
  }

  function soltar(id: IdAcao, txt: string, quantidade = 4) {
    const a = layout(id);
    const cx = (a.x + a.w / 2) * 100;
    const cy = (a.y + a.h / 2) * 100;
    const novos = Array.from({ length: quantidade }, (_, i) => ({
      id: ++idEfeito.current,
      x: cx + (Math.random() - 0.5) * 6,
      y: cy,
      txt,
      dx: (i - (quantidade - 1) / 2) * 14 + (Math.random() - 0.5) * 8,
    }));
    setEfeitos((l) => [...l, ...novos]);
    window.setTimeout(() => setEfeitos((l) => l.filter((e) => !novos.some((n) => n.id === e.id))), 1500);
  }

  function clicar(id: IdAcao, elemento: HTMLElement) {
    switch (id) {
      case "pato":
        setBalao(cenario.pato.fala);
        soltar(id, cenario.pato.efeito, 3);
        break;
      case "bichinhos":
        soltar(id, cenario.bichinhos.efeito, 5);
        break;
      case "teto":
        soltar(id, cenario.teto.efeito, 8);
        break;
      case "abajur":
        setLuzApagada((v) => !v);
        break;
      default:
        ultimoFoco.current = elemento;
        setAberto(id as IdObjeto);
    }
  }

  async function alternarTelaCheia() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await tela.current?.requestFullscreen();
    } catch {
      /* alguns navegadores (ex.: iPhone) não permitem; o quarto já ocupa a tela */
    }
  }

  const ir = (destino: Destino) => {
    setAberto(null);
    aoNavegar(destino);
  };

  // ---------- ajuste das áreas clicáveis ----------
  function comecar(e: PointerEvent<HTMLDivElement>, id: IdAcao) {
    e.preventDefault();
    setAreaSelecionada(id);
    e.currentTarget.setPointerCapture(e.pointerId);
    const modo = (e.target as HTMLElement).dataset.alca ? "tamanho" : "mover";
    arrasto.current = { id, modo, x0: e.clientX, y0: e.clientY, area0: layout(id) };
  }
  function arrastar(e: PointerEvent<HTMLDivElement>) {
    const a = arrasto.current;
    const caixa = palco.current?.getBoundingClientRect();
    if (!a || !caixa) return;
    const dx = (e.clientX - a.x0) / caixa.width;
    const dy = (e.clientY - a.y0) / caixa.height;
    const nova =
      a.modo === "mover"
        ? { ...a.area0, x: a.area0.x + dx, y: a.area0.y + dy }
        : { ...a.area0, w: a.area0.w + dx, h: a.area0.h + dy };
    setRascunho({ ...layoutSalvo, ...rascunho, [a.id]: corrigir(nova) });
  }
  function soltarArrasto() {
    if (!arrasto.current) return;
    arrasto.current = null;
    if (rascunho) setLayoutSalvo(rascunho);
    setRascunho(null);
  }
  function moverCamada(direcao: -1 | 1) {
    if (!areaSelecionada) return;
    setCamadas((atuais) => {
      const ordem = [
        ...atuais.filter((id) => objetosAtivos.some((o) => o.id === id && !o.abaixo)),
        ...objetosAtivos.filter((o) => !o.abaixo && !atuais.includes(o.id)).map((o) => o.id),
      ];
      const de = ordem.indexOf(areaSelecionada);
      const para = Math.max(0, Math.min(ordem.length - 1, de + direcao));
      if (de < 0 || de === para) return atuais;
      const [item] = ordem.splice(de, 1);
      ordem.splice(para, 0, item);
      return ordem;
    });
  }

  function teclaArea(e: KeyboardEvent<HTMLDivElement>, id: IdAcao) {
    const passo = e.shiftKey ? 0.02 : 0.004;
    const d: Record<string, [number, number]> = {
      ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo],
    };
    const mov = d[e.key];
    if (!mov) return;
    e.preventDefault();
    const a = layout(id);
    const nova = e.altKey ? { ...a, w: a.w + mov[0], h: a.h + mov[1] } : { ...a, x: a.x + mov[0], y: a.y + mov[1] };
    setLayoutSalvo((l) => ({ ...l, [id]: corrigir(nova) }));
  }

  function salvarFrase() {
    setFrase(textoFrase.trim().slice(0, 90));
    setEditandoFrase(false);
  }

  return (
    <main
      className={`lr-tela ${movel ? "lr-tela--movel" : ""}`}
      data-cenario={cenarioId ?? "lisa"}
      ref={tela}
      aria-label={`Quarto de ${nome}`}
      style={{
        ["--lr-destaque" as string]: cenario.cores.destaque,
        ["--lr-fundo" as string]: cenario.cores.fundo,
      }}
    >
      <img className="lr-borrao" src={src} alt="" aria-hidden="true" />

      <PalcoRolavel movel={movel} proporcao={proporcao}>
      <div
        className="lr-quarto"
        ref={palco}
        style={{ ["--proporcao" as string]: proporcao }}
      >
        <img
          className="lr-fundo"
          src={src}
          alt={`Quarto de ${nome}`}
          draggable={false}
          onLoad={(e) => {
            const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
            if (w && h) setProporcao(w / h);
          }}
          onError={() => {
            if (imagemReserva && src !== imagemReserva) setSrc(imagemReserva);
          }}
        />

        <div
          className={`lr-escuro ${luzApagada ? "lr-escuro--ligado" : ""}`}
          aria-hidden="true"
          style={{
            // Todos os quartos usam a mesma lógica visual da Lisa:
            // uma única luz radial suave, centrada no objeto abajur/castiçal.
            // Não há focos extras nas velas nem manchas espalhadas pelo cenário.
            background: `radial-gradient(circle at ${pct(layout("abajur").x + layout("abajur").w / 2)} ${pct(layout("abajur").y + layout("abajur").h / 2)}, ${cenario.cores.luz} 0, ${cenario.cores.escuro}b8 24%, ${cenario.cores.escuro}e0 100%)`,
          }}
        />

        {[...objetosAtivos].sort((a, b) => {
          if (a.abaixo) return -1;
          if (b.abaixo) return 1;
          return camadasAtuais.indexOf(a.id) - camadasAtuais.indexOf(b.id);
        }).map((o) => {
          const a = layout(o.id);
          const estilo = {
            left: pct(a.x), top: pct(a.y), width: pct(a.w), height: pct(a.h),
            zIndex: o.abaixo ? 1 : o.id === "porta" ? 40 : Math.max(2, camadasAtuais.indexOf(o.id) + 2),
          };
          if (editando) {
            return (
              <div
                key={o.id}
                className={`lr-area-edicao ${areaSelecionada === o.id ? "lr-area-edicao--selecionada" : ""}`}
                style={estilo}
                tabIndex={0}
                role="group"
                aria-label={`área ${nomeDe(o.id)}: setas movem, Alt + setas mudam o tamanho`}
                onPointerDown={(e) => comecar(e, o.id)}
                onPointerMove={arrastar}
                onPointerUp={soltarArrasto}
                onPointerCancel={soltarArrasto}
                onKeyDown={(e) => teclaArea(e, o.id)}
              >
                <span className="lr-area-nome">{nomeDe(o.id)}</span>
                <span className="lr-alca" data-alca="1" aria-hidden="true" />
              </div>
            );
          }
          return (
            <button
              key={o.id}
              className={`lr-objeto ${o.abaixo ? "lr-objeto--abaixo" : ""}`}
              aria-label={o.id === "abajur" ? (luzApagada ? "acender a luz do quarto" : "apagar a luz do quarto") : nomeDe(o.id)}
              onClick={(e) => clicar(o.id, e.currentTarget)}
              style={estilo}
            >
              <span className="lr-rotulo">{nomeDe(o.id)}</span>
              {o.id === "correio" && naoLidas > 0 && (
                <span className="lr-aviso" role="status" aria-label={`${naoLidas} cartinha(s) nova(s)`}>
                  {naoLidas}
                </span>
              )}
            </button>
          );
        })}

        <PetLayer room={identidade === "lisa" ? "lisa" : identidade === "moony" ? "moony" : "nyx"} pets={
          identidade === "lisa" ? [
            { id: "raposa", initial: "raposinha", label: "raposa de pelúcia", x: 35.0, y: 62.5, w: 7.5, h: 9 },
            { id: "pato", initial: "patinho", label: "pato de pelúcia", x: 58.0, y: 62.5, w: 7.5, h: 9 },
            { id: "kim-dokja", initial: "Kim Dokja", label: "boneco do Kim Dokja", x: 7.0, y: 39.5, w: 4.7, h: 6.9 },
            { id: "yoo-joonghyuk", initial: "Yoo Joonghyuk", label: "boneco do Yoo Joonghyuk", x: 12.1, y: 39.1, w: 3.9, h: 7.4 },
            { id: "columbina", initial: "Columbina", label: "boneca da Columbina", x: 17.4, y: 39.7, w: 3.7, h: 7.6 },
            { id: "furina", initial: "Furina", label: "boneca da Furina", x: 24.9, y: 38.9, w: 4.1, h: 10.7 },
            { id: "venti", initial: "Venti", label: "boneco do Venti", x: 29.0, y: 39.1, w: 3.8, h: 10.4 },
            { id: "hu-tao", initial: "Hu Tao", label: "boneca da Hu Tao", x: 27.5, y: 48.6, w: 4.5, h: 9.9 },
            { id: "paimon", initial: "Paimon", label: "boneca da Paimon", x: 24.7, y: 51.6, w: 2.5, h: 6.0 },
            { id: "patinho-prateleira", initial: "patinho da prateleira", label: "patinho da prateleira", x: 30.6, y: 54.0, w: 2.1, h: 3.2 },
            { id: "cinnamonroll", initial: "Cinnamonroll", label: "Cinnamonroll", x: 42.1, y: 71.5, w: 4.7, h: 7.0 },
          ] : identidade === "moony" ? [
            { id: "bangue-la", initial: "Banguela", label: "Banguela · dragão do balanço", x: 52.5, y: 59.5, w: 9, h: 13 },
            { id: "dragao-estante", initial: "dragão da estante", label: "dragão da estante", x: 6.5, y: 72.5, w: 8, h: 9 },
            { id: "dragao-cama", initial: "dragão da cama", label: "dragão da cama", x: 81.0, y: 64.0, w: 16, h: 14 },
            { id: "wangji", initial: "Lan Wangji", label: "pelúcia do Lan Wangji", x: 17.7, y: 68.5, w: 6.8, h: 16.2 },
            { id: "wuxian", initial: "Wei Wuxian", label: "pelúcia do Wei Wuxian", x: 24.1, y: 68.5, w: 7.7, h: 13.4 },
          ] : [
            { id: "cogumelo", initial: "amiguinho cogumelo", label: "amiguinho cogumelo", x: 25.0, y: 64.0, w: 9, h: 12 },
            // pelúcias da estante (Hilda, Puppycat, Bee) e do pisca-pisca do teto
            { id: "hilda", initial: "Hilda", label: "Hilda", x: 64.9, y: 48.0, w: 2.8, h: 8.0 },
            { id: "puppycat", initial: "Puppycat", label: "Puppycat", x: 70.3, y: 50.7, w: 2.2, h: 4.7 },
            { id: "bee", initial: "Bee", label: "Bee", x: 72.4, y: 45.5, w: 3.5, h: 10.0 },
            { id: "nimona", initial: "Nimona", label: "Nimona", x: 6.2, y: 3.7, w: 6.4, h: 9.3 },
            { id: "aggretsuko", initial: "Aggretsuko", label: "Aggretsuko", x: 13.8, y: 5.6, w: 3.7, h: 6.9 },
            { id: "ekko", initial: "Ekko", label: "Ekko", x: 30.9, y: 2.6, w: 3.4, h: 7.8 },
            { id: "misha", initial: "Misha", label: "Misha", x: 35.0, y: 4.2, w: 3.5, h: 7.5 },
            { id: "jinx", initial: "Jinx", label: "Jinx", x: 38.7, y: 3.1, w: 4.2, h: 7.3 },
            { id: "caitlyn", initial: "Caitlyn", label: "Caitlyn", x: 59.1, y: 3.2, w: 3.3, h: 7.0 },
            { id: "vi", initial: "Vi", label: "Vi", x: 62.3, y: 4.4, w: 3.6, h: 7.0 },
            { id: "poro", initial: "Poro", label: "Poro", x: 66.9, y: 7.1, w: 2.2, h: 3.0 },
            { id: "hikaru", initial: "Hikaru", label: "Hikaru", x: 84.3, y: 6.2, w: 3.1, h: 6.9 },
            { id: "yoshiki", initial: "Yoshiki", label: "Yoshiki", x: 87.9, y: 6.2, w: 3.1, h: 6.8 },
          ]
        } />

        {efeitos.map((e) => (
          <span
            key={e.id}
            className="lr-efeito"
            aria-hidden="true"
            style={{ left: `${e.x}%`, top: `${e.y}%`, ["--dx" as string]: `${e.dx}px` }}
          >
            {e.txt}
          </span>
        ))}

        {balao && (
          <div
            className="lr-balao"
            role="status"
            style={{
              left: pct(layout("pato").x + layout("pato").w / 2),
              top: pct(layout("pato").y),
              transform: "translate(-50%, -110%)",
            }}
          >
            {balao}
          </div>
        )}

        <div className="lr-titulo">
          <h1>quarto {preposicaoDo(identidadeAtual.pronome)} {identidadeAtual.nome || nome}</h1>
          {editandoFrase ? (
            <form
              className="lr-frase-form"
              onSubmit={(e) => {
                e.preventDefault();
                salvarFrase();
              }}
            >
              <input
                autoFocus
                value={textoFrase}
                maxLength={90}
                aria-label="frase do quarto"
                placeholder="uma frase que você goste"
                onChange={(e) => setTextoFrase(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setEditandoFrase(false);
                }}
              />
              <button type="submit" className="lr-btn lr-btn--barra">salvar</button>
            </form>
          ) : (
            <button
              className="lr-frase-btn"
              onClick={() => {
                setTextoFrase(frase);
                setEditandoFrase(true);
              }}
              aria-label="editar a frase do quarto"
            >
              {frase ? `“${frase}”` : "+ adicionar uma frase"} <span aria-hidden="true">✎</span>
            </button>
          )}
          <p className="lr-status">● {status}</p>
        </div>

        {!carregado && <div className="lr-carregando" role="status">abrindo o quarto...</div>}
      </div>
      </PalcoRolavel>

      {movel && (
        <BarraAtalhos
          aoEscolher={(id, el) => abrirAtalho(id as IdAcao | "luz", el)}
          itens={ATALHOS_MOVEL.filter((a) => a.id === "luz" || objetosAtivos.some((o) => o.id === a.id)).map((a) => ({
            id: a.id,
            cor: a.cor,
            rotulo: a.id === "luz" ? (luzApagada ? "acender" : "apagar") : a.rotulo,
            aviso: a.id === "correio" ? naoLidas : 0,
          }))}
        />
      )}

      <div className={`lr-barra ${movel && !editando ? "lr-barra--oculta" : ""}`}>
        <button className="lr-btn lr-btn--barra" onClick={() => ir("sala")}>← sala</button>
        <span className="lr-estado" role="status">{TEXTO_ESTADO[estado]}</span>
        <div className="lr-barra__grupo">
          {editando ? (
            <>
              <button className="lr-btn lr-btn--barra" disabled={!areaSelecionada} onClick={() => moverCamada(-1)}>enviar para trás</button>
              <button className="lr-btn lr-btn--barra" disabled={!areaSelecionada} onClick={() => moverCamada(1)}>trazer para frente</button>
              <button className="lr-btn lr-btn--barra" onClick={() => setLayoutSalvo({})}>restaurar padrão</button>
              <button className="lr-btn lr-btn--barra lr-btn--ativo" onClick={() => setEditando(false)}>pronto</button>
            </>
          ) : (
            <>
              <button className="lr-btn lr-btn--barra" onClick={() => setEditando(true)}>ajustar áreas</button>
              <button className="lr-btn lr-btn--barra" onClick={alternarTelaCheia} aria-pressed={telaCheia}>
                {telaCheia ? "sair da tela cheia" : "tela cheia"}
              </button>
            </>
          )}
        </div>
      </div>

      {editando && (
        <p className="lr-dica-edicao" role="status">
          selecione uma caixa para ajustar a camada; arraste para mover e puxe o cantinho para redimensionar. fica salvo na sua conta.
        </p>
      )}

      {aberto && (
        <div
          className="lr-modal-fundo"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) fechar();
          }}
        >
          {aberto === "computador" || aberto === "status" ? (
            <section className={`lr-monitor ${aberto === "status" ? "lr-monitor--celular" : ""}`} style={aberto === "status" ? ({ "--phone-accent": cenario.cores.destaque, "--phone-dark": cenario.cores.escuro, "--phone-frame": identidade === "moony" ? "#26365b" : identidade === "nyx" ? "#60351f" : "#343044", "--phone-glow": cenario.cores.luz } as CSSProperties) : undefined} role="dialog" aria-modal="true" aria-label={tituloDe(aberto, identidade)}>
              <Painel
                id={aberto}
                usuarioId={usuarioId}
                tema={identidade as "lisa" | "moony" | "nyx"}
                ir={ir}
                aoMudarNaoLidas={setNaoLidas}
                aoPedirDesejo={() => soltar("janela", cenario.pedido.marca, 8)}
                aoFechar={fechar}
                botaoFechar={botaoFechar}
              />
            </section>
          ) : (
          <section className="lr-painel" role="dialog" aria-modal="true" aria-labelledby="lr-titulo-painel">
            <header className="lr-painel__topo">
              <h2 id="lr-titulo-painel">{tituloDe(aberto, identidade)}</h2>
              <button ref={botaoFechar} className="lr-btn lr-fechar" onClick={fechar} aria-label="Fechar janela">×</button>
            </header>
            <div className="lr-painel__conteudo">
              <Painel
                id={aberto}
                usuarioId={usuarioId}
                tema={identidade as "lisa" | "moony" | "nyx"}
                ir={ir}
                aoMudarNaoLidas={setNaoLidas}
                aoPedirDesejo={() => soltar("janela", cenario.pedido.marca, 8)}
                iniciarEscrevendo={identidade === "lisa"}
              />
            </div>
          </section>
          )}
        </div>
      )}
    </main>
  );
}
