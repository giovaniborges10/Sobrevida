// Desenho da batalha em pixel art, feito só com retângulos (P = tamanho do "pixel").
import { HEROI_X } from './motor.js'

const P = 5
const CHAO = 300
const PELE = { muralha: '#d8b48a', medico: '#e0b890', atirador: '#b98258', retalhador: '#d8b48a', engenheiro: '#c9956b', batedor: '#e0b890' }
const ROUPA = { muralha: '#2f5a54', medico: '#d9d2c4', atirador: '#a8752a', retalhador: '#8c2f24', engenheiro: '#4a5aa0', batedor: '#5f7d32' }
const CABELO = { muralha: '#2a1a14', medico: '#3a1e16', atirador: '#1a100c', retalhador: '#a86a35', engenheiro: '#5a2340', batedor: '#1a100c' }
const ZUMBI = {
  errante: { pele: '#7f9a6c', roupa: '#4a5646', l: 6, a: 7 },
  corredor: { pele: '#a3b36a', roupa: '#70402f', l: 5, a: 7 },
  inchado: { pele: '#9a8f5a', roupa: '#5f5532', l: 10, a: 9 },
  blindado: { pele: '#7f9a6c', roupa: '#39485a', l: 11, a: 12 },
}

export function heroi(c, x, chao, f, t = 0, golpe = 0, caido = false) {
  const q = (cor, a, b, l, h) => { c.fillStyle = cor; c.fillRect(x + a * P, chao + b * P, l * P, h * P) }
  if (caido) {
    q(ROUPA[f], -4, -4, 8, 4); q(PELE[f], 4, -4, 4, 4); q(CABELO[f], 7, -4, 1, 4); q('#0b0606', -9, -2, 5, 2)
    return
  }
  const r = Math.sin(t * 3) > 0 ? 0 : 1
  q('#0b0606', -3, -5, 2, 5); q('#0b0606', 1, -5, 2, 5)
  q(ROUPA[f], -3, -12 + r, 6, 7)
  q(PELE[f], -2, -17 + r, 5, 5); q(CABELO[f], -3, -18 + r, 6, 2); q(CABELO[f], -3, -17 + r, 1, 3); q('#140c0a', 1, -15 + r, 1, 1)
  const g = golpe > 0 ? 2 : 0
  q(PELE[f], 2, -11 + r, 4 + (f === 'muralha' ? g : 0), 2)
  if (f === 'muralha') { q('#8fa3a0', 5 + g, -16 + r, 3, 13); q('#5d706d', 6 + g, -14 + r, 1, 4) }
  if (f === 'medico') { q('#e5482f', -1, -11 + r, 1, 3); q('#e5482f', -2, -10 + r, 3, 1); q('#3a3f45', 6 - g / 2, -12 + r, 4, 2) }
  if (f === 'atirador') { q('#3a3f45', 5 - g / 2, -12 + r, 7, 2); q('#22262b', 5 - g / 2, -10 + r, 1, 2) }
  if (f === 'retalhador') g ? q('#c9a06a', 6, -11 + r, 9, 2) : q('#c9a06a', 6, -20 + r, 2, 10)
  if (f === 'engenheiro') { q('#e6b23a', -3, -19 + r, 7, 2); q('#7a7f86', 6 - g / 2, -12 + r, 4, 3); q('#ff8a1f', 10 - g / 2, -12 + r, 2, 1) }
  if (f === 'batedor') { q('#c0392b', -3, -18 + r, 7, 1); g ? q('#cfd6da', 6, -11 + r, 8, 1) : q('#cfd6da', 6, -18 + r, 1, 8) }
}

