import { useRef } from "react";
import type { Dispatch, KeyboardEvent, PointerEvent, SetStateAction } from "react";

/** Uma flor colhida que já está no arranjo. x e y são o centro da flor, em % da mesa. */
export type ItemBuque = { id: string; flor: string; x: number; y: number; z: number };
type Colhida = { id: string; flor: string };

interface BuqueProps {
  colhidas: Colhida[];
  itens: ItemBuque[];
  setItens: Dispatch<SetStateAction<ItemBuque[]>>;
  nomeFlor: (id: string) => string;
  fechar: () => void;
}

const sprite = (flor: string) => `/jardim/flores/${flor}-florida.png`;

// Mesa do buquê: 4 × 3. Tudo em %, para o mesmo desenho servir na tela e no PNG baixado.
const MESA = { w: 960, h: 720 };
const LARGURA_FLOR = 20;   // % da largura da mesa
const CORTE_TERRA = 0.12;  // fatia de baixo do sprite (a terrinha) que não entra no buquê
const PAPEL: [number, number][] = [[9, 34], [91, 34], [57, 98], [43, 98]];
const DOBRA: [number, number][] = [[9, 34], [50, 52], [43, 98]];
const FITA: [number, number][] = [[34, 77], [66, 77], [64, 84], [36, 84]];
const pontos = (p: [number, number][]) => p.map(([x, y]) => `${x},${y}`).join(" ");

/** Onde cada flor nova nasce: um leque de 5 por fileira, que a pessoa depois rearranja. */
function posicaoInicial(i: number) {
  const fileira = Math.floor(i / 5) % 4;
  const coluna = i % 5;
  return { x: 24 + coluna * 13 + (fileira % 2) * 6, y: 58 - fileira * 12 };
}

