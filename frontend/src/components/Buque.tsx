import { useMemo, useRef, useState } from "react";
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
  salvar: (nome: string, itens: ItemBuque[]) => Promise<void>;
}

const sprite = (flor: string) => `/jardim/flores/${flor}-florida.png`;

// Mesa quadrada: o buquê ocupa quase toda ela. Todo o desenho usa coordenadas de 0 a 100,
// assim a tela e o PNG baixado saem iguais.
const MESA = { w: 900, h: 900 };
const LARGURA_FLOR = 30;   // % da largura da mesa
const CORTE_TERRA = 0.12;  // fatia de baixo do sprite (a terrinha) que não entra no buquê
const ALTURA_SPRITE: Record<string, number> = { clematis: 161, gladiolo: 160, miosotis: 152, gipso: 152, violeta: 137 }; // px, com 144 de largura
const NO = { x: 50, y: 70 }; // onde todas as hastes se encontram, dentro do laço

type Forma = { d: string; fill: string; stroke?: string; w?: number };
const CONTORNO = "#8a5f3c";
// papel que fica atrás das flores, aberto em leque
const PAPEL_TRAS: Forma[] = [
  { d: "M50 96 L4 34 Q50 -4 96 34 Z", fill: "#d9b98e", stroke: CONTORNO, w: 1.5 },
  { d: "M50 96 L4 34 Q28 18 50 15 Z", fill: "#f0d8ad" },
];
// dobra da frente: fecha o cone em volta das hastes
const PAPEL_FRENTE: Forma[] = [
  { d: "M25 62 Q38 69 50 70 L50 96 Z", fill: "#f0d8ad", stroke: CONTORNO, w: 1.5 },
  { d: "M75 62 Q62 69 50 70 L50 96 Z", fill: "#d9b98e", stroke: CONTORNO, w: 1.5 },
];
const HASTE = "#395b22"; // o mesmo verde das folhas dos sprites

/** Cores de laço à escolha: tom principal, tom escuro (contorno e dobras) e nó. */
const CORES_LACO = [
  { id: "rosa", nome: "rosa", cor: "#d87979", escura: "#9c474f", no: "#c05f66" },
  { id: "vermelho", nome: "vermelho", cor: "#c63d44", escura: "#82232b", no: "#a82e36" },
  { id: "laranja", nome: "laranja", cor: "#e8964a", escura: "#a65a21", no: "#cf7a33" },
  { id: "amarelo", nome: "amarelo", cor: "#f0cd5a", escura: "#a98a1f", no: "#d9b440" },
  { id: "verde", nome: "verde", cor: "#6fae6b", escura: "#3d7340", no: "#58934f" },
  { id: "azul", nome: "azul", cor: "#6f95cf", escura: "#3b5c93", no: "#5a7db8" },
  { id: "roxo", nome: "roxo", cor: "#9a7bc8", escura: "#5f4590", no: "#8264b0" },
  { id: "branco", nome: "branco", cor: "#f6efe4", escura: "#b0a393", no: "#e0d6c6" },
];
type CorLaco = (typeof CORES_LACO)[number];
const lacoDe = (c: CorLaco): Forma[] => [
  { d: "M49 71 L40 91 L45 89 L48 95 L52 74 Z", fill: c.cor, stroke: c.escura, w: 1.4 },
  { d: "M51 71 L60 91 L55 89 L52 95 L48 74 Z", fill: c.cor, stroke: c.escura, w: 1.4 },
  { d: "M50 70 C43 59 29 59 31 68 C33 77 44 75 50 70 Z", fill: c.cor, stroke: c.escura, w: 1.4 },
  { d: "M50 70 C57 59 71 59 69 68 C67 77 56 75 50 70 Z", fill: c.cor, stroke: c.escura, w: 1.4 },
  { d: "M47.5 70 C43 64 37 64 36 68", fill: "none", stroke: c.escura, w: 1.4 },
  { d: "M52.5 70 C57 64 63 64 64 68", fill: "none", stroke: c.escura, w: 1.4 },
  { d: "M47.3 70 a2.7 2.5 0 1 0 5.4 0 a2.7 2.5 0 1 0 -5.4 0", fill: c.no, stroke: c.escura, w: 1.4 },
];

