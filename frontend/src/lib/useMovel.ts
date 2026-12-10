import { useEffect, useState } from "react";

export const CONSULTA_MOVEL = "(max-width: 700px) and (orientation: portrait)";

export function useMovel(): boolean {
  const [movel, setMovel] = useState(
    () => typeof window !== "undefined" && window.matchMedia(CONSULTA_MOVEL).matches,
  );

  useEffect(() => {
    const mq = window.matchMedia(CONSULTA_MOVEL);
    const mudou = () => setMovel(mq.matches);
    mudou();
    mq.addEventListener("change", mudou);
    return () => mq.removeEventListener("change", mudou);
  }, []);

  return movel;
}
