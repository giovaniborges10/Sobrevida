// Mapa da aba Saquear: a cidade em ruínas vista de cima ao entardecer, seu abrigo no centro, acampamentos de NPC e abrigos de jogadores em volta.
// O fundo é gerado uma vez (com semente fixa) e guardado; a cada quadro só se desenham as marcas e os detalhes animados.
import { tela, pincel, tom } from './pixel.js'
import * as S from './saque.js'

export const MAPA = { largura: 320, altura: 200 }
const { largura: W, altura: H } = MAPA
const BORDA = 16
export const pontoNoMapa = (x, y) => [Math.round((x / 100) * (W - 2 * BORDA)) + BORDA, Math.round((y / 100) * (H - 2 * BORDA)) + BORDA]

// Posição fixa de cada jogador no mapa, tirada do apelido.
const hashTexto = (txt) => {
  let h = 2166136261
  for (const ch of String(txt).toLowerCase()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return h >>> 0
}
export function lugarDoJogador(apelido, i) {
  return S.lugar(S.sorteio(hashTexto(apelido)), i + 0.5, 8)
}

// ---------- Paleta ----------
const OUT = '#211B1C'
const SOMBRA = 'rgba(12,6,22,0.5)'
const ASFALTO = '#38363c'
const CALCADA = '#5b564d'
const TERRA = '#4a4232'
const GRAMA = ['#3c4a2a', '#45552f', '#334024', '#4f5e34']
const AGUA = { funda: '#1f3646', meio: '#294658', rasa: '#36606e', luz: '#5e8e96' }
const TELHADOS = ['#6e6c66', '#7a4b3b', '#4c4a4c', '#70604a', '#55625c', '#7c705a', '#5e5450', '#6a5a66']
const CARROS = ['#6a3a2a', '#4f5f62', '#7a6a42', '#5a4a5e', '#3e4a3a', '#8a7a64']

// Estradas: posição e largura. As avenidas têm faixa dupla amarela.
const VIAS_V = [{ p: 34, w: 8 }, { p: 112, w: 8 }, { p: 204, w: 12, av: true }, { p: 282, w: 8 }]
const VIAS_H = [{ p: 24, w: 8 }, { p: 136, w: 12, av: true }]
const RIO = (x) => Math.round(178 + Math.sin(x / 37) * 5 + Math.sin(x / 13) * 1.5)
const RIO_MEIO = 7
const PONTE_QUEBRADA = 1 // índice em VIAS_V
// Área livre no centro, onde fica o seu abrigo.
const [CX, CY] = pontoNoMapa(50, 50)
const CENTRO = { x: CX - 24, y: CY - 17, w: 49, h: 35 }

function elipse(r, cor, cx, cy, rx, ry) {
  for (let dy = -ry; dy <= ry; dy++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry || 1))))
    r(cor, cx - w, cy + dy, 2 * w + 1, 1)
  }
}
const dentro = (x, y, q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h
const cruza = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const naVia = (x, y) => VIAS_V.some((v) => x >= v.p && x < v.p + v.w) || VIAS_H.some((v) => y >= v.p && y < v.p + v.w)

// ---------- Peças do cenário ----------

function arvore(r, x, y, R, rnd, morta = false) {
  elipse(r, SOMBRA, x + 2, y + 2, R, R)
  elipse(r, OUT, x, y, R + 1, R + 1)
  const [e, m, c] = morta ? ['#3e3326', '#5a4a34', '#6e5c40'] : ['#2b3d22', '#43602e', '#5f803c']
  elipse(r, e, x, y, R, R)
  elipse(r, m, x - 1, y - 1, Math.max(1, R - 1), Math.max(1, R - 1))
  if (R > 2) elipse(r, c, x - 1, y - 2, R - 3, R - 3)
  for (let i = 0; i < R; i++) r(rnd() < 0.5 ? c : e, x + Math.round((rnd() - 0.5) * R * 1.4), y + Math.round((rnd() - 0.5) * R * 1.4))
  if (morta) { r(OUT, x, y, 1, 1); r('#2a2018', x - 1, y + 1) }
}

function arbusto(r, x, y, rnd) {
  r(OUT, x - 1, y - 1, 4, 3); r(OUT, x, y - 2, 2, 5)
  r('#36502a', x - 1, y, 4, 1); r('#36502a', x, y - 1, 2, 3); r('#55743a', x, y - 1, 1, 1)
  if (rnd() < 0.5) r('#7a5a7a', x + 1, y, 1, 1) // florzinha
}

function entulho(r, x, y, w, h, rnd, n = 0) {
  const cores = ['#6e6a62', '#55524c', '#7a6a58', '#4a4440', '#8a8478']
  for (let i = 0; i < (n || (w * h) / 3); i++) {
    const px = x + Math.floor(rnd() * w), py = y + Math.floor(rnd() * h)
    const t = rnd() < 0.3 ? 2 : 1
    r(OUT, px + 1, py + 1, t, t); r(cores[Math.floor(rnd() * cores.length)], px, py, t, t)
  }
}

function carro(r, x, y, horizontal, rnd, queimado) {
  const cor = queimado ? (rnd() < 0.5 ? '#3a302a' : '#4a3328') : CARROS[Math.floor(rnd() * CARROS.length)]
  const [w, h] = horizontal ? [7, 4] : [4, 7]
  r(SOMBRA, x + 1, y + 1, w, h)
  r(OUT, x - 1, y - 1, w + 2, h + 2)
  r(cor, x, y, w, h)
  r(tom(cor, 22), x, y, w, 1); r(tom(cor, 12), x, y, 1, h)
  r(tom(cor, -28), x, y + h - 1, w, 1)
  const vidro = queimado ? '#15121a' : '#2c3a48'
  if (horizontal) { r(vidro, x + 1, y + 1, 1, 2); r(vidro, x + 5, y + 1, 1, 2); r(tom(cor, 8), x + 2, y + 1, 3, 2) }
  else { r(vidro, x + 1, y + 1, 2, 1); r(vidro, x + 1, y + 5, 2, 1); r(tom(cor, 8), x + 1, y + 2, 2, 3) }
  if (queimado) for (let i = 0; i < 3; i++) r(rnd() < 0.5 ? '#7a4a2a' : '#1a1416', x + Math.floor(rnd() * w), y + Math.floor(rnd() * h))
}

// Prédio em vista 3/4: telhado em cima e a fachada da frente aparecendo embaixo.
function predio(r, q, rnd, luzes, fogos) {
  const { x, y, w, h } = q
  const andares = Math.max(1, Math.min(3, Math.floor(h / 9) + (rnd() < 0.3 ? 1 : 0)))
  const parede = Math.min(h - 4, 2 + andares * 2)
  const th = h - parede
  const cor = TELHADOS[Math.floor(rnd() * TELHADOS.length)]
  const casa = w <= 14 && h <= 14 && rnd() < 0.55 // telhado de duas águas
  r(OUT, x - 1, y - 1, w + 2, h + 2)
  // telhado
  r(cor, x, y, w, th)
  if (casa) {
    const meio = Math.floor(th / 2)
    r(tom(cor, 16), x, y, w, meio); r(tom(cor, -16), x, y + meio, w, th - meio)
    r(tom(cor, 30), x, y + meio - 1, w, 1)
    for (let i = x + 1; i < x + w; i += 2) { r(tom(cor, 4), i, y + 1, 1, meio - 2); r(tom(cor, -26), i, y + meio + 1, 1, th - meio - 1) }
  } else {
    r(tom(cor, 20), x, y, w, 1); r(tom(cor, 12), x, y, 1, th)
    r(tom(cor, -22), x + w - 1, y, 1, th); r(tom(cor, -22), x, y + th - 1, w, 1)
    if (w >= 8 && th >= 6) {
      r(tom(cor, -8), x + 2, y + 2, w - 4, th - 4)
      r(tom(cor, -24), x + 2, y + 2, w - 4, 1); r(tom(cor, -18), x + 2, y + 2, 1, th - 4)
    }
    // detalhes do telhado
    const n = Math.floor((w * th) / 50) + 1
    for (let i = 0; i < n; i++) {
      const k = rnd(), dx = x + 2 + Math.floor(rnd() * Math.max(1, w - 6)), dy = y + 2 + Math.floor(rnd() * Math.max(1, th - 6))
      if (k < 0.28) { r(OUT, dx, dy, 3, 3); r('#8a8a84', dx, dy, 2, 2); r('#b0b0a8', dx, dy, 1, 1) } // respiro
      else if (k < 0.42 && w >= 10 && th >= 8) { elipse(r, OUT, dx + 2, dy + 2, 3, 3); elipse(r, '#6a767c', dx + 2, dy + 2, 2, 2); r('#9aa8ac', dx + 1, dy + 1, 2, 1); r('#46525a', dx + 2, dy + 3, 2, 1) } // caixa d'água
      else if (k < 0.56 && w >= 12 && th >= 8) { // placas solares
        const pw = Math.min(8, w - 4), ph = 4
        r(OUT, dx - 1, dy - 1, pw + 2, ph + 2); r('#2c3858', dx, dy, pw, ph)
        for (let j = 0; j < pw; j += 2) r('#4c6496', dx + j, dy, 1, ph)
        r('#6a86b8', dx, dy, pw, 1)
      } else if (k < 0.72) { // buraco no telhado
        r(tom(cor, -30), dx - 1, dy - 1, 5, 4); r('#120f14', dx, dy, 3, 2); r('#120f14', dx + 1, dy + 2, 2, 1); r('#5a4a3a', dx + 1, dy, 1, 1)
      } else if (k < 0.84) { r(OUT, dx, dy, 4, 3); r('#9a9890', dx, dy, 3, 2); r('#6a6862', dx + 1, dy + 1, 1, 1) } // ar-condicionado
      else if (k < 0.92 && w >= 10) { r('#3e5a2c', dx, dy, 4, 3); r('#5c7c3c', dx, dy, 2, 1); r('#7a9a46', dx + 2, dy + 1, 1, 1) } // horta no telhado
      else { r('#8a8478', dx, dy - 4, 1, 5); r('#b0a890', dx, dy - 4, 1, 1) } // antena
    }
  }
  // fachada
  const fc = tom(cor, -34)
  r(fc, x, y + th, w, parede)
  r(tom(fc, -18), x, y + h - 1, w, 1)
  r(tom(fc, 10), x, y + th, w, 1)
  for (let a = 0; a < andares; a++) {
    const wy = y + th + 1 + a * 2
    if (wy >= y + h - 1) break
    for (let wx = x + 1; wx < x + w - 1; wx += 2) {
      const acesa = rnd() < 0.07
      r(acesa ? '#f2c260' : rnd() < 0.15 ? tom(fc, -10) : '#17141c', wx, wy, 1, 1)
      if (acesa) luzes.push([wx, wy])
    }
  }
  if (w >= 6) { const px = x + 1 + Math.floor(rnd() * (w - 3)); r('#120f14', px, y + h - 2, 2, 1) } // porta
  // estrago no canto
  if (rnd() < 0.25) {
    const cx = rnd() < 0.5 ? x : x + w - 4
    r('#120f14', cx, y, 4, 3); entulho(r, cx, y, 5, 4, rnd, 4)
    if (rnd() < 0.5) fogos.push([cx + 2, y + 2, 0.6])
  }
}

function ruina(r, q, rnd, fogos) {
  const { x, y, w, h } = q
  r('#3a342c', x, y, w, h)
  // restos das paredes
  r(OUT, x - 1, y - 1, w + 2, 3); r('#6a625a', x, y, w, 1); r('#4e4842', x, y + 1, w, 1)
  r(OUT, x - 1, y, 3, Math.ceil(h * 0.7)); r('#6a625a', x, y, 1, Math.ceil(h * 0.7) - 1)
  for (let i = 0; i < 3; i++) r('#3a342c', x + Math.floor(rnd() * (w - 3)), y - 1, 3, 3) // vãos
  // vigas queimadas e entulho
  for (let i = 0; i < 3; i++) { const yy = y + 3 + Math.floor(rnd() * (h - 5)); r('#1e1814', x + 2, yy, w - 4, 1); r('#2e241c', x + 2, yy + 1, Math.floor((w - 4) / 2), 1) }
  entulho(r, x + 1, y + 2, w - 2, h - 3, rnd)
  if (rnd() < 0.6) fogos.push([x + Math.floor(w / 2), y + Math.floor(h / 2), 1])
}

function gramado(r, q, rnd, comArvores = true) {
  const { x, y, w, h } = q
  r(GRAMA[0], x, y, w, h)
  for (let i = 0; i < (w * h) / 4; i++) r(GRAMA[Math.floor(rnd() * GRAMA.length)], x + Math.floor(rnd() * w), y + Math.floor(rnd() * h), 1 + Math.floor(rnd() * 2), 1)
  for (let i = 0; i < (w * h) / 40; i++) r('#64703a', x + Math.floor(rnd() * w), y + Math.floor(rnd() * h)) // capim alto
  if (!comArvores) return
  const n = Math.floor((w * h) / 90) + 1
  for (let i = 0; i < n; i++) {
    const R = 2 + Math.floor(rnd() * 3)
    if (w > 2 * R + 2 && h > 2 * R + 2) arvore(r, x + R + 1 + Math.floor(rnd() * (w - 2 * R - 2)), y + R + 1 + Math.floor(rnd() * (h - 2 * R - 2)), R, rnd, rnd() < 0.2)
  }
  for (let i = 0; i < n; i++) arbusto(r, x + 1 + Math.floor(rnd() * (w - 3)), y + 2 + Math.floor(rnd() * (h - 3)), rnd)
}

function estacionamento(r, q, rnd) {
  const { x, y, w, h } = q
  r('#403e42', x, y, w, h)
  r(OUT, x - 1, y - 1, w + 2, 1); r(OUT, x - 1, y + h, w + 2, 1)
  for (let i = 0; i < (w * h) / 6; i++) r(rnd() < 0.5 ? '#46444a' : '#3a383c', x + Math.floor(rnd() * w), y + Math.floor(rnd() * h))
  for (let vx = x + 1; vx < x + w - 1; vx += 6) { r('#7a786e', vx, y + 1, 1, 4); if (h > 14) r('#7a786e', vx, y + h - 5, 1, 4) }
  for (let vx = x + 2; vx < x + w - 5; vx += 6) {
    if (rnd() < 0.55) carro(r, vx + 1, y + 1, false, rnd, rnd() < 0.5)
    if (h > 14 && rnd() < 0.45) carro(r, vx + 1, y + h - 8, false, rnd, rnd() < 0.5)
  }
}

function terreno(r, q, rnd) {
  const { x, y, w, h } = q
  r(TERRA, x, y, w, h)
  for (let i = 0; i < (w * h) / 5; i++) r(rnd() < 0.5 ? '#544a38' : '#3e372a', x + Math.floor(rnd() * w), y + Math.floor(rnd() * h))
  // poça, pneus, sucata
  if (w > 8 && h > 6) { const px = x + 2 + Math.floor(rnd() * (w - 6)), py = y + 2 + Math.floor(rnd() * (h - 4)); r('#2c3e48', px, py, 4, 2); r('#4e6e78', px, py, 2, 1) }
  for (let i = 0; i < 2; i++) { const px = x + 1 + Math.floor(rnd() * (w - 3)), py = y + 1 + Math.floor(rnd() * (h - 3)); r(OUT, px, py, 3, 3); r('#2a2a2c', px, py, 2, 2); r('#4a4a4e', px, py, 1, 1) }
  entulho(r, x, y, w, h, rnd, 4)
  // cerca de arame
  for (let i = x; i < x + w; i += 2) r('#8a887e', i, y, 1, 1)
  for (let i = y; i < y + h; i += 2) { r('#8a887e', x, i, 1, 1); r('#8a887e', x + w - 1, i, 1, 1) }
}

function praca(r, q, rnd) {
  const { x, y, w, h } = q
  gramado(r, q, rnd, false)
  const mx = x + Math.floor(w / 2), my = y + Math.floor(h / 2)
  // caminhos de pedra em cruz
  r('#6e685c', mx - 1, y, 3, h); r('#6e685c', x, my - 1, w, 3)
  r('#857e70', mx - 1, y, 1, h); r('#857e70', x, my - 1, w, 1)
  // chafariz seco com um pouco de água
  elipse(r, OUT, mx, my, 7, 6); elipse(r, '#8a8476', mx, my, 6, 5); elipse(r, '#5a564e', mx, my, 4, 3); elipse(r, '#2c4656', mx, my + 1, 3, 2)
  r('#9a9486', mx - 6, my - 1, 1, 1); r('#a8a294', mx, my - 2, 1, 2); r('#5e8e96', mx - 1, my + 1, 1, 1)
  // árvores nos cantos e bancos
  for (const [ax, ay] of [[x + 7, y + 7], [x + w - 8, y + 7], [x + 7, y + h - 8], [x + w - 8, y + h - 8]]) arvore(r, ax, ay, 4, rnd, rnd() < 0.25)
  for (const [bx, by] of [[mx - 8, my - 4], [mx + 5, my + 4]]) { r(OUT, bx - 1, by - 1, 6, 3); r('#7a5a3a', bx, by, 4, 1) }
  arbusto(r, x + 2, my + 4, rnd); arbusto(r, x + w - 5, my - 4, rnd)
}

// Pátio aberto em volta do seu abrigo.
function patio(r, q, rnd) {
  const { x, y, w, h } = q
  r('#4e4636', x, y, w, h)
  for (let i = 0; i < (w * h) / 4; i++) r(rnd() < 0.5 ? '#574e3c' : '#433c2e', x + Math.floor(rnd() * w), y + Math.floor(rnd() * h))
  for (let i = 0; i < (w * h) / 30; i++) r(GRAMA[Math.floor(rnd() * 4)], x + Math.floor(rnd() * w), y + Math.floor(rnd() * h), 2, 1)
  // trilhas de terra saindo do abrigo
  for (let yy = y; yy < y + h; yy++) r('#5a503c', CX - 1 + Math.round(Math.sin(yy / 5)), yy, 3, 1)
}

function dividir(q, rnd, saida, nivel = 0) {
  const { x, y, w, h } = q
  if ((w < 24 && h < 22) || nivel > 4 || (nivel > 1 && rnd() < 0.15 && w < 40 && h < 34)) { saida.push(q); return }
  if (w >= h * 1.1 && w >= 20) {
    const c = Math.max(10, Math.min(w - 10, Math.round(w * (0.3 + rnd() * 0.4))))
    dividir({ x, y, w: c, h }, rnd, saida, nivel + 1); dividir({ x: x + c, y, w: w - c, h }, rnd, saida, nivel + 1)
  } else if (h >= 20) {
    const c = Math.max(10, Math.min(h - 10, Math.round(h * (0.3 + rnd() * 0.4))))
    dividir({ x, y, w, h: c }, rnd, saida, nivel + 1); dividir({ x, y: y + c, w, h: h - c }, rnd, saida, nivel + 1)
  } else saida.push(q)
}

// Intervalos livres entre as estradas (já descontando 2 de calçada de cada lado).
function faixas(vias, total) {
  const saida = []
  let ini = 0
  for (const v of vias) { saida.push([ini, v.p - 2]); ini = v.p + v.w + 2 }
  saida.push([ini, total])
  return saida.filter(([a, b]) => b - a > 4)
}

// ---------- Fundo da cidade (gerado uma vez) ----------

let fundo = null
const anim = { fogos: [], agua: [], luzes: [] }
function cidade() {
  if (fundo) return fundo
  const [cv, c] = tela(W, H)
  const { r } = pincel(c)
  const rnd = S.sorteio(0x5ab0e1)
  const luzes = [], fogos = []

  // chão
  r(TERRA, 0, 0, W, H)
  for (let i = 0; i < 2600; i++) r(rnd() < 0.5 ? GRAMA[Math.floor(rnd() * 4)] : rnd() < 0.5 ? '#544a38' : '#3e372a', Math.floor(rnd() * W), Math.floor(rnd() * H), 1 + Math.floor(rnd() * 2), 1)

  // calçadas
  for (const v of VIAS_V) { r(CALCADA, v.p - 2, 0, v.w + 4, H); for (let y = 0; y < H; y += 4) { r('#4c4840', v.p - 2, y, 1, 1); r('#4c4840', v.p + v.w + 1, y + 2, 1, 1) } r('#6a645a', v.p - 1, 0, 1, H); r('#6a645a', v.p + v.w + 1, 0, 1, H) }
  for (const v of VIAS_H) { r(CALCADA, 0, v.p - 2, W, v.w + 4); for (let x = 0; x < W; x += 4) { r('#4c4840', x, v.p - 2, 1, 1); r('#4c4840', x + 2, v.p + v.w + 1, 1, 1) } r('#6a645a', 0, v.p - 1, W, 1); r('#2e2b28', 0, v.p + v.w + 1, W, 1) }
  // asfalto
  for (const v of VIAS_V) r(ASFALTO, v.p, 0, v.w, H)
  for (const v of VIAS_H) r(ASFALTO, 0, v.p, W, v.w)
  for (let i = 0; i < 2200; i++) {
    const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H)
    if (naVia(x, y)) r(rnd() < 0.5 ? '#3f3d44' : '#323036', x, y)
  }
  // faixas pintadas (gastas), fora dos cruzamentos
  const noCruzamentoV = (y) => VIAS_H.some((h) => y >= h.p - 6 && y < h.p + h.w + 6)
  const noCruzamentoH = (x) => VIAS_V.some((v) => x >= v.p - 6 && x < v.p + v.w + 6)
  for (const v of VIAS_V) for (let y = 0; y < H; y++) {
    if (noCruzamentoV(y) || rnd() < 0.12) continue
    if (v.av) { r('#a08a44', v.p + 5, y, 1, 1); r('#a08a44', v.p + 6, y, 1, 1) } else if (y % 6 < 3) r('#8a8670', v.p + 4, y, 1, 1)
  }
  for (const v of VIAS_H) for (let x = 0; x < W; x++) {
    if (noCruzamentoH(x) || rnd() < 0.12) continue
    if (v.av) { r('#a08a44', x, v.p + 5, 1, 1); r('#a08a44', x, v.p + 6, 1, 1) } else if (x % 6 < 3) r('#8a8670', x, v.p + 4, 1, 1)
  }
  // faixas de pedestre
  for (const v of VIAS_V) for (const h of VIAS_H) {
    for (let i = 0; i < v.w; i += 2) for (const yy of [h.p - 5, h.p + h.w + 2]) if (rnd() < 0.85) r('#8e8a7e', v.p + i, yy, 1, 3)
    for (let i = 0; i < h.w; i += 2) for (const xx of [v.p - 5, v.p + v.w + 2]) if (rnd() < 0.85) r('#8e8a7e', xx, h.p + i, 3, 1)
  }
  // rachaduras, buracos e bueiros
  for (let i = 0; i < 90; i++) {
    let x = Math.floor(rnd() * W), y = Math.floor(rnd() * H)
    if (!naVia(x, y)) continue
    if (rnd() < 0.35) { r('#1c1a20', x, y, 2 + Math.floor(rnd() * 2), 2); r('#4c4a52', x + 1, y + 2, 2, 1); r('#141218', x + 1, y, 1, 1) }
    else for (let k = 0; k < 6; k++) { r('#242228', x, y); x += Math.round(rnd() * 2 - 1); y += rnd() < 0.5 ? 1 : 0; if (!naVia(x, y)) break }
  }
  for (let i = 0; i < 10; i++) { const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H); if (naVia(x, y) && naVia(x + 2, y + 2)) { r('#26242a', x, y, 3, 3); r('#4a4850', x, y, 3, 1); r('#1a181c', x + 1, y + 1, 1, 1) } }

  // quarteirões e lotes
  const lotes = []
  const colunas = faixas(VIAS_V, W)
  const linhas = faixas(VIAS_H, H).map(([a, b]) => [a, Math.min(b, 168)]).filter(([a, b]) => b - a > 4)
  for (const [x0, x1] of colunas) for (const [y0, y1] of linhas) dividir({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, rnd, lotes)
  const PARQUE = { x: 40, y: 34, w: 66, h: 44 }
  const predios = []
  let bancos = 0
  for (const q of lotes) {
    const z = { x: q.x + 1, y: q.y + 1, w: q.w - 2, h: q.h - 2 }
    if (z.w < 4 || z.h < 4) continue
    if (cruza(z, CENTRO)) { patio(r, q, rnd); continue }
    if (cruza(z, PARQUE)) { gramado(r, q, rnd, false); continue }
    const k = rnd()
    // lotes perto do rio viram armazéns e terrenos
    const beira = q.y > 140
    if (k < (beira ? 0.45 : 0.6)) predios.push(z)
    else if (k < 0.7) ruina(r, z, rnd, fogos)
    else if (k < 0.82) gramado(r, q, rnd)
    else if (k < 0.9 && bancos++ < 3 && z.w >= 14 && z.h >= 10) estacionamento(r, z, rnd)
    else terreno(r, z, rnd)
  }
  praca(r, PARQUE, rnd)
  patio(r, CENTRO, rnd)
  // sombras primeiro, depois os prédios de trás para a frente
  for (const q of predios) r(SOMBRA, q.x + 2, q.y + 2, q.w + 1, q.h + 1)
  predios.sort((a, b) => a.y + a.h - (b.y + b.h))
  for (const q of predios) predio(r, q, rnd, luzes, fogos)

  // árvores nas calçadas
  for (const v of VIAS_V) for (let y = 6; y < 170; y += 14 + Math.floor(rnd() * 12)) if (!noCruzamentoV(y) && rnd() < 0.5) arvore(r, rnd() < 0.5 ? v.p - 2 : v.p + v.w + 1, y, 2, rnd, rnd() < 0.3)

  // carros abandonados e barricadas
  for (let i = 0; i < 22; i++) {
    const vert = rnd() < 0.55
    const v = vert ? VIAS_V[Math.floor(rnd() * VIAS_V.length)] : VIAS_H[Math.floor(rnd() * VIAS_H.length)]
    const ao = Math.floor(rnd() * ((vert ? 168 : W) - 10))
    const lado = 1 + Math.floor(rnd() * (v.w - 5))
    if (vert ? noCruzamentoV(ao) : noCruzamentoH(ao)) continue
    vert ? carro(r, v.p + lado, ao, false, rnd, rnd() < 0.45) : carro(r, ao, v.p + Math.min(lado, v.w - 4), true, rnd, rnd() < 0.45)
  }
  // ônibus tombado na avenida
  { const x = 238, y = VIAS_H[1].p + 2; r(SOMBRA, x + 2, y + 2, 18, 7); r(OUT, x - 1, y - 1, 20, 8); r('#8a7a3a', x, y, 18, 6); r('#a8964a', x, y, 18, 1); r('#5e5228', x, y + 5, 18, 1); for (let i = 1; i < 17; i += 3) r('#1a1820', x + i, y + 2, 2, 2); r('#3a1e14', x + 12, y + 1, 5, 3) }
  // barricada de concreto e sacos de areia
  for (const [bx, by] of [[VIAS_V[2].p, 60], [VIAS_V[0].p, 100]]) {
    const v = VIAS_V.find((q) => q.p === bx)
    for (let i = 0; i < v.w; i += 3) { r(OUT, bx + i, by - 1, 3, 4); r('#8a8a82', bx + i, by, 2, 2); r('#b0b0a6', bx + i, by, 2, 1) }
    for (let i = 1; i < v.w - 1; i += 2) { r(OUT, bx + i, by + 3, 3, 3); r('#8a7a54', bx + i, by + 4, 2, 1) }
  }

  // rio com margens, pontes e uma ponte caída
  for (let x = 0; x < W; x++) {
    const yc = RIO(x)
    r('#3a3424', x, yc - RIO_MEIO - 4, 1, 3); r('#55492e', x, yc - RIO_MEIO - 2, 1, 2)
    r(AGUA.meio, x, yc - RIO_MEIO, 1, RIO_MEIO * 2 + 1)
    r(AGUA.rasa, x, yc - RIO_MEIO, 1, 2); r(AGUA.funda, x, yc - 2, 1, 5)
    r('#55492e', x, yc + RIO_MEIO + 1, 1, 2); r('#3a3424', x, yc + RIO_MEIO + 3, 1, 1)
    if (x % 3 === 0) r('#2e2a1e', x, yc - RIO_MEIO - 1, 1, 1)
    if (rnd() < 0.2) r('#55703a', x, yc - RIO_MEIO - 2, 1, 1) // juncos
    if (rnd() < 0.2) r('#55703a', x, yc + RIO_MEIO + 1, 1, 1)
  }
  // margem de baixo: capim e árvores
  for (let x = 0; x < W; x++) { const y0 = RIO(x) + RIO_MEIO + 4; for (let y = y0; y < H; y++) r(rnd() < 0.7 ? GRAMA[Math.floor(rnd() * 4)] : '#3e372a', x, y) }
  for (let x = 6; x < W; x += 10 + Math.floor(rnd() * 12)) if (!VIAS_V.some((v) => x > v.p - 6 && x < v.p + v.w + 6)) arvore(r, x, RIO(x) + RIO_MEIO + 9, 2 + Math.floor(rnd() * 2), rnd, rnd() < 0.3)
  for (let i = 0; i < 40; i++) { const x = Math.floor(rnd() * W), y = RIO(x) + Math.floor((rnd() - 0.5) * RIO_MEIO * 1.6); anim.agua.push([x, y, rnd() * 6.28]) }
  // pontes
  VIAS_V.forEach((v, i) => {
    let topo = H, fim = 0
    for (let x = v.p - 2; x < v.p + v.w + 2; x++) { topo = Math.min(topo, RIO(x) - RIO_MEIO - 3); fim = Math.max(fim, RIO(x) + RIO_MEIO + 3) }
    r('rgba(8,14,22,0.55)', v.p + v.w + 2, topo + 2, 3, fim - topo)
    r(OUT, v.p - 3, topo, v.w + 6, fim - topo)
    r(ASFALTO, v.p - 1, topo, v.w + 2, fim - topo)
    r('#8a8a82', v.p - 2, topo, 1, fim - topo); r('#8a8a82', v.p + v.w + 1, topo, 1, fim - topo)
    for (let y = topo; y < fim; y += 3) { r('#5a5a56', v.p - 2, y, 1, 1); r('#5a5a56', v.p + v.w + 1, y, 1, 1) }
    if (i === PONTE_QUEBRADA) {
      const meio = Math.floor((topo + fim) / 2)
      for (let x = v.p - 3; x < v.p + v.w + 3; x++) {
        const a = meio - 3 + Math.round(rnd() * 2), b = meio + 2 + Math.round(rnd() * 2)
        r(OUT, x, a - 1, 1, b - a + 2); r(AGUA.meio, x, a, 1, b - a); r(AGUA.funda, x, meio, 1, 1)
      }
      for (let k = 0; k < 6; k++) { const x = v.p - 2 + Math.floor(rnd() * (v.w + 4)), y = meio - 2 + Math.floor(rnd() * 4); r(OUT, x, y, 3, 2); r('#5a5a56', x, y, 2, 1) }
      for (let x = v.p; x < v.p + v.w; x += 2) { r('#c4a040', x, meio - 6, 1, 1); r('#1a1818', x + 1, meio - 6, 1, 1) } // fita de perigo
    } else for (let y = topo + 1; y < fim; y++) if (y % 6 < 3) r('#8a8670', v.p + Math.floor(v.w / 2), y, 1, 1)
  })

  // luz do entardecer: tom quente no alto, roxo embaixo, cantos escuros
  c.globalCompositeOperation = 'multiply'
  const g = c.createLinearGradient(0, 0, W * 0.6, H)
  g.addColorStop(0, '#f6d6b8'); g.addColorStop(0.5, '#cabace'); g.addColorStop(1, '#9888b8')
  c.fillStyle = g; c.fillRect(0, 0, W, H)
  c.globalCompositeOperation = 'source-over'
  const v = c.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.62)
  v.addColorStop(0, 'rgba(16,6,30,0)'); v.addColorStop(1, 'rgba(16,6,30,0.45)')
  c.fillStyle = v; c.fillRect(0, 0, W, H)
  // janelas acesas e incêndios brilham por cima da penumbra
  c.globalCompositeOperation = 'lighter'
  const brilho = (x, y, raio, cor) => { const q = c.createRadialGradient(x + 0.5, y + 0.5, 0, x + 0.5, y + 0.5, raio); q.addColorStop(0, cor); q.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = q; c.fillRect(x - raio, y - raio, raio * 2, raio * 2) }
  for (const [x, y] of luzes) brilho(x, y, 4, 'rgba(255,170,70,0.22)')
  const poucos = fogos.filter((f) => !dentro(f[0], f[1], CENTRO)).slice(0, 5)
  for (const [x, y, k] of poucos) brilho(x, y, 10 + 6 * k, 'rgba(255,110,40,0.35)')
  c.globalCompositeOperation = 'source-over'
  for (const [x, y] of luzes) r('#ffd27a', x, y)
  anim.luzes = luzes
  anim.fogos = poucos
  return (fundo = cv)
}

