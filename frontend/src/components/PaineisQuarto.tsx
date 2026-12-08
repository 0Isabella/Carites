import { useState, type FormEvent } from "react";
import { useDado } from "../lib/dadosQuarto";
import Correio from "./Correio";

export type Destino = "sala" | "minha-porta" | "sair";

export type IdObjeto =
  | "todo" | "sobre" | "planner" | "diario" | "status" | "correio"
  | "notas" | "musica" | "porta" | "janela" | "telescopio";

interface Props {
  id: IdObjeto;
  ir: (destino: Destino) => void;
  aoMudarNaoLidas: (n: number) => void;
  aoPedirDesejo: () => void;
}

export const STATUS_PADRAO = ["estudando", "com saudade", "quero fofocar", "descansando", "criando"];

const CONSTELACOES = [
  { nome: "Cruzeiro do Sul", fato: "É a menor das 88 constelações, aponta para o polo sul celeste e está na bandeira do Brasil." },
  { nome: "Órion", fato: "As Três Marias formam o cinturão do caçador. No Brasil, ela aparece à noite no verão." },
  { nome: "Escorpião", fato: "Seu coração é Antares, uma estrela supergigante vermelha, bem visível nas noites de inverno." },
  { nome: "Cão Maior", fato: "Abriga Sirius, a estrela mais brilhante do céu noturno." },
  { nome: "Touro", fato: "Nele fica o aglomerado das Plêiades, também chamado de Sete Irmãs." },
  { nome: "Lira", fato: "Tem Vega, uma das estrelas mais brilhantes do céu, e é uma constelação pequena em forma de harpa." },
  { nome: "Centauro", fato: "Alfa Centauri, o sistema estelar mais próximo do Sol, fica nesta constelação." },
];

const chaveDia = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function BotaoExcluir({ aoClicar, rotulo }: { aoClicar: () => void; rotulo: string }) {
  return (
    <button className="lr-link-btn" onClick={aoClicar} aria-label={`excluir ${rotulo}`}>
      excluir
    </button>
  );
}

function Todo() {
  const [tarefas, setTarefas] = useDado<{ id: number; texto: string; feita: boolean }[]>("tarefas", []);
  const [nova, setNova] = useState("");

  function adicionar(e: FormEvent) {
    e.preventDefault();
    const texto = nova.trim();
    if (!texto) return;
    setTarefas((l) => [...l, { id: Date.now(), texto, feita: false }]);
    setNova("");
  }

  const feitas = tarefas.filter((t) => t.feita).length;

  return (
    <>
      <form className="lr-form lr-form--linha" onSubmit={adicionar}>
        <input className="lr-campo" value={nova} onChange={(e) => setNova(e.target.value)} placeholder="nova tarefa..." aria-label="nova tarefa" />
        <button className="lr-btn lr-btn--ativo" type="submit">adicionar</button>
      </form>
      {tarefas.length === 0 && <p className="lr-ajuda">nada por aqui. que tal a primeira tarefa?</p>}
      <div className="lr-lista">
        {tarefas.map((t) => (
          <div className="lr-lista__item" key={t.id}>
            <label className="lr-checklinha">
              <input
                type="checkbox"
                checked={t.feita}
                onChange={() => setTarefas((l) => l.map((x) => (x.id === t.id ? { ...x, feita: !x.feita } : x)))}
              />
              <span className={t.feita ? "lr-riscado" : ""}>{t.texto}</span>
            </label>
            <BotaoExcluir rotulo={t.texto} aoClicar={() => setTarefas((l) => l.filter((x) => x.id !== t.id))} />
          </div>
        ))}
      </div>
      {tarefas.length > 0 && <p className="lr-ajuda">{feitas} de {tarefas.length} feitas</p>}
      {feitas > 0 && (
        <button className="lr-link-btn" onClick={() => setTarefas((l) => l.filter((t) => !t.feita))}>
          limpar as feitas
        </button>
      )}
    </>
  );
}

function Sobre() {
  const [musica, setMusica] = useDado("musica", "");
  const [comidas, setComidas] = useDado("comidas", "");
  const [desejos, setDesejos] = useDado("desejos", "");
  return (
    <>
      <label htmlFor="lr-sobre-musica">música do momento</label>
      <input id="lr-sobre-musica" className="lr-campo" value={musica} onChange={(e) => setMusica(e.target.value)} placeholder="música — artista" />
      <label htmlFor="lr-sobre-comidas">comidas favoritas</label>
      <input id="lr-sobre-comidas" className="lr-campo" value={comidas} onChange={(e) => setComidas(e.target.value)} placeholder="separe por vírgulas" />
      <label htmlFor="lr-sobre-desejos">lista de desejos</label>
      <textarea id="lr-sobre-desejos" className="lr-notas lr-notas--curta" value={desejos} onChange={(e) => setDesejos(e.target.value)} placeholder="um desejo por linha" />
      <p className="lr-ajuda">salvo automaticamente neste navegador.</p>
    </>
  );
}