function zumbi(c, z, t) {
  const s = ZUMBI[z.tipo]
  const passo = Math.sin(t * (z.vel / 14) + z.max) > 0 ? 1 : 0
  const e = s.l / 2
  const q = (cor, a, b, l, h) => { c.fillStyle = cor; c.fillRect(z.x + a * P, CHAO + b * P, l * P, h * P) }
  q('#0b0606', -e, -5 + passo, 2, 5 - passo); q('#0b0606', e - 2, -4 - passo, 2, 4 + passo)
  q(s.roupa, -e, -5 - s.a, s.l, s.a)
  q(s.pele, -2, -10 - s.a, 5, 5); q('#e5482f', -1, -8 - s.a, 1, 1)
  q(s.pele, -e - 4, -4 - s.a + passo, 4, 2); q(s.pele, -e - 3, -1 - s.a, 3, 2)
  if (z.tipo === 'blindado') { q('#222d3a', -3, -11 - s.a, 7, 3); q('#8fa3b5', -3, -3 - s.a, 6, 3) }
  if (z.tipo === 'inchado') q('#c8b85e', -2, -8, 3, 3)
  if (z.vida < z.max) {
    q('#0b0606', -4, -14 - s.a, 8, 1); q('#e5482f', -4, -14 - s.a, (8 * Math.max(0, z.vida)) / z.max, 1)
  }
}

const CEUS = [['#1a0e10', '#8a3a22'], ['#140f1c', '#7a3350'], ['#0d1518', '#2f6a5e'], ['#0c1220', '#3a5580'], ['#17100a', '#8a6a22']]
let fundo, fundoZona
function cenario(zona) {
  if (fundoZona === zona) return fundo
  fundoZona = zona
  fundo = Object.assign(document.createElement('canvas'), { width: 720, height: 360 })
  const c = fundo.getContext('2d')
  let s = 77 + zona * 991
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  const g = c.createLinearGradient(0, 0, 0, CHAO)
  g.addColorStop(0, CEUS[zona][0]); g.addColorStop(1, CEUS[zona][1])
  c.fillStyle = g; c.fillRect(0, 0, 720, 360)
  c.fillStyle = '#f1dcb4'; c.beginPath(); c.arc(400, 70, 30, 0, 7); c.fill()
  for (const [cor, alt, janela] of [['#2b1513', 170, '#7a3a24'], ['#170c0c', 110, '#e8a648']]) {
    for (let x = -10; x < 720;) {
      const l = 48 + Math.floor(r() * 16) * P
      const a = alt * (0.45 + r() * 0.65)
      c.fillStyle = cor; c.fillRect(x, CHAO - a, l, a)
      for (let i = 0; i < 4; i++) c.fillRect(x + Math.floor((r() * l) / 12) * 12, CHAO - a - 8, 12, 10)
      c.fillStyle = janela
      for (let jx = x + 10; jx < x + l - 12; jx += 18) for (let jy = CHAO - a + 14; jy < CHAO - 16; jy += 22) if (r() < 0.22) c.fillRect(jx, jy, 8, 10)
      x += l + Math.floor(r() * 4) * 8
    }
  }
  c.fillStyle = '#120909'; c.fillRect(0, CHAO, 720, 60)
  c.fillStyle = '#3a2016'; for (let x = 8; x < 720; x += 44) c.fillRect(x, CHAO + 34, 22, 4)
  return fundo
}

let textos = []
let pedacos = []
let golpe = 0
let alvoTiro = null

