// Batalha: cenário, personagens e luz em 400x160 pixels, ampliados 3x. Textos e barras entram por cima, nítidos.
import { RARIDADES } from './itens.js'
import { tela, pincel, desenharHeroi, desenharZumbi, corDoZumbi } from './pixel.js'
import { cenario, luzDaZona, quintal, LARG, ALT, CHAO } from './cenario.js'
import { desenharPatio, LUGARES } from './patio.js'

const K = 3
export const CENA = { largura: LARG * K, altura: ALT * K }
const X = (x) => Math.round((x + 50) / 2) // posição do motor -> pixel do cenário
const FONTE = '"Jersey 15", Silkscreen, monospace'
const calmo = matchMedia('(prefers-reduced-motion: reduce)')

const [baixo, b] = tela(LARG, ALT)
const { r } = pincel(b)
const [escuro, l2] = tela(LARG, ALT)

const [nevoa, nv] = tela(LARG, ALT)
for (let y = 0; y < ALT; y++) for (let x = LARG - 90; x < LARG; x++) {
  const a = ((x - LARG + 90) / 90) ** 2 * 0.42 * Math.min(1, y / 70)
  const passo = Math.floor(a * 14 + ((x + y) % 2) * 0.5) / 14
  if (passo) { nv.fillStyle = `rgba(150,166,158,${passo})`; nv.fillRect(x, y, 1, 1) }
}

const TEMPO_GOLPE = 0.18
let textos = []
let pedacos = []
let manchas = []
let golpes = new Map() // id do sobrevivente -> { resta, alvo }
let feridos = new Map() // quem acabou de apanhar
let jeito = new WeakMap() // zumbi -> aparência sorteada
let lutaAntes = null
const gotas = Array.from({ length: 90 }, () => ({ x: Math.random() * (LARG + 60), y: Math.random() * ALT, v: 230 + Math.random() * 120 }))

const escrever = (x, y, s, cor, g, vida) => textos.push({ x: x * K, y: y * K, s, cor, g, vida })

function lerEventos(e, fmt) {
  const l = e.luta
  for (const v of e.eventos.splice(0)) {
    const x = X(v.x)
    if (v.tipo === 'dano') {
      if (v.critico || textos.length < 14) escrever(x - 8 + Math.random() * 16, CHAO - 52, fmt(v.valor) + (v.critico ? '!' : ''), v.critico ? '#f0bf4c' : '#efe8d2', v.critico ? 34 : 22, 0.7)
      if (pedacos.length < 60) for (let i = 0; i < 3; i++) pedacos.push({ x: x - 3, y: CHAO - 24, vx: 10 + Math.random() * 50, vy: -20 - Math.random() * 50, cor: '#7d241e', vida: 0.5, cai: true })
    }
    if (v.tipo === 'ferido') { const p = l.herois.find((q) => q.x === v.x); if (p) feridos.set(p.h.id, 0.12); if (textos.length < 18) escrever(x, CHAO - 54, '-' + fmt(v.valor), '#e8705a', 20, 0.6) }
    if (v.tipo === 'cura') escrever(x, CHAO - 58, '+' + fmt(v.valor), '#9cc46a', 24, 0.9)
    if (v.tipo === 'nivel') escrever(x, CHAO - 66, 'Nível ' + v.nivel, '#f0bf4c', 24, 1.4)
    if (v.tipo === 'habilidade') escrever(x, CHAO - 74 - (v.id % 3) * 9, v.nome, '#9fc7c2', 22, 1.1)
    if (v.tipo === 'item') escrever(Math.min(x, 320), CHAO - 88, v.nome, RARIDADES.get(v.raridade).color, 26, 2)
    if (v.tipo === 'horda') escrever(LARG / 2, 128, v.vitoria ? `Horda repelida no abrigo! +${fmt(v.sucata)} de sucata` : 'Uma horda invadiu o abrigo!', v.vitoria ? '#9cc46a' : '#e8705a', 28, 3)
    if (v.tipo === 'obra') escrever(LARG / 2, 104, `Obra pronta: ${v.nome}, nível ${v.nivel}`, '#9cc46a', 26, 2.6)
    if (v.tipo === 'pet') escrever(LARG / 2, 80, `Pet encontrado: ${v.nome}`, RARIDADES.get(v.raridade).color, 32, 3)
    if (v.tipo === 'resgate') escrever(LARG / 2, 58, 'Sobrevivente encontrado!', '#f0bf4c', 38, 2.4)
    if (v.tipo === 'golpe') golpes.set(v.id, { resta: TEMPO_GOLPE, alvo: x })
    if (v.tipo === 'torreta') { const t = X(l.frente) + 30; pedacos.push({ x: t, y: CHAO - 18, vx: 340, vy: 0, cor: '#ffe2a0', vida: Math.max(0.02, (x - t) / 340), l: 4 }) }
    if (v.tipo === 'abate') {
      for (let i = 0; i < 12; i++) pedacos.push({ x, y: CHAO - 20, vx: (Math.random() - 0.3) * 90, vy: -Math.random() * 95, cor: i % 3 ? '#7d241e' : corDoZumbi(v.zumbi), vida: 0.7, cai: true, l: 1 + (i % 2) })
      manchas.push({ x: x - 8 + Math.random() * 16, y: CHAO - 1 + Math.random() * 8, l: 8 + Math.random() * 14 })
    }
  }
  textos = textos.slice(-40)
  pedacos = pedacos.slice(-140)
  manchas = manchas.slice(-24)
}

