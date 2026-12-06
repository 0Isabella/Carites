import type { ReactNode } from "react";

interface JanelaProps {
  titulo: string;
  largura?: "estreita" | "media" | "larga";
  acoes?: ReactNode;
  children: ReactNode;
}

function Janela({ titulo, largura = "larga", acoes, children }: JanelaProps) {
  return (
    <div className="pagina">
      <div className={`janela janela--${largura}`}>
        <header className="janela__topo">
          <strong>{titulo}</strong>
          {acoes && <nav className="janela__acoes">{acoes}</nav>}
        </header>
        {children}
      </div>
    </div>
  );
}

export default Janela;
