import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";

type Pet = { id: string; label: string; x: number; y: number; w: number; h: number; initial: string };
const DEFAULTS: Record<string, string> = {
  "sala:gato-1": "primeiro gatinho", "sala:gato-2": "segundo gatinho",
  "lisa:raposa": "raposinha", "lisa:pato": "patinho",
  "moony:bangue-la": "Banguela", "moony:dragao-estante": "dragão da estante", "moony:dragao-cama": "dragão da cama",
  "nyx:cogumelo": "amiguinho cogumelo", "nyx:pelucia-1": "pelúcia", "nyx:pelucia-2": "pelúcia",
};

export default function PetLayer({ room, pets, cats = false }: { room: "sala" | "lisa" | "moony" | "nyx"; pets: Pet[]; cats?: boolean }) {
  const [rows, setRows] = useState<Record<string, { nome: string; carinhos: Record<string, number> }>>({});
  const [selected, setSelected] = useState<Pet | null>(null);
  const [draft, setDraft] = useState("");
  const [humans, setHumans] = useState<Record<string, string>>({});
  const [hearts, setHearts] = useState<Array<{ id: number; petId: string; x: number; y: number }>>([]);
  const heartSeq = useRef(0);
  const timers = useRef<Record<string, number>>({});
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("pets_publicos").select("pet_id,nome,carinhos").eq("quarto", room);
    if (!error && data) setRows(Object.fromEntries(data.map((r: any) => [r.pet_id, { nome: r.nome, carinhos: r.carinhos ?? {} }])));
  }, [room]);
  useEffect(() => {
    void load();
    const channel = supabase.channel(`pets-${room}`).on("postgres_changes", { event: "*", schema: "public", table: "pets_publicos", filter: `quarto=eq.${room}` }, () => void load()).subscribe();
    return () => { void supabase.removeChannel(channel); Object.values(timers.current).forEach(window.clearTimeout); };
  }, [load, room]);
  useEffect(() => {
    if (!cats || !selected) return;
    const ids = Object.keys(rows[selected.id]?.carinhos ?? {});
    if (!ids.length) { setHumans({}); return; }
    let active = true;
    supabase.from("perfis").select("id,nome").in("id", ids).then(({ data }) => {
      if (active && data) setHumans(Object.fromEntries(data.map((p: any) => [p.id, p.nome])));
    });
    return () => { active = false; };
  }, [cats, selected, rows]);
  const affection = async (pet: Pet) => {
    const heart = { id: ++heartSeq.current, petId: pet.id, x: pet.x + pet.w / 2, y: pet.y };
    setHearts((current) => [...current, heart]);
    window.setTimeout(() => setHearts((current) => current.filter((item) => item.id !== heart.id)), 1300);
    const { error } = await supabase.rpc("registrar_carinho_pet", { p_quarto: room, p_pet_id: pet.id, p_nome_inicial: pet.initial, p_contar: cats });
    if (error) console.error("Não foi possível registrar carinho:", error.message);
    else void load();
  };
  const rename = async () => {
    if (!selected || !draft.trim()) return;
    const { error } = await supabase.rpc("renomear_pet_publico", { p_quarto: room, p_pet_id: selected.id, p_nome: draft.trim(), p_nome_inicial: selected.initial });
    if (error) { console.error("Não foi possível renomear:", error.message); return; }
    setSelected(null); void load();
  };
  return <>
    <style>{`@keyframes pet-heart-float { 0% { transform: translate(-50%, 8px) scale(.65); opacity: 0; } 20% { opacity: 1; } 100% { transform: translate(-50%, -42px) scale(1.25); opacity: 0; } }`}</style>
    {pets.map((pet) => <button key={pet.id} type="button" aria-label={`${rows[pet.id]?.nome || pet.initial}: dar carinho`}
      onClick={() => { if (cats) { window.clearTimeout(timers.current[pet.id]); timers.current[pet.id] = window.setTimeout(() => void affection(pet), 240); } else void affection(pet); }}
      onDoubleClick={() => { if (cats) { window.clearTimeout(timers.current[pet.id]); setSelected(pet); setDraft(rows[pet.id]?.nome || pet.initial); } else { setSelected(pet); setDraft(rows[pet.id]?.nome || pet.initial); } }}
      style={{ position: "absolute", left: `${pet.x}%`, top: `${pet.y}%`, width: `${pet.w}%`, height: `${pet.h}%`, zIndex: 30, border: 0, background: "transparent", cursor: "pointer", color: "transparent" }}
      title={rows[pet.id]?.nome || pet.initial} />)}
    {hearts.map((heart) => <span key={heart.id} aria-hidden="true" style={{ position: "absolute", left: `${heart.x}%`, top: `${heart.y}%`, zIndex: 70, pointerEvents: "none", color: "#ff8eb8", fontSize: 25, textShadow: "0 2px 8px #3a164b", animation: "pet-heart-float 1.3s ease-out forwards" }}>♥</span>)}
    {selected && <div role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) setSelected(null); }} style={{ position: "absolute", inset: 0, zIndex: 80, background: "#08051dcc", display: "grid", placeItems: "center", padding: 18 }}>
      <section role="dialog" aria-modal="true" aria-label="Painel do bichinho" style={{ width: "min(360px, 94%)", background: "#17112f", color: "#fff0c2", border: "1px solid #aa91ff", borderRadius: 14, padding: 20, boxShadow: "0 12px 40px #0009" }}>
        <button onClick={() => setSelected(null)} aria-label="Fechar" style={{ float: "right", background: "transparent", color: "inherit", border: 0, fontSize: 22 }}>×</button>
        <h2 style={{ marginTop: 0 }}>{rows[selected.id]?.nome || selected.initial}</h2>
        <label style={{ display: "block", marginBottom: 6 }}>nome do bichinho</label>
        <input value={draft} maxLength={30} onChange={(e) => setDraft(e.target.value)} style={{ boxSizing: "border-box", width: "100%", padding: 10, borderRadius: 8, border: "1px solid #aa91ff", background: "#0d0920", color: "white" }} />
        <button onClick={() => void rename()} style={{ marginTop: 10, padding: "9px 14px", borderRadius: 8, border: 0, background: "#a991ff", color: "#160d2d", cursor: "pointer" }}>salvar nome</button>
        {cats && <div style={{ marginTop: 16 }}><strong>carinhos recebidos</strong>
          {Object.entries(rows[selected.id]?.carinhos ?? {}).sort((a,b) => b[1]-a[1]).map(([uid, count]) => <p key={uid} style={{ margin: "7px 0" }}>{humans[uid] || "humano da casa"}: {count} ♥</p>)}
          {!Object.keys(rows[selected.id]?.carinhos ?? {}).length && <p>Ainda não recebeu carinhos. Seja o primeiro! ♥</p>}
          {Object.keys(rows[selected.id]?.carinhos ?? {}).length > 0 && <p><strong>humano favorito: {humans[Object.entries(rows[selected.id].carinhos).sort((a,b) => b[1]-a[1])[0][0]] || "humano da casa"} ♥</strong></p>}
        </div>}
      </section>
    </div>}
  </>;
}
