import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent, type Ref, type TouchEvent } from "react";
import { useDado } from "../lib/dadosQuarto";
import Correio from "./Correio";
import { cenarioDe, type Cenario } from "../config/quartos";
import fundoLisa from "../assets/pc-lisa-bg.jpg";
import fundoMoony from "../assets/background-Moony.png";
import fundoNyx from "../assets/background-Nick.png";
import { nomeExibicaoPorNomeBase, useIdentidades } from "../lib/identidade";
import { supabase } from "../lib/supabase";
import { useMusica } from "../lib/musica";

export type Destino = "sala" | "minha-porta" | "sair";

export type IdObjeto =
  | "todo" | "sobre" | "planner" | "diario" | "status" | "correio"
  | "notas" | "musica" | "computador" | "porta" | "janela" | "telescopio";

interface Props {
  id: IdObjeto;
  usuarioId: string;
  tema?: "lisa" | "moony" | "nyx";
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

/** Campo "música — artista" com botão que toca de fundo (o player fica em todas as telas). */
function CampoMusica({ id, valor, aoMudar }: { id: string; valor: string; aoMudar: (v: string) => void }) {
  const { tocar, estado, alternar } = useMusica();
  return (
    <div className="lr-linha-musica">
      <input
        id={id}
        className="lr-campo"
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") tocar(valor);
        }}
        placeholder="música — artista"
      />
      <button
        type="button"
        className="lr-btn lr-btn--barra"
        disabled={!valor.trim() || estado === "carregando"}
        onClick={() => tocar(valor)}
        aria-label="tocar essa música de fundo"
      >
        ▶
      </button>
      {(estado === "tocando" || estado === "pausado") && (
        <button
          type="button"
          className="lr-btn lr-btn--barra"
          onClick={alternar}
          aria-label={estado === "tocando" ? "pausar a música" : "continuar a música"}
        >
          {estado === "tocando" ? "❚❚" : "continuar"}
        </button>
      )}
    </div>
  );
}

