declare const process: { env: Record<string, string | undefined> };

interface Resultado {
  videoId: string;
  title: string;
  author: string;
  lengthSeconds: number;
}

function segundos(texto: string | undefined): number {
  if (!texto) return 0;
  return texto.split(":").reduce((acc, n) => acc * 60 + Number(n), 0) || 0;
}

function acharVideos(no: unknown, saida: Resultado[]) {
  if (!no || typeof no !== "object") return;
  if (Array.isArray(no)) {
    for (const item of no) acharVideos(item, saida);
    return;
  }
  const obj = no as Record<string, unknown>;
  const v = obj.videoRenderer as Record<string, any> | undefined;
  if (v?.videoId) {
    saida.push({
      videoId: String(v.videoId),
      title: String(v.title?.runs?.[0]?.text ?? ""),
      author: String(v.ownerText?.runs?.[0]?.text ?? ""),
      lengthSeconds: segundos(v.lengthText?.simpleText),
    });
    return;
  }
  for (const k of Object.keys(obj)) acharVideos(obj[k], saida);
}

async function viaApiOficial(q: string, chave: string): Promise<Resultado[]> {
  const url =
    "https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=6&videoEmbeddable=true" +
    `&q=${encodeURIComponent(q)}&key=${encodeURIComponent(chave)}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`youtube api ${r.status}`);
  const j = (await r.json()) as { items?: { id?: { videoId?: string }; snippet?: { title?: string; channelTitle?: string } }[] };
  return (j.items ?? [])
    .filter((i) => i.id?.videoId)
    .map((i) => ({
      videoId: String(i.id?.videoId),
      title: String(i.snippet?.title ?? ""),
      author: String(i.snippet?.channelTitle ?? ""),
      lengthSeconds: 0,
    }));
}

async function viaPaginaDeBusca(q: string): Promise<Resultado[]> {
  const r = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=EgIQAQ%253D%253D`, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
      "Accept-Language": "pt-BR,pt;q=0.9,en;q=0.8",
      Cookie: "CONSENT=YES+1; SOCS=CAI",
    },
  });
  if (!r.ok) throw new Error(`youtube ${r.status}`);
  const html = await r.text();
  const m = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
  if (!m) throw new Error("youtube mudou a página");
  const saida: Resultado[] = [];
  acharVideos(JSON.parse(m[1]), saida);
  return saida.slice(0, 8);
}

export async function GET(request: Request): Promise<Response> {
  const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 150);
  const cabecalhos = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
  };
  if (!q) return new Response("[]", { status: 400, headers: cabecalhos });

  const chave = process.env.YOUTUBE_API_KEY;
  try {
    const lista = chave ? await viaApiOficial(q, chave) : await viaPaginaDeBusca(q);
    return new Response(JSON.stringify(lista), { headers: cabecalhos });
  } catch (e) {
    if (chave) {
      try {
        return new Response(JSON.stringify(await viaPaginaDeBusca(q)), { headers: cabecalhos });
      } catch {
        /* cai no erro abaixo */
      }
    }
    const msg = e instanceof Error ? e.message : "falhou";
    return new Response(JSON.stringify({ erro: msg }), { status: 502, headers: { "Content-Type": "application/json" } });
  }
}
