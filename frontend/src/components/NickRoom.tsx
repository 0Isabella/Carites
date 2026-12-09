import LisaRoom, { type Destino } from "./LisaRoom";

interface NickRoomProps {
  /** UUID do perfil autenticado (o identificador interno legado continua sendo "nyx"). */
  usuarioId: string;
  aoNavegar?: (destino: Destino) => void;
}

/** Quarto aconchegante do Nick. A lógica de painéis e persistência é compartilhada. */
export default function NickRoom({ usuarioId, aoNavegar }: NickRoomProps) {
  return (
    <LisaRoom
      usuarioId={usuarioId}
      cenarioId="nyx"
      nome="Nick"
      imagem="/comodos/quarto_nyx.webp"
      aoNavegar={aoNavegar}
    />
  );
}
