import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { DadosQuartoProvider, useDado } from "../lib/dadosQuarto";
import PetLayer from "./PetLayer";
import PalcoRolavel, { BarraAtalhos } from "./PalcoRolavel";
import { useMovel } from "../lib/useMovel";
import { preposicaoDo, useIdentidades } from "../lib/identidade";
import {
  IMAGEM_SALA, IMAGEM_SALA_RESERVA, LAYOUT_SALA, PROPORCAO_PADRAO,
  type Area, type IdSala, type LayoutSala,
} from "../config/quartos";
import type { Usuario } from "../config/usuarios";
import "../styles/lisa-room.css";
import "../styles/sala-cena.css";
import "../styles/jardim.css";

type Janela = "mural" | "calendario" | "recordacoes" | "gato-1" | "gato-2";

interface SalaCenaProps {
  eu: Usuario;
  amigas: Usuario[];
  irParaQuarto: () => void;
  irParaPorta: (usuarioId: string) => void;
  irParaJardim: () => void;
  sair: () => void;
  mural: ReactNode;
  calendario: ReactNode;
  recordacoes: ReactNode;
}

const TITULOS: Record<Janela, string> = {
  mural: "mural",
  calendario: "calendário",
  recordacoes: "livro de recordações",
  "gato-1": "nome do primeiro gato",
  "gato-2": "nome do segundo gato",
};

const OBJETOS_SALA: IdSala[] = [
  "pisca", "mural", "calendario", "recordacoes",
  "porta-moony", "porta-nyx", "porta-lisa",
];

const MIN = 0.02;
const limitar = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const pct = (n: number) => `${n * 100}%`;

function corrigir(a: Area): Area {
  const w = limitar(a.w, MIN, 1);
  const h = limitar(a.h, MIN, 1);
  return { w, h, x: limitar(a.x, 0, 1 - w), y: limitar(a.y, 0, 1 - h) };
}

interface Efeito { id: number; x: number; y: number; txt: string; dx: number }
interface Arrasto { id: IdSala; modo: "mover" | "tamanho"; x0: number; y0: number; area0: Area }

export default function SalaCena(props: SalaCenaProps) {
  return (
    <DadosQuartoProvider usuarioId={props.eu.id}>
      <Cena {...props} />
    </DadosQuartoProvider>
  );
}