/** Haste: sai da base da flor e desce até o nó, onde todas se juntam num feixe. */
function hasteDe(i: ItemBuque) {
  const alt = (LARGURA_FLOR * (ALTURA_SPRITE[i.flor] ?? 150)) / 144;
  const base = i.y + alt * (0.5 - CORTE_TERRA) - 1.5;
  const m = NO.y - base;
  return `M${i.x} ${base} C${i.x} ${base + m * 0.55} ${NO.x} ${base + m * 0.4} ${NO.x} ${NO.y}`;
}

const GRADE = 100; // a mesa vira uma grade de 100 × 100 pixels, do tamanho dos pixels dos sprites

/** Desenha as formas na grade, uma por uma, e tira o serrilhado: só sobram pixels inteiros, como em pixel art. */
function rasterizar(lista: Forma[]): HTMLCanvasElement {
  const saida = document.createElement("canvas");
  saida.width = saida.height = GRADE;
  const sctx = saida.getContext("2d")!;
  const tmp = document.createElement("canvas");
  tmp.width = tmp.height = GRADE;
  const t = tmp.getContext("2d", { willReadFrequently: true })!;
  t.lineJoin = "round"; t.lineCap = "round";
  for (const f of lista) {
    t.clearRect(0, 0, GRADE, GRADE);
    const caminho = new Path2D(f.d);
    if (f.fill !== "none") { t.fillStyle = f.fill; t.fill(caminho); }
    if (f.stroke) { t.strokeStyle = f.stroke; t.lineWidth = f.w ?? 1; t.stroke(caminho); }
    const img = t.getImageData(0, 0, GRADE, GRADE);
    for (let k = 3; k < img.data.length; k += 4) img.data[k] = img.data[k] >= 110 ? 255 : 0;
    t.putImageData(img, 0, 0);
    sctx.drawImage(tmp, 0, 0);
  }
  return saida;
}
const hastesDe = (itens: ItemBuque[]): Forma[] => itens.map((i) => ({ d: hasteDe(i), fill: "none", stroke: HASTE, w: 1.6 }));

/** Leque de flores sobrepostas, com o miolo mais alto e as bordas mais baixas, que a pessoa depois rearranja. */
const ANEIS: { n: number; rx: number; ry: number; cy: number }[] = [
  { n: 1, rx: 0, ry: 0, cy: 34 }, { n: 6, rx: 19, ry: 9, cy: 40 }, { n: 10, rx: 32, ry: 10, cy: 45 }, { n: 14, rx: 35, ry: 8, cy: 48 },
];
const POSICOES = ANEIS.flatMap((a, r) => Array.from({ length: a.n }, (_, k) => {
  const ang = (k / a.n) * Math.PI * 2 + (r % 2 ? Math.PI / 6 : -Math.PI / 2);
  return { x: 50 + a.rx * Math.cos(ang), y: a.cy + a.ry * Math.sin(ang) };
}));
function posicaoInicial(i: number) {
  const volta = Math.floor(i / POSICOES.length);
  const p = POSICOES[i % POSICOES.length];
  return { x: Math.min(85, p.x + volta * 3), y: Math.min(56, p.y + volta * 3) };
}

