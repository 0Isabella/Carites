// Áreas clicáveis de cada quarto. Valores em frações da imagem (0 a 1),
// para funcionar com qualquer proporção de arte.
export type IdAcao =
  | "todo" | "sobre" | "janela" | "planner" | "telescopio" | "diario" | "status"
  | "pato" | "bichinhos" | "correio" | "notas" | "musica" | "porta" | "abajur" | "teto";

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
  correio: px(756, 420, 76, 56),
  notas: px(840, 432, 60, 48),
  musica: px(904, 412, 70, 66),
  porta: px(988, 144, 104, 328),
  abajur: px(1008, 408, 44, 70),
  teto: px(0, 0, 1100, 72),
};

// Nyx — quarto aconchegante de bruxaria
const LAYOUT_NYX: Layout = {
  todo: px(435, 120, 320, 95),       // cartões presos na parede
  sobre: px(425, 235, 100, 145),     // espelho oval
  janela: px(780, 135, 180, 300),   // janela arqueada
  planner: px(825, 105, 220, 155),  // calendário lunar
  diario: px(28, 245, 270, 345),    // estante de livros
  status: px(710, 405, 380, 275),   // cama
  telescopio: px(585, 220, 170, 190), // roda/relógio mágico
  pato: px(390, 585, 220, 105),     // gato no tapete
  bichinhos: px(285, 115, 110, 95), // cogumelos decorativos
  correio: px(455, 425, 75, 48),    // envelope na bancada
  notas: px(530, 420, 70, 55),      // caderno na bancada
  musica: px(600, 400, 110, 65),    // gramofone
  porta: px(0, 145, 45, 320),       // lateral/entrada do cenário
  abajur: px(675, 420, 40, 75),     // vela
  teto: px(0, 0, 1100, 115),         // luzes e guirlanda
};

// Moony — quarto noturno
const LAYOUT_MOONY: Layout = {
  todo: px(215, 95, 175, 145),      // bilhetes na parede
  sobre: px(725, 105, 80, 110),     // quadro oval
  janela: px(395, 20, 310, 440),    // janela gótica central
  planner: px(820, 100, 230, 155),  // calendário de fases da lua
  diario: px(8, 280, 195, 320),     // estante
  status: px(875, 390, 220, 245),   // cama
  telescopio: px(610, 390, 150, 110), // luminária/mesa
  pato: px(895, 420, 175, 170),     // dragão de pelúcia
  bichinhos: px(205, 570, 130, 95), // gatinho preto
  correio: px(700, 440, 55, 48),    // envelope na mesa
  notas: px(755, 438, 75, 55),     // bloco de notas
  musica: px(820, 420, 60, 60),    // objeto musical na mesa
  porta: px(25, 100, 100, 190),    // porta à esquerda
  abajur: px(205, 270, 50, 85),    // vela na escada
  teto: px(0, 0, 1100, 95),         // mobile e luzes
};

const LAYOUTS_PADRAO: Record<string, Layout> = {
  lisa: LAYOUT_LISA,
  nyx: LAYOUT_NYX,
  moony: LAYOUT_MOONY,
};

export function layoutPadraoDe(usuarioId: string): Layout {
  return LAYOUTS_PADRAO[usuarioId] ?? LAYOUT_LISA;
}
