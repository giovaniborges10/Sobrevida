// Mapa da aba Saquear: a cidade em ruínas vista de cima, seu abrigo no centro, acampamentos de NPC e abrigos de jogadores em volta.
// O fundo é a arte pintada (public/saque/mapa.webp). As posições continuam numa grade de 320 × 200;
// o canvas tem 3× esse tamanho para o mapa sair nítido, e as marcas animadas são desenhadas na grade, ampliadas 3×.
import { pincel, tom } from './pixel.js'
import * as S from './saque.js'

const W = 320, H = 200, K = 3
export const MAPA = { largura: W * K, altura: H * K }
const BORDA = 0 // a arte do estado ocupa o mapa todo; as posições já vêm de dentro dela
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

// ---------- Arte ----------
const carregar = (src) => (typeof Image === 'function' ? Object.assign(new Image(), { src }) : null)
// carregam na primeira vez que o mapa é desenhado
let ARTE = null
const arte = () => (ARTE ??= { mapa: carregar('/saque/mapa.webp'), abrigo: carregar('/saque/abrigo.png'), acampamento: carregar('/saque/acampamento.png') })
const pronta = (img) => img?.complete && img.naturalWidth > 0
const ICONE = 64 // os marcadores têm 64 × 64 px no canvas

const OUT = '#211B1C'
const CORES_BANDEIRA = ['#7ab0d0', '#e0cf7a', '#c08ad8', '#7ad0a0', '#e08a7a', '#e8e4d8', '#f0a060', '#8ae0e0']

// ---------- Detalhes animados (na grade de 320 × 200) ----------