export default function Buque({ colhidas, itens, setItens, nomeFlor, fechar, salvar }: BuqueProps) {
  const mesaRef = useRef<HTMLDivElement>(null);
  const arrasto = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const topoZ = useRef(2000); // quem é arrastado vai para a frente de todas
  const [nome, setNome] = useState("um buquê de carinho");
  const [salvando, setSalvando] = useState(false);

  const naMesa = new Set(itens.map((i) => i.id));
  const [corLaco, setCorLaco] = useState<CorLaco>(CORES_LACO[0]);
  const frente = useMemo(() => rasterizar([...PAPEL_FRENTE, ...lacoDe(corLaco)]), [corLaco]);
  const frenteUrl = useMemo(() => frente.toDataURL(), [frente]);
  const fundoUrl = useMemo(() => rasterizar([...PAPEL_TRAS, ...hastesDe(itens)]).toDataURL(), [itens]);

  function alternar(c: Colhida) {
    if (naMesa.has(c.id)) { setItens((a) => a.filter((i) => i.id !== c.id)); return; }
    setItens((a) => { const p = posicaoInicial(a.length); return [...a, { id: c.id, flor: c.flor, ...p, z: Math.round(p.y * 10) }]; }); // mais baixa = mais na frente
  }

  function mover(id: string, x: number, y: number) {
    const cx = Math.min(85, Math.max(15, x)), cy = Math.min(56, Math.max(18, y));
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
    ctx.fillStyle = "#fbefd9";
    ctx.fillRect(0, 0, MESA.w, MESA.h);
    const camada = (c: HTMLCanvasElement) => ctx.drawImage(c, 0, 0, MESA.w, MESA.h);
    camada(rasterizar([...PAPEL_TRAS, ...hastesDe(itens)]));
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
    camada(frente);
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
      <div className="buque-lado-mesa">
      <div className="buque-mesa" ref={mesaRef} style={{ aspectRatio: `${MESA.w} / ${MESA.h}` }}>
        <img className="buque-camada" src={fundoUrl} alt="" draggable={false} />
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
        <img className="buque-camada buque-fita" src={frenteUrl} alt="" draggable={false} />
        {itens.length === 0 && <p className="buque-vazio">escolha flores ao lado e arraste para arrumar</p>}
      </div>
      </div>
      <div className="buque-lado-painel">
      <h3 className="jardim-inv-titulo">minhas flores colhidas · {itens.length} no buquê</h3>
      {colhidas.length === 0
        ? <p className="buque-aviso">você ainda não tem flores colhidas. Quando uma flor abrir, use o botão guardar nela para poder montar o buquê.</p>
        : <div className="buque-bandeja">
            {colhidas.map((c) => (
              <button key={c.id} type="button" className={`buque-opcao ${naMesa.has(c.id) ? "buque-opcao--ativa" : ""}`}
                aria-pressed={naMesa.has(c.id)} onClick={() => alternar(c)} title={nomeFlor(c.flor)}>
                <img src={sprite(c.flor)} alt={nomeFlor(c.flor)} draggable={false} />
                <span>{nomeFlor(c.flor)}</span>
              </button>
            ))}
          </div>}

      <fieldset className="buque-cores">
        <legend>cor do laço</legend>
        {CORES_LACO.map((c) => (
          <button key={c.id} type="button" className={`buque-cor ${c.id === corLaco.id ? "buque-cor--ativa" : ""}`}
            style={{ background: c.cor, borderColor: c.escura }} aria-label={`laço ${c.nome}`} aria-pressed={c.id === corLaco.id} title={c.nome}
            onClick={() => setCorLaco(c)} />
        ))}
      </fieldset>

      <div className="buque-finalizar">
        <label htmlFor="buque-nome">dê um nome ao seu buquê</label>
        <input id="buque-nome" maxLength={40} value={nome} onChange={(e) => setNome(e.target.value)} placeholder="ex.: flores para você"/>
        <small>as {itens.length} flores selecionadas serão consumidas do inventário.</small>
      </div>
      <div className="buque-acoes">
        <button type="button" className="jardim-primario" disabled={itens.length === 0 || salvando} onClick={async () => { setSalvando(true); try { await salvar(nome.trim() || "buquê sem nome", itens); } finally { setSalvando(false); } }}>guardar buquê</button>
        <button type="button" className="jardim-secundario" disabled={itens.length === 0} onClick={() => void baixar()}>baixar imagem</button>
        <button type="button" className="jardim-secundario" disabled={itens.length === 0} onClick={() => setItens([])}>limpar</button>
        <button type="button" className="jardim-secundario" onClick={fechar}>fechar</button>
      </div>
      </div>
    </div>
  );
}
