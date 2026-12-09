// Áreas clicáveis de cada quarto. Valores em frações da imagem (0 a 1),
// para funcionar com qualquer proporção de arte.
export type IdAcao =
  | "todo" | "sobre" | "janela" | "planner" | "telescopio" | "diario" | "status"
  | "pato" | "bichinhos" | "correio" | "notas" | "musica" | "computador" | "porta" | "abajur" | "teto";

export interface Area {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Layout = Record<IdAcao, Area>;

export const PROPORCAO_PADRAO = 1100 / 700;

const px = (x: number, y: number, w: number, h: number): Area => ({
  x: x / 1100,
  y: y / 700,
  w: w / 1100,
  h: h / 700,
});

// Lisa — cenário original
const LAYOUT_LISA: Layout = {
  todo: px(40, 90, 244, 184),
  sobre: px(310, 116, 60, 80),
  janela: px(413, 98, 267, 204),
  planner: px(752, 96, 216, 176),
  diario: px(36, 324, 214, 280),
  status: px(320, 360, 380, 300),
  telescopio: px(700, 246, 66, 228),
  pato: px(649, 487, 62, 46),
  bichinhos: px(256, 300, 79, 52),
  correio: px(720, 450, 105, 52),
  notas: px(840, 432, 60, 48),
  musica: px(904, 412, 70, 66),
  computador: px(890, 410, 85, 65),
  porta: px(988, 144, 104, 328),
  abajur: px(1008, 408, 44, 70),
  teto: px(0, 0, 1100, 72),
};

// Nyx — quarto aconchegante de bruxaria
const LAYOUT_NYX: Layout = {
  // Quarto de Nick: cama à esquerda, escrivaninha ao centro e estante à direita.
  todo: px(112, 190, 190, 135),        // mural de recados acima da cama
  sobre: px(450, 270, 120, 125),      // espelho redondo na parede
  janela: px(400, 60, 215, 215),      // janela circular com sol
  planner: px(630, 190, 145, 135),    // calendário na parede
  diario: px(605, 345, 205, 240),     // estante de livros com cogumelos
  status: px(0, 310, 395, 325),       // cama e cobertor colorido
  telescopio: px(400, 390, 225, 120), // escrivaninha e toca-discos
  pato: px(275, 435, 85, 100),        // bichinho de pelúcia na cama
  bichinhos: px(805, 445, 195, 175),  // cogumelos e plantas no chão
  correio: px(405, 435, 75, 55),      // envelope na escrivaninha
  notas: px(475, 435, 65, 55),        // caderno na escrivaninha
  musica: px(535, 420, 80, 70),       // toca-discos (atalho legado)
  computador: px(535, 420, 80, 70),
  porta: px(825, 220, 165, 285),      // porta de madeira à direita
  abajur: px(500, 0, 110, 90),       // sol no alto, centro do quarto
  teto: px(0, 0, 1100, 145),          // luzes e tecidos do teto
};

// Moony — quarto noturno
const LAYOUT_MOONY: Layout = {
  // Quarto azul da Moony: escada e estante à esquerda, balanço lunar ao centro.
  todo: px(200, 85, 155, 150),        // bilhetes presos na parede
  sobre: px(860, 345, 190, 245),      // cama: sobre mim
  janela: px(390, 20, 320, 430),      // grande vitral gótico
  planner: px(875, 115, 175, 145),    // calendário lunar à direita
  diario: px(12, 285, 185, 315),      // estante de livros à esquerda
  status: px(375, 245, 300, 315),     // balanço em formato de lua
  telescopio: px(785, 355, 75, 105),  // luminária dourada na bancada
  pato: px(590, 420, 80, 75),         // gatinho preto no balanço
  bichinhos: px(58, 495, 55, 60),     // bichinho na parte baixa da estante
  correio: px(700, 405, 55, 55),      // envelope na bancada
  notas: px(755, 405, 65, 55),        // papel na bancada
  musica: px(825, 405, 75, 85),       // atalho legado
  computador: px(825, 405, 75, 85),
  porta: px(30, 80, 90, 205),         // porta arqueada à esquerda
  abajur: px(40, 0, 100, 80),         // castiçal azul no alto à esquerda
  teto: px(0, 0, 1100, 100),          // móbiles e luzes penduradas
};

// ---------------------------------------------------------------------------
// Cenário de cada quarto: nomes dos objetos, o que cada brincadeira faz,
// cor do destaque e da luz. O que não for definido cai no padrão da Lisa.
// ---------------------------------------------------------------------------
export interface Curiosidade {
  nome: string;
  fato: string;
}

export interface Cenario {
  /** nome de cada área (rótulo ao passar o mouse, leitor de tela e modo de ajuste) */
  nomes: Record<IdAcao, string>;
  /** títulos das janelas que mudam de quarto para quarto */
  titulos: { janela: string; telescopio: string };
  /** brincadeiras dos objetos que não abrem janela */
  pato: { fala: string; efeito: string };
  bichinhos: { efeito: string };
  teto: { efeito: string };
  /** janela do "pedido" (estrelas, lua, sol...) */
  pedido: { frase: string; botao: string; campo: string; marca: string };
  /** objeto que abre curiosidades (telescópio, fases da lua, roda do ano...) */
  curiosidades: { botao: string; itens: Curiosidade[] };
  /** cores: destaque das áreas clicáveis, brilho da luz e fundo atrás da arte */
  cores: { destaque: string; luz: string; escuro: string; fundo: string };
}

const CONSTELACOES: Curiosidade[] = [
  { nome: "Cruzeiro do Sul", fato: "É a menor das 88 constelações, aponta para o polo sul celeste e está na bandeira do Brasil." },
  { nome: "Órion", fato: "As Três Marias formam o cinturão do caçador. No Brasil, ela aparece à noite no verão." },
  { nome: "Escorpião", fato: "Seu coração é Antares, uma estrela supergigante vermelha, bem visível nas noites de inverno." },
  { nome: "Cão Maior", fato: "Abriga Sirius, a estrela mais brilhante do céu noturno." },
  { nome: "Touro", fato: "Nele fica o aglomerado das Plêiades, também chamado de Sete Irmãs." },
  { nome: "Lira", fato: "Tem Vega, uma das estrelas mais brilhantes do céu, e é uma constelação pequena em forma de harpa." },
  { nome: "Centauro", fato: "Alfa Centauri, o sistema estelar mais próximo do Sol, fica nesta constelação." },
];

const FASES_DA_LUA: Curiosidade[] = [
  { nome: "Lua nova", fato: "O lado iluminado fica virado para longe da Terra, então a Lua quase não aparece. É a melhor noite para ver estrelas." },
  { nome: "Lua crescente", fato: "No hemisfério sul, a crescente parece uma letra C ao contrário (ou um sorriso inclinado), e a parte iluminada vai aumentando a cada noite." },
  { nome: "Lua cheia", fato: "Nasce quando o Sol se põe e se põe quando ele nasce. A cada 29,5 dias, mais ou menos, ela volta." },
  { nome: "Lua minguante", fato: "A parte iluminada diminui a cada noite, e a Lua aparece cada vez mais tarde no céu." },
  { nome: "Eclipse lunar", fato: "Acontece quando a Terra fica entre o Sol e a Lua. A Lua pode ficar avermelhada, a famosa lua de sangue." },
  { nome: "Maré", fato: "A gravidade da Lua puxa a água dos oceanos: nas luas nova e cheia as marés ficam mais fortes." },
];

const RODA_DO_ANO: Curiosidade[] = [
  { nome: "Samhain", fato: "Celebrado por volta de 31 de outubro no norte, marca o fim da colheita e a passagem para o inverno." },
  { nome: "Yule", fato: "O solstício de inverno do norte, a noite mais longa do ano; depois dele os dias começam a crescer." },
  { nome: "Imbolc", fato: "Festa do início de fevereiro que celebra os primeiros sinais da primavera." },
  { nome: "Ostara", fato: "O equinócio de primavera, quando dia e noite têm quase a mesma duração." },
  { nome: "Beltane", fato: "Festa de maio ligada às flores, ao fogo e ao começo do verão." },
  { nome: "Litha", fato: "O solstício de verão do norte, o dia mais longo do ano." },
  { nome: "Lammas", fato: "Primeira colheita do ano, em geral com pães e grãos." },
  { nome: "Mabon", fato: "O equinócio de outono: hora de agradecer pela colheita e se preparar para o frio." },
];

const CENARIO_LISA: Cenario = {
  nomes: {
    todo: "to-do list", sobre: "sobre mim", janela: "janela das estrelas", planner: "planner",
    diario: "diário de mídia", status: "cama · status", telescopio: "telescópio", pato: "patinho",
    bichinhos: "bichinhos", correio: "caderno de cartas", notas: "bloco de notas", musica: "música", computador: "computador",
    porta: "porta", abajur: "abajur · luz do quarto", teto: "mobile de estrelas",
  },
  titulos: { janela: "janela das estrelas", telescopio: "telescópio" },
  pato: { fala: "quack!", efeito: "🫧" },
  bichinhos: { efeito: "♥" },
  teto: { efeito: "✦" },
  pedido: { frase: "a noite está linda. faça um pedido às estrelas.", botao: "✦ pedir", campo: "eu desejo...", marca: "✦" },
  curiosidades: { botao: "olhar outra constelação", itens: CONSTELACOES },
  cores: { destaque: "#ffd84d", luz: "#ffd67840", escuro: "#06021c", fundo: "#2a1659" },
};

const CENARIO_MOONY: Cenario = {
  nomes: {
    todo: "bilhetes da parede · to-do", sobre: "cama · sobre mim", janela: "janela gótica · pedido à lua",
    planner: "calendário das luas · planner", diario: "estante · diário de mídia", status: "balanço lunar · status",
    telescopio: "luminária · fases da lua", pato: "gatinho preto", bichinhos: "bichinho da estante",
    correio: "caixa de correio", notas: "bloco de notas", musica: "música", computador: "computador", porta: "porta",
    abajur: "castiçal azul · luz do quarto", teto: "luzes e mobile",
  },
  titulos: { janela: "janela da lua", telescopio: "fases da lua" },
  pato: { fala: "grrr... rawr!", efeito: "🔥" },
  bichinhos: { efeito: "🐾" },
  teto: { efeito: "☾" },
  pedido: { frase: "a lua está alta. faça um pedido a ela.", botao: "☾ pedir", campo: "eu desejo...", marca: "☾" },
  curiosidades: { botao: "ver outra curiosidade lunar", itens: FASES_DA_LUA },
  cores: { destaque: "#7db4ff", luz: "#6f9bff44", escuro: "#030618", fundo: "#0c1a4a" },
};

const CENARIO_NYX: Cenario = {
  nomes: {
    todo: "cartões da parede · to-do", sobre: "espelho · sobre mim", janela: "janela · pedido ao sol",
    planner: "calendário lunar · planner", diario: "estante · diário de mídia", status: "cama · status",
    telescopio: "gramofone · roda do ano", pato: "amiguinho cogumelo", bichinhos: "plantas e cogumelos",
    correio: "caixa de correio", notas: "caderno", musica: "gramofone · música", computador: "computador", porta: "porta",
    abajur: "vela · luz do quarto", teto: "pisca-pisca e guirlanda",
  },
  titulos: { janela: "janela do sol", telescopio: "roda do ano" },
  pato: { fala: "miau!", efeito: "🐾" },
  bichinhos: { efeito: "🍄" },
  teto: { efeito: "✧" },
  pedido: { frase: "o sol entra pela janela. faça um pedido a ele.", botao: "☀ pedir", campo: "eu desejo...", marca: "☀" },
  curiosidades: { botao: "ver outra festa da roda", itens: RODA_DO_ANO },
  cores: { destaque: "#ffa94d", luz: "#ffb35c44", escuro: "#1a0a02", fundo: "#4a2410" },
};

const CENARIOS: Record<string, Cenario> = {
  lisa: CENARIO_LISA,
  nyx: CENARIO_NYX,
  moony: CENARIO_MOONY,
};

export function cenarioDe(usuarioId: string): Cenario {
  return CENARIOS[usuarioId] ?? CENARIO_LISA;
}

const LAYOUTS_PADRAO: Record<string, Layout> = {
  lisa: LAYOUT_LISA,
  nyx: LAYOUT_NYX,
  moony: LAYOUT_MOONY,
};

export function layoutPadraoDe(usuarioId: string): Layout {
  return LAYOUTS_PADRAO[usuarioId] ?? LAYOUT_LISA;
}

// ---------------------------------------------------------------------------
// Sala (cena clicável). Mesmas regras: frações da imagem, ajustáveis no site
// pelo botão "ajustar áreas". Estes valores são o ponto de partida.
// ---------------------------------------------------------------------------
export type IdSala =
  | "mural" | "calendario" | "recordacoes"
  | "porta-lisa" | "porta-nyx" | "porta-moony"
  | "pisca" | "gato-1" | "gato-2";

export type LayoutSala = Record<IdSala, Area>;

export const IMAGEM_SALA = "/comodos/sala.webp";
export const IMAGEM_SALA_RESERVA = "/comodos/sala.jpg";

export const LAYOUT_SALA: LayoutSala = {
  // Coordenadas alinhadas à ilustração sala.webp (1288 × 819).
  mural: px(445, 125, 150, 155),          // quadro de recados na parede central
  calendario: px(865, 125, 135, 155),     // calendário no alto à direita
  recordacoes: px(300, 525, 510, 165),    // mesa baixa, livros e tapete
  "porta-lisa": px(795, 265, 95, 205),   // primeira porta: roxa
  "porta-nyx": px(890, 265, 95, 205),    // segunda porta: madeira do Nick
  "porta-moony": px(985, 265, 100, 205), // terceira porta: azul
  pisca: px(0, 0, 1100, 100),             // luzes penduradas no teto
  "gato-1": px(135, 515, 115, 85),          // gato deitado no cantinho esquerdo
  "gato-2": px(850, 525, 115, 85),          // gato na almofada roxa à direita
};