const sombra = (x, l) => { b.globalAlpha = 0.4; r('#0a0d0c', x - l, CHAO - 1, l * 2, 3); r('#0a0d0c', x - l + 3, CHAO + 2, l * 2 - 6, 1); b.globalAlpha = 1 }

function membro(l, p, t) {
  const g = golpes.get(p.h.id)
  let x = X(p.x)
  if (g && p.a.perto && !p.caido) x += Math.round((X(l.frente) - X(p.x) + 8) * Math.sin((Math.PI * g.resta) / TEMPO_GOLPE)) // avança, bate e volta
  sombra(x, p.caido ? 18 : 9)
  if (feridos.has(p.h.id)) x -= 1
  desenharHeroi(b, x, CHAO, p.h, g ? 2 : Math.sin(t * 3 + p.h.id) > 0 ? 0 : 1, p.caido)
  if (g && !p.a.perto && !p.caido) {
    const y = CHAO - 26
    b.globalAlpha = 0.55; r('#ffe2a0', x + 24, y, Math.max(0, g.alvo - x - 26), 1); b.globalAlpha = 1
    r('#f0a03c', x + 19, y - 2, 6, 5); r('#fff0c4', x + 19, y - 1, 8, 3)
  }
  if (!p.caido && (p.guarda > 0 || p.escudo > 0 || l.imune > 0)) {
    const cor = l.imune > 0 ? '#e6cc80' : '#8fc0bd'
    b.globalAlpha = 0.75
    for (let i = 0; i < 46; i += 2) { const k = Math.round(15 * Math.sqrt(1 - ((i - 23) / 24) ** 2)); r(cor, x + k, CHAO - i - 1, 1, 1); r(cor, x - k, CHAO - i, 1, 1) }
    b.globalAlpha = 1
  }
}

const FOGO = ['#7a2a18', '#c4541f', '#f0a03c', '#ffe9a8']
function tambor(x, t) {
  sombra(x, 8)
  r('#0d0f0e', x - 6, CHAO - 17, 12, 18); r('#6a3a22', x - 5, CHAO - 16, 10, 16); r('#8a4a28', x, CHAO - 16, 4, 16); r('#4a2818', x - 5, CHAO - 11, 10, 1); r('#4a2818', x - 5, CHAO - 5, 10, 1)
  r('#f0a03c', x - 2, CHAO - 9, 2, 2); r('#f0a03c', x + 2, CHAO - 9, 1, 2)
  for (let i = -4; i < 5; i++) {
    const h = 5 + Math.round((5 - Math.abs(i)) * (1.5 + 0.7 * Math.sin(t * 9 + i * 2.1)) + 1.5 * Math.sin(t * 17 + i))
    FOGO.forEach((cor, k) => r(cor, x + i, CHAO - 16 - Math.max(0, Math.round(h * (1 - k * 0.27))), 1, Math.max(0, Math.round(h * (1 - k * 0.27)))))
  }
}

