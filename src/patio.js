// Construções do abrigo desenhadas no pátio, cada uma no seu lugar. Coordenadas em pixels do cenário (400x160).
// Cada desenho recebe o pincel, a esquerda (x), a linha do chão (y), a largura (w), o nível e o tempo.
import * as A from './abrigo.js'
import { tom } from './pixel.js'
import { FUNDO_ABRIGO as F, CHAO } from './cenario.js'

// [centro x, chão, largura, altura]: a altura vale para o toque e o destaque
export const LUGARES = {
  Alojamento: [106, F, 36, 30],
  Depósito: [146, F, 34, 26],
  'Central de Comando': [200, F, 58, 44],
  Laboratório: [256, F, 36, 30],
  Gerador: [294, F, 30, 24],
  Destilaria: [330, F, 32, 28],
  Horta: [110, CHAO, 38, 14],
  Cisterna: [150, CHAO, 28, 40],
  'Ferro-velho': [188, CHAO, 34, 20],
  Enfermaria: [228, CHAO, 38, 28],
  'Canil e Gatil': [266, CHAO, 30, 22],
  'Campo de Treino': [302, CHAO, 34, 26],
  'Torre de Vigia': [342, CHAO, 26, 78],
  Muros: [370, CHAO, 14, 54],
  Armadilhas: [390, CHAO, 18, 12],
}

const telhado = (r, x, y, w, cor) => { r(tom(cor, -30), x - 2, y - 1, w + 4, 4); for (let i = x - 1; i < x + w + 1; i += 3) r(tom(cor, 14), i, y - 1, 1, 3) }
const janela = (r, x, y, acesa) => { r('#1a1e1e', x - 1, y - 1, 6, 6); r(acesa ? '#e8b860' : '#28343a', x, y, 4, 4); if (acesa) r('#fff0b8', x, y, 2, 2) }