function Planner() {
  const [semana, setSemana] = useState(0);
  const [selecionado, setSelecionado] = useState(chaveDia(new Date()));
  const [itens, setItens] = useDado<Record<string, { id: number; texto: string }[]>>("planner", {});
  const [novo, setNovo] = useState("");

  const base = new Date();
  base.setDate(base.getDate() + semana * 7 - base.getDay());
  const dias = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    return {
      chave: chaveDia(d),
      nome: d.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", ""),
      numero: d.getDate(),
      hoje: chaveDia(d) === chaveDia(new Date()),
    };
  });

  const doDia = itens[selecionado] ?? [];

  function adicionar(e: FormEvent) {
    e.preventDefault();
    const texto = novo.trim();
    if (!texto) return;
    setItens((m) => ({ ...m, [selecionado]: [...(m[selecionado] ?? []), { id: Date.now(), texto }] }));
    setNovo("");
  }

  const rotuloSelecionado = new Date(`${selecionado}T12:00:00`).toLocaleDateString("pt-BR", {
    weekday: "long", day: "numeric", month: "long",
  });

  return (
    <>
      <div className="lr-linha lr-entre">
        <button className="lr-btn" onClick={() => setSemana((s) => s - 1)} aria-label="semana anterior">←</button>
        <button className="lr-link-btn" onClick={() => { setSemana(0); setSelecionado(chaveDia(new Date())); }}>
          {semana === 0 ? "esta semana" : "voltar para hoje"}
        </button>
        <button className="lr-btn" onClick={() => setSemana((s) => s + 1)} aria-label="próxima semana">→</button>
      </div>
      <div className="lr-semana">
        {dias.map((d) => (
          <button
            key={d.chave}
            aria-pressed={selecionado === d.chave}
            className={`lr-dia ${d.hoje ? "lr-dia--hoje" : ""} ${selecionado === d.chave ? "lr-dia--sel" : ""}`}
            onClick={() => setSelecionado(d.chave)}
          >
            {d.nome}
            <b>{d.numero}</b>
            {(itens[d.chave]?.length ?? 0) > 0 && <span className="lr-ponto" aria-label="tem anotações" />}
          </button>
        ))}
      </div>
      <p><b>{rotuloSelecionado}</b></p>
      <form className="lr-form lr-form--linha" onSubmit={adicionar}>
        <input className="lr-campo" value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="anotar neste dia..." aria-label="anotação do dia" />
        <button className="lr-btn lr-btn--ativo" type="submit">+</button>
      </form>
      {doDia.length === 0 && <p className="lr-ajuda">nada planejado neste dia.</p>}
      <div className="lr-lista">
        {doDia.map((i) => (
          <div className="lr-lista__item" key={i.id}>
            <span>{i.texto}</span>
            <BotaoExcluir rotulo={i.texto} aoClicar={() => setItens((m) => ({ ...m, [selecionado]: (m[selecionado] ?? []).filter((x) => x.id !== i.id) }))} />
          </div>
        ))}
      </div>
    </>
  );
}

function Diario() {
  const [midias, setMidias] = useDado<{ id: number; tipo: string; titulo: string; nota: number }[]>("diario", []);
  const [tipo, setTipo] = useState("livro");
  const [titulo, setTitulo] = useState("");
  const [nota, setNota] = useState(0);

  function adicionar(e: FormEvent) {
    e.preventDefault();
    const t = titulo.trim();
    if (!t) return;
    setMidias((l) => [{ id: Date.now(), tipo, titulo: t, nota }, ...l]);
    setTitulo("");
    setNota(0);
  }

  return (
    <>
      <form className="lr-form" onSubmit={adicionar}>
        <div className="lr-form--linha">
          <select className="lr-campo" value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="tipo de mídia">
            <option>livro</option><option>filme</option><option>série</option><option>jogo</option><option>webtoon</option><option>anime</option>
          </select>
          <input className="lr-campo" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="título" aria-label="título" />
        </div>
        <div className="lr-linha" role="group" aria-label="sua nota">
          {[1, 2, 3, 4, 5].map((n) => (
            <button type="button" key={n} className="lr-estrela" aria-label={`${n} estrela${n > 1 ? "s" : ""}`} aria-pressed={nota >= n} onClick={() => setNota(nota === n ? 0 : n)}>
              {nota >= n ? "★" : "☆"}
            </button>
          ))}
          <button className="lr-btn lr-btn--ativo" type="submit">+ registrar</button>
        </div>
      </form>
      {midias.length === 0 && <p className="lr-ajuda">ainda não há registros.</p>}
      <div className="lr-lista">
        {midias.map((m) => (
          <div className="lr-lista__item" key={m.id}>
            <span>{m.tipo}: <b>{m.titulo}</b> {m.nota > 0 && <span aria-label={`${m.nota} estrelas`}>{"★".repeat(m.nota)}</span>}</span>
            <BotaoExcluir rotulo={m.titulo} aoClicar={() => setMidias((l) => l.filter((x) => x.id !== m.id))} />
          </div>
        ))}
      </div>
    </>
  );
}

