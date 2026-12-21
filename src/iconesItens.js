// Ícones dos itens em pixel art de 24×24, no estilo dos sprites: contorno escuro e três tons por material.
// Cada desenho recebe p(x, y, cor) e não depende de canvas, para dar para gerar prévias fora do navegador.

export const CONTORNO = '#211B1C'

// [brilho, base, sombra, fundo]
const R = {
  metal: ['#EEF0EA', '#B4BAB6', '#7E8684', '#525A5A'],
  escuro: ['#8C9492', '#5E6664', '#424948', '#2E3332'],
  preto: ['#6E6668', '#4E4648', '#383234', '#282325'],
  madeira: ['#DDAA74', '#B47E50', '#845838', '#5A3B28'],
  couro: ['#BF8E62', '#926646', '#684834', '#46322A'],
  vermelho: ['#E88A76', '#C45A4A', '#8E3B33', '#5A2626'],
  oliva: ['#C4C48A', '#A0A16A', '#6D7346', '#41452C'],
  azul: ['#B4BCCE', '#8891A6', '#59657E', '#374255'],
  petroleo: ['#9CC0C2', '#70969B', '#456C75', '#30464D'],
  ocre: ['#F6D488', '#DF9E43', '#A96A2C', '#70451F'],
  amarelo: ['#FFF0A0', '#F2C84A', '#C08F2A', '#7E5A1E'],
  branco: ['#FFFFFF', '#E8E2D4', '#BDB4A2', '#867E6E'],
  laranja: ['#FFD27A', '#F0903A', '#C0582A', '#7E3420'],
  verde: ['#C8F0A0', '#7CC85A', '#4A9446', '#2C5E32'],
  ciano: ['#E4FCFF', '#8AE0F0', '#3AA4C8', '#256C8C'],
  vinho: ['#C98C92', '#9A5C66', '#6C3E4A', '#46293A'],
}

function pincel(p) {
  const px = (x, y, cor) => { if (x >= 0 && y >= 0 && x < 24 && y < 24) p(Math.round(x), Math.round(y), cor) }
  // bloco com luz em cima e à esquerda, sombra embaixo e à direita
  const bloco = (x, y, w, h, r) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const t = j === 0 || i === 0 ? (j === 0 && i === 0 && w > 2 ? 0 : j === 0 ? 0 : 1) : j === h - 1 || i === w - 1 ? 2 : 1
      px(x + i, y + j, r[h === 1 ? 1 : t])
    }
  }
  // barra grossa de (x0,y0) a (x1,y1), larguras w0 → w1; o lado de cima recebe luz
  const barra = (x0, y0, x1, y1, w0, r, w1 = w0) => {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1
    let nx = -dy / L, ny = dx / L
    if (ny > 0 || (ny === 0 && nx > 0)) { nx = -nx; ny = -ny } // normal para cima
    const m = Math.ceil(Math.max(w0, w1)) + 1
    for (let y = Math.floor(Math.min(y0, y1)) - m; y <= Math.max(y0, y1) + m; y++) for (let x = Math.floor(Math.min(x0, x1)) - m; x <= Math.max(x0, x1) + m; x++) {
      const t = ((x - x0) * dx + (y - y0) * dy) / (L * L)
      if (t < -0.02 || t > 1.02) continue
      const w = w0 + (w1 - w0) * Math.min(1, Math.max(0, t))
      const d = (x - x0) * nx + (y - y0) * ny // > 0 = lado de cima
      if (Math.abs(d) > w / 2) continue
      const k = w < 1.6 ? 1 : d > w / 2 - 1 ? (w >= 3 ? 0 : 1) : d < -w / 2 + 1 ? 2 : 1
      px(x, y, r[k])
    }
  }
  // disco com luz no alto à esquerda; corte(x, y) decide se o pixel entra
  const disco = (cx, cy, raio, r, corte = () => true) => {
    for (let y = Math.floor(cy - raio); y <= cy + raio; y++) for (let x = Math.floor(cx - raio); x <= cx + raio; x++) {
      const d = Math.hypot(x - cx, y - cy)
      if (d > raio || !corte(x, y)) continue
      const l = ((x - cx) + (y - cy)) / (raio || 1)
      px(x, y, r[d > raio - 1 && l > -0.2 ? 2 : l < -0.9 ? 0 : l > 0.7 ? 2 : 1])
    }
  }
  return { px, bloco, barra, disco }
}

