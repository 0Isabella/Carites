import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { supabase } from "./supabase";

// Player de música de fundo. Busca pelo nome ("música — artista") na API do
// função do próprio site /api/buscar, com o Invidious de reserva (só para achar o vídeo) e toca o áudio pelo player oficial do
// YouTube, escondido. Assim a música não depende do streaming das instâncias
// públicas do Invidious, que é o que costuma cair ou ser bloqueado.
// Fica montado acima de todas as telas, então continua tocando ao trocar de
// tela, até fechar ou sair da conta.
//
// A busca tenta todas as instâncias ao mesmo tempo e usa a primeira que responder.
// Para trocar a lista, defina VITE_INVIDIOUS_URLS no .env (endereços separados por vírgula).
// Só serve instância com API e CORS ligados (veja a lista em api.invidious.io).
const INSTANCIAS_PADRAO = [
  "https://yt.chocolatemoo53.com",
  "https://inv.nadeko.net",
  "https://invidious.nerdvpn.de",
  "https://invidious.privacyredirect.com",
];

const INSTANCIAS: string[] = (() => {
  const env = (import.meta.env.VITE_INVIDIOUS_URLS as string | undefined) ?? "";
  const lista = env
    .split(",")
    // tolera "VITE_INVIDIOUS_URLS=" colado por engano e aspas no valor
    .map((s) => s.trim().replace(/^(VITE_INVIDIOUS_URLS=)+/, "").replace(/^["']|["']$/g, "").replace(/\/+$/, ""))
    .filter((s) => /^https?:\/\/[^\s/]+/.test(s));
  return lista.length ? lista : INSTANCIAS_PADRAO;
})();

export type EstadoMusica = "parado" | "carregando" | "tocando" | "pausado" | "erro";

export interface Faixa {
  id: string;
  titulo: string;
  artista: string;
}

interface MusicaContexto {
  estado: EstadoMusica;
  faixa: Faixa | null;
  mensagem: string;
  /** Busca pelo texto digitado e começa a tocar. Chamar direto de um clique. */
  tocar: (consulta: string) => void;
  /** Pausa ou continua. */
  alternar: () => void;
  /** Fecha o player de vez (esquece a música). */
  parar: () => void;
  /** Chamado quando alguém entra na conta: retoma a música se estava tocando ao sair. */
  entrar: (usuarioId: string) => void;
  /** Chamado quando a sessão acaba: para o som, mas lembra que estava tocando. */
  suspender: () => void;
  /** Músicas que a pessoa já tocou, da mais recente para a mais antiga. */
  lista: Faixa[];
  /** Toca de novo uma música da lista, sem buscar. Chamar direto de um clique. */
  tocarFaixa: (faixa: Faixa) => void;
  /** Tira uma música da lista. */
  removerDaLista: (id: string) => void;
}

const Contexto = createContext<MusicaContexto | null>(null);

export function useMusica(): MusicaContexto {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error("useMusica precisa estar dentro de <MusicaProvider>");
  return ctx;
}

interface ResultadoBusca {
  videoId: string;
  title: string;
  author: string;
  lengthSeconds?: number;
}

// O que estava tocando fica guardado neste navegador, separado por pessoa.
interface Salvo extends Faixa {
  tocando: boolean;
}
const chaveSalvo = (usuarioId: string) => `cantinho-musica-${usuarioId}`;
function lerSalvo(usuarioId: string): Salvo | null {
  try {
    const bruto = localStorage.getItem(chaveSalvo(usuarioId));
    if (!bruto) return null;
    const v = JSON.parse(bruto) as Partial<Salvo>;
    return typeof v.id === "string" && typeof v.titulo === "string"
      ? { id: v.id, titulo: v.titulo, artista: String(v.artista ?? ""), tocando: v.tocando === true }
      : null;
  } catch {
    return null;
  }
}
function gravarSalvo(usuarioId: string, valor: Salvo | null) {
  try {
    if (valor) localStorage.setItem(chaveSalvo(usuarioId), JSON.stringify(valor));
    else localStorage.removeItem(chaveSalvo(usuarioId));
  } catch {
    /* sem armazenamento: só não retoma depois */
  }
}

// Lista de músicas tocadas. Fica no Supabase (tabela musicas_salvas, veja
// supabase/musicas_salvas.sql) e também neste navegador, como cópia: se o
// Supabase falhar, a lista continua funcionando e sobe na próxima vez.
const MAX_LISTA = 50;

/** Música da lista, com o momento em que foi tocada pela última vez. */
type Item = Faixa & { em: number };

const chaveLista = (usuarioId: string) => `cantinho-musicas-${usuarioId}`;
function lerLista(usuarioId: string): Item[] {
  try {
    const bruto = localStorage.getItem(chaveLista(usuarioId));
    if (!bruto) return [];
    const v = JSON.parse(bruto) as unknown;
    if (!Array.isArray(v)) return [];
    const agora = Date.now();
    return v
      .filter((f) => !!f && typeof f.id === "string" && typeof f.titulo === "string")
      .map((f, i) => ({
        id: f.id as string,
        titulo: f.titulo as string,
        artista: String(f.artista ?? ""),
        // listas antigas não tinham a hora: mantém a ordem em que estavam
        em: Number(f.em) || agora - (i + 1) * 1000,
      }))
      .slice(0, MAX_LISTA);
  } catch {
    return [];
  }
}
function gravarLista(usuarioId: string, lista: Item[]) {
  try {
    localStorage.setItem(chaveLista(usuarioId), JSON.stringify(lista));
  } catch {
    /* sem armazenamento: a cópia local só dura até fechar a página */
  }
}

/** Junta duas listas: cada música fica com a hora mais recente, da mais nova para a mais velha. */
function mesclar(a: Item[], b: Item[]): Item[] {
  const mapa = new Map<string, Item>();
  for (const f of [...a, ...b]) {
    const atual = mapa.get(f.id);
    if (!atual || f.em > atual.em) mapa.set(f.id, f);
  }
  return [...mapa.values()].sort((x, y) => y.em - x.em).slice(0, MAX_LISTA);
}

const TABELA_MUSICAS = "musicas_salvas";

async function nuvemLer(uid: string): Promise<Item[] | null> {
  try {
    const { data, error } = await supabase
      .from(TABELA_MUSICAS)
      .select("video_id, titulo, artista, tocada_em")
      .eq("usuario_id", uid)
      .order("tocada_em", { ascending: false })
      .limit(MAX_LISTA);
    if (error) throw error;
    return (data ?? []).map((r) => ({
      id: String(r.video_id),
      titulo: String(r.titulo),
      artista: String(r.artista ?? ""),
      em: Date.parse(String(r.tocada_em)) || 0,
    }));
  } catch (e) {
    console.warn("[música] não consegui ler a lista do Supabase →", e);
    return null;
  }
}

async function nuvemGuardar(uid: string, itens: Item[]) {
  if (!itens.length) return;
  try {
    const { error } = await supabase.from(TABELA_MUSICAS).upsert(
      itens.map((f) => ({
        usuario_id: uid,
        video_id: f.id,
        titulo: f.titulo,
        artista: f.artista,
        tocada_em: new Date(f.em).toISOString(),
      })),
      { onConflict: "usuario_id,video_id" },
    );
    if (error) throw error;
  } catch (e) {
    console.warn("[música] não consegui guardar no Supabase →", e);
  }
}

async function nuvemTirar(uid: string, ids: string[]) {
  if (!ids.length) return;
  try {
    const { error } = await supabase.from(TABELA_MUSICAS).delete().eq("usuario_id", uid).in("video_id", ids);
    if (error) throw error;
  } catch (e) {
    console.warn("[música] não consegui tirar do Supabase →", e);
  }
}

async function buscarJson<T>(url: string, ms = 8000): Promise<T> {
  const ctl = new AbortController();
  const t = window.setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return (await r.json()) as T;
  } finally {
    window.clearTimeout(t);
  }
}

/** Resolve com a primeira promessa que der certo; só falha se todas falharem. */
function primeiraQueDer<T>(promessas: Promise<T>[]): Promise<T> {
  return new Promise((resolve, reject) => {
    const erros: unknown[] = [];
    promessas.forEach((p) =>
      p.then(resolve, (e: unknown) => {
        erros.push(e);
        if (erros.length === promessas.length) reject(erros);
      }),
    );
  });
}

function textoDoErro(e: unknown): string {
  return e instanceof Error ? e.message : "falhou";
}

/**
 * Busca vídeos. Primeiro na função do próprio site (/api/buscar, na Vercel);
 * se ela não existir ou falhar, tenta as instâncias do Invidious ao mesmo tempo.
 */
async function buscarVideos(termo: string): Promise<ResultadoBusca[]> {
  const erros: unknown[] = [];
  try {
    const r = await buscarJson<ResultadoBusca[]>(`/api/buscar?q=${encodeURIComponent(termo)}`, 10000);
    if (Array.isArray(r) && r.length) return r;
    erros.push(new Error("sem resultados"));
  } catch (e) {
    erros.push(e);
  }
  try {
    return await primeiraQueDer(
      INSTANCIAS.map(async (base) => {
        const r = await buscarJson<ResultadoBusca[]>(
          `${base}/api/v1/search?q=${encodeURIComponent(termo)}&type=video&fields=videoId,title,author,lengthSeconds`,
          6000,
        );
        if (!Array.isArray(r) || !r.length) throw new Error("sem resultados");
        return r;
      }),
    );
  } catch (e) {
    throw [...erros, ...(Array.isArray(e) ? e : [e])];
  }
}

// ---- player do YouTube (IFrame API) ----

const ESTADO_YT = { fim: 0, tocando: 1, pausado: 2, carregando: 3, naoIniciado: -1, pronto: 5 };

interface PlayerYT {
  loadVideoById: (id: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (segundos: number, permitirBusca: boolean) => void;
  getPlayerState: () => number;
}

interface ApiYT {
  Player: new (
    el: HTMLElement,
    opcoes: {
      width: number;
      height: number;
      playerVars: Record<string, string | number>;
      events: {
        onReady: () => void;
        onStateChange: (e: { data: number }) => void;
        onError: (e: { data: number }) => void;
      };
    },
  ) => PlayerYT;
}

declare global {
  interface Window {
    YT?: ApiYT;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let promessaApi: Promise<ApiYT> | null = null;
function carregarApiYouTube(): Promise<ApiYT> {
  if (promessaApi) return promessaApi;
  promessaApi = new Promise<ApiYT>((resolve, reject) => {
    if (window.YT?.Player) {
      resolve(window.YT);
      return;
    }
    const anterior = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      anterior?.();
      if (window.YT) resolve(window.YT);
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.onerror = () => {
      promessaApi = null;
      reject(new Error("não carregou o player do YouTube"));
    };
    document.head.appendChild(s);
  });
  return promessaApi;
}

type EventoYT = { tipo: "estado"; valor: number } | { tipo: "erro"; codigo: number };
type Ouvinte = (e: EventoYT) => void;

/**
 * Carrega o vídeo e espera começar.
 * "bloqueado": o navegador não deixou tocar sem um clique (fica pronto para o próximo clique).
 */
function tentarFaixa(
  p: PlayerYT,
  id: string,
  ouvinte: MutableRefObject<Ouvinte | null>,
): Promise<"ok" | "bloqueado"> {
  return new Promise((resolve, reject) => {
    const fim = () => {
      window.clearTimeout(t);
      ouvinte.current = null;
    };
    const t = window.setTimeout(() => {
      fim();
      const s = p.getPlayerState();
      if (s === ESTADO_YT.naoIniciado || s === ESTADO_YT.pronto) resolve("bloqueado");
      else reject(new Error("demorou demais"));
    }, 15000);
    ouvinte.current = (e) => {
      if (e.tipo === "erro") {
        fim();
        reject(new Error(e.codigo === 101 || e.codigo === 150 ? "esse vídeo não deixa tocar fora do YouTube" : "erro no vídeo"));
      } else if (e.valor === ESTADO_YT.tocando) {
        fim();
        resolve("ok");
      }
    };
    p.loadVideoById(id);
  });
}

export function MusicaProvider({ children }: { children: ReactNode }) {
  const caixa = useRef<HTMLDivElement | null>(null);
  const player = useRef<PlayerYT | null>(null);
  const pronto = useRef<Promise<PlayerYT> | null>(null);
  const ouvinte = useRef<Ouvinte | null>(null);
  const pedido = useRef(0);
  const usuario = useRef<string | null>(null);
  const suspendendo = useRef(false);
  const aguardandoClique = useRef(false);
  const [estado, setEstado] = useState<EstadoMusica>("parado");
  const [faixa, setFaixa] = useState<Faixa | null>(null);
  const [mensagem, setMensagem] = useState("");
  const [lista, setLista] = useState<Item[]>([]);
  const listaRef = useRef<Item[]>([]);

  const mudarLista = useCallback((nova: Item[]) => {
    listaRef.current = nova;
    setLista(nova);
    if (usuario.current) gravarLista(usuario.current, nova);
  }, []);

  /** Põe a música no topo da lista (sem repetir) e guarda no Supabase. */
  const guardar = useCallback(
    (f: Faixa) => {
      const item: Item = { id: f.id, titulo: f.titulo, artista: f.artista, em: Date.now() };
      const todas = [item, ...listaRef.current.filter((x) => x.id !== f.id)];
      mudarLista(todas.slice(0, MAX_LISTA));
      const uid = usuario.current;
      if (!uid) return;
      void nuvemGuardar(uid, [item]);
      void nuvemTirar(uid, todas.slice(MAX_LISTA).map((x) => x.id));
    },
    [mudarLista],
  );

  const removerDaLista = useCallback(
    (id: string) => {
      mudarLista(listaRef.current.filter((x) => x.id !== id));
      if (usuario.current) void nuvemTirar(usuario.current, [id]);
    },
    [mudarLista],
  );

  /** Junta a lista deste navegador com a do Supabase (outros aparelhos, músicas antigas). */
  const sincronizar = useCallback(
    async (uid: string) => {
      const remoto = await nuvemLer(uid);
      if (!remoto || usuario.current !== uid) return;
      const locais = listaRef.current;
      const mesclada = mesclar(locais, remoto);
      mudarLista(mesclada);
      const soLocal = mesclada.filter((f) => {
        const r = remoto.find((x) => x.id === f.id);
        return !r || f.em > r.em;
      });
      void nuvemGuardar(uid, soLocal);
      void nuvemTirar(uid, remoto.filter((r) => !mesclada.some((m) => m.id === r.id)).map((r) => r.id));
    },
    [mudarLista],
  );

  // Cria o player do YouTube escondido, uma vez só.
  useEffect(() => {
    const caixaEl = caixa.current;
    if (!caixaEl || pronto.current) return;
    pronto.current = carregarApiYouTube().then(
      (YT) =>
        new Promise<PlayerYT>((resolve) => {
          const alvo = document.createElement("div");
          caixaEl.appendChild(alvo);
          const p = new YT.Player(alvo, {
            width: 200,
            height: 200,
            playerVars: { playsinline: 1, controls: 0, disablekb: 1, fs: 0, origin: window.location.origin },
            events: {
              onReady: () => {
                player.current = p;
                resolve(p);
              },
              onStateChange: (e) => {
                ouvinte.current?.({ tipo: "estado", valor: e.data });
                if (e.data === ESTADO_YT.tocando) {
                  aguardandoClique.current = false;
                  setEstado((s) => (s === "pausado" ? "tocando" : s));
                } else if (e.data === ESTADO_YT.pausado) {
                  setEstado((s) => (s === "tocando" ? "pausado" : s));
                } else if (e.data === ESTADO_YT.fim) {
                  p.seekTo(0, true);
                  p.playVideo();
                }
              },
              onError: (e) => ouvinte.current?.({ tipo: "erro", codigo: e.data }),
            },
          });
        }),
    );
    pronto.current.catch((e: unknown) => console.warn("[música] player do YouTube não abriu →", e));
  }, []);

  const esvaziar = useCallback(() => {
    pedido.current += 1; // cancela qualquer busca em andamento
    aguardandoClique.current = false;
    ouvinte.current = null;
    player.current?.stopVideo();
    setEstado("parado");
    setFaixa(null);
    setMensagem("");
  }, []);

  const parar = useCallback(() => {
    if (usuario.current) gravarSalvo(usuario.current, null);
    esvaziar();
  }, [esvaziar]);

  const suspender = useCallback(() => {
    suspendendo.current = true; // a pausa de agora não conta como "o usuário pausou"
    usuario.current = null;
    listaRef.current = [];
    setLista([]);
    esvaziar();
  }, [esvaziar]);

  /** O navegador barrou o play: deixa pronto e começa no primeiro clique em qualquer lugar. */
  const esperarClique = useCallback((meu: number) => {
    aguardandoClique.current = true;
    const ir = (e: Event) => {
      if ((e.target as Element | null)?.closest?.(".mini-player")) return; // os botões do player cuidam de si
      document.removeEventListener("pointerdown", ir, true);
      document.removeEventListener("keydown", ir, true);
      if (meu !== pedido.current || !aguardandoClique.current) return;
      player.current?.playVideo();
    };
    document.addEventListener("pointerdown", ir, true);
    document.addEventListener("keydown", ir, true);
  }, []);

  /** Tenta cada candidato até algum tocar. */
  const reproduzir = useCallback(
    async (meu: number, candidatos: Faixa[], salvar = false): Promise<string> => {
      let p: PlayerYT;
      try {
        p = await (pronto.current ?? Promise.reject(new Error("sem player")));
      } catch (e) {
        return textoDoErro(e);
      }
      let motivo = "";
      for (const c of candidatos) {
        if (meu !== pedido.current) return "";
        try {
          const r = await tentarFaixa(p, c.id, ouvinte);
          if (meu !== pedido.current) return "";
          setFaixa(c);
          if (salvar) guardar(c);
          if (r === "ok") {
            setEstado("tocando");
          } else {
            setEstado("pausado");
            esperarClique(meu);
          }
          return "ok";
        } catch (e) {
          motivo = textoDoErro(e);
          console.warn("[música] candidato falhou →", c.titulo, e);
        }
      }
      return motivo || "sem resposta";
    },
    [esperarClique, guardar],
  );

  const tocar = useCallback(
    (consulta: string) => {
      const texto = consulta.trim();
      if (!texto) return;

      const meu = ++pedido.current;
      aguardandoClique.current = false;
      suspendendo.current = false;
      ouvinte.current = null;
      player.current?.stopVideo();
      setEstado("carregando");
      setFaixa(null);
      setMensagem("");

      void (async () => {
        const termo = texto.replace(/\s+[—–]\s+/g, " ");
        let lista: ResultadoBusca[];
        try {
          lista = await buscarVideos(termo);
        } catch (erros) {
          if (meu !== pedido.current) return;
          console.warn("[música] busca falhou →", erros);
          const todas = Array.isArray(erros) ? erros : [erros];
          const vazio = todas.every((e) => textoDoErro(e) === "sem resultados");
          setEstado("erro");
          setMensagem(
            vazio
              ? "não achei essa música. tente com o nome do artista."
              : "não consegui buscar a música agora. tente de novo daqui a pouco.",
          );
          return;
        }
        if (meu !== pedido.current) return;

        // até 4 candidatos: primeiro os de duração normal de música, depois o resto
        const boas = lista.filter((v) => v.videoId && (v.lengthSeconds ?? 0) >= 30 && (v.lengthSeconds ?? 0) <= 900);
        const candidatos = [...boas, ...lista.filter((v) => v.videoId && !boas.includes(v))]
          .slice(0, 4)
          .map((v) => ({ id: v.videoId, titulo: v.title, artista: v.author }));

        const r = await reproduzir(meu, candidatos, true);
        if (r === "ok" || meu !== pedido.current) return;
        setEstado("erro");
        setMensagem(`não consegui tocar agora (${r}).`);
      })();
    },
    [reproduzir],
  );

  const tocarFaixa = useCallback(
    (f: Faixa) => {
      const meu = ++pedido.current;
      aguardandoClique.current = false;
      suspendendo.current = false;
      ouvinte.current = null;
      player.current?.stopVideo();
      setEstado("carregando");
      setFaixa(f);
      setMensagem("");
      void reproduzir(meu, [f], true).then((r) => {
        if (r === "ok" || meu !== pedido.current) return;
        setFaixa(null);
        setEstado("erro");
        setMensagem(`não consegui tocar essa música agora (${r}).`);
      });
    },
    [reproduzir],
  );

  const entrar = useCallback(
    (usuarioId: string) => {
      if (usuario.current === usuarioId) return;
      usuario.current = usuarioId;
      suspendendo.current = false;
      const guardadas = lerLista(usuarioId);
      listaRef.current = guardadas;
      setLista(guardadas);
      void sincronizar(usuarioId);
      const salvo = lerSalvo(usuarioId);
      if (!salvo?.tocando) return;
      const meu = ++pedido.current;
      setFaixa({ id: salvo.id, titulo: salvo.titulo, artista: salvo.artista });
      setEstado("carregando");
      void reproduzir(meu, [salvo]).then((r) => {
        if (r === "ok" || meu !== pedido.current) return;
        setFaixa(null);
        setEstado("erro");
        setMensagem(`não consegui retomar a música (${r}).`);
      });
    },
    [reproduzir, sincronizar],
  );

  const alternar = useCallback(() => {
    const p = player.current;
    if (!p) return;
    const s = p.getPlayerState();
    if (s === ESTADO_YT.tocando || s === ESTADO_YT.carregando) p.pauseVideo();
    else p.playVideo();
  }, []);

  // Lembra se estava tocando ou pausada, para retomar quando a pessoa voltar.
  useEffect(() => {
    const u = usuario.current;
    if (!u || !faixa || suspendendo.current || aguardandoClique.current) return;
    if (estado === "tocando") gravarSalvo(u, { ...faixa, tocando: true });
    else if (estado === "pausado") gravarSalvo(u, { ...faixa, tocando: false });
  }, [estado, faixa]);

  // O aviso de erro some sozinho.
  useEffect(() => {
    if (estado !== "erro") return;
    const t = window.setTimeout(() => {
      setEstado("parado");
      setMensagem("");
    }, 6000);
    return () => window.clearTimeout(t);
  }, [estado]);

  const valor = useMemo(
    () => ({ estado, faixa, mensagem, tocar, alternar, parar, entrar, suspender, lista, tocarFaixa, removerDaLista }),
    [estado, faixa, mensagem, tocar, alternar, parar, entrar, suspender, lista, tocarFaixa, removerDaLista],
  );

  return (
    <Contexto.Provider value={valor}>
      {children}
      <div
        ref={caixa}
        aria-hidden="true"
        style={{ position: "fixed", left: -10000, top: 0, width: 200, height: 200, opacity: 0, pointerEvents: "none" }}
      />
      <MiniPlayer />
    </Contexto.Provider>
  );
}

function MiniPlayer() {
  const { estado, faixa, mensagem, alternar, parar } = useMusica();
  if (estado === "parado") return null;

  let texto = "";
  if (estado === "carregando") texto = "procurando a música...";
  else if (estado === "erro") texto = mensagem;
  else if (faixa) texto = `${faixa.titulo} · ${faixa.artista}`;

  return (
    <div className={`mini-player ${estado === "erro" ? "mini-player--erro" : ""}`} role="status" aria-live="polite">
      {(estado === "tocando" || estado === "pausado") && (
        <button
          type="button"
          className="mini-player__btn"
          onClick={alternar}
          aria-label={estado === "tocando" ? "pausar a música" : "continuar a música"}
        >
          {estado === "tocando" ? "❚❚" : "▶"}
        </button>
      )}
      <span className="mini-player__texto" title={texto}>
        {estado === "tocando" && <span aria-hidden="true">♫ </span>}
        {texto}
      </span>
      <button type="button" className="mini-player__btn" onClick={parar} aria-label="fechar o player de música">
        ×
      </button>
    </div>
  );
}