const DESENHO = {
  'Central de Comando'({ r, b, lin }, x, y, w, nv, t) {
    const h = 32 + Math.min(10, nv)
    b('#6a6a5e', x, y - h, w, h)
    for (let i = 0; i < 30; i++) r(i % 2 ? '#5e5e52' : '#76766a', x + 2 + ((i * 13) % (w - 6)), y - 2 - ((i * 7) % (h - 4)), 3, 1)
    telhado(r, x, y - h, w, '#7a3a2a')
    for (let k = 0; k < 4; k++) janela(r, x + 6 + k * 13, y - h + 8, k !== 2)
    if (h > 36) for (let k = 0; k < 4; k++) janela(r, x + 6 + k * 13, y - h + 19, k === 1)
    r('#1a1c1a', x + w / 2 - 6, y - 13, 12, 13); b('#5a4a36', x + w / 2 - 5, y - 12, 10, 12); r('#c9a84a', x + w / 2 + 2, y - 7, 1, 2)
    for (let i = 0; i < 6; i++) r('#c8b030', x + w / 2 - 9 + i * 3, y - 16, 2, 2) // faixa de aviso sobre a porta
    lin('#9aa3a3', x + w - 8, y - h - 2, x + w - 8, y - h - 18); r('#a8322a', x + w - 9, y - h - 19, 3, 2)
    const ond = Math.round(Math.sin(t * 3) * 2) // bandeira ao vento
    r('#3e3a32', x + 6, y - h - 16, 1, 16); r('#8a3a30', x + 7, y - h - 16, 9, 2); r('#8a3a30', x + 7, y - h - 14 + (ond > 0 ? 1 : 0), 8, 3); r('#d9cfae', x + 9, y - h - 14, 3, 1)
  },
  Alojamento({ r, b }, x, y, w) {
    b('#4e6a5a', x, y - 22, w, 22); for (let i = x + 2; i < x + w; i += 4) r('#43594c', i, y - 21, 1, 20)
    telhado(r, x, y - 22, w, '#3a4a42')
    janela(r, x + 5, y - 15, true); janela(r, x + w - 10, y - 15, false)
    r('#1a1c1a', x + 14, y - 13, 9, 13); r('#6b4f39', x + 15, y - 12, 7, 12)
    r('#d9cfae', x + 2, y - 26, 10, 3); r('#a8b8c0', x + 14, y - 26, 8, 3) // roupa no varal
  },
  Depósito({ r, b }, x, y, w) {
    b('#8a5a32', x, y - 20, w, 20); for (let i = x + 2; i < x + w - 1; i += 3) r('#6e4626', i, y - 19, 1, 18)
    r('#5a3a22', x, y - 20, w, 2); r('#c9c0a0', x + w - 9, y - 14, 1, 8); r('#c9c0a0', x + w - 6, y - 14, 1, 8)
    b('#6b5636', x + 3, y - 7, 8, 7); r('#8a7048', x + 4, y - 5, 6, 1) // caixote
  },
  Laboratório({ r, b, lin }, x, y, w, nv, t) {
    b('#d0ccc0', x, y - 22, w, 22); r('#a8a49a', x, y - 22, w, 2)
    const pisca = Math.sin(t * 4) > 0
    r('#1a1e1e', x + 5, y - 17, 12, 7); r(pisca ? '#7af0c8' : '#4ab09a', x + 6, y - 16, 10, 5)
    r('#1a1c1a', x + w - 11, y - 14, 8, 14); r('#5c7a86', x + w - 10, y - 13, 6, 13)
    lin('#9aa3a3', x + w - 6, y - 22, x + w - 6, y - 30); r('#c0c8c8', x + w - 11, y - 34, 10, 2); r('#c0c8c8', x + w - 10, y - 32, 8, 1) // antena
  },
  Gerador({ r, b }, x, y, w, nv, t) {
    b('#5c6466', x, y - 16, w, 16); r('#3e4446', x + 3, y - 12, 12, 8); for (let i = 0; i < 4; i++) r('#2a2e30', x + 4, y - 11 + i * 2, 10, 1)
    r('#e8c040', x + w - 9, y - 12, 4, 6); r('#e8c040', x + w - 11, y - 9, 4, 2)
    r('#3e3a32', x + w - 5, y - 24, 3, 8)
    for (let k = 0; k < 3; k++) { const f = (t * 0.7 + k / 3) % 1; r('#8a8f86', x + w - 5 + Math.round(f * 6), y - 26 - Math.round(f * 14), 3 - Math.round(f * 2), 2) } // fumaça
  },
  Destilaria({ r, b, lin }, x, y, w) {
    for (const [dx, cor] of [[0, '#6a3a22'], [10, '#7a4a28'], [5, '#5e3420']]) { const yy = dx === 5 ? y - 22 : y - 11; b(cor, x + dx, yy, 10, 11); r('#3a2416', x + dx, yy + 3, 10, 1); r('#3a2416', x + dx, yy + 7, 10, 1) }
    b('#9a8a6a', x + 22, y - 20, 9, 20); lin('#b8a878', x + 26, y - 20, x + 26, y - 28); lin('#b8a878', x + 26, y - 28, x + 15, y - 28)
  },
  Horta({ r }, x, y, w, nv, t) {
    r('#2a2216', x, y - 8, w, 8)
    for (let k = 0; k < 3; k++) {
      r('#4a3a26', x + 1, y - 7 + k * 3, w - 2, 2)
      for (let i = x + 2 + k; i < x + w - 2; i += 4) { const v = Math.round(Math.sin(t * 2 + i) * 0.6); r('#5f8a3a', i + v, y - 10 + k * 3, 2, 3); r('#8ab04a', i + v, y - 10 + k * 3, 1, 1) }
    }
    for (let i = x; i <= x + w; i += 6) r('#6b5236', i, y - 12, 1, 12)
    r('#6b5236', x, y - 10, w, 1)
  },
  Cisterna({ r, b, lin }, x, y, w) {
    for (const dx of [3, w - 5]) lin('#5a4a36', x + dx, y, x + dx + (dx < 10 ? 2 : -2), y - 16, 2)
    r('#5a4a36', x + 4, y - 10, w - 8, 1)
    b('#4a7a94', x, y - 38, w, 22); for (let i = 0; i < 3; i++) r('#3a6278', x, y - 34 + i * 6, w, 1)
    r('#6aa0bc', x + w - 4, y - 37, 2, 19); r('#3a4a52', x + 2, y - 40, w - 4, 2)
    lin('#7b8687', x + 4, y - 16, x + 4, y - 2, 2); r('#4a90c0', x + 4, y - 1, 2, 1)
  },
  'Ferro-velho'({ r, b }, x, y, w) {
    const pecas = [[0, 8, 12, '#6d7771'], [8, 13, 14, '#7a4a2a'], [18, 9, 12, '#5c6466'], [5, 17, 9, '#8a5a32'], [14, 19, 10, '#6d7771'], [22, 14, 9, '#4e5852']]
    for (const [dx, h, l, cor] of pecas) b(cor, x + dx, y - h, l, h)
    r('#1a1c1a', x + w - 10, y - 8, 9, 8); r('#2e2e2e', x + w - 9, y - 7, 7, 6); r('#1a1c1a', x + w - 7, y - 5, 3, 2) // pneu
    r('#aeb8b6', x + 10, y - 18, 6, 1); r('#a8322a', x + 3, y - 10, 3, 2)
  },
  Enfermaria({ r, lin }, x, y, w, nv, t) {
    for (let i = 0; i < 22; i++) r(i < 2 ? '#a8a49a' : '#d8d2c2', x + i, y - 22 + i, w - 2 * i, 1) // lona branca
    r('#d8d2c2', x, y - 22, w, 22 - 0); for (let i = 0; i < 10; i++) r('#c6c0b0', x + i, y - 22 + i * 2, 1, 2)
    for (let i = 0; i < 9; i++) r('#c6c0b0', x + w / 2 - 9 + i * 2, y - 26 + Math.abs(i - 4), 2, 1)
    r('#a8322a', x + w / 2 - 2, y - 18, 4, 10); r('#a8322a', x + w / 2 - 5, y - 15, 10, 4)
    r('#2a2420', x + w / 2 - 5, y - 6, 10, 6); r('#4a3a2a', x + w / 2 - 4, y - 5, 8, 5)
    lin('#6b5236', x - 2, y, x + 2, y - 20); lin('#6b5236', x + w + 2, y, x + w - 2, y - 20)
    r(Math.sin(t * 2) > -0.6 ? '#fff0b8' : '#c8b878', x + w - 6, y - 24, 2, 2) // lampião
  },
  'Canil e Gatil'({ r, b }, x, y, w, nv, t) {
    b('#7a5a3a', x + 2, y - 14, 16, 14); for (let i = 0; i < 9; i++) r('#8a3a30', x + 1 + i, y - 15 - i, 18 - 2 * i, 1)
    r('#1a1410', x + 7, y - 9, 6, 9)
    r('#5e4a36', x + 20, y - 8, 9, 8); r('#7a6448', x + 21, y - 7, 7, 1) // caixa do gato
    const rabo = Math.sin(t * 6) > 0 ? 1 : 0
    r('#a07a52', x + 11, y - 3, 7, 3); r('#a07a52', x + 16, y - 5, 3, 3); r('#2b2420', x + 18, y - 4, 1, 1); r('#a07a52', x + 10, y - 4 - rabo, 1, 2) // cão deitado
    r('#3a3a3a', x + 23, y - 11, 4, 3); r('#3a3a3a', x + 23, y - 12, 1, 1); r('#3a3a3a', x + 26, y - 12, 1, 1) // gato no telhado
  },
  'Campo de Treino'({ r, b, lin }, x, y, w) {
    for (const dx of [4, 20]) {
      r('#6b5236', x + dx + 2, y - 22, 2, 22); r('#6b5236', x + dx - 3, y - 16, 12, 2)
      b('#b8a070', x + dx - 1, y - 21, 8, 10); r('#a8322a', x + dx + 2, y - 18, 2, 2); r('#c8b080', x + dx, y - 26, 6, 5)
    }
    lin('#7a6448', x, y - 1, x + w, y - 1)
  },
  'Torre de Vigia'({ r, b, lin }, x, y, w, nv, t) {
    lin('#6b4f39', x + 3, y, x + 7, y - 58, 2); lin('#6b4f39', x + w - 4, y, x + w - 8, y - 58, 2)
    for (let k = 0; k < 4; k++) lin('#5a4230', x + 4 + k, y - 12 - k * 13, x + w - 5 - k, y - 22 - k * 13)
    b('#7a5a3a', x, y - 66, w, 8); r('#8a3a30', x - 2, y - 76, w + 4, 3); r('#3e3a32', x + 1, y - 73, 1, 7); r('#3e3a32', x + w - 2, y - 73, 1, 7)
    const v = Math.sin(t * 0.8) // holofote varrendo
    r('#fff0b8', x + w / 2 + Math.round(v * 3), y - 70, 3, 2)
  },
  Muros({ r, b }, x, y, w, nv) {
    const h = 30 + Math.min(24, nv * 3)
    for (let k = 0; k * 6 < h; k++) b(k % 2 ? '#7b8687' : '#8f9a9a', x + (k % 2) * 2 - 1, y - 6 - k * 6, w, 6)
    for (let i = 0; i < 4; i++) { r('#6a5a40', x - 3, y - 5 - i * 4, w + 6, 3); r('#7a6a4a', x - 3, y - 5 - i * 4, w + 6, 1) } // sacos de areia
    for (let i = 0; i < w; i += 3) r('#9aa3a3', x + i, y - h - 7 + (i % 2), 1, 2)
  },
  Armadilhas({ r, lin }, x, y, w) {
    r('#5a4230', x, y - 3, w, 3)
    for (let i = x + 1; i < x + w - 1; i += 4) { lin('#aeb8b6', i, y - 3, i + 2, y - 11); lin('#aeb8b6', i + 4, y - 3, i + 2, y - 11) }
    for (let i = x - 2; i < x + w + 2; i += 2) r('#8a8f86', i, y - 7 + ((i >> 1) % 2), 1, 1) // arame farpado
  },
}