function Status() {
  const [status, setStatus] = useDado("status", "estudando");
  const [outro, setOutro] = useState("");
  return (
    <>
      <div className="lr-linha lr-linha--quebra">
        {STATUS_PADRAO.map((s) => (
          <button key={s} className={`lr-btn ${status === s ? "lr-btn--ativo" : ""}`} aria-pressed={status === s} onClick={() => setStatus(s)}>{s}</button>
        ))}
      </div>
      <form className="lr-form lr-form--linha" onSubmit={(e) => { e.preventDefault(); const t = outro.trim(); if (t) { setStatus(t); setOutro(""); } }}>
        <input className="lr-campo" value={outro} maxLength={40} onChange={(e) => setOutro(e.target.value)} placeholder="ou escreva o seu..." aria-label="status personalizado" />
        <button className="lr-btn" type="submit">usar</button>
      </form>
      <p className="lr-ajuda">status atual: <b>{status}</b> (aparece no canto do quarto)</p>
    </>
  );
}

function Notas() {
  const [nota, setNota] = useDado("notas", "");
  return (
    <>
      <label htmlFor="lr-nota">anotação pessoal</label>
      <textarea id="lr-nota" className="lr-notas" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="escreva algo para não esquecer..." />
      <p className="lr-ajuda">salvo automaticamente neste navegador.</p>
    </>
  );
}

function Musica() {
  const [musica, setMusica] = useDado("musica", "");
  return (
    <>
      <label htmlFor="lr-musica">tocando agora</label>
      <input id="lr-musica" className="lr-campo" value={musica} onChange={(e) => setMusica(e.target.value)} placeholder="música — artista" />
      <p className="lr-ajuda">aparece também em “sobre mim”.</p>
    </>
  );
}

function Janela({ aoPedirDesejo }: Pick<Props, "aoPedirDesejo">) {
  const [desejos, setDesejos] = useDado<{ id: number; texto: string }[]>("pedidos", []);
  const [novo, setNovo] = useState("");
  return (
    <>
      <p>a noite está linda. faça um pedido às estrelas.</p>
      <form className="lr-form lr-form--linha" onSubmit={(e) => { e.preventDefault(); const t = novo.trim(); if (!t) return; setDesejos((l) => [{ id: Date.now(), texto: t }, ...l]); setNovo(""); aoPedirDesejo(); }}>
        <input className="lr-campo" value={novo} onChange={(e) => setNovo(e.target.value)} placeholder="eu desejo..." aria-label="seu pedido" />
        <button className="lr-btn lr-btn--ativo" type="submit">✦ pedir</button>
      </form>
      <div className="lr-lista">
        {desejos.map((d) => (
          <div className="lr-lista__item" key={d.id}>
            <span>✦ {d.texto}</span>
            <BotaoExcluir rotulo={d.texto} aoClicar={() => setDesejos((l) => l.filter((x) => x.id !== d.id))} />
          </div>
        ))}
      </div>
    </>
  );
}

function Telescopio() {
  const [i, setI] = useState(() => Math.floor(Math.random() * CONSTELACOES.length));
  const c = CONSTELACOES[i];
  return (
    <>
      <p><b>{c.nome}</b></p>
      <p>{c.fato}</p>
      <button className="lr-btn lr-btn--ativo" onClick={() => setI((a) => (a + 1) % CONSTELACOES.length)}>
        olhar outra constelação
      </button>
    </>
  );
}

export const TITULOS: Record<IdObjeto, string> = {
  todo: "to-do list", sobre: "sobre mim", planner: "planner", diario: "diário de mídia",
  status: "status", correio: "caixa de correio", notas: "bloco de notas",
  musica: "música do momento", porta: "porta", janela: "janela das estrelas", telescopio: "telescópio",
};

export default function Painel({ id, ir, aoMudarNaoLidas, aoPedirDesejo }: Props) {
  switch (id) {
    case "todo": return <Todo />;
    case "sobre": return <Sobre />;
    case "planner": return <Planner />;
    case "diario": return <Diario />;
    case "status": return <Status />;
    case "notas": return <Notas />;
    case "musica": return <Musica />;
    case "janela": return <Janela aoPedirDesejo={aoPedirDesejo} />;
    case "telescopio": return <Telescopio />;
    case "correio": return <Correio aoMudarNaoLidas={aoMudarNaoLidas} />;
    case "porta":
      return (
        <div className="lr-coluna">
          <p>para onde vamos agora?</p>
          <button className="lr-btn lr-btn--ativo" onClick={() => ir("sala")}>ir para a sala</button>
          <button className="lr-btn" onClick={() => ir("minha-porta")}>ver minha porta</button>
          <button className="lr-btn" onClick={() => ir("sair")}>sair da conta</button>
        </div>
      );
  }
}