// ---------- Detalhes animados ----------

function chama(r, x, y, t, k = 1, fase = 0) {
  const f = Math.floor(t * 9 + fase * 7) % 3
  const alt = Math.round((2 + f) * k) + 1
  r('#c4541f', x - 1, y - 1, 3, 2)
  r('#f0a03c', x - 1 + (f === 1 ? 1 : 0), y - alt, 2, alt)
  r('#ffe9a8', x, y - Math.max(1, alt - 2), 1, Math.max(1, alt - 2))
  if (f === 2) r('#f0a03c', x + 1, y - alt - 1, 1, 1)
}
function fumaca(r, x, y, t, fase = 0, alto = 14) {
  for (let k = 0; k < 3; k++) {
    const p = (t * 0.45 + k / 3 + fase) % 1
    const px = x + Math.round(Math.sin(p * 5 + k + fase * 3) * 2 + p * 4), py = y - 3 - Math.round(p * alto)
    const a = (0.55 * (1 - p)).toFixed(2), s = 1 + Math.round(p * 2)
    r(`rgba(150,140,150,${a})`, px, py, s + 1, s)
  }
}
function anel(r, cor, x, y, rx, ry, t) {
  const n = Math.round((rx + ry) * 2.6)
  for (let i = 0; i < n; i++) {
    if ((i + Math.floor(t * 6)) % 5 > 2) continue
    const ang = (i / n) * 2 * Math.PI
    r(cor, x + Math.round(Math.cos(ang) * rx), y + Math.round(Math.sin(ang) * ry))
  }
}

