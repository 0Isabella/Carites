import { useEffect, useRef, useState, type FormEvent, type PointerEvent, type Ref } from "react";
import { useDado } from "../lib/dadosQuarto";
import Correio from "./Correio";
import { cenarioDe, type Cenario } from "../config/quartos";

export type Destino = "sala" | "minha-porta" | "sair";

export type IdObjeto =
  | "todo" | "sobre" | "planner" | "diario" | "status" | "correio"
  | "notas" | "musica" | "computador" | "porta" | "janela" | "telescopio";

interface Props {
  id: IdObjeto;
  usuarioId: string;
  ir: (destino: Destino) => void;
  aoMudarNaoLidas: (n: number) => void;
  aoPedirDesejo: () => void;
  iniciarEscrevendo?: boolean;
  /** usado pelo computador: o botão "desligar" fecha a janela do quarto */
  aoFechar?: () => void;
  botaoFechar?: Ref<HTMLButtonElement>;
}

export const STATUS_PADRAO = ["estudando", "com saudade", "quero fofocar", "descansando", "criando"];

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

type AppPc = "notas" | "musica";
const APPS_PC: Record<AppPc, { titulo: string; icone: string; legenda: string }> = {
  notas: { titulo: "bloco de notas", icone: "▤", legenda: "ideias e lembretes" },
  musica: { titulo: "músicas", icone: "♫", legenda: "o som do momento" },
};
const ORDEM_APPS: AppPc[] = ["notas", "musica"];
const hora = () => new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/** Computador da Lisa: uma área de trabalho de verdade, com fundo de espaço,
 *  ícones, janelas que se arrastam e barra de tarefas. */
function Computador({ aoDesligar, botaoDesligar }: { aoDesligar: () => void; botaoDesligar?: Ref<HTMLButtonElement> }) {
  // a última da lista é a janela da frente
  const [abertas, setAbertas] = useState<AppPc[]>([]);
  const [minimizadas, setMinimizadas] = useState<AppPc[]>([]);
  const [posicao, setPosicao] = useState<Record<AppPc, { x: number; y: number }>>({
    notas: { x: 120, y: 24 },
    musica: { x: 170, y: 70 },
  });
  const [menu, setMenu] = useState(false);
  const [relogio, setRelogio] = useState(hora);
  const [selecionado, setSelecionado] = useState<AppPc | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const arrasto = useRef<{ app: AppPc; x0: number; y0: number; p0: { x: number; y: number } } | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setRelogio(hora()), 20000);
    return () => window.clearInterval(t);
  }, []);

  const frente = [...abertas].reverse().find((a) => !minimizadas.includes(a)) ?? null;

  function trazer(app: AppPc) {
    setAbertas((l) => [...l.filter((a) => a !== app), app]);
    setMinimizadas((l) => l.filter((a) => a !== app));
  }
  function abrir(app: AppPc) {
    trazer(app);
    setMenu(false);
  }
  function fecharApp(app: AppPc) {
    setAbertas((l) => l.filter((a) => a !== app));
    setMinimizadas((l) => l.filter((a) => a !== app));
  }
  function alternar(app: AppPc) {
    if (minimizadas.includes(app) || frente !== app) trazer(app);
    else setMinimizadas((l) => [...l, app]);
    setMenu(false);
  }

  function comecar(e: PointerEvent<HTMLDivElement>, app: AppPc) {
    if ((e.target as HTMLElement).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    trazer(app);
    arrasto.current = { app, x0: e.clientX, y0: e.clientY, p0: posicao[app] };
  }
  function arrastar(e: PointerEvent<HTMLDivElement>) {
    const a = arrasto.current;
    const caixa = area.current?.getBoundingClientRect();
    if (!a || !caixa) return;
    const x = Math.max(0, Math.min(caixa.width - 90, a.p0.x + e.clientX - a.x0));
    const y = Math.max(0, Math.min(caixa.height - 36, a.p0.y + e.clientY - a.y0));
    setPosicao((p) => ({ ...p, [a.app]: { x, y } }));
  }
  function soltar() {
    arrasto.current = null;
  }

  return (
    <div className="lr-pc" onKeyDown={(e) => { if (e.key === "Escape" && menu) { e.stopPropagation(); setMenu(false); } }}>
      <div
        className="lr-pc__area"
        ref={area}
        onPointerDown={(e) => {
          if (e.target === e.currentTarget) { setMenu(false); setSelecionado(null); }
        }}
      >
        <span className="lr-pc__estrelas" aria-hidden="true" />
        <span className="lr-pc__estrelas lr-pc__estrelas--b" aria-hidden="true" />
        <span className="lr-pc__planeta" aria-hidden="true" />

        <ul className="lr-pc__icones">
          {ORDEM_APPS.map((app) => (
            <li key={app}>
              <button
                type="button"
                className={`lr-pc__icone ${selecionado === app ? "lr-pc__icone--sel" : ""}`}
                onClick={() => { setSelecionado(app); abrir(app); }}
              >
                <span className={`lr-pc__img lr-pc__img--${app}`} aria-hidden="true">{APPS_PC[app].icone}</span>
                <span>{APPS_PC[app].titulo}</span>
              </button>
            </li>
          ))}
        </ul>

        {abertas.map((app, i) => (
          <section
            key={app}
            className={`lr-pc__janela ${frente === app ? "lr-pc__janela--frente" : ""}`}
            role="group"
            aria-label={APPS_PC[app].titulo}
            hidden={minimizadas.includes(app)}
            style={{ left: posicao[app].x, top: posicao[app].y, zIndex: 10 + i }}
            onPointerDown={() => frente !== app && trazer(app)}
          >
            <div
              className="lr-pc__titulo"
              onPointerDown={(e) => comecar(e, app)}
              onPointerMove={arrastar}
              onPointerUp={soltar}
              onPointerCancel={soltar}
            >
              <span aria-hidden="true">{APPS_PC[app].icone}</span>
              <h3>{APPS_PC[app].titulo}</h3>
              <button type="button" className="lr-pc__ctl" onClick={() => alternar(app)} aria-label={`minimizar ${APPS_PC[app].titulo}`}>–</button>
              <button type="button" className="lr-pc__ctl lr-pc__ctl--x" onClick={() => fecharApp(app)} aria-label={`fechar ${APPS_PC[app].titulo}`}>×</button>
            </div>
            <div className="lr-pc__corpo">{app === "notas" ? <Notas /> : <Musica />}</div>
          </section>
        ))}

        {abertas.length === 0 && (
          <p className="lr-pc__oi">oi, Lisa ✦<small>abra um programa para começar</small></p>
        )}

        {menu && (
          <div className="lr-pc__menu" role="menu">
            <p>lisa.exe</p>
            {ORDEM_APPS.map((app) => (
              <button key={app} type="button" role="menuitem" onClick={() => abrir(app)}>
                <span aria-hidden="true">{APPS_PC[app].icone}</span> {APPS_PC[app].titulo}
              </button>
            ))}
            <button type="button" role="menuitem" className="lr-pc__desligar-item" onClick={aoDesligar}>
              <span aria-hidden="true">⏻</span> desligar
            </button>
          </div>
        )}
      </div>

      <div className="lr-pc__barra">
        <button type="button" className="lr-pc__iniciar" aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
          <span aria-hidden="true">✦</span> iniciar
        </button>
        <div className="lr-pc__tarefas">
          {abertas.map((app) => (
            <button
              key={app}
              type="button"
              className={`lr-pc__tarefa ${frente === app ? "lr-pc__tarefa--ativa" : ""}`}
              onClick={() => alternar(app)}
            >
              <span aria-hidden="true">{APPS_PC[app].icone}</span> {APPS_PC[app].titulo}
            </button>
          ))}
        </div>
        <span className="lr-pc__relogio" aria-label={`são ${relogio}`}>{relogio}</span>
        <button ref={botaoDesligar} type="button" className="lr-pc__power" onClick={aoDesligar} aria-label="desligar o computador" title="desligar">⏻</button>
      </div>
    </div>
  );
}

