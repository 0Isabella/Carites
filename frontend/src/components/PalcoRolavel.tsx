import { useEffect, useRef, useState, type ReactNode } from "react";

interface PalcoRolavelProps {
  movel: boolean;
  proporcao: number;
  topo?: string;
  /** ponto da cena (0 a 1, da esquerda para a direita) que aparece centralizado ao abrir */
  foco?: number;
  children: ReactNode;
}

/** No computador não muda nada. No celular em pé, a cena ocupa a altura toda
 *  e rola para os lados, com setas, e um título fixo no topo. */
export default function PalcoRolavel({ movel, proporcao, topo, foco = 0.5, children }: PalcoRolavelProps) {
  const rolagem = useRef<HTMLDivElement>(null);
  const [bordas, setBordas] = useState({ esq: false, dir: true });

  function atualizarBordas() {
    const r = rolagem.current;
    if (!r) return;
    setBordas({ esq: r.scrollLeft > 6, dir: r.scrollLeft < r.scrollWidth - r.clientWidth - 6 });
  }

  useEffect(() => {
    if (!movel) return;
    const id = requestAnimationFrame(() => {
      const r = rolagem.current;
      if (!r) return;
      r.scrollLeft = r.scrollWidth * foco - r.clientWidth / 2;
      atualizarBordas();
    });
    return () => cancelAnimationFrame(id);
  }, [movel, proporcao, foco]);

  function rolarPara(direcao: -1 | 1) {
    const r = rolagem.current;
    r?.scrollBy({ left: direcao * r.clientWidth * 0.8, behavior: "smooth" });
  }

  return (
    <>
      <div
        className={`lr-rolagem ${movel ? "lr-rolagem--movel" : ""}`}
        ref={rolagem}
        onScroll={movel ? atualizarBordas : undefined}
      >
        {children}
      </div>
      {movel && topo && <p className="lr-topo-movel">{topo}</p>}
      {movel && bordas.esq && (
        <button className="lr-seta-movel lr-seta-movel--esq" onClick={() => rolarPara(-1)} aria-label="ver o lado esquerdo">‹</button>
      )}
      {movel && bordas.dir && (
        <button className="lr-seta-movel lr-seta-movel--dir" onClick={() => rolarPara(1)} aria-label="ver o lado direito">›</button>
      )}
    </>
  );
}

export interface Atalho {
  id: string;
  rotulo: string;
  cor: string;
  aviso?: number;
}

/** Barra de atalhos de baixo, só no celular. */
export function BarraAtalhos({ itens, aoEscolher }: { itens: Atalho[]; aoEscolher: (id: string, elemento: HTMLElement) => void }) {
  return (
    <nav className="lr-nav-movel" aria-label="atalhos">
      {itens.map((a) => (
        <button key={a.id} className="lr-nav-movel__item" onClick={(e) => aoEscolher(a.id, e.currentTarget)}>
          <span className="lr-nav-movel__cor" style={{ background: a.cor }}>
            {!!a.aviso && a.aviso > 0 && <b className="lr-nav-movel__aviso">{a.aviso}</b>}
          </span>
          {a.rotulo}
        </button>
      ))}
    </nav>
  );
}