// ---------- Marcas ----------

const CORES_BANDEIRA = ['#7ab0d0', '#e0cf7a', '#c08ad8', '#7ad0a0', '#e08a7a', '#e8e4d8', '#f0a060', '#8ae0e0']

function bandeira(r, x, y, cor, t) {
  r(OUT, x - 1, y - 1, 3, 13); r('#d9cfae', x, y, 1, 11); r('#fff3d0', x, y, 1, 1)
  for (let i = 0; i < 6; i++) {
    const o = Math.round(Math.sin(t * 6 - i * 0.9) * 0.8)
    r(OUT, x + 1 + i, y + o - 1, 1, 6)
    r(i % 2 ? tom(cor, -18) : cor, x + 1 + i, y + o, 1, 4)
    r(tom(cor, 30), x + 1 + i, y + o, 1, 1)
  }
}

const MARCAS = {
  // Seu abrigo: pátio murado com paliçada, torres de vigia, portão, casa de telhado verde, horta e bandeira.
  eu({ r }, x, y, t) {
    elipse(r, 'rgba(10,4,20,0.45)', x + 2, y + 3, 20, 14)
    anel(r, 'rgba(156,196,106,0.8)', x, y + 1, 21, 15, t)
    const L = x - 14, T = y - 10, R = x + 14, B = y + 10
    r(OUT, L - 1, T - 1, R - L + 3, B - T + 3)
    r('#56503a', L, T, R - L + 1, B - T + 1)
    for (let i = 0; i < 30; i++) r((i * 7) % 3 ? '#625a42' : '#4a4432', L + ((i * 13) % (R - L)), T + 3 + ((i * 7) % (B - T - 4)))
    // horta
    r(OUT, x + 5, y - 6, 9, 10); r('#4a3626', x + 6, y - 5, 7, 8)
    for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) r(j % 2 ? '#5e8a36' : '#9cc46a', x + 6 + i * 2 + (j % 2), y - 5 + j * 2, 1, 1)
    // casa
    r(OUT, x - 10, y - 7, 15, 13)
    r('#5f8a3a', x - 9, y - 6, 13, 7)
    r('#86b04e', x - 9, y - 6, 13, 3); r('#9cc46a', x - 9, y - 4, 13, 1); r('#46682c', x - 9, y - 3, 13, 4)
    for (let i = x - 8; i < x + 4; i += 2) r('#3a5824', i, y - 2, 1, 3)
    r('#8a7a5a', x - 9, y + 1, 13, 4); r('#a8987a', x - 9, y + 1, 13, 1); r('#5e523c', x - 9, y + 4, 13, 1)
    r('#2a2018', x - 4, y + 2, 3, 3)
    r('#ffd27a', x - 7, y + 2, 2, 1); r('#ffd27a', x + 1, y + 2, 2, 1)
    // fogueira e barril
    chama(r, x - 9, y + 8, t, 0.6)
    r(OUT, x + 7, y + 5, 4, 5); r('#4a6a8a', x + 8, y + 6, 2, 3); r('#7a9aba', x + 8, y + 6, 2, 1)
    // paliçada: mostra o topo das estacas e a face da frente
    const estacas = (x0, y0, w) => { r(OUT, x0 - 1, y0 - 1, w + 2, 5); r('#9a7a4a', x0, y0, w, 1); r('#6a4c2c', x0, y0 + 1, w, 2); for (let i = x0; i < x0 + w; i += 2) r('#4e3820', i, y0 + 1, 1, 2) }
    estacas(L - 2, T - 3, R - L + 5)
    for (const sx of [L - 2, R + 1]) { r(OUT, sx - 1, T - 2, 4, B - T + 4); r('#9a7a4a', sx, T - 1, 2, B - T + 2); for (let j = T; j < B + 1; j += 2) r('#6a4c2c', sx, j, 2, 1) }
    estacas(L - 2, B, x - 4 - (L - 2)); estacas(x + 4, B, R + 3 - (x + 4))
    // portão aberto
    r(OUT, x - 5, B - 1, 2, 6); r(OUT, x + 3, B - 1, 2, 6); r('#b8a070', x - 4, B - 1, 1, 4); r('#b8a070', x + 3, B - 1, 1, 4)
    r('#7a5a34', x - 6, B + 3, 3, 1); r('#7a5a34', x + 4, B + 3, 3, 1)
    // torres de vigia
    for (const tx of [L - 4, R]) {
      r(OUT, tx - 1, T - 8, 8, 9); r('#7a5a36', tx, T - 7, 6, 7); r('#a07a46', tx, T - 7, 6, 2); r('#5a4024', tx, T - 2, 6, 2); r('#2a2018', tx + 2, T - 4, 2, 1)
    }
    bandeira(r, R + 3, T - 20, '#9cc46a', t)
  },
  // Acampamento: duas barracas, caixotes, barricada de pneus, fogueira com fumaça e bandeira vermelha.
  npc({ r }, x, y, t, al) {
    const fase = ((al?.id ?? 0) * 0.37) % 1
    elipse(r, 'rgba(10,4,20,0.45)', x + 2, y + 3, 15, 10)
    anel(r, 'rgba(240,120,50,0.85)', x, y + 1, 16, 11, t + fase)
    elipse(r, OUT, x, y + 1, 13, 9); elipse(r, '#4e3e2c', x, y + 1, 12, 8); elipse(r, '#5e4a34', x - 2, y - 1, 8, 5)
    const barraca = (bx, by, w, h, cor) => {
      for (let i = 0; i < h; i++) { const m = Math.round((w / 2) * ((i + 1) / h)); r(OUT, bx - m - 1, by - h + i, 2 * m + 3, 1) }
      r(OUT, bx - Math.round(w / 2) - 1, by, w + 3, 1)
      for (let i = 0; i < h; i++) { const m = Math.round((w / 2) * ((i + 1) / h)); r(tom(cor, 18), bx - m, by - h + i, m, 1); r(tom(cor, -18), bx, by - h + i, m + 1, 1) }
      r(tom(cor, 34), bx, by - h, 1, 1)
      for (let i = 0; i < Math.ceil(h / 2); i++) r('#1a1214', bx - Math.floor(i / 2), by - i - 1, Math.floor(i / 2) * 2 + 1, 1)
    }
    barraca(x - 6, y - 1, 11, 8, '#9a5a30')
    barraca(x + 6, y - 3, 9, 6, '#6e6a3a')
    // caixotes e pneus
    r(OUT, x + 6, y + 2, 6, 5); r('#8a6a3a', x + 7, y + 3, 4, 3); r('#a8844a', x + 7, y + 3, 4, 1); r('#5a4224', x + 9, y + 3, 1, 3)
    for (const [px, py] of [[x - 12, y + 3], [x - 10, y + 6], [x + 11, y - 1]]) { r(OUT, px - 1, py - 1, 4, 4); r('#2a2a2c', px, py, 2, 2); r('#4a4a4e', px, py, 1, 1) }
    // fogueira
    const fx = x - 1, fy = y + 6
    elipse(r, `rgba(255,140,50,${(0.22 + Math.sin(t * 7 + fase * 9) * 0.06).toFixed(2)})`, fx, fy, 6, 4)
    for (const [dx, dy] of [[-2, 0], [2, 0], [-1, 1], [1, 1], [0, 1]]) r('#7a7470', fx + dx, fy + dy)
    r('#4a2e1a', fx - 2, fy, 5, 1)
    chama(r, fx, fy, t, 1, fase)
    fumaca(r, fx, fy - 4, t, fase)
    // bandeira vermelha
    r(OUT, x - 12, y - 13, 3, 12); r('#c8b890', x - 11, y - 12, 1, 10)
    for (let i = 0; i < 5; i++) { const o = Math.round(Math.sin(t * 6 - i) * 0.8); r(OUT, x - 10 + i, y - 13 + o, 1, 5); r(i % 2 ? '#a8401a' : '#c4541f', x - 10 + i, y - 12 + o, 1, 3) }
  },
  // Abrigo de outro jogador: muro de concreto com arame, casa de telhado azul e bandeira com a cor dele.
  jogador({ r }, x, y, t, al) {
    const cor = CORES_BANDEIRA[hashTexto(al?.nome ?? al?.apelido ?? '') % CORES_BANDEIRA.length]
    elipse(r, 'rgba(10,4,20,0.45)', x + 2, y + 3, 15, 11)
    anel(r, 'rgba(110,170,220,0.85)', x, y + 1, 16, 12, t)
    const L = x - 11, T = y - 7, R = x + 11, B = y + 9
    r(OUT, L - 1, T - 1, R - L + 3, B - T + 3)
    r('#4a4a48', L, T, R - L + 1, B - T + 1)
    for (let i = 0; i < 16; i++) r(i % 2 ? '#545450' : '#40403e', L + ((i * 11) % (R - L)), T + ((i * 5) % (B - T)))
    // muro
    r(OUT, L - 2, T - 2, R - L + 5, 4); r('#8e8e88', L - 1, T - 1, R - L + 3, 1); r('#62625e', L - 1, T, R - L + 3, 1)
    for (const sx of [L - 1, R]) { r(OUT, sx - 1, T - 1, 4, B - T + 3); r('#8e8e88', sx, T - 1, 2, B - T + 2); r('#62625e', sx + 1, T, 1, B - T + 1) }
    for (const [a, b] of [[L - 2, x - 3], [x + 3, R + 3]]) { r(OUT, a, B, b - a, 4); r('#8e8e88', a + 1, B + 1, b - a - 2, 1); r('#62625e', a + 1, B + 2, b - a - 2, 1) }
    for (let i = L; i < R; i += 2) r('#c8c8c0', i, T - 2, 1, 1) // arame farpado
    // sacos de areia no portão
    for (let i = 0; i < 3; i++) { r(OUT, x - 3 + i * 2, B + 4, 3, 3); r('#8a7a54', x - 3 + i * 2, B + 5, 2, 1) }
    // casa de telhado azul em duas águas, com chaminé
    r(OUT, x - 10, T, 15, 15)
    r('#5a96ba', x - 9, T + 1, 13, 4); r('#7ab2d2', x - 9, T + 1, 13, 1); r('#9ccae4', x - 9, T + 5, 13, 1)
    r('#3a6e90', x - 9, T + 6, 13, 4)
    for (let i = x - 9; i < x + 4; i++) { if ((i + T) % 3 === 0) r('#4a84a8', i, T + 3, 1, 1); if ((i + T) % 3 === 1) r('#2c5a78', i, T + 8, 1, 1) }
    r('#2c5a78', x - 9, T + 9, 13, 1)
    r(OUT, x + 1, T - 1, 3, 4); r('#8a5a44', x + 2, T, 1, 2)
    r('#9a9a90', x - 9, T + 10, 13, 4); r('#b8b8ac', x - 9, T + 10, 13, 1); r('#5a5a54', x - 9, T + 13, 13, 1)
    r('#6a4a2a', x - 8, T + 11, 3, 1); r('#6a4a2a', x - 8, T + 12, 3, 1) // janela com tábuas
    r('#ffd27a', x + 1, T + 11, 2, 1)
    r('#1a1418', x - 3, T + 11, 2, 3)
    // torre de vigia no canto
    r(OUT, x + 6, T - 1, 7, 8); r('#6a6a64', x + 7, T, 5, 6); r('#4f8cb0', x + 7, T, 5, 2); r('#9ccae4', x + 7, T, 5, 1); r('#1a1418', x + 8, T + 3, 3, 1)
    // gerador na lateral
    r(OUT, x + 5, B - 3, 5, 4); r('#8a6a2a', x + 6, B - 2, 3, 2); r('#b89a3c', x + 6, B - 2, 3, 1)
    bandeira(r, R + 2, T - 13, cor, t)
  },
}
const CAIXA = { npc: [14, 16, 12], jogador: [15, 18, 15] } // meia-largura, acima, abaixo

