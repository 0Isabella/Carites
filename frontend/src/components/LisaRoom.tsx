import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { supabase } from "../lib/supabase";
import { DadosQuartoProvider, useDado, useEstadoDados } from "../lib/dadosQuarto";
import { PROPORCAO_PADRAO, layoutPadraoDe, type Area, type IdAcao, type Layout } from "../config/quartos";
import Painel, { TITULOS, type Destino, type IdObjeto } from "./PaineisQuarto";
import "../styles/lisa-room.css";

export type { Destino };

interface Objeto {
  id: IdAcao;
  nome: string;
  abaixo?: boolean;
}

// A ordem importa: o que vem depois fica por cima (ex.: o pato fica sobre a cama).
const OBJETOS: Objeto[] = [
  { id: "todo", nome: "to-do list" },
  { id: "sobre", nome: "sobre mim" },
  { id: "janela", nome: "janela das estrelas" },
  { id: "planner", nome: "planner" },
  { id: "diario", nome: "diário de mídia" },
  { id: "status", nome: "cama · status" },
  { id: "telescopio", nome: "telescópio" },
  { id: "pato", nome: "patinho" },
  { id: "bichinhos", nome: "bichinhos" },
  { id: "correio", nome: "caixa de correio" },
  { id: "notas", nome: "bloco de notas" },
  { id: "musica", nome: "música" },
  { id: "porta", nome: "porta" },
  { id: "abajur", nome: "abajur · luz do quarto" },
  { id: "teto", nome: "mobile de estrelas", abaixo: true },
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

function Quarto({ usuarioId, nome = "Lisa", imagem, imagemReserva, aoNavegar = () => {} }: LisaRoomProps) {
  const { estado, carregado } = useEstadoDados();
  const [aberto, setAberto] = useState<IdObjeto | null>(null);
  const [src, setSrc] = useState(imagem);
  const [proporcao, setProporcao] = useState(PROPORCAO_PADRAO);
  const [luzApagada, setLuzApagada] = useDado("luz-apagada", false);
  const [status] = useDado("status", "estudando");
  const [frase, setFrase] = useDado("frase", "");
  const [layoutSalvo, setLayoutSalvo] = useDado<Partial<Layout>>("layout", {});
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

  const padrao = layoutPadraoDe(usuarioId);
  const layout = (id: IdAcao): Area => (rascunho ?? layoutSalvo)[id] ?? padrao[id];

  useEffect(() => setSrc(imagem), [imagem]);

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
        setBalao("quack!");
        soltar(id, "🫧", 3);
        break;
      case "bichinhos":
        soltar(id, "♥", 5);
        break;
      case "teto":
        soltar(id, "✦", 8);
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
    <main className="lr-tela" ref={tela} aria-label={`Quarto de ${nome}`}>
      <img className="lr-borrao" src={src} alt="" aria-hidden="true" />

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

        <div className={`lr-escuro ${luzApagada ? "lr-escuro--ligado" : ""}`} aria-hidden="true" />

        {OBJETOS.map((o) => {
          const a = layout(o.id);
          const estilo = { left: pct(a.x), top: pct(a.y), width: pct(a.w), height: pct(a.h) };
          if (editando) {
            return (
              <div
                key={o.id}
                className="lr-area-edicao"
                style={estilo}
                tabIndex={0}
                role="group"
                aria-label={`área ${o.nome}: setas movem, Alt + setas mudam o tamanho`}
                onPointerDown={(e) => comecar(e, o.id)}
                onPointerMove={arrastar}
                onPointerUp={soltarArrasto}
                onPointerCancel={soltarArrasto}
                onKeyDown={(e) => teclaArea(e, o.id)}
              >
                <span className="lr-area-nome">{o.nome}</span>
                <span className="lr-alca" data-alca="1" aria-hidden="true" />
              </div>
            );
          }
          return (
            <button
              key={o.id}
              className={`lr-objeto ${o.abaixo ? "lr-objeto--abaixo" : ""}`}
              aria-label={o.id === "abajur" ? (luzApagada ? "acender a luz do quarto" : "apagar a luz do quarto") : o.nome}
              onClick={(e) => clicar(o.id, e.currentTarget)}
              style={estilo}
            >
              <span className="lr-rotulo">{o.nome}</span>
              {o.id === "correio" && naoLidas > 0 && (
                <span className="lr-aviso" role="status" aria-label={`${naoLidas} cartinha(s) nova(s)`}>
                  {naoLidas}
                </span>
              )}
            </button>
          );
        })}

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

        {balao && <div className="lr-balao" role="status">{balao}</div>}

        <div className="lr-titulo">
          <h1>quarto da {nome}</h1>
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

      <div className="lr-barra">
        <button className="lr-btn lr-btn--barra" onClick={() => ir("sala")}>← sala</button>
        <span className="lr-estado" role="status">{TEXTO_ESTADO[estado]}</span>
        <div className="lr-barra__grupo">
          {editando ? (
            <>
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
          arraste cada caixa para o lugar certo e puxe o cantinho para mudar o tamanho. fica salvo na sua conta.
        </p>
      )}

      {aberto && (
        <div
          className="lr-modal-fundo"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) fechar();
          }}
        >
          <section className="lr-painel" role="dialog" aria-modal="true" aria-labelledby="lr-titulo-painel">
            <header className="lr-painel__topo">
              <h2 id="lr-titulo-painel">{TITULOS[aberto]}</h2>
              <button ref={botaoFechar} className="lr-btn lr-fechar" onClick={fechar} aria-label="Fechar janela">×</button>
            </header>
            <div className="lr-painel__conteudo">
              <Painel
                id={aberto}
                ir={ir}
                aoMudarNaoLidas={setNaoLidas}
                aoPedirDesejo={() => soltar("janela", "✦", 8)}
              />
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