const DESENHOS = {
  // ---------- armas brancas ----------
  escudo({ px, bloco, disco }) {
    disco(11.5, 11.5, 9.5, R.metal)
    disco(11.5, 11.5, 6.5, R.escuro)
    for (let i = 0; i < 4; i++) { px(7 + i * 3, 11, R.metal[2]); px(7 + i * 3, 13, R.metal[2]) }
    disco(11.5, 11.5, 2.2, R.metal)
    px(10, 10, R.metal[0])
    bloco(4, 4, 2, 1, R.metal); px(5, 6, R.metal[0])
  },
  taco({ barra, px }) {
    barra(4, 20, 19, 5, 2, R.madeira, 4.4)
    barra(3.5, 20.5, 8, 16, 2.4, R.preto)
    px(3, 21, R.preto[1]); px(2, 21, R.preto[2])
    for (let i = 0; i < 3; i++) px(10 + i * 3, 13 - i * 3, R.madeira[0])
  },
  marreta({ barra, px }) {
    barra(4, 21, 15, 10, 2.2, R.madeira)
    barra(11, 4, 20, 13, 5.2, R.escuro)
    barra(12, 5, 19, 12, 1.4, R.escuro.map(() => R.escuro[0]))
    px(19, 13, R.escuro[3]); px(20, 12, R.escuro[3])
  },
  machado({ barra, disco, px, bloco }) {
    barra(4, 21, 17, 8, 2.2, R.madeira)
    disco(17, 13, 6, R.metal, (x, y) => x + y >= 27 && x - y <= 9 && x - y >= -1)
    for (let i = 0; i < 6; i++) px(20 - i * 0.6 + (i > 2 ? 0 : 0), 10 + i, R.metal[0])
    bloco(14, 9, 3, 3, R.escuro)
    px(5, 20, R.madeira[3])
  },
  faca({ barra, px }) {
    barra(4, 20, 9, 15, 2.6, R.couro)
    barra(7, 12, 12, 17, 1.6, R.ocre)
    barra(10, 14, 20, 4, 3.4, R.metal, 1.2)
    px(5, 19, R.ocre[1]); px(7, 17, R.ocre[1])
  },
  espada({ barra, px, disco }) {
    barra(3, 21, 7, 17, 2.2, R.couro)
    disco(2.8, 21.2, 1.5, R.ocre)
    barra(4, 14, 10, 20, 2, R.ocre)
    barra(8, 16, 20, 4, 3, R.metal, 1.6)
    barra(9, 15, 19, 5, 1, [R.metal[0], R.metal[0], R.metal[0], R.metal[0]])
    px(20, 3, R.metal[0]); px(21, 2, R.metal[1])
  },
  haste({ barra, px }) {
    barra(2, 22, 17, 7, 2, R.madeira)
    barra(16, 8, 21, 3, 3.6, R.metal, 1)
    barra(14, 7, 18, 11, 1.8, R.metal)
    px(15, 10, R.ocre[1]); px(14, 11, R.ocre[2]); px(16, 9, R.ocre[0])
  },
  serra({ bloco, px }) {
    bloco(11, 10, 11, 4, R.metal)
    for (let i = 0; i < 6; i++) { px(11 + i * 2, 9, R.escuro[2]); px(12 + i * 2, 14, R.escuro[2]) }
    px(22, 11, R.escuro[2]); px(22, 12, R.escuro[2])
    bloco(2, 8, 10, 8, R.laranja)
    bloco(3, 5, 7, 2, R.preto); px(3, 7, R.preto[2]); px(9, 7, R.preto[2])
    bloco(4, 10, 5, 3, R.preto)
    px(5, 11, R.preto[0]); px(7, 11, R.preto[0])
    bloco(2, 16, 4, 2, R.preto)
  },
  // ---------- armas de fogo ----------
  pistola({ bloco, barra, px }) {
    bloco(4, 7, 15, 4, R.escuro)
    for (let i = 0; i < 3; i++) px(14 + i * 1.5, 8, R.escuro[3])
    barra(7, 11, 5, 18, 4, R.preto)
    bloco(10, 11, 3, 3, R.escuro); px(11, 12, CONTORNO)
    px(17, 6, R.escuro[1]); px(5, 6, R.escuro[1])
  },
  revolver({ bloco, barra, disco, px }) {
    bloco(11, 8, 11, 3, R.metal)
    px(21, 7, R.metal[1])
    disco(9.5, 10, 3.2, R.metal)
    px(8, 9, R.escuro[2]); px(10, 11, R.escuro[2]); px(9, 11, R.escuro[2])
    bloco(4, 8, 5, 4, R.metal)
    barra(6, 12, 3, 19, 4.2, R.madeira)
    bloco(9, 13, 3, 2, R.metal); px(10, 13, CONTORNO)
    px(4, 7, R.metal[2])
  },
  smg({ bloco, barra, px }) {
    bloco(5, 7, 12, 4, R.escuro)
    bloco(17, 8, 5, 2, R.escuro)
    bloco(11, 11, 3, 8, R.preto)
    barra(8, 11, 6, 16, 3, R.preto)
    bloco(1, 8, 4, 1, R.escuro); bloco(1, 8, 1, 4, R.escuro); bloco(1, 11, 4, 1, R.escuro)
    px(7, 6, R.escuro[1]); px(15, 6, R.escuro[1])
  },
  espingarda({ bloco, barra, px }) {
    bloco(8, 8, 15, 2, R.escuro)
    bloco(9, 10, 12, 1, R.escuro)
    bloco(12, 10, 6, 3, R.madeira)
    bloco(5, 8, 4, 4, R.escuro)
    barra(1, 14, 6, 10, 4, R.madeira)
    px(7, 12, CONTORNO); px(8, 12, R.escuro[1])
  },
  fuzil({ bloco, barra, px }) {
    bloco(6, 7, 10, 4, R.escuro)
    bloco(16, 8, 7, 2, R.escuro)
    bloco(13, 7, 5, 3, R.madeira)
    barra(11, 11, 13, 18, 3, R.preto, 3.4)
    barra(7, 11, 6, 15, 2.6, R.madeira)
    barra(1, 10, 6, 8, 3.6, R.madeira)
    px(20, 6, R.escuro[1]); px(8, 6, R.escuro[1])
  },
  rifle({ bloco, barra, px }) {
    bloco(9, 10, 14, 2, R.escuro)
    bloco(6, 9, 6, 4, R.madeira)
    barra(1, 13, 6, 11, 3.6, R.madeira)
    bloco(7, 5, 9, 3, R.preto)
    px(16, 6, R.ciano[1]); px(16, 5, R.ciano[0]); px(16, 7, R.ciano[2])
    px(9, 8, R.preto[2]); px(13, 8, R.preto[2])
    barra(17, 12, 15, 17, 1, R.escuro); barra(18, 12, 20, 17, 1, R.escuro)
  },
  metralhadora({ bloco, px, barra }) {
    bloco(5, 7, 10, 6, R.escuro)
    bloco(15, 8, 8, 4, R.metal)
    for (let i = 0; i < 3; i++) px(17 + i * 2, 9, R.escuro[3])
    bloco(1, 8, 4, 3, R.madeira)
    for (let i = 0; i < 5; i++) { px(8 + i, 14 + i * 0.6, R.ocre[1]); px(8 + i, 15 + i * 0.6, R.ocre[2]) }
    barra(13, 13, 15, 18, 2, R.preto)
    px(7, 6, R.escuro[1]); px(9, 6, R.escuro[1])
  },
  arco({ px, barra }) {
    for (let a = -80; a <= 80; a += 4) {
      const t = (a * Math.PI) / 180
      const x = 6 + Math.cos(t) * 6 - 6 + 4, y = 12 + Math.sin(t) * 10
      px(x + Math.cos(t) * 2, y, R.madeira[2]); px(x + Math.cos(t), y, R.madeira[1]); px(x, y, R.madeira[0])
    }
    for (let y = 2; y <= 22; y++) px(4, y, R.branco[1])
    barra(3, 12, 20, 12, 1, R.madeira)
    barra(19, 10.5, 22, 12, 1.4, R.metal); barra(19, 13.5, 22, 12, 1.4, R.metal); px(20, 12, R.metal[1])
    px(2, 11, R.vermelho[1]); px(3, 11, R.vermelho[1]); px(2, 13, R.vermelho[2]); px(3, 13, R.vermelho[2]); px(5, 11, R.vermelho[0]); px(5, 13, R.vermelho[2])
  },
  besta({ bloco, barra, px }) {
    bloco(2, 11, 17, 3, R.madeira)
    barra(4, 14, 3, 18, 3, R.madeira)
    barra(16, 3, 18, 12, 2, R.escuro); barra(18, 12, 16, 21, 2, R.escuro)
    barra(16, 4, 9, 11.5, 1, R.branco); barra(16, 20, 9, 13.5, 1, R.branco)
    barra(7, 10, 22, 10, 1, R.metal)
    px(22, 10, R.metal[0]); px(21, 9, R.metal[2]); px(21, 11, R.metal[2])
  },
  chama({ bloco, barra, px, disco }) {
    bloco(2, 7, 5, 13, R.vermelho)
    bloco(3, 5, 3, 2, R.metal)
    barra(5, 19, 9, 14, 1.4, R.preto)
    bloco(8, 11, 8, 3, R.metal)
    bloco(10, 14, 2, 3, R.preto)
    disco(19, 12.5, 3.4, R.laranja)
    disco(19.5, 12.5, 1.8, R.amarelo)
    px(22, 10, R.laranja[1]); px(21, 8, R.laranja[0]); px(22, 15, R.laranja[2]); px(16, 12, R.amarelo[1])
  },
  lancador({ bloco, px, barra }) {
    bloco(2, 8, 17, 5, R.oliva)
    bloco(2, 7, 2, 7, R.oliva); bloco(16, 7, 2, 7, R.oliva)
    disco2(px, 20, 10.5)
    bloco(9, 5, 4, 2, R.preto)
    barra(8, 13, 7, 18, 2.6, R.preto)
    barra(13, 13, 13, 17, 2, R.preto)
    px(6, 10, R.ocre[1]); px(7, 10, R.ocre[1])
  },
  ferramenta({ bloco, barra, px }) {
    bloco(3, 6, 14, 6, R.amarelo)
    bloco(17, 8, 5, 3, R.escuro)
    px(22, 9, R.metal[0])
    barra(7, 12, 6, 19, 3.6, R.preto)
    bloco(12, 12, 4, 5, R.metal)
    for (let i = 0; i < 3; i++) px(13, 13 + i * 1.5, R.metal[3])
    bloco(4, 7, 3, 2, R.preto)
    px(9, 7, R.amarelo[0])
  },
  eletrica({ barra, px }) {
    barra(4, 20, 14, 10, 3, R.preto)
    barra(3.5, 20.5, 6.5, 17.5, 3.4, R.amarelo)
    barra(14, 10, 17, 7, 3, R.metal)
    const raio = [[18, 2], [17, 4], [19, 5], [18, 7], [20, 4], [21, 6], [22, 5], [15, 4], [14, 3]]
    for (const [x, y] of raio) px(x, y, R.ciano[1])
    px(18, 5, R.ciano[0]); px(20, 6, R.ciano[0]); px(16, 3, R.ciano[2])
  },
  medica({ barra, px }) {
    barra(5, 18, 15, 8, 4.2, R.branco)
    barra(6.5, 17.5, 13.5, 10.5, 1.8, R.verde)
    barra(15, 8, 21, 2, 1, R.metal)
    barra(2, 21, 5, 18, 1.4, R.metal)
    barra(1, 19, 4, 22, 1.6, R.metal)
    barra(4, 16, 8, 20, 1.4, R.branco)
    for (let i = 0; i < 3; i++) px(9 + i * 2, 13 - i * 2, R.branco[3])
  },
  // ---------- equipamento ----------
  bone({ disco, bloco, px }) {
    disco(10, 14, 8, R.vermelho, (x, y) => y <= 14)
    bloco(10, 14, 12, 2, R.vermelho.map((c, i) => R.vermelho[Math.min(3, i + 1)]))
    bloco(3, 14, 8, 2, R.vermelho)
    px(10, 6, R.vermelho[3]); px(9, 6, R.vermelho[2])
    for (let y = 8; y <= 13; y++) px(10, y, R.vermelho[2])
    px(6, 9, R.vermelho[0]); px(5, 10, R.vermelho[0])
  },
  capacete({ disco, bloco, px }) {
    disco(11.5, 14, 9, R.amarelo, (x, y) => y <= 14)
    bloco(1, 14, 22, 3, R.amarelo)
    for (let y = 6; y <= 13; y++) { px(11, y, R.amarelo[2]); px(12, y, R.amarelo[0]) }
    px(6, 9, R.amarelo[0]); px(5, 10, R.amarelo[0]); px(7, 8, R.amarelo[0])
    bloco(2, 16, 20, 1, R.amarelo.map(() => R.amarelo[3]))
  },
  mascara({ disco, bloco, px }) {
    disco(11.5, 10, 8.5, R.oliva, (x, y) => y <= 14)
    disco(11.5, 13, 7.5, R.oliva, (x, y) => y > 10)
    disco(8, 9, 2.6, R.ciano); disco(15, 9, 2.6, R.ciano)
    px(7, 8, R.ciano[0]); px(14, 8, R.ciano[0])
    disco(11.5, 17, 3.6, R.preto)
    for (let i = -1; i <= 1; i++) px(11 + i * 1.2 + 0.5, 17, R.preto[3])
    bloco(2, 9, 2, 3, R.preto); bloco(20, 9, 2, 3, R.preto)
  },
  jaqueta({ bloco, barra, px }) {
    bloco(6, 5, 12, 16, R.couro)
    barra(6, 6, 2, 19, 3.4, R.couro); barra(18, 6, 22, 19, 3.4, R.couro)
    bloco(8, 3, 8, 3, R.couro.map((c, i) => R.couro[Math.min(3, i + 1)]))
    bloco(10, 4, 4, 3, R.branco)
    for (let y = 6; y <= 20; y++) px(12, y, R.metal[1])
    px(9, 12, R.couro[3]); px(10, 12, R.couro[3]); px(14, 12, R.couro[3]); px(15, 12, R.couro[3])
    px(8, 7, R.couro[0]); px(7, 8, R.couro[0])
  },
  colete({ bloco, px }) {
    bloco(4, 6, 16, 15, R.oliva)
    bloco(4, 3, 4, 4, R.oliva); bloco(16, 3, 4, 4, R.oliva)
    for (let y = 3; y <= 10; y++) { px(8 + Math.max(0, y - 7), y, CONTORNO); px(15 - Math.max(0, y - 7), y, CONTORNO) }
    for (let y = 3; y <= 8; y++) for (let x = 9; x <= 14; x++) if (y < 7 || (x > 9 + y - 7 && x < 14 - y + 7)) px(x, y, null)
    bloco(6, 13, 5, 4, R.oliva.map((c, i) => R.oliva[Math.min(3, i + 1)]))
    bloco(13, 13, 5, 4, R.oliva.map((c, i) => R.oliva[Math.min(3, i + 1)]))
    px(8, 13, R.ocre[1]); px(15, 13, R.ocre[1])
    for (let y = 11; y <= 20; y++) px(12, y, R.oliva[3])
  },
  tenis({ bloco, px, disco }) {
    disco(9, 13, 6, R.azul, (x, y) => y <= 17)
    bloco(3, 11, 9, 6, R.azul)
    bloco(10, 12, 11, 5, R.azul)
    disco(19, 15, 3, R.azul, (x, y) => y <= 17)
    bloco(2, 17, 21, 3, R.branco)
    for (let i = 0; i < 4; i++) { px(9 + i * 2, 11 + (i > 1 ? 1 : 0), R.branco[0]); px(10 + i * 2, 12 + (i > 1 ? 1 : 0), R.branco[2]) }
    px(4, 14, R.vermelho[1]); px(5, 14, R.vermelho[1]); px(6, 14, R.vermelho[2])
  },
  bota({ bloco, px }) {
    bloco(5, 2, 9, 15, R.couro)
    bloco(5, 12, 15, 6, R.couro)
    disco0(px, 18, 15)
    bloco(4, 18, 18, 3, R.preto)
    bloco(4, 2, 11, 2, R.couro.map((c, i) => R.couro[Math.min(3, i + 1)]))
    for (let i = 0; i < 4; i++) { px(12, 5 + i * 2, R.branco[1]); px(13, 6 + i * 2, R.branco[2]) }
    px(6, 6, R.couro[0]); px(6, 7, R.couro[0])
  },
  mochila({ bloco, px }) {
    bloco(4, 5, 16, 16, R.oliva)
    bloco(8, 2, 8, 2, R.oliva); px(8, 4, R.oliva[2]); px(15, 4, R.oliva[2])
    bloco(4, 5, 16, 6, R.oliva.map((c, i) => R.oliva[Math.min(3, i + 1)]))
    bloco(7, 13, 10, 6, R.oliva)
    px(11, 10, R.ocre[0]); px(12, 10, R.ocre[1]); px(11, 11, R.ocre[2]); px(12, 11, R.ocre[2])
    for (let y = 13; y <= 18; y++) { px(6, y, R.couro[2]); px(17, y, R.couro[2]) }
    bloco(2, 9, 2, 8, R.couro); bloco(20, 9, 2, 8, R.couro)
  },
  radio({ bloco, px }) {
    bloco(6, 7, 12, 15, R.preto)
    bloco(14, 1, 2, 7, R.preto)
    bloco(8, 9, 8, 4, R.ciano)
    px(9, 10, R.ciano[0]); px(10, 10, R.ciano[0])
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) px(9 + j * 2, 15 + i * 1.5, R.preto[3])
    bloco(8, 5, 3, 2, R.vermelho)
    px(16, 15, R.vermelho[1])
  },
  lanterna({ barra, disco, px }) {
    disco(17, 7, 5.5, R.amarelo.map((c, i) => i === 1 ? '#FFF6C0' : c))
    barra(4, 20, 13, 11, 4.4, R.escuro)
    barra(12, 12, 15, 9, 6.2, R.metal)
    barra(6, 18, 11, 13, 1, [R.escuro[3], R.escuro[3], R.escuro[3], R.escuro[3]])
    px(17, 7, '#FFFFFF'); px(18, 6, '#FFFFFF'); px(16, 7, '#FFFFFF')
    px(8, 14, R.vermelho[1])
  },
  amuleto({ px, disco }) {
    for (let a = 200; a <= 340; a += 5) {
      const t = (a * Math.PI) / 180
      px(12 + Math.cos(t) * 9, 12 + Math.sin(t) * 9, R.ocre[a % 10 ? 1 : 2])
    }
    for (let y = 12; y <= 13; y++) { px(3, y, R.ocre[2]); px(21, y, R.ocre[2]) }
    px(4, 14, R.ocre[1]); px(20, 14, R.ocre[1]); px(6, 15, R.ocre[1]); px(18, 15, R.ocre[1])
    disco(12, 17, 4.6, R.ocre)
    disco(12, 17, 2.4, R.verde)
    px(11, 16, R.verde[0])
    for (let x = 8; x <= 16; x += 2) px(x, 13, null)
    px(9, 15, R.ocre[1]); px(15, 15, R.ocre[1]); px(10, 14, R.ocre[2]); px(14, 14, R.ocre[2])
  },
}