function Sobre({ usuarioId }: { usuarioId: string }) {
  const [nomeSalvo, setNomeExibicao] = useDado("nomeExibicao", "");
  const [pronome, setPronome] = useDado<"ela/dela" | "ele/dele" | "elu/delu">("pronome", usuarioId === "nyx" ? "ele/dele" : "ela/dela");
  const [musica, setMusica] = useDado("musica", "");
  const [comidas, setComidas] = useDado("comidas", "");
  const [desejos, setDesejos] = useDado("desejos", "");
  const { identidades, atualizar } = useIdentidades();
  const nomeExibicao = nomeSalvo || identidades[usuarioId]?.nome || "";

  return (
    <>
      <label htmlFor="lr-sobre-nome">nome / apelido</label>
      <input id="lr-sobre-nome" className="lr-campo" value={nomeExibicao} maxLength={40} onChange={(e) => { setNomeExibicao(e.target.value); atualizar(usuarioId, { nome: e.target.value.trim() || identidades[usuarioId]?.nome || "" }); }} placeholder="como quer ser chamado(a)?" />
      <label htmlFor="lr-sobre-pronome">pronome</label>
      <select id="lr-sobre-pronome" className="lr-campo" value={pronome} onChange={(e) => { const valor = e.target.value as typeof pronome; setPronome(valor); atualizar(usuarioId, { pronome: valor }); }}>
        <option value="ela/dela">ela/dela</option>
        <option value="ele/dele">ele/dele</option>
        <option value="elu/delu">elu/delu</option>
      </select>
      <label htmlFor="lr-sobre-musica">música do momento</label>
      <CampoMusica id="lr-sobre-musica" valor={musica} aoMudar={setMusica} />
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

interface Midia { id: number; tipo: string; titulo: string; nota: number; de?: string }
interface Recomendacao { id: string; de_id: string; tipo: string; titulo: string; recado: string }
interface PerfilBasico { id: string; nome: string }
const TIPOS_MIDIA = ["livro", "filme", "série", "jogo", "webtoon", "anime"];

function Diario() {
  const { identidades } = useIdentidades();
  const [midias, setMidias] = useDado<Midia[]>("diario", []);
  const [meuId, setMeuId] = useState<string | null>(null);
  const [perfis, setPerfis] = useState<PerfilBasico[]>([]);
  const [recebidas, setRecebidas] = useState<Recomendacao[]>([]);
  const [registrando, setRegistrando] = useState(false);
  const [tipo, setTipo] = useState("livro");
  const [titulo, setTitulo] = useState("");
  const [nota, setNota] = useState(0);
  const [filtro, setFiltro] = useState("todos");
  const [rec, setRec] = useState<{ tipo: string; titulo: string } | null>(null);
  const [paraId, setParaId] = useState("");
  const [recado, setRecado] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState("");
  const [erro, setErro] = useState("");
  const painelRec = useRef<HTMLFormElement>(null);

  const nomeDe = (id: string) => {
    const perfil = perfis.find((p) => p.id === id);
    return perfil ? nomeExibicaoPorNomeBase(perfil.nome, identidades) : "alguém da casa";
  };
  const amigos = perfis.filter((p) => p.id !== meuId);

  useEffect(() => {
    let ativo = true;
    (async () => {
      const { data: u } = await supabase.auth.getUser();
      const id = u.user?.id ?? null;
      const pf = await supabase.from("perfis").select("id, nome");
      const rc = id
        ? await supabase
            .from("recomendacoes_midia")
            .select("id, de_id, tipo, titulo, recado")
            .eq("para_id", id)
            .eq("status", "pendente")
            .order("criado_em", { ascending: false })
        : null;
      if (!ativo) return;
      setMeuId(id);
      if (pf.error) console.warn("[diário] não consegui ler os perfis →", pf.error);
      else {
        const lista = (pf.data ?? []) as PerfilBasico[];
        setPerfis(lista);
        setParaId((atual) => atual || lista.find((p) => p.id !== id)?.id || "");
      }
      if (rc?.error) console.warn("[diário] não consegui ler as recomendações →", rc.error);
      else if (rc) setRecebidas((rc.data ?? []) as Recomendacao[]);
    })();
    return () => { ativo = false; };
  }, []);

  useEffect(() => {
    if (rec) painelRec.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [rec]);

  function adicionar(e: FormEvent) {
    e.preventDefault();
    const t = titulo.trim();
    if (!t) return;
    setMidias((l) => [{ id: Date.now(), tipo, titulo: t, nota }, ...l]);
    setTitulo("");
    setNota(0);
    setRegistrando(false);
  }

  function abrirRecomendar(t: string, nome: string) {
    setAviso("");
    setErro("");
    setRec({ tipo: t, titulo: nome });
  }

  async function enviarRecomendacao(e: FormEvent) {
    e.preventDefault();
    const nome = rec?.titulo.trim();
    if (!rec || !nome || !paraId || !meuId) return;
    setEnviando(true);
    setErro("");
    setAviso("");
    const { error } = await supabase
      .from("recomendacoes_midia")
      .insert({ de_id: meuId, para_id: paraId, tipo: rec.tipo, titulo: nome, recado: recado.trim() });
    setEnviando(false);
    if (error) {
      console.error(error);
      setErro(`não deu para recomendar: ${error.message}. a tabela recomendacoes_midia já foi criada no Supabase?`);
      return;
    }
    setAviso(`recomendação enviada para ${nomeDe(paraId)}.`);
    setRec(null);
    setRecado("");
  }

  async function responder(r: Recomendacao, aceitar: boolean) {
    setErro("");
    const { error } = await supabase
      .from("recomendacoes_midia")
      .update({ status: aceitar ? "aceita" : "ignorada" })
      .eq("id", r.id);
    if (error) {
      console.error(error);
      setErro("não consegui responder a recomendação agora. tente de novo.");
      return;
    }
    setRecebidas((l) => l.filter((x) => x.id !== r.id));
    if (aceitar) setMidias((l) => [{ id: Date.now(), tipo: r.tipo, titulo: r.titulo, nota: 0, de: nomeDe(r.de_id) }, ...l]);
  }

  const tiposPresentes = Array.from(new Set(midias.map((m) => m.tipo)));
  const filtroAtivo = tiposPresentes.includes(filtro) ? filtro : "todos";
  const visiveis = filtroAtivo === "todos" ? midias : midias.filter((m) => m.tipo === filtroAtivo);

  return (
    <>
      {recebidas.map((r) => (
        <div className="dm-recomendacao" key={r.id}>
          <p>
            <b>{nomeDe(r.de_id)}</b> recomendou: {r.tipo} <b>{r.titulo}</b>
          </p>
          {r.recado && <p className="lr-ajuda">“{r.recado}”</p>}
          <div className="lr-linha lr-linha--quebra">
            <button type="button" className="lr-btn lr-btn--ativo" onClick={() => responder(r, true)}>adicionar ao diário</button>
            <button type="button" className="lr-btn" onClick={() => responder(r, false)}>ignorar</button>
          </div>
        </div>
      ))}

      {aviso && <p className="lr-ajuda" role="status">{aviso}</p>}
      {erro && <p className="lr-erro" role="alert">{erro}</p>}

      {registrando && (
        <form className="lr-form dm-painel" onSubmit={adicionar}>
          <div className="lr-form--linha">
            <select className="lr-campo" value={tipo} onChange={(e) => setTipo(e.target.value)} aria-label="tipo de mídia">
              {TIPOS_MIDIA.map((t) => <option key={t}>{t}</option>)}
            </select>
            <input className="lr-campo" value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="título" aria-label="título" autoFocus />
          </div>
          <div className="lr-linha lr-linha--quebra" role="group" aria-label="sua nota">
            {[1, 2, 3, 4, 5].map((n) => (
              <button type="button" key={n} className="lr-estrela" aria-label={`${n} estrela${n > 1 ? "s" : ""}`} aria-pressed={nota >= n} onClick={() => setNota(nota === n ? 0 : n)}>
                {nota >= n ? "★" : "☆"}
              </button>
            ))}
          </div>
          <div className="lr-linha">
            <button className="lr-btn lr-btn--ativo" type="submit">salvar</button>
            <button className="lr-btn" type="button" onClick={() => setRegistrando(false)}>cancelar</button>
          </div>
        </form>
      )}

      {rec && (
        <form className="lr-form dm-painel" onSubmit={enviarRecomendacao} ref={painelRec}>
          <b>recomendar para alguém da casa</b>
          <div className="lr-form--linha">
            <select className="lr-campo" value={rec.tipo} onChange={(e) => setRec({ ...rec, tipo: e.target.value })} aria-label="tipo de mídia">
              {TIPOS_MIDIA.map((t) => <option key={t}>{t}</option>)}
            </select>
            <input className="lr-campo" value={rec.titulo} onChange={(e) => setRec({ ...rec, titulo: e.target.value })} placeholder="título" aria-label="título" />
          </div>
          <select className="lr-campo" value={paraId} onChange={(e) => setParaId(e.target.value)} aria-label="para quem">
            {amigos.length === 0 && <option value="">ninguém por aqui ainda</option>}
            {amigos.map((p) => <option key={p.id} value={p.id}>{nomeDe(p.id)}</option>)}
          </select>
          <input className="lr-campo" value={recado} maxLength={140} onChange={(e) => setRecado(e.target.value)} placeholder="um recado (opcional)" aria-label="recado" />
          <div className="lr-linha">
            <button className="lr-btn lr-btn--ativo" type="submit" disabled={enviando || !paraId || !rec.titulo.trim()}>
              {enviando ? "enviando..." : "enviar"}
            </button>
            <button className="lr-btn" type="button" onClick={() => setRec(null)}>cancelar</button>
          </div>
        </form>
      )}

      {tiposPresentes.length > 1 && (
        <div className="lr-linha lr-linha--quebra" role="group" aria-label="filtrar por tipo">
          {["todos", ...tiposPresentes].map((t) => (
            <button key={t} type="button" className={`lr-btn dm-chip ${filtroAtivo === t ? "lr-btn--ativo" : ""}`} aria-pressed={filtroAtivo === t} onClick={() => setFiltro(t)}>
              {t}
            </button>
          ))}
        </div>
      )}

      <div className="dm-grade">
        <button type="button" className="dm-card dm-card--novo" aria-expanded={registrando} onClick={() => setRegistrando((v) => !v)}>
          + registrar
        </button>
        <button type="button" className="dm-card dm-card--novo" onClick={() => abrirRecomendar("livro", "")}>
          ↗ recomendar
        </button>
        {visiveis.map((m) => (
          <article className="dm-card" key={m.id}>
            <span className="dm-card__tipo">{m.tipo}</span>
            <b className="dm-card__titulo">{m.titulo}</b>
            {m.de && <span className="dm-card__de">recomendado por {m.de}</span>}
            <div className="dm-estrelas" role="group" aria-label={`nota de ${m.titulo}`}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  type="button"
                  key={n}
                  className="dm-estrela"
                  aria-label={`${n} estrela${n > 1 ? "s" : ""}`}
                  aria-pressed={m.nota >= n}
                  onClick={() => setMidias((l) => l.map((x) => (x.id === m.id ? { ...x, nota: x.nota === n ? 0 : n } : x)))}
                >
                  {m.nota >= n ? "★" : "☆"}
                </button>
              ))}
            </div>
            <div className="dm-card__acoes">
              <button type="button" className="lr-link-btn" onClick={() => abrirRecomendar(m.tipo, m.titulo)}>recomendar</button>
              <BotaoExcluir rotulo={m.titulo} aoClicar={() => setMidias((l) => l.filter((x) => x.id !== m.id))} />
            </div>
          </article>
        ))}
      </div>
      {midias.length === 0 && <p className="lr-ajuda">ainda não há registros.</p>}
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

function ListaMusicas() {
  const { lista, faixa, estado, tocarFaixa, removerDaLista } = useMusica();
  return (
    <>
      <h3 className="lr-musicas-titulo">minhas músicas</h3>
      {lista.length === 0 ? (
        <p className="lr-ajuda">as músicas que você tocar ficam guardadas aqui para tocar de novo.</p>
      ) : (
        <ul className="lr-lista lr-lista--musicas">
          {lista.map((m) => {
            const atual = faixa?.id === m.id && (estado === "tocando" || estado === "pausado");
            return (
              <li key={m.id} className="lr-lista__item">
                <button
                  type="button"
                  className={`lr-musica-item ${atual ? "lr-musica-item--atual" : ""}`}
                  onClick={() => tocarFaixa(m)}
                  disabled={estado === "carregando"}
                  title={`${m.titulo} · ${m.artista}`}
                >
                  <span aria-hidden="true">{atual ? "♫" : "▶"}</span> {m.titulo}
                  {m.artista && <small> · {m.artista}</small>}
                </button>
                <button
                  type="button"
                  className="lr-musica-tirar"
                  onClick={() => removerDaLista(m.id)}
                  aria-label={`tirar ${m.titulo} da lista`}
                >
                  ×
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function Musica() {
  const [musica, setMusica] = useDado("musica", "");
  return (
    <>
      <label htmlFor="lr-musica">tocando agora</label>
      <CampoMusica id="lr-musica" valor={musica} aoMudar={setMusica} />
      <p className="lr-ajuda">aperte ▶ para tocar de fundo e ❚❚ para pausar. aparece também em “sobre mim”.</p>
      <ListaMusicas />
    </>
  );
}


function JogoCobrinha() {
  const tamanho = 12;
  const [cobra, setCobra] = useState<number[]>([78, 77, 76]);
  const [direcao, setDirecao] = useState(1);
  const [comida, setComida] = useState(95);
  const [pontos, setPontos] = useState(0);
  const [rodando, setRodando] = useState(false);
  const [fim, setFim] = useState(false);
  const reiniciar = () => {
    setCobra([78,77,76]); setDirecao(1); setComida(95);
    setPontos(0); setFim(false); setRodando(true);
  };
  const virar = (nova: number) => {
    if (Math.abs(nova) === Math.abs(direcao)) return;
    setDirecao(nova);
  };
  const toque = useRef<{ x: number; y: number } | null>(null);
  const comecarToque = (e: TouchEvent<HTMLDivElement>) => {
    toque.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const terminarToque = (e: TouchEvent<HTMLDivElement>) => {
    const ini = toque.current;
    toque.current = null;
    if (!ini) return;
    const dx = e.changedTouches[0].clientX - ini.x;
    const dy = e.changedTouches[0].clientY - ini.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
    if (Math.abs(dx) > Math.abs(dy)) virar(dx > 0 ? 1 : -1);
    else virar(dy > 0 ? tamanho : -tamanho);
  };
  useEffect(() => {
    const tecla = (e: globalThis.KeyboardEvent) => {
      const mapa: Record<string, number> = { ArrowUp: -tamanho, w: -tamanho, ArrowDown: tamanho, s: tamanho, ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 };
      const nova = mapa[e.key];
      if (nova === undefined) return;
      if (Math.abs(nova) === Math.abs(direcao)) return;
      e.preventDefault(); setDirecao(nova);
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [direcao]);
  useEffect(() => {
    if (!rodando || fim) return;
    const t = window.setInterval(() => {
      setCobra((atual) => {
        const cabeca = atual[0], prox = cabeca + direcao;
        const x = cabeca % tamanho, nx = prox % tamanho;
        const bateuParede = prox < 0 || prox >= tamanho*tamanho ||
          (direcao === 1 && nx === 0) || (direcao === -1 && x === 0);
        if (bateuParede || atual.includes(prox)) { setFim(true); setRodando(false); return atual; }
        const comeu = prox === comida;
        const nova = [prox, ...atual.slice(0, comeu ? atual.length : -1)];
        if (comeu) {
          setPontos((p) => p + 1);
          let f = Math.floor(Math.random()*tamanho*tamanho);
          while (nova.includes(f)) f = Math.floor(Math.random()*tamanho*tamanho);
          setComida(f);
        }
        return nova;
      });
    }, Math.max(75, 190 - pontos*5));
    return () => window.clearInterval(t);
  }, [rodando, fim, direcao, comida, pontos]);
  return <div className="lr-jogo">
    <div className="lr-linha lr-entre"><b>🐍 Cobrinha</b><span>Pontos: {pontos}</span></div>
    <div className="lr-cobra-grade" role="grid" aria-label="tabuleiro da cobrinha" onTouchStart={comecarToque} onTouchEnd={terminarToque}>
      {Array.from({length:tamanho*tamanho},(_,i)=><span key={i} className={i===comida?"lr-cobra-comida":cobra.includes(i)?"lr-cobra-corpo": "lr-cobra-vazio"} />)}
    </div>
    <div className="lr-cobra-setas" aria-label="controles da cobrinha">
      <button type="button" className="lr-cobra-seta lr-cobra-seta--cima" onClick={() => virar(-tamanho)} aria-label="para cima">▲</button>
      <button type="button" className="lr-cobra-seta lr-cobra-seta--esq" onClick={() => virar(-1)} aria-label="para a esquerda">◀</button>
      <button type="button" className="lr-cobra-seta lr-cobra-seta--baixo" onClick={() => virar(tamanho)} aria-label="para baixo">▼</button>
      <button type="button" className="lr-cobra-seta lr-cobra-seta--dir" onClick={() => virar(1)} aria-label="para a direita">▶</button>
    </div>
    <p className="lr-ajuda">{fim ? "Fim de jogo! Tente outra vez." : rodando ? "Use as setas da tela, deslize no tabuleiro ou use WASD." : "Comece uma partida e use as setas."}</p>
    <button className="lr-btn lr-btn--ativo" onClick={reiniciar}>{fim ? "jogar novamente" : rodando ? "reiniciar" : "começar"}</button>
  </div>;
}

function CampoMinado() {
  const [fase, setFase] = useState(1);
  const [lado, setLado] = useState(5);
  const [minas, setMinas] = useState(7);
  const [tabuleiro, setTabuleiro] = useState<number[]>([]);
  const [abertas, setAbertas] = useState<number[]>([]);
  const [bandeiras, setBandeiras] = useState<number[]>([]);
  const [perdeu, setPerdeu] = useState(false);
  const [venceu, setVenceu] = useState(false);
  const [primeiroClique, setPrimeiroClique] = useState(true);
  const [modoBandeira, setModoBandeira] = useState(false);

  const sortearMinas = (l: number, quantidade: number, excluir?: number) => {
    const pos = new Set<number>();
    while (pos.size < quantidade) {
      const sorteada = Math.floor(Math.random() * l * l);
      if (sorteada !== excluir) pos.add(sorteada);
    }
    return [...pos];
  };

  const novoJogo = (nivel = fase) => {
    const l = Math.min(10, 5 + Math.floor((nivel - 1) / 2));
    const total = l * l;
    const m = Math.min(total - 9, 5 + nivel * 2);
    setLado(l);
    setMinas(m);
    setTabuleiro(sortearMinas(l, m));
    setAbertas([]);
    setBandeiras([]);
    setPerdeu(false);
    setVenceu(false);
    setPrimeiroClique(true);
    setModoBandeira(false);
  };

  useEffect(() => { novoJogo(1); }, []);

  const vizinhos = (i: number, l = lado) => {
    const x = i % l;
    const y = Math.floor(i / l);
    const r: number[] = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx;
        const yy = y + dy;
        if ((dx !== 0 || dy !== 0) && xx >= 0 && xx < l && yy >= 0 && yy < l) r.push(yy * l + xx);
      }
    }
    return r;
  };

  const marcar = (i: number) => {
    if (perdeu || venceu || abertas.includes(i)) return;
    setBandeiras((atuais) => atuais.includes(i) ? atuais.filter((x) => x !== i) : [...atuais, i]);
  };

  const abrir = (i: number) => {
    if (perdeu || venceu || abertas.includes(i)) return;
    if (modoBandeira) { marcar(i); return; }
    if (bandeiras.includes(i)) return;

    // A primeira jogada nunca pode explodir: se cair numa mina, o tabuleiro é sorteado de novo sem ela.
    let minasAtuais = tabuleiro;
    if (primeiroClique) {
      setPrimeiroClique(false);
      if (minasAtuais.includes(i)) {
        minasAtuais = sortearMinas(lado, minas, i);
        setTabuleiro(minasAtuais);
      }
    }

    if (minasAtuais.includes(i)) {
      setPerdeu(true);
      return;
    }

    // Regra clássica: ao abrir um espaço vazio, revela também os espaços vazios vizinhos
    // e continua até alcançar as casas numeradas que cercam a região.
    const reveladas = new Set(abertas);
    const fila = [i];
    while (fila.length) {
      const atual = fila.shift()!;
      if (reveladas.has(atual) || minasAtuais.includes(atual) || bandeiras.includes(atual)) continue;
      reveladas.add(atual);
      const quantidadeVizinhas = vizinhos(atual).filter((n) => minasAtuais.includes(n)).length;
      if (quantidadeVizinhas === 0) {
        for (const vizinho of vizinhos(atual)) {
          if (!reveladas.has(vizinho) && !minasAtuais.includes(vizinho)) fila.push(vizinho);
        }
      }
    }
    const novasAbertas = [...reveladas];
    setAbertas(novasAbertas);
    if (novasAbertas.length === lado * lado - minas) setVenceu(true);
  };

  return <div className="lr-jogo">
    <div className="lr-linha lr-entre"><b>💣 Campo minado</b><span>Fase {fase}</span></div>
    <div className="lr-linha lr-entre lr-minas-info">
      <span>💣 {minas}</span><span>⚑ {bandeiras.length}</span>
      <button type="button" className={`lr-btn ${modoBandeira ? "lr-btn--ativo" : ""}`} aria-pressed={modoBandeira} onClick={() => setModoBandeira((ativo) => !ativo)} disabled={perdeu || venceu}>
        {modoBandeira ? "modo revelar" : "modo bandeira"}
      </button>
    </div>
    <p className="lr-ajuda">Abra todas as casas sem minas. Os números mostram quantas minas existem nas casas vizinhas. Clique com o botão direito ou use o modo bandeira para marcar.</p>
    <div className="lr-minas-grade" style={{ gridTemplateColumns: `repeat(${lado}, 1fr)` }}>
      {Array.from({ length: lado * lado }, (_, i) => {
        const aberto = abertas.includes(i);
        const bomba = tabuleiro.includes(i);
        const n = vizinhos(i).filter((x) => tabuleiro.includes(x)).length;
        const mostrarBomba = bomba && (perdeu || (venceu && bandeiras.includes(i)));
        return <button key={i} type="button"
          className={`lr-mina-celula ${aberto ? "lr-mina-celula--aberta" : ""} ${bandeiras.includes(i) ? "lr-mina-celula--bandeira" : ""}`}
          disabled={aberto || perdeu || venceu}
          aria-label={aberto ? (n ? `casa aberta, ${n} minas vizinhas` : "casa vazia aberta") : bandeiras.includes(i) ? "casa marcada com bandeira" : `casa fechada ${i + 1}`}
          onContextMenu={(e) => { e.preventDefault(); marcar(i); }}
          onClick={() => abrir(i)}>
          {aberto ? (n || "") : mostrarBomba ? "💣" : bandeiras.includes(i) ? "⚑" : ""}
        </button>;
      })}
    </div>
    {(perdeu || venceu) && <p role="status">{perdeu ? "Ops! Você encontrou uma mina. As minas foram reveladas." : "Você encontrou todas as casas seguras! ✨"}</p>}
    {venceu
      ? <button className="lr-btn lr-btn--ativo" onClick={() => { const proxima = fase + 1; setFase(proxima); novoJogo(proxima); }}>próxima fase</button>
      : <button className="lr-btn" onClick={() => novoJogo(fase)}>sortear outro tabuleiro</button>}
    <p className="lr-ajuda">{lado}×{lado} · {minas} minas · {lado * lado - minas} casas seguras</p>
  </div>;
}

function JogoVelha() {
  const linhas = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  const [casas, setCasas] = useState<string[]>(Array(9).fill(""));
  const [placar, setPlacar] = useState({ voce: 0, pc: 0, empates: 0 });
  const vencedorDe = (c: string[]) => {
    for (const [a, b, d] of linhas) if (c[a] && c[a] === c[b] && c[a] === c[d]) return c[a];
    return c.every((x) => x) ? "empate" : "";
  };
  const resultado = vencedorDe(casas);

  const jogadaDoPc = (c: string[]) => {
    const achar = (marca: string) => {
      for (const l of linhas) {
        const vazias = l.filter((i) => !c[i]);
        if (vazias.length === 1 && l.filter((i) => c[i] === marca).length === 2) return vazias[0];
      }
      return -1;
    };
    const ganhar = achar("O");
    if (ganhar >= 0) return ganhar;
    const bloquear = achar("X");
    if (bloquear >= 0) return bloquear;
    if (!c[4]) return 4;
    const livres = c.map((x, i) => (x ? -1 : i)).filter((i) => i >= 0);
    return livres[Math.floor(Math.random() * livres.length)];
  };

  const jogar = (i: number) => {
    if (casas[i] || resultado) return;
    const depoisDeVoce = [...casas];
    depoisDeVoce[i] = "X";
    let final = depoisDeVoce;
    if (!vencedorDe(depoisDeVoce)) {
      final = [...depoisDeVoce];
      final[jogadaDoPc(depoisDeVoce)] = "O";
    }
    setCasas(final);
    const r = vencedorDe(final);
    if (r === "X") setPlacar((p) => ({ ...p, voce: p.voce + 1 }));
    else if (r === "O") setPlacar((p) => ({ ...p, pc: p.pc + 1 }));
    else if (r === "empate") setPlacar((p) => ({ ...p, empates: p.empates + 1 }));
  };

  return <div className="lr-jogo">
    <div className="lr-linha lr-entre"><b>⭕ Jogo da velha</b><span>você {placar.voce} · pc {placar.pc} · empates {placar.empates}</span></div>
    <div className="lr-velha-grade" role="grid" aria-label="tabuleiro do jogo da velha">
      {casas.map((c, i) => (
        <button key={i} type="button" className={`lr-velha-casa ${c === "X" ? "lr-velha-casa--x" : ""}`} disabled={!!c || !!resultado} aria-label={c ? `casa ${i + 1}: ${c}` : `casa ${i + 1} vazia`} onClick={() => jogar(i)}>{c}</button>
      ))}
    </div>
    <p className="lr-ajuda" role="status">{resultado === "X" ? "Você ganhou! ✨" : resultado === "O" ? "O computador ganhou. Tente de novo!" : resultado === "empate" ? "Deu velha!" : "Sua vez: você é o X."}</p>
    <button className="lr-btn lr-btn--ativo" onClick={() => setCasas(Array(9).fill(""))}>{resultado ? "jogar novamente" : "reiniciar"}</button>
  </div>;
}

type AppPc = "status" | "notas" | "cobrinha" | "minas" | "velha" | "musica";
const APPS_PC: Record<AppPc, { titulo: string; icone: string; legenda: string }> = {
  notas: { titulo: "bloco de notas", icone: "▤", legenda: "ideias e lembretes" },
  musica: { titulo: "músicas", icone: "♫", legenda: "o som do momento" },
  cobrinha: { titulo: "jogo da cobrinha", icone: "〰", legenda: "um clássico para jogar" },
  minas: { titulo: "campo minado", icone: "✣", legenda: "cada partida é diferente" },
  velha: { titulo: "jogo da velha", icone: "✕", legenda: "X contra o computador" },
  status: { titulo: "meu status", icone: "♡", legenda: "o que estou fazendo agora" },
};
const ORDEM_APPS: AppPc[] = ["status", "notas", "cobrinha", "minas", "velha", "musica"];
const hora = () => new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

/** Computador da Lisa: uma área de trabalho de verdade, com fundo de espaço,
 *  ícones, janelas que se arrastam e barra de tarefas. */
function Computador({ aoDesligar, botaoDesligar, celular = false, tema = "lisa" }: { aoDesligar: () => void; botaoDesligar?: Ref<HTMLButtonElement>; celular?: boolean; tema?: "lisa" | "moony" | "nyx" }) {
  // a última da lista é a janela da frente
  const [abertas, setAbertas] = useState<AppPc[]>([]);
  const [minimizadas, setMinimizadas] = useState<AppPc[]>([]);
  const [posicao, setPosicao] = useState<Record<AppPc, { x: number; y: number }>>({
    notas: { x: 120, y: 24 },
    musica: { x: 170, y: 70 },
    cobrinha: { x: 90, y: 35 },
    minas: { x: 130, y: 55 },
    velha: { x: 110, y: 45 },
    status: { x: 170, y: 105 },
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
  const fundoCelular = tema === "moony" ? fundoMoony : tema === "nyx" ? fundoNyx : fundoLisa;
  const cores = cenarioDe(tema).cores;
  const estiloCelular: CSSProperties = celular ? {
    "--phone-accent": cores.destaque,
    "--phone-dark": cores.escuro,
    "--phone-frame": tema === "moony" ? "#26365b" : tema === "nyx" ? "#60351f" : "#343044",
    "--phone-glow": cores.luz,
  } as CSSProperties : {};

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
    <div className={`lr-pc ${celular ? "lr-pc--celular" : ""}`} style={estiloCelular} onKeyDown={(e) => { if (e.key === "Escape" && menu) { e.stopPropagation(); setMenu(false); } }}>
      <div
        className="lr-pc__area"
        ref={area}
        style={celular ? { backgroundImage: `linear-gradient(180deg, ${cores.escuro}22, ${cores.escuro}66), url("${fundoCelular}")`, backgroundPosition: tema === "lisa" ? "62% center" : "center center" } : undefined}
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
            <div className="lr-pc__corpo">{app === "notas" ? <Notas /> : app === "musica" ? <Musica /> : app === "cobrinha" ? <JogoCobrinha /> : app === "minas" ? <CampoMinado /> : app === "velha" ? <JogoVelha /> : <Status />}</div>
          </section>
        ))}


        {menu && (
          <div className="lr-pc__menu" role="menu">
            <p>{celular ? "lisa.phone" : "lisa.exe"}</p>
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
  status: "eu", correio: "caixa de correio", notas: "bloco de notas",
  musica: "música do momento", computador: "computador", porta: "porta", janela: "janela", telescopio: "curiosidades",
};

export function tituloDe(id: IdObjeto, usuarioId: string): string {
  const c = cenarioDe(usuarioId);
  if (id === "janela") return c.titulos.janela;
  if (id === "telescopio") return c.titulos.telescopio;
  if (id === "correio" || id === "computador" || (id === "status" && usuarioId === "lisa")) return c.nomes[id];
  return TITULOS_BASE[id];
}

export default function Painel({ id, usuarioId, tema = "lisa", ir, aoMudarNaoLidas, aoPedirDesejo, iniciarEscrevendo, aoFechar, botaoFechar }: Props) {
  const cenario = cenarioDe(tema);
  switch (id) {
    case "todo": return <Todo />;
    case "sobre": return <Sobre usuarioId={usuarioId} />;
    case "planner": return <Planner />;
    case "diario": return <Diario />;
    case "status": return <Computador celular tema={tema} aoDesligar={aoFechar ?? (() => {})} botaoDesligar={botaoFechar} />;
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