function selecao(r, x, y, tipo, t) {
  const [mw, cima, baixo] = CAIXA[tipo] ?? [14, 14, 12]
  const d = Math.round((Math.sin(t * 5) + 1) * 1)
  const L = x - mw - d, R = x + mw + d, T = y - cima - d, B = y + baixo + d
  for (const [cx, cy, sx, sy] of [[L, T, 1, 1], [R, T, -1, 1], [L, B, 1, -1], [R, B, -1, -1]]) {
    const x0 = sx > 0 ? cx : cx - 4, y0 = sy > 0 ? cy : cy - 4
    r(OUT, x0 - 1, cy - 1, 7, 3); r(OUT, cx - 1, y0 - 1, 3, 7)
    r('#ffd36a', x0, cy, 5, 1); r('#ffd36a', cx, y0, 1, 5)
    r('#fff0b8', cx, cy, 1, 1)
  }
  // setinha quicando em cima
  const ay = T - 6 - Math.round(Math.abs(Math.sin(t * 4)) * 2)
  r(OUT, x - 4, ay - 1, 9, 2); r(OUT, x - 3, ay + 1, 7, 2); r(OUT, x - 2, ay + 3, 5, 1); r(OUT, x - 1, ay + 4, 3, 1)
  r('#ffd36a', x - 3, ay, 7, 1); r('#ffd36a', x - 2, ay + 1, 5, 1); r('#e0a840', x - 1, ay + 2, 3, 1); r('#e0a840', x, ay + 3, 1, 1)
}