// pequenos auxiliares de forma
function disco2(px, cx, cy) { for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y <= 5 && cx + x >= cx - 1) px(cx + x, cy + y, x + y < 0 ? R.vermelho[0] : x + y > 1 ? R.vermelho[2] : R.vermelho[1]) }
function disco0(px, cx, cy) { for (let y = -3; y <= 2; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= 10) px(cx + x, cy + y, x + y > 2 ? R.couro[2] : R.couro[1]) }

const APELIDOS = { improvisada: 'taco', chama: 'chama', fuzil: 'fuzil', pistola: 'pistola', cabeca: 'capacete', peito: 'jaqueta', botas: 'bota', acessorio: 'radio' }
export const POR_TIPO = {
  Escudos: 'escudo', 'Impacto leve': 'taco', 'Impacto pesado': 'marreta', 'Lâminas curtas': 'faca', 'Lâminas longas': 'espada',
  Machados: 'machado', Hastes: 'haste', Motorizadas: 'serra', Improvisadas: 'improvisada', Pistolas: 'pistola', Revólveres: 'revolver',
  Submetralhadoras: 'smg', Espingardas: 'espingarda', Fuzis: 'fuzil', 'Rifles de precisão': 'rifle', Metralhadoras: 'metralhadora',
  Arcos: 'arco', Bestas: 'besta', 'Lança-chamas': 'chama', Lançadores: 'lancador', Ferramentas: 'ferramenta', Elétricas: 'eletrica', Médicas: 'medica',
}
// equipamento: a palavra do nome escolhe o desenho; senão, o da categoria
const POR_NOME = [
  [/^Boné/, 'bone'], [/Máscara|Elmo/, 'mascara'], [/Capacete/, 'capacete'],
  [/Colete|Armadura/, 'colete'], [/Moletom|Jaqueta|Traje/, 'jaqueta'],
  [/Chinelo|Tênis/, 'tenis'], [/Bota|Galocha|Coturno/, 'bota'],
  [/Mochila/, 'mochila'], [/Lanterna|Binóculo|Óculos/, 'lanterna'], [/Rádio|Walkman|Câmera/, 'radio'], [/Isqueiro|Relógio|Plaqueta|Amuleto/, 'amuleto'],
]
export function chaveDoItem(base) {
  if (base.categoria === 'arma') return POR_TIPO[base.tipo] ?? 'pistola'
  for (const [re, k] of POR_NOME) if (re.test(base.nome)) return k
  return APELIDOS[base.categoria] ?? 'radio'
}
export const temIconeDeItem = (nome) => Object.hasOwn(DESENHOS, nome) || Object.hasOwn(APELIDOS, nome)