function Cena({ eu, amigas, irParaQuarto, irParaPorta, irParaJardim, sair, mural, calendario, recordacoes }: SalaCenaProps) {
  const movel = useMovel();
  const { identidades } = useIdentidades();
  const [aberto, setAberto] = useState<Janela | null>(null);
  const [src, setSrc] = useState(IMAGEM_SALA);
  const [proporcao, setProporcao] = useState(PROPORCAO_PADRAO);
  const [layoutSalvo, setLayoutSalvo] = useDado<Partial<LayoutSala>>("layout-sala-v2", {});
  const [camadas, setCamadas] = useDado<IdSala[]>("camadas-sala-v2", OBJETOS_SALA.filter((id) => id !== "pisca"));
  const [areaSelecionada, setAreaSelecionada] = useState<IdSala | null>(null);
  const [rascunho, setRascunho] = useState<Partial<LayoutSala> | null>(null);
  const [editando, setEditando] = useState(false);
  const [efeitos, setEfeitos] = useState<Efeito[]>([]);
  const [telaCheia, setTelaCheia] = useState(false);
  const tela = useRef<HTMLElement>(null);
  const palco = useRef<HTMLDivElement>(null);
  const botaoFechar = useRef<HTMLButtonElement>(null);
  const ultimoFoco = useRef<HTMLElement | null>(null);
  const idEfeito = useRef(0);
  const arrasto = useRef<Arrasto | null>(null);

  const layout = (id: IdSala): Area => (rascunho ?? layoutSalvo)[id] ?? LAYOUT_SALA[id];
  const camadasAtuais = [
    ...camadas.filter((id) => OBJETOS_SALA.includes(id) && id !== "pisca"),
    ...OBJETOS_SALA.filter((id) => id !== "pisca" && !camadas.includes(id)),
  ];

  // quem é dono de cada porta
  const donoDe = (id: IdSala) => [eu, ...amigas].find((u) => `porta-${u.id}` === id);

  function nomeDe(id: IdSala): string {
    const dono = donoDe(id);
    if (dono) {
      const identidade = identidades[dono.id] ?? { nome: dono.nome, pronome: dono.id === "nyx" ? "ele/dele" as const : "ela/dela" as const };
      return dono.id === eu.id ? "meu quarto" : `porta ${preposicaoDo(identidade.pronome)} ${identidade.nome}`;
    }
    switch (id) {
      case "mural": return "mural de bilhetes";
      case "calendario": return "calendário da casa";
      case "recordacoes": return "livro de recordações";
      case "pisca": return "pisca-pisca";
      default: return id;
    }
  }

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

  function fechar() {
    setAberto(null);
    ultimoFoco.current?.focus();
  }

  function soltar(id: IdSala, txt: string, quantidade = 4) {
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

  function clicar(id: IdSala, elemento: HTMLElement) {
    const dono = donoDe(id);
    if (dono) {
      if (dono.id === eu.id) irParaQuarto();
      else irParaPorta(dono.id);
      return;
    }
    switch (id) {
      case "pisca":
        soltar(id, "✦", 8);
        break;
      default:
        ultimoFoco.current = elemento;
        setAberto(id as Janela);
    }
  }

  async function alternarTelaCheia() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await tela.current?.requestFullscreen();
    } catch {
      /* alguns navegadores não permitem; a sala já ocupa a tela */
    }
  }

  // ---------- ajuste das áreas ----------
  function comecar(e: PointerEvent<HTMLDivElement>, id: IdSala) {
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
    if (!areaSelecionada || areaSelecionada === "pisca") return;
    setCamadas((atuais) => {
      const ordem = [
        ...atuais.filter((id) => OBJETOS_SALA.includes(id) && id !== "pisca"),
        ...OBJETOS_SALA.filter((id) => id !== "pisca" && !atuais.includes(id)),
      ];
      const de = ordem.indexOf(areaSelecionada);
      const para = Math.max(0, Math.min(ordem.length - 1, de + direcao));
      if (de < 0 || de === para) return atuais;
      const [item] = ordem.splice(de, 1);
      ordem.splice(para, 0, item);
      return ordem;
    });
  }

  function teclaArea(e: KeyboardEvent<HTMLDivElement>, id: IdSala) {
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

  return (
    <main className={`lr-tela sc-tela tema-casa ${movel ? "lr-tela--movel" : ""}`} ref={tela} aria-label="Sala da casa">
      <img className="lr-borrao" src={src} alt="" aria-hidden="true" />

      <PalcoRolavel movel={movel} proporcao={proporcao}>
      <div className="lr-quarto" ref={palco} style={{ ["--proporcao" as string]: proporcao }}>
        <img
          className="lr-fundo"
          src={src}
          alt="A sala da casa"
          draggable={false}
          onLoad={(e) => {
            const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
            if (w && h) setProporcao(w / h);
          }}
          onError={() => {
            if (src !== IMAGEM_SALA_RESERVA) setSrc(IMAGEM_SALA_RESERVA);
          }}
        />

        {[...OBJETOS_SALA].sort((a, b) => {
          if (a === "pisca") return -1;
          if (b === "pisca") return 1;
          return camadasAtuais.indexOf(a) - camadasAtuais.indexOf(b);
        }).map((id) => {
          const a = layout(id);
          const estilo = { left: pct(a.x), top: pct(a.y), width: pct(a.w), height: pct(a.h), zIndex: id === "pisca" ? 1 : Math.max(2, camadasAtuais.indexOf(id) + 2) };
          const nome = nomeDe(id);
          if (editando) {
            return (
              <div
                key={id}
                className={`lr-area-edicao ${areaSelecionada === id ? "lr-area-edicao--selecionada" : ""}`}
                style={estilo}
                tabIndex={0}
                role="group"
                aria-label={`área ${nome}: setas movem, Alt + setas mudam o tamanho`}
                onPointerDown={(e) => comecar(e, id)}
                onPointerMove={arrastar}
                onPointerUp={soltarArrasto}
                onPointerCancel={soltarArrasto}
                onKeyDown={(e) => teclaArea(e, id)}
              >
                <span className="lr-area-nome">{nome}</span>
                <span className="lr-alca" data-alca="1" aria-hidden="true" />
              </div>
            );
          }
          return (
            <button
              key={id}
              className={`lr-objeto ${id === "pisca" ? "lr-objeto--abaixo" : ""}`}
              aria-label={nome}
              onClick={(e) => clicar(id, e.currentTarget)}
              style={estilo}
            >
              <span className="lr-rotulo">{nome}</span>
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

        <PetLayer room="sala" cats pets={[
          { id: "gato-1", initial: "primeiro gatinho", label: "gato da esquerda", x: 12.2, y: 73.5, w: 10.5, h: 12 },
          { id: "gato-2", initial: "segundo gatinho", label: "gato da direita", x: 77.2, y: 75, w: 10.5, h: 12 },
          { id: "gato-3", initial: "terceiro gatinho", label: "gato tricolor do sofá", x: 29.2, y: 44.2, w: 5.6, h: 6.6 },
        ]} />

        <button type="button" className="sc-seta-jardim" onClick={irParaJardim} aria-label="Ir para o jardim">
          <span aria-hidden="true">›</span><small>jardim</small>
        </button>

        {movel && (
          <button type="button" className="sc-seta-sair" onClick={sair} aria-label="Sair da casa">
            <span aria-hidden="true">‹</span><small>sair</small>
          </button>
        )}

        <div className="lr-titulo">
          <h1>sala</h1>
        </div>
      </div>
      </PalcoRolavel>

      {movel && (
        <BarraAtalhos
          aoEscolher={(id, el) => clicar(id as IdSala, el)}
          itens={[
            { id: "mural", rotulo: "mural", cor: "#ffd84d" },
            { id: "calendario", rotulo: "calendário", cor: "#c3a6ff" },
            { id: "recordacoes", rotulo: "recordações", cor: "#7fc8a0" },
            ...[eu, ...amigas].map((u) => ({
              id: `porta-${u.id}`,
              rotulo: u.id === eu.id ? "meu quarto" : `porta ${preposicaoDo(identidades[u.id]?.pronome ?? (u.id === "nyx" ? "ele/dele" : "ela/dela"))} ${identidades[u.id]?.nome ?? u.nome}`,
              cor: u.id === eu.id ? "#ff9eae" : "#8fd3ff",
            })),
          ]}
        />
      )}

      <div className={`lr-barra ${movel && !editando ? "lr-barra--oculta" : ""}`}>
        <button className="lr-btn lr-btn--barra" onClick={sair}>sair da casa</button>
        <div className="lr-barra__grupo">
          {editando ? (
            <>
              <button className="lr-btn lr-btn--barra" disabled={!areaSelecionada || areaSelecionada === "pisca"} onClick={() => moverCamada(-1)}>enviar para trás</button>
              <button className="lr-btn lr-btn--barra" disabled={!areaSelecionada || areaSelecionada === "pisca"} onClick={() => moverCamada(1)}>trazer para frente</button>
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
          <section className="lr-painel lr-painel--sala" role="dialog" aria-modal="true" aria-labelledby="sc-titulo-painel">
            <header className="lr-painel__topo">
              <h2 id="sc-titulo-painel">{TITULOS[aberto]}</h2>
              <button ref={botaoFechar} className="lr-btn lr-fechar" onClick={fechar} aria-label="Fechar janela">×</button>
            </header>
            <div className="sc-conteudo">
              {aberto === "mural" && mural}
              {aberto === "calendario" && calendario}
              {aberto === "recordacoes" && recordacoes}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