export function desenhar(c, e, f, t, dt, fmt) {
  const l = e.luta
  const zona = Math.min(4, Math.floor((e.fase - 1) / 10))
  for (const v of e.eventos.splice(0)) {
    if (v.tipo === 'dano') textos.push({ x: v.x - 10 + Math.random() * 20, y: CHAO - 100, s: fmt(v.valor), cor: v.critico ? '#ffd27a' : '#efe6d8', g: v.critico ? 26 : 18, vida: 0.8 })
    if (v.tipo === 'ferido') textos.push({ x: v.x - 30, y: CHAO - 104, s: '-' + fmt(v.valor), cor: '#ff7a5c', g: 18, vida: 0.7 })
    if (v.tipo === 'nivel') textos.push({ x: v.x, y: CHAO - 136, s: 'NÍVEL ' + e.nivel, cor: '#e6cc80', g: 28, vida: 1.8 })
    if (v.tipo === 'golpe') { golpe = 0.14; alvoTiro = ['medico', 'atirador', 'engenheiro'].includes(f) ? v.x : null }
    if (v.tipo === 'torreta') pedacos.push({ x: HEROI_X + 64, y: CHAO - 32, vx: 500, vy: 0, cor: '#ffd27a', vida: Math.max(0.02, (v.x - HEROI_X - 64) / 500) })
    if (v.tipo === 'abate') for (let i = 0; i < 9; i++) pedacos.push({ x: v.x, y: CHAO - 34, vx: (Math.random() - 0.3) * 180, vy: -Math.random() * 180, cor: i % 3 ? ZUMBI[v.zumbi].pele : '#8c2f24', vida: 0.6, cai: true })
  }
  textos = textos.slice(-30)
  pedacos = pedacos.slice(-120)
  golpe -= dt

  c.drawImage(cenario(zona), 0, 0)
  for (let i = l.zumbis.length - 1; i >= 0; i--) zumbi(c, l.zumbis[i], t)
  if (l.torreta > 0) {
    c.fillStyle = '#7a7f86'; c.fillRect(HEROI_X + 38, CHAO - 36, 20, 12); c.fillRect(HEROI_X + 56, CHAO - 33, 10, 5)
    c.fillStyle = '#3a3f45'; c.fillRect(HEROI_X + 44, CHAO - 24, 4, 24); c.fillRect(HEROI_X + 36, CHAO - 4, 22, 4)
  }
  heroi(c, HEROI_X, CHAO, f, t, golpe, l.caido)
  if (golpe > 0 && alvoTiro) {
    c.fillStyle = '#ffd27a'; c.fillRect(HEROI_X + 12 * P, CHAO - 62, 12, 12)
    c.globalAlpha = 0.6; c.fillRect(HEROI_X + 14 * P, CHAO - 57, Math.max(0, alvoTiro - HEROI_X - 14 * P), 2); c.globalAlpha = 1
  }
  if (l.guarda > 0) { c.strokeStyle = '#9fd6cf'; c.lineWidth = 4; c.strokeRect(HEROI_X - 28, CHAO - 102, 84, 102) }

  const v = Math.max(0, l.vida) / l.a.VID
  c.fillStyle = '#0b0606'; c.fillRect(HEROI_X - 46, CHAO + 10, 92, 14)
  c.fillStyle = l.infec > 0 ? '#a3b36a' : v < 0.3 ? '#e5482f' : '#5fa8a0'; c.fillRect(HEROI_X - 44, CHAO + 12, 88 * v, 10)

  for (const p of pedacos) {
    p.vida -= dt; p.x += p.vx * dt; p.y += p.vy * dt
    if (p.cai) p.vy += 700 * dt
    c.fillStyle = p.cor; c.fillRect(p.x, Math.min(p.y, CHAO - P), P, P)
  }
  c.textAlign = 'center'; c.lineJoin = 'round'; c.strokeStyle = '#140c0a'; c.lineWidth = 4
  for (const s of textos) {
    s.vida -= dt; s.y -= 34 * dt
    c.globalAlpha = Math.max(0, Math.min(1, s.vida * 3))
    c.font = `700 ${s.g}px Oswald, Impact, sans-serif`; c.strokeText(s.s, s.x, s.y); c.fillStyle = s.cor; c.fillText(s.s, s.x, s.y)
  }
  c.globalAlpha = 1
  pedacos = pedacos.filter((p) => p.vida > 0)
  textos = textos.filter((s) => s.vida > 0)
  if (l.caido) {
    c.fillStyle = '#0b060699'; c.fillRect(0, 130, 720, 66)
    c.font = '700 30px Oswald, Impact, sans-serif'; c.fillStyle = '#ff7a5c'; c.fillText('Caiu! Recuando uma fase para se recuperar', 360, 173)
  }
}