function Janela({ aoPedirDesejo, cenario }: Pick<Props, "aoPedirDesejo"> & { cenario: Cenario }) {
  const [desejos, setDesejos] = useDado<{ id: number; texto: string }[]>("pedidos", []);
  const [novo, setNovo] = useState("");
  return (
    <>
      <p>{cenario.pedido.frase}</p>
      <form className="lr-form lr-form--linha" onSubmit={(e) => { e.preventDefault(); const t = novo.trim(); if (!t) return; setDesejos((l) => [{ id: Date.now(), texto: t }, ...l]); setNovo(""); aoPedirDesejo(); }}>
        <input className="lr-campo" value={novo} onChange={(e) => setNovo(e.target.value)} placeholder={cenario.pedido.campo} aria-label="seu pedido" />
        <button className="lr-btn lr-btn--ativo" type="submit">{cenario.pedido.botao}</button>
      </form>
      <div className="lr-lista">
        {desejos.map((d) => (
          <div className="lr-lista__item" key={d.id}>
            <span>{cenario.pedido.marca} {d.texto}</span>
            <BotaoExcluir rotulo={d.texto} aoClicar={() => setDesejos((l) => l.filter((x) => x.id !== d.id))} />
          </div>
        ))}
      </div>
    </>
  );
}

function Telescopio({ cenario }: { cenario: Cenario }) {
  const itens = cenario.curiosidades.itens;
  const [i, setI] = useState(() => Math.floor(Math.random() * itens.length));
  const c = itens[i % itens.length];
  return (
    <>
      <p><b>{c.nome}</b></p>
      <p>{c.fato}</p>
      <button className="lr-btn lr-btn--ativo" onClick={() => setI((a) => (a + 1) % itens.length)}>
        {cenario.curiosidades.botao}
      </button>
    </>
  );
}

const TITULOS_BASE: Record<IdObjeto, string> = {
  todo: "to-do list", sobre: "sobre mim", planner: "planner", diario: "diário de mídia",
  status: "status", correio: "caixa de correio", notas: "bloco de notas",
  musica: "música do momento", computador: "computador", porta: "porta", janela: "janela", telescopio: "curiosidades",
};

export function tituloDe(id: IdObjeto, usuarioId: string): string {
  const c = cenarioDe(usuarioId);
  if (id === "janela") return c.titulos.janela;
  if (id === "telescopio") return c.titulos.telescopio;
  if (id === "correio" || id === "computador") return c.nomes[id];
  return TITULOS_BASE[id];
}

export default function Painel({ id, usuarioId, ir, aoMudarNaoLidas, aoPedirDesejo, iniciarEscrevendo, aoFechar, botaoFechar }: Props) {
  const cenario = cenarioDe(usuarioId);
  switch (id) {
    case "todo": return <Todo />;
    case "sobre": return <Sobre />;
    case "planner": return <Planner />;
    case "diario": return <Diario />;
    case "status": return <Status />;
    case "notas": return <Notas />;
    case "musica": return <Musica />;
    case "computador": return <Computador aoDesligar={aoFechar ?? (() => {})} botaoDesligar={botaoFechar} />;
    case "janela": return <Janela aoPedirDesejo={aoPedirDesejo} cenario={cenario} />;
    case "telescopio": return <Telescopio cenario={cenario} />;
    case "correio": return <Correio aoMudarNaoLidas={aoMudarNaoLidas} iniciarEscrevendo={iniciarEscrevendo} />;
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