function brilho(x, y, raio, cor, forca) {
  const g = l2.createRadialGradient(x, y, 0, x, y, raio)
  g.addColorStop(0, cor); g.addColorStop(1, '#00000000')
  l2.globalAlpha = forca; l2.fillStyle = g; l2.fillRect(x - raio, y - raio, raio * 2, raio * 2); l2.globalAlpha = 1
}
const POSTES = [[267, 53], [178, 53], [333, 53], [261, 53], [303, 53]]
const TAMBOR = 12

// ---------- Abrigo ----------
// O que dá para tocar na cena do abrigo, em pixels do cenário. main.js marca o foco ao passar o mouse.
export let areasDoAbrigo = []
let focoAbrigo = null
export const focarAbrigo = (nome) => { focoAbrigo = nome }
const CAMAS = [[226, 145], [192, 145], [158, 145], [124, 145], [90, 145], [56, 145]] // macas na frente da Enfermaria

function chuva(dt) {
  b.globalAlpha = 0.3
  if (!calmo.matches) for (const g of gotas) {
    g.y += g.v * dt; g.x -= g.v * 0.22 * dt
    if (g.y > ALT) { g.y = -6; g.x = Math.random() * (LARG + 60) }
    r('#b9ccd0', g.x, g.y, 1, 4)
  }
  b.globalAlpha = 1
}

function abrigo(c, e, t, dt) {
  const tf = calmo.matches ? 0 : t
  const a = e.abrigo
  b.drawImage(quintal(), 0, 0)
  areasDoAbrigo = desenharPatio(pincel(b), a, tf, focoAbrigo)
  tambor(TAMBOR, tf)
  const feridos = e.grupo.filter((h) => h.ferido)
  feridos.slice(0, CAMAS.length).forEach((h, i) => {
    const [x, y] = CAMAS[i]
    r('#0a0d0c', x - 16, y - 1, 32, 4); r('#8a7a5a', x - 15, y - 2, 30, 2); r('#d8d0b8', x - 15, y - 3, 30, 1); r('#3e3a32', x - 15, y + 1, 1, 3); r('#3e3a32', x + 14, y + 1, 1, 3)
    desenharHeroi(b, x, y + 9, h, 0, true)
  })
  const ficam = e.equipe.map((id) => e.grupo.find((h) => h.id === id)).filter(Boolean)
  ficam.forEach((h, i) => { const x = 30 + i * 13, y = CHAO + (i % 2) * 12; b.globalAlpha = 0.4; r('#0a0d0c', x - 9, y - 1, 18, 3); b.globalAlpha = 1; desenharHeroi(b, x, y, h, Math.sin(t * 1.5 + h.id) > 0.7 ? 1 : 0, false) })

  const treme = 1 + 0.05 * Math.sin(tf * 11) + 0.04 * Math.sin(tf * 23)
  l2.globalCompositeOperation = 'source-over'; l2.fillStyle = luzDaZona(0); l2.fillRect(0, 0, LARG, ALT)
  l2.globalCompositeOperation = 'lighter'
  brilho(TAMBOR + 14, CHAO - 22, 150 * treme, '#ff9a48', 0.62)
  const nv = (n) => areasDoAbrigo.find((x) => x.nome === n)?.nv
  if (nv('Central de Comando')) brilho(LUGARES['Central de Comando'][0], 52, 60, '#ffd08a', 0.35)
  if (nv('Enfermaria')) brilho(LUGARES.Enfermaria[0] + 14, CHAO - 24, 36, '#fff0b8', 0.4)
  if (nv('Laboratório')) brilho(LUGARES.Laboratório[0] - 6, 70, 26, '#7af0c8', 0.35)
  if (nv('Torre de Vigia')) brilho(LUGARES['Torre de Vigia'][0], CHAO - 68, 30, '#fff0b8', 0.4)
  b.globalCompositeOperation = 'multiply'; b.drawImage(escuro, 0, 0); b.globalCompositeOperation = 'source-over'
  chuva(dt)

  c.imageSmoothingEnabled = false
  c.drawImage(baixo, 0, 0, CENA.largura, CENA.altura)
  c.textAlign = 'center'; c.lineJoin = 'miter'; c.miterLimit = 3; c.strokeStyle = '#0d0f0e'; c.lineWidth = 6
  c.font = `30px ${FONTE}`
  const rotulo = (s, x, y, cor) => { c.strokeText(s, x * K, y * K); c.fillStyle = cor; c.fillText(s, x * K, y * K) }
  for (const ar of areasDoAbrigo) {
    const forte = ar.nome === focoAbrigo
    if (ar.nv) rotulo(forte ? `${ar.nome} ${ar.nv}` : String(ar.nv), ar.x + ar.w / 2, ar.y + 2, forte ? '#ffe2a0' : '#d9cfae')
    else if (forte) rotulo(`Construir ${ar.nome}`, ar.x + ar.w / 2, ar.y + ar.h - 14, '#c8d8a8')
  }
  feridos.slice(0, CAMAS.length).forEach((h, i) => rotulo(`${Math.ceil(h.ferido / 60)} min`, CAMAS[i][0] - 6, CAMAS[i][1] - 9, '#e8a090'))
  if (feridos.length > CAMAS.length) rotulo(`+${feridos.length - CAMAS.length} feridos`, 110, 156, '#e8a090')
  if (!areasDoAbrigo.length) { c.font = `36px ${FONTE}`; rotulo('O grupo ainda acampa na rua. O abrigo abre depois da fase 1-5.', LARG / 2, 30, '#d9cfae') }
}

