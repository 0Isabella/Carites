import LisaRoom from "../components/LisaRoom";
import MoonyRoom from "../components/MoonyRoom";
import NickRoom from "../components/NickRoom";
import type { Destino } from "../components/PaineisQuarto";
import type { Usuario } from "../config/usuarios";

interface QuartoProps {
  eu: Usuario;
  irParaSala: () => void;
  irParaPorta: () => void;
  sair: () => void;
}

export default function Quarto({ eu, irParaSala, irParaPorta, sair }: QuartoProps) {
  const aoNavegar = (destino: Destino) => {
    if (destino === "sala") irParaSala();
    if (destino === "minha-porta") irParaPorta();
    if (destino === "sair") sair();
  };

  if (eu.id === "moony") {
    return <MoonyRoom usuarioId={eu.id} aoNavegar={aoNavegar} />;
  }

  if (eu.id === "nyx") {
    return <NickRoom usuarioId={eu.id} aoNavegar={aoNavegar} />;
  }

  return (
    <LisaRoom
      usuarioId={eu.id}
      cenarioId="lisa"
      nome="Lisa"
      imagem={eu.quarto}
      aoNavegar={aoNavegar}
    />
  );
}