// alvos: [{ tipo: 'npc' | 'jogador', x, y, n, sel }]. Desenha no canvas da aba, com o fundo pronto.
// Sem t, o mapa passa a se animar sozinho enquanto o canvas estiver na página.
function pintarMapa(canvas, alvos, t) {
  const c = canvas.getContext('2d')
  c.imageSmoothingEnabled = false
  c.drawImage(cidade(), 0, 0)
  const p = pincel(c)
  const { r } = p
  // água brilhando, janelas piscando e incêndios
  for (const [x, y, f] of anim.agua) { const s = Math.sin(t * 2 + f); if (s > 0.55) r(s > 0.85 ? '#8ab8bc' : '#5e8e96', x, y, s > 0.8 ? 2 : 1, 1) }
  for (let i = 0; i < anim.luzes.length; i += 5) { const [x, y] = anim.luzes[i]; if (Math.sin(t * 1.3 + i) > 0.92) r('#5a4030', x, y) }
  anim.fogos.forEach(([x, y, k], i) => { chama(p.r, x, y, t, k, i * 0.3); chama(p.r, x + 2, y + 1, t + 0.2, k * 0.7, i * 0.5); fumaca(p.r, x, y - 2, t, i * 0.27, 18) })
  const lista = [{ tipo: 'eu', x: 50, y: 50 }, ...alvos].map((al) => ({ al, pt: pontoNoMapa(al.x, al.y) }))
  lista.sort((a, b) => (a.al.sel ?? 0) - (b.al.sel ?? 0) || a.pt[1] - b.pt[1])
  for (const { al, pt: [x, y] } of lista) {
    MARCAS[al.tipo](p, x, y, t, al)
    if (al.sel) selecao(r, x, y, al.tipo, t)
  }
}