export function desenhar(c, e, t, dt, fmt) {
  if (e.local !== 'luta') { e.eventos.length = 0; return abrigo(c, e, t, dt) }
  const l = e.luta
  if (l !== lutaAntes) { lutaAntes = l; manchas = manchas.slice(-8) }
  lerEventos(e, fmt)
  for (const [id, g] of golpes) if ((g.resta -= dt) <= 0) golpes.delete(id)
  for (const [id, n] of feridos) n - dt <= 0 ? feridos.delete(id) : feridos.set(id, n - dt)
  const zona = Math.min(4, Math.floor((e.fase - 1) / 10))
  const tf = calmo.matches ? 0 : t

  b.drawImage(cenario(zona), 0, 0)
  for (const m of manchas) { b.globalAlpha = 0.7; r('#5a1b17', m.x - m.l / 2, m.y, m.l, 2); r('#421310', m.x - m.l / 3, m.y + 1, m.l * 0.7, 2); b.globalAlpha = 1 }
  tambor(TAMBOR, tf)
  const barras = []
  for (let i = l.zumbis.length - 1; i >= 0; i--) {
    const z = l.zumbis[i]
    if (!jeito.has(z)) jeito.set(z, { v: Math.floor(Math.random() * 12), f: Math.random() * 4, vida: z.vida, luz: 0 })
    const j = jeito.get(z)
    if (z.vida < j.vida - z.max * 0.02) j.luz = 0.06
    j.vida = z.vida; j.luz -= dt
    const x = X(z.x)
    sombra(x, z.tipo === 'blindado' || z.tipo === 'inchado' ? 14 : 8)
    const alt = desenharZumbi(b, x, CHAO, z.tipo, j.v, z.atordoado > 0 ? 1 : Math.floor(t * (z.vel / 24) + j.f) % 4, j.luz > 0)
    if (z.atordoado > 0) for (let k = 0; k < 3; k++) r('#f0bf4c', x - 8 + Math.round(6 * Math.sin(t * 5 + k * 2.1)), CHAO - alt - 4 + Math.round(2 * Math.cos(t * 5 + k * 2.1)), 2, 2)
    if (z.vida < z.max) barras.push([x - 4, CHAO - alt - 7, z.tipo === 'blindado' ? 30 : 16, z.vida / z.max, '#b8392f'])
  }
  if (l.torreta > 0) {
    const x = X(l.frente) + 16
    sombra(x + 5, 9); r('#0d0f0e', x - 1, CHAO - 23, 19, 9); r('#6d7771', x, CHAO - 22, 11, 7); r('#9aa3a3', x + 1, CHAO - 22, 9, 1); r('#454d4f', x + 11, CHAO - 20, 6, 3); r('#a8322a', x + 2, CHAO - 19, 2, 2)
    r('#33383a', x + 4, CHAO - 15, 3, 9); for (let i = 0; i < 6; i++) { r('#33383a', x + 3 - i, CHAO - 7 + i, 2, 1); r('#33383a', x + 6 + i, CHAO - 7 + i, 2, 1) }
  }
  for (let i = l.herois.length - 1; i >= 0; i--) {
    const p = l.herois[i]
    membro(l, p, t)
    if (!p.caido) { const v = Math.max(0, p.vida) / p.a.VID; barras.push([X(p.x), CHAO - 49, 18, v, p.infec > 0 ? '#a7a24a' : v < 0.3 ? '#b8392f' : '#7f9f4f']) }
  }
  for (const p of pedacos) {
    p.vida -= dt; p.x += p.vx * dt; p.y += p.vy * dt
    if (p.cai) p.vy += 320 * dt
    r(p.cor, p.x, Math.min(p.y, CHAO + 2), p.l ?? 1, p.l > 2 ? 1 : p.l ?? 1)
  }

  // luz: a noite escurece tudo, o fogo e o poste devolvem a cor
  const treme = 1 + 0.05 * Math.sin(tf * 11) + 0.04 * Math.sin(tf * 23)
  l2.globalCompositeOperation = 'source-over'; l2.fillStyle = luzDaZona(zona); l2.fillRect(0, 0, LARG, ALT)
  l2.globalCompositeOperation = 'lighter'
  brilho(TAMBOR + 14, CHAO - 22, 150 * treme, '#ff9a48', 0.62)
  const [px, py] = POSTES[zona]
  const pisca = calmo.matches || Math.sin(t * 1.7) + Math.sin(t * 5.3) > -1.75 ? 0.5 : 0.12
  brilho(px, py + 34, 88, '#ffdf9a', pisca)
  for (const g of golpes.values()) if (g.alvo > 170) brilho(X(l.frente) + 10, CHAO - 26, 46, '#ffd08a', 0.3)
  b.globalCompositeOperation = 'multiply'; b.drawImage(escuro, 0, 0); b.globalCompositeOperation = 'source-over'
  // facho do poste, névoa no fim da rua e chuva
  b.globalAlpha = pisca * 0.22
  for (let i = 0; i < CHAO - py - 4; i++) r('#ffe2a0', px - 2 - i * 0.35, py + i, 5 + Math.round(i * 0.7), 1)
  b.globalAlpha = 1; b.drawImage(nevoa, 0, 0)
  b.globalAlpha = 0.3
  if (!calmo.matches) for (const g of gotas) {
    g.y += g.v * dt; g.x -= g.v * 0.22 * dt
    if (g.y > ALT) { g.y = -6; g.x = Math.random() * (LARG + 60) }
    r('#b9ccd0', g.x, g.y, 1, 4)
    if (g.y > CHAO + 6 && g.v > 300) r('#d3dfdf', g.x - 1, CHAO + 8 + (g.v % 18), 3, 1)
  }
  b.globalAlpha = 1

  c.imageSmoothingEnabled = false
  c.drawImage(baixo, 0, 0, CENA.largura, CENA.altura)
  for (const [x, y, w, v, cor] of barras) {
    const a = (x - w / 2) * K
    c.fillStyle = '#0d0f0e'; c.fillRect(a - 3, y * K - 3, w * K + 6, 12)
    c.fillStyle = '#3a2a26'; c.fillRect(a, y * K, w * K, 6)
    c.fillStyle = cor; c.fillRect(a, y * K, Math.round((w * K * Math.max(0, v)) / 3) * 3, 6)
  }
  c.textAlign = 'center'; c.lineJoin = 'miter'; c.miterLimit = 3; c.strokeStyle = '#0d0f0e'; c.lineWidth = 6
  for (const s of textos) {
    s.vida -= dt; s.y -= 45 * dt
    c.globalAlpha = Math.max(0, Math.min(1, s.vida * 3))
    c.font = `${Math.round(s.g * 1.25)}px ${FONTE}`; c.strokeText(s.s, s.x, s.y); c.fillStyle = s.cor; c.fillText(s.s, s.x, s.y)
  }
  c.globalAlpha = 1
  pedacos = pedacos.filter((p) => p.vida > 0)
  textos = textos.filter((s) => s.vida > 0)
  if (l.perdeu) {
    c.fillStyle = '#0d0f0ecc'; c.fillRect(0, 180, CENA.largura, 96)
    c.font = `54px ${FONTE}`; c.fillStyle = '#e8705a'; c.fillText(e.luta.resta <= 0 ? 'Tempo esgotado! Recuando uma fase' : 'A equipe caiu! Recuando uma fase', CENA.largura / 2, 243)
  }
}
