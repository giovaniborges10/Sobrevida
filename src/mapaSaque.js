// Mapa da aba Saquear: a cidade vista de cima, seu abrigo no centro, acampamentos de NPC e abrigos de jogadores em volta.
import { tela, pincel, tom } from './pixel.js'
import * as S from './saque.js'

export const MAPA = { largura: 240, altura: 150 }
const { largura: W, altura: H } = MAPA
export const pontoNoMapa = (x, y) => [Math.round((x / 100) * (W - 24)) + 12, Math.round((y / 100) * (H - 24)) + 12]

// Posição fixa de cada jogador no mapa, tirada do apelido.
export function lugarDoJogador(apelido, i) {
  let h = 2166136261
  for (const ch of apelido.toLowerCase()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return S.lugar(S.sorteio(h), i + 0.5, 8)
}

let fundo = null
function cidade() {
  if (fundo) return fundo
  const [cv, c] = tela(W, H)
  const { r, b, lin } = pincel(c)
  let s = 31
  const a = () => (s = (s * 16807) % 2147483647) / 2147483647
  r('#26302a', 0, 0, W, H)
  for (let i = 0; i < 500; i++) r(a() < 0.5 ? '#2c3830' : '#222a25', Math.floor(a() * W), Math.floor(a() * H), 2, 1)
  // rio
  for (let x = 0; x < W; x++) { const y = Math.round(118 + Math.sin(x / 22) * 6 - x * 0.12); r('#2e4a5a', x, y, 1, 9); r('#3e6274', x, y + 2, 1, 2) }
  // quarteirões com telhados
  for (let by = 6; by < H - 20; by += 30) for (let bx = 4; bx < W; bx += 38) {
    for (let k = 0; k < 4; k++) {
      if (a() < 0.25) continue
      const x = bx + (k % 2) * 15 + 2, y = by + Math.floor(k / 2) * 11 + 2
      const cor = ['#5a5146', '#4e5658', '#62564a', '#4a4e44', '#6a3a2a'][Math.floor(a() * 5)]
      b(cor, x, y, 12, 8)
      if (a() < 0.2) r('#1a1c1a', x + 3, y + 2, 4, 3) // telhado furado
    }
  }
  // ruas
  for (let x = 1; x < W; x += 38) { r('#3a3d38', x, 0, 3, H); for (let y = 0; y < H; y += 6) r('#55594e', x + 1, y, 1, 3) }
  for (let y = 3; y < H; y += 30) { r('#3a3d38', 0, y, W, 3); for (let x = 0; x < W; x += 6) r('#55594e', x, y + 1, 3, 1) }
  lin('#4a4334', 0, 20, W, 132, 2) // avenida em diagonal
  // carros abandonados
  for (let i = 0; i < 9; i++) { const x = Math.floor(a() * W), y = 3 + 30 * Math.floor(a() * 5); r(tom('#6a3a2a', Math.floor(a() * 40) - 20), x, y, 4, 2) }
  return (fundo = cv)
}

const MARCAS = {
  eu({ r, b }, x, y) { b('#7a6c48', x - 5, y - 2, 10, 7); for (let i = 0; i < 4; i++) r('#9cc46a', x - 6 + i, y - 3 - i, 12 - 2 * i, 1); r('#3d3522', x - 1, y + 1, 2, 4) },
  npc({ r }, x, y, t) { for (let i = 0; i < 6; i++) r('#8a5a32', x - 6 + i, y + 3 - i, 12 - 2 * i, 1); r('#2a1a10', x - 1, y, 2, 3); const f = Math.sin(t * 8) > 0; r(f ? '#f0a03c' : '#ffe9a8', x + 6, y + 1, 2, 2); r('#c4541f', x + 6, y + 3, 2, 1) },
  jogador({ r, b }, x, y) { b('#437a9c', x - 5, y - 1, 10, 6); r('#2e5a76', x - 5, y - 1, 10, 1); r('#d9cfae', x + 3, y - 8, 1, 8); r('#7ab0d0', x + 4, y - 8, 4, 3) },
}

// alvos: [{ tipo: 'npc' | 'jogador', x, y, n, sel }]. Desenha no canvas da aba, com o fundo pronto.
export function desenharMapa(canvas, alvos, t = 0) {
  const c = canvas.getContext('2d')
  c.imageSmoothingEnabled = false
  c.drawImage(cidade(), 0, 0)
  const p = pincel(c)
  const [ex, ey] = pontoNoMapa(50, 50)
  MARCAS.eu(p, ex, ey)
  for (const al of alvos) {
    const [x, y] = pontoNoMapa(al.x, al.y)
    if (al.sel) { for (let i = -9; i <= 9; i += 2) { p.r('#ffe2a0', x + i, y - 11); p.r('#ffe2a0', x + i, y + 8) } for (let j = -11; j <= 8; j += 2) { p.r('#ffe2a0', x - 9, y + j); p.r('#ffe2a0', x + 9, y + j) } }
    MARCAS[al.tipo](p, x, y, t)
  }
}

// Alvo mais perto do toque, em coordenadas do canvas ampliado.
export function alvoNoPonto(canvas, ev, alvos) {
  const q = canvas.getBoundingClientRect()
  const x = ((ev.clientX - q.left) / q.width) * W, y = ((ev.clientY - q.top) / q.height) * H
  let melhor = null, dist = 14 * 14
  for (const al of alvos) {
    const [ax, ay] = pontoNoMapa(al.x, al.y)
    const d = (ax - x) ** 2 + (ay - y) ** 2
    if (d < dist) { dist = d; melhor = al }
  }
  return melhor
}