const vivos = new Map()
let laco = 0
function animar() {
  laco = 0
  const t = performance.now() / 1000
  for (const [cv, alvos] of vivos) { if (!cv.isConnected) vivos.delete(cv); else pintarMapa(cv, alvos, t) }
  if (vivos.size) laco = setTimeout(() => requestAnimationFrame(animar), 90)
}
export function desenharMapa(canvas, alvos, t) {
  if (t !== undefined || typeof requestAnimationFrame !== 'function') return pintarMapa(canvas, alvos, t ?? 0)
  for (const cv of vivos.keys()) if (!cv.isConnected) vivos.delete(cv)
  vivos.set(canvas, alvos)
  pintarMapa(canvas, alvos, performance.now() / 1000)
  if (!laco) laco = setTimeout(() => requestAnimationFrame(animar), 90)
}

// Alvo mais perto do toque, em coordenadas do canvas ampliado.
export function alvoNoPonto(canvas, ev, alvos) {
  const q = canvas.getBoundingClientRect()
  const x = ((ev.clientX - q.left) / q.width) * W, y = ((ev.clientY - q.top) / q.height) * H
  let melhor = null, dist = 18 * 18
  for (const al of alvos) {
    const [ax, ay] = pontoNoMapa(al.x, al.y)
    const d = (ax - x) ** 2 + (ay - y) ** 2
    if (d < dist) { dist = d; melhor = al }
  }
  return melhor
}