export default function Buque({ colhidas, itens, setItens, nomeFlor, fechar }: BuqueProps) {
  const mesaRef = useRef<HTMLDivElement>(null);
  const arrasto = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const topoZ = useRef(0);

  const naMesa = new Set(itens.map((i) => i.id));

  function alternar(c: Colhida) {
    if (naMesa.has(c.id)) { setItens((a) => a.filter((i) => i.id !== c.id)); return; }
    topoZ.current += 1;
    const z = topoZ.current;
    setItens((a) => [...a, { id: c.id, flor: c.flor, ...posicaoInicial(a.length), z }]);
  }

  function mover(id: string, x: number, y: number) {
    const cx = Math.min(90, Math.max(10, x)), cy = Math.min(85, Math.max(15, y));
    setItens((a) => a.map((i) => (i.id === id ? { ...i, x: cx, y: cy } : i)));
  }

  function aoPressionar(e: PointerEvent<HTMLButtonElement>, item: ItemBuque) {
    const mesa = mesaRef.current;
    if (!mesa) return;
    const r = mesa.getBoundingClientRect();
    arrasto.current = {
      id: item.id,
      dx: ((e.clientX - r.left) / r.width) * 100 - item.x,
      dy: ((e.clientY - r.top) / r.height) * 100 - item.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    topoZ.current += 1;
    const z = topoZ.current;
    setItens((a) => a.map((i) => (i.id === item.id ? { ...i, z } : i)));
  }

  function aoArrastar(e: PointerEvent<HTMLButtonElement>, item: ItemBuque) {
    const a = arrasto.current, mesa = mesaRef.current;
    if (!a || a.id !== item.id || !mesa) return;
    const r = mesa.getBoundingClientRect();
    mover(item.id, ((e.clientX - r.left) / r.width) * 100 - a.dx, ((e.clientY - r.top) / r.height) * 100 - a.dy);
  }

  function aoTeclar(e: KeyboardEvent<HTMLButtonElement>, item: ItemBuque) {
    const passo = e.shiftKey ? 5 : 2;
    const d: Record<string, [number, number]> = { ArrowLeft: [-passo, 0], ArrowRight: [passo, 0], ArrowUp: [0, -passo], ArrowDown: [0, passo] };
    if (d[e.key]) { e.preventDefault(); mover(item.id, item.x + d[e.key][0], item.y + d[e.key][1]); }
    else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); setItens((a) => a.filter((i) => i.id !== item.id)); }
  }

  async function baixar() {
    const canvas = document.createElement("canvas");
    canvas.width = MESA.w; canvas.height = MESA.h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#fff3d8";
    ctx.fillRect(0, 0, MESA.w, MESA.h);
    const poligono = (p: [number, number][], cor: string) => {
      ctx.beginPath();
      p.forEach(([x, y], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, (x / 100) * MESA.w, (y / 100) * MESA.h));
      ctx.closePath(); ctx.fillStyle = cor; ctx.fill();
    };
    poligono(PAPEL, "#c9a06b"); poligono(DOBRA, "#e3c08c");
    const imagens = await Promise.all([...itens].sort((a, b) => a.z - b.z).map((i) => new Promise<[ItemBuque, HTMLImageElement]>((ok, falha) => {
      const img = new Image();
      img.onload = () => ok([i, img]);
      img.onerror = falha;
      img.src = sprite(i.flor);
    })));
    for (const [i, img] of imagens) {
      const larg = (LARGURA_FLOR / 100) * MESA.w;
      const alt = (img.naturalHeight * larg) / img.naturalWidth; // altura do sprite inteiro: é ele que fica centrado em (x, y)
      ctx.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight * (1 - CORTE_TERRA), (i.x / 100) * MESA.w - larg / 2, (i.y / 100) * MESA.h - alt / 2, larg, alt * (1 - CORTE_TERRA));
    }
    poligono(FITA, "#d9566f");
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = "buque.png"; a.click();
      URL.revokeObjectURL(url);
    }, "image/png");
  }

  return (
    <div className="buque">
      <div className="buque-mesa" ref={mesaRef} style={{ aspectRatio: `${MESA.w} / ${MESA.h}` }}>
        <svg className="buque-papel" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points={pontos(PAPEL)} fill="#c9a06b" />
          <polygon points={pontos(DOBRA)} fill="#e3c08c" />
        </svg>
        {itens.map((i) => (
          <button key={i.id} type="button" className="buque-flor"
            style={{ left: `${i.x}%`, top: `${i.y}%`, zIndex: i.z, width: `${LARGURA_FLOR}%` }}
            onPointerDown={(e) => aoPressionar(e, i)} onPointerMove={(e) => aoArrastar(e, i)}
            onPointerUp={() => { arrasto.current = null; }} onPointerCancel={() => { arrasto.current = null; }}
            onKeyDown={(e) => aoTeclar(e, i)}
            aria-label={`${nomeFlor(i.flor)} no buquê. Use as setas para mover e Delete para tirar.`}>
            <img src={sprite(i.flor)} alt="" draggable={false} />
          </button>
        ))}
        <svg className="buque-fita" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <polygon points={pontos(FITA)} fill="#d9566f" />
        </svg>
        {itens.length === 0 && <p className="buque-vazio">escolha flores aí embaixo e arraste para arrumar</p>}
      </div>

      <h3 className="jardim-inv-titulo">minhas flores colhidas · {itens.length} no buquê</h3>
      {colhidas.length === 0
        ? <p className="buque-aviso">você ainda não tem flores colhidas. Quando uma flor abrir, use 🎒 guardar nela para poder montar o buquê.</p>
        : <div className="buque-bandeja">
            {colhidas.map((c) => (
              <button key={c.id} type="button" className={`buque-opcao ${naMesa.has(c.id) ? "buque-opcao--ativa" : ""}`}
                aria-pressed={naMesa.has(c.id)} onClick={() => alternar(c)} title={nomeFlor(c.flor)}>
                <img src={sprite(c.flor)} alt={nomeFlor(c.flor)} draggable={false} />
                <span>{nomeFlor(c.flor)}</span>
              </button>
            ))}
          </div>}

      <div className="buque-acoes">
        <button type="button" className="jardim-primario" disabled={itens.length === 0} onClick={() => void baixar()}>baixar imagem 🖼️</button>
        <button type="button" className="jardim-secundario" disabled={itens.length === 0} onClick={() => setItens([])}>limpar</button>
        <button type="button" className="jardim-secundario" onClick={fechar}>fechar</button>
      </div>
    </div>
  );
}