function elipse(r, cor, cx, cy, rx, ry) {
  for (let dy = -ry; dy <= ry; dy++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry || 1))))
    r(cor, cx - w, cy + dy, 2 * w + 1, 1)
  }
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
function bandeira(r, x, y, cor, t) {
  r(OUT, x - 1, y - 1, 3, 13); r('#d9cfae', x, y, 1, 11); r('#fff3d0', x, y, 1, 1)
  for (let i = 0; i < 6; i++) {
    const o = Math.round(Math.sin(t * 6 - i * 0.9) * 0.8)
    r(OUT, x + 1 + i, y + o - 1, 1, 6)
    r(i % 2 ? tom(cor, -18) : cor, x + 1 + i, y + o, 1, 4)
    r(tom(cor, 30), x + 1 + i, y + o, 1, 1)
  }
}
function selecao(r, x, y, t) {
  const d = Math.round((Math.sin(t * 5) + 1) * 1)
  const L = x - 15 - d, R = x + 15 + d, T = y - 17 - d, B = y + 11 + d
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

// O grupo da expedição: três bonequinhos andando pela trilha, com a mochila de saque.
function expedicao(r, ro, t) {
  const [x0, y0] = pontoNoMapa(S.BASE.x, S.BASE.y), [x1, y1] = pontoNoMapa(ro.x, ro.y)
  const p = Math.min(1, Math.max(0, ro.p))
  const x = Math.round(x0 + (x1 - x0) * p), y = Math.round(y0 + (y1 - y0) * p)
  for (let i = 0; i < 3; i++) {
    const bx = x - 5 + i * 5, by = y - 2 - (Math.floor(t * 6 + i) % 2)
    r(OUT, bx - 2, by - 8, 5, 10)
    r('#f2c9a0', bx - 1, by - 7, 3, 2) // rosto
    r(i === 1 ? '#c4541f' : '#5aa8e0', bx - 1, by - 5, 3, 3) // roupa
    r('#2a1f1a', bx - 1, by - 2, 1, 2); r('#2a1f1a', bx + 1, by - 2, 1, 2) // pernas
    if (i === 1) { r(OUT, bx + 2, by - 6, 3, 4); r('#9a7040', bx + 2, by - 5, 2, 2) } // mochila
  }
}

// ---------- Marcas ----------
// Cada marca: sombra e anel na grade, o ícone por cima em tamanho real, e o detalhe animado.
const MARCAS = {
  eu: { icone: 'abrigo', anel: 'rgba(156,196,106,0.85)', depois: (r, x, y, t) => bandeira(r, x + 9, y - 22, '#9cc46a', t) },
  npc: { icone: 'acampamento', anel: 'rgba(240,120,50,0.85)', depois: (r, x, y, t, al) => fumaca(r, x - 2, y - 6, t, ((al?.id ?? 0) * 0.37) % 1) },
  jogador: { icone: 'abrigo', anel: 'rgba(110,170,220,0.85)', depois: (r, x, y, t, al) => bandeira(r, x + 9, y - 22, CORES_BANDEIRA[hashTexto(al?.nome ?? al?.apelido ?? '') % CORES_BANDEIRA.length], t) },
}

// alvos: [{ tipo: 'npc' | 'jogador', x, y, n, sel }]. Desenha no canvas da aba.
// Sem t, o mapa passa a se animar sozinho enquanto o canvas estiver na página.
function pintarMapa(canvas, alvos, t) {
  const c = canvas.getContext('2d')
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.imageSmoothingEnabled = true
  c.imageSmoothingQuality = 'high'
  if (pronta(arte().mapa)) c.drawImage(ARTE.mapa, 0, 0, canvas.width, canvas.height)
  else { c.fillStyle = '#1b2428'; c.fillRect(0, 0, canvas.width, canvas.height) }
  c.imageSmoothingEnabled = false
  const { r } = pincel(c)
  const rotas = alvos.filter((al) => al.tipo === 'rota')
  // a rota da expedição: trilha pontilhada do abrigo até o alvo, que continua marcado no mapa
  for (const ro of rotas) {
    c.setTransform(K, 0, 0, K, 0, 0)
    const [x0, y0] = pontoNoMapa(S.BASE.x, S.BASE.y), [x1, y1] = pontoNoMapa(ro.x, ro.y)
    const passos = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 4))
    for (let i = 1; i < passos; i++) { const f = i / passos; r(OUT, Math.round(x0 + (x1 - x0) * f) - 1, Math.round(y0 + (y1 - y0) * f) - 1, 3, 3); r('#ffd36a', Math.round(x0 + (x1 - x0) * f), Math.round(y0 + (y1 - y0) * f), 1, 1) }
  }
  const lista = [{ tipo: 'eu', ...S.BASE }, ...alvos.filter((al) => al.tipo !== 'rota'), ...rotas.map((ro) => ({ tipo: 'npc', x: ro.x, y: ro.y, id: ro.id }))].map((al) => ({ al, pt: pontoNoMapa(al.x, al.y) }))
  lista.sort((a, b) => (a.al.sel ?? 0) - (b.al.sel ?? 0) || a.pt[1] - b.pt[1])
  for (const { al, pt: [x, y] } of lista) {
    const m = MARCAS[al.tipo]
    c.setTransform(K, 0, 0, K, 0, 0)
    elipse(r, 'rgba(10,4,20,0.45)', x + 1, y + 4, 12, 5)
    anel(r, m.anel, x, y + 3, 15, 8, t + (((al.id ?? 0) * 0.37) % 1))
    c.setTransform(1, 0, 0, 1, 0, 0)
    const img = ARTE[m.icone]
    if (pronta(img)) c.drawImage(img, x * K - ICONE / 2, (y + 6) * K - ICONE, ICONE, ICONE)
    c.setTransform(K, 0, 0, K, 0, 0)
    m.depois(r, x, y, t, al)
    if (al.sel) selecao(r, x, y, t)
  }
  for (const ro of rotas) expedicao(r, ro, t)
  c.setTransform(1, 0, 0, 1, 0, 0)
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

// Alvo mais perto do toque, em coordenadas da grade.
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