// Terreno livre: contorno tracejado no chão, onde dá para construir.
function lote(r, x, y, w, h) {
  const cor = '#8a9a78'
  for (let i = 0; i < w; i += 4) { r(cor, x + i, y - 1, 2, 1); r(cor, x + i, y - Math.min(h, 10), 2, 1) }
  for (let j = 0; j < Math.min(h, 10); j += 3) { r(cor, x, y - j - 1, 1, 2); r(cor, x + w - 1, y - j - 1, 1, 2) }
  r(cor, x + w / 2 - 1, y - 7, 3, 1); r(cor, x + w / 2, y - 8, 1, 3)
}

// Desenha o que existe e devolve as áreas de toque: { nome, x, y, w, h, nv }.
export function desenharPatio(p, a, t, foco) {
  const areas = []
  const ordem = Object.keys(LUGARES).sort((m, n) => LUGARES[m][1] - LUGARES[n][1]) // fundo primeiro
  for (const nome of ordem) {
    if (!A.CONSTRUCOES.has(nome)) continue
    const [cx, y, w, h] = LUGARES[nome]
    const x = Math.round(cx - w / 2)
    const nv = A.nivel(a, nome)
    const livre = !nv && A.nivelFuturo(a, A.CENTRAL) >= A.CONSTRUCOES.get(nome).abre
    if (!nv && !livre) continue
    if (nv) {
      p.r('#0a0d0c66', x - 2, y - 1, w + 4, 3) // sombra
      DESENHO[nome](p, x, y, w, nv, t)
    } else lote(p.r, x, y, w, h)
    if (nome === foco) { for (let i = -2; i < w + 2; i += 2) { p.r('#ffe2a0', x + i, y + 2, 1, 1) } }
    areas.push({ nome, x: x - 2, y: y - h - 4, w: w + 4, h: h + 6, nv })
  }
  return areas
}
