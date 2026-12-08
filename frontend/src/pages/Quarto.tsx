import LisaRoom from "../components/LisaRoom";
import type { Usuario } from "../config/usuarios";

interface QuartoProps {
  eu: Usuario;
  irParaSala: () => void;
  irParaPorta: () => void;
  sair: () => void;
}

export default function Quarto({ eu, irParaSala, irParaPorta, sair }: QuartoProps) {
  return (
    <LisaRoom
      usuarioId={eu.id}
      nome={eu.nome}
      imagem={eu.quarto}
      // Mantém o fallback original da Lisa caso o caminho principal não carregue.
      imagemReserva={eu.id === "lisa" ? "/comodos/quarto-lisa.png" : undefined}
      aoNavegar={(destino) => {
        if (destino === "sala") irParaSala();
        if (destino === "minha-porta") irParaPorta();
        if (destino === "sair") sair();
      }}
    />
  );
}
