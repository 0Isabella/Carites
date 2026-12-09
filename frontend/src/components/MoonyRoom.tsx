import LisaRoom, { type Destino } from "./LisaRoom";

interface MoonyRoomProps {
  /** UUID do perfil autenticado (usado para persistir os dados no Supabase). */
  usuarioId: string;
  aoNavegar?: (destino: Destino) => void;
}

/** Quarto noturno da Moony. A lógica de painéis e persistência é compartilhada. */
export default function MoonyRoom({ usuarioId, aoNavegar }: MoonyRoomProps) {
  return (
    <LisaRoom
      usuarioId={usuarioId}
      cenarioId="moony"
      nome="Moony"
      imagem="/comodos/quarto_moony.webp"
      aoNavegar={aoNavegar}
    />
  );
}