// Desenha o ícone com contorno: p(x, y, cor) recebe cada pixel do resultado (24×24).
export function desenharIconeItem(nome, p) {
  const grade = new Array(24 * 24).fill(null)
  const d = DESENHOS[nome] ?? DESENHOS[APELIDOS[nome]]
  d(pincel((x, y, cor) => { grade[y * 24 + x] = cor }))
  const cheio = (x, y) => x >= 0 && y >= 0 && x < 24 && y < 24 && grade[y * 24 + x]
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) {
    const c = grade[y * 24 + x]
    if (c) p(x, y, c)
    else if (cheio(x - 1, y) || cheio(x + 1, y) || cheio(x, y - 1) || cheio(x, y + 1)) p(x, y, CONTORNO)
  }
}
export const NOMES_ICONES = Object.keys(DESENHOS)

// ---------- Desenhos do pacote de itens (public/itens, 32×32) ----------
// pega: onde a mão segura; eixo: dois pontos ao longo da arma (o segundo é a ponta ou a boca do cano).
// fixo: não gira com o golpe. espelhar: vira na horizontal depois de girar (o arco fica com a corda para trás).
export const ARMAS_PNG = {
  escudo_metal: { pega: [16, 16], fixo: true, esc: 0.42 },
  taco_beisebol: { pega: [7, 26], eixo: [[7, 26], [26, 6]] },
  taco_com_pregos: { pega: [7, 26], eixo: [[7, 26], [25, 6]] },
  machado: { pega: [8, 26], eixo: [[8, 26], [23, 9]] },
  haste: { pega: [9, 23], eixo: [[4, 28], [28, 3]] },
  serra_eletrica: { pega: [8, 21], eixo: [[8, 21], [29, 6]] },
  pistola: { pega: [11, 24], eixo: [[9, 13], [29, 7]] },
  revolver: { pega: [8, 24], eixo: [[13, 12], [30, 5]] },
  submetralhadora: { pega: [11, 24], eixo: [[8, 14], [29, 10]] },
  espingarda: { pega: [9, 20], eixo: [[4, 22], [29, 9]] },
  fuzil: { pega: [10, 20], eixo: [[3, 24], [29, 8]] },
  rifle_precisao: { pega: [10, 19], eixo: [[4, 23], [29, 8]] },
  metralhadora: { pega: [11, 21], eixo: [[4, 22], [29, 7]] },
  arco: { pega: [15, 16], eixo: [[6, 29], [27, 3]], alvo: -Math.PI / 2, espelhar: true },
  besta: { pega: [8, 24], eixo: [[12, 19], [29, 3]] },
  lanca_chamas: { pega: [12, 22], eixo: [[12, 22], [29, 5]] },
  furadeira: { pega: [10, 21], eixo: [[10, 20], [28, 4]] },
  kit_medico: { pega: [16, 5], fixo: true, esc: 0.4 },
}
// ícone do item → desenho do pacote (os que faltam continuam desenhados no código)
export const PNG_DO_ICONE = {
  escudo: 'escudo_metal', taco: 'taco_beisebol', improvisada: 'taco_com_pregos', machado: 'machado', haste: 'haste', serra: 'serra_eletrica',
  pistola: 'pistola', revolver: 'revolver', smg: 'submetralhadora', espingarda: 'espingarda', fuzil: 'fuzil', rifle: 'rifle_precisao',
  metralhadora: 'metralhadora', arco: 'arco', besta: 'besta', chama: 'lanca_chamas', ferramenta: 'furadeira', medica: 'kit_medico',
}
// imagens carregadas pelo jogo (sprites.js); ficam vazias fora do navegador
export const IMAGENS_ITENS = new Map()
