// Arte suave dos personagens: chibis desenhados com curvas, contorno escuro arredondado e sombra em duas tintas.
// Tudo em unidades do cenário (400 x 160); cada quadro é pintado uma vez em alta resolução e guardado.
import { CATALOGO, TIPOS } from './itens.js'
import { funcao } from './motor.js'
import { VISUAL } from './visual.js'

const R = 5 // pixels por unidade nos quadros guardados
const TINTA = '#1d1714' // contorno
const guardados = new Map()
function guardar(chave, fazer) {
  if (!guardados.has(chave)) guardados.set(chave, fazer())
  return guardados.get(chave)
}
function quadro(w, h, ox, oy, desenhar) {
  const cv = document.createElement('canvas')
  cv.width = Math.ceil(w * R); cv.height = Math.ceil(h * R)
  const c = cv.getContext('2d')
  c.scale(R, R); c.translate(ox, oy)
  c.lineJoin = 'round'; c.lineCap = 'round'
  desenhar(c)
  return { cv, w, h, ox, oy }
}

// cor: clareia (n > 0) ou escurece puxando a sombra para o frio
export function tom(cor, n) {
  const v = parseInt(cor.slice(1), 16)
  const f = (x, k) => Math.max(0, Math.min(255, Math.round(x + n * k)))
  return '#' + ((f(v >> 16, 1.05) << 16) | (f((v >> 8) & 255, 1) << 8) | f(v & 255, n > 0 ? 0.75 : 0.9)).toString(16).padStart(6, '0')
}

// forma com contorno: o traço vai por baixo do preenchimento, então fica só a borda de fora
function forma(c, caminho, cor, borda = 1.1) {
  c.beginPath(); caminho(c)
  c.lineWidth = borda * 2; c.strokeStyle = TINTA; c.stroke()
  c.fillStyle = cor; c.fill()
}
// sombra por dentro da forma: um degradê da cor escura para transparente
function sombrear(c, caminho, cor, x0, y0, x1, y1) {
  c.save(); c.beginPath(); caminho(c); c.clip()
  const g = c.createLinearGradient(x0, y0, x1, y1)
  g.addColorStop(0, tom(cor, -38) + 'cc'); g.addColorStop(0.55, tom(cor, -38) + '00')
  c.fillStyle = g; c.fill(); c.restore()
}
const elipse = (x, y, rx, ry, rot = 0) => (c) => c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2)
const caixa = (x, y, w, h, r) => (c) => c.roundRect(x, y, w, h, r)
function traco(c, cor, largura, ...pts) {
  c.beginPath(); c.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
  c.lineWidth = largura + 2.2; c.strokeStyle = TINTA; c.stroke()
  c.lineWidth = largura; c.strokeStyle = cor; c.stroke()
}
function brilho(c, x, y, rx, ry, a = 0.55) { c.fillStyle = `rgba(255,255,240,${a})`; c.beginPath(); c.ellipse(x, y, rx, ry, -0.5, 0, Math.PI * 2); c.fill() }

// ---------- Armas ----------

const ACO = '#b9c4c6'
function arma(c, f, x, y, ang, atirou = 0) {
  c.save(); c.translate(x - atirou, y); c.rotate(ang)
  if (f === 'escudo') { forma(c, elipse(1, 0, 4.2, 7.5), '#56707a'); forma(c, elipse(1.6, 0, 2.6, 5.4), '#7d9aa3', 0.6); forma(c, elipse(2, 0, 1.2, 1.2), '#d0aa48', 0.5); brilho(c, 2.4, -3.5, 0.8, 1.6) }
  if (f === 'taco') { traco(c, '#8a5f38', 1.4, -2, 0, 6, 0); forma(c, caixa(5, -1.6, 11, 3.2, 1.6), '#c99258'); c.fillStyle = '#8e2f28'; c.fillRect(12, -1.4, 2.2, 2.8); brilho(c, 10, -0.8, 3, 0.5) }
  if (f === 'marreta') { traco(c, '#7a5232', 1.3, -3, 0, 13, 0); forma(c, caixa(11, -4.5, 5, 9, 1.2), '#7d8a8c'); brilho(c, 13.5, -2.5, 1.2, 2) }
  if (f === 'faca') { traco(c, '#4a3426', 1.5, -1, 0, 2, 0); forma(c, (k) => { k.moveTo(2, -1.2); k.lineTo(9.5, -0.4); k.lineTo(2, 1.2); k.closePath() }, ACO, 0.7) }
  if (f === 'espada') { traco(c, '#4a3426', 1.5, -2, 0, 1, 0); forma(c, caixa(0.6, -2.6, 1.4, 5.2, 0.6), '#d0aa48', 0.6); forma(c, (k) => { k.moveTo(2, -1.1); k.lineTo(16, -0.6); k.lineTo(18, 0); k.lineTo(16, 0.6); k.lineTo(2, 1.1); k.closePath() }, ACO, 0.7); brilho(c, 9, -0.3, 5, 0.35, 0.8) }
  if (f === 'haste') { traco(c, '#8a5f38', 1.1, -8, 0, 15, 0); forma(c, (k) => { k.moveTo(14, -1.6); k.lineTo(20, 0); k.lineTo(14, 1.6); k.closePath() }, ACO, 0.7) }
  if (f === 'serra') { forma(c, caixa(-3, -3, 8, 6, 2), '#c8622a'); forma(c, caixa(4, -1.8, 13, 3.6, 1.8), ACO, 0.8); c.fillStyle = '#3a4244'; for (let i = 5; i < 16; i += 2) { c.fillRect(i, -2.4, 1, 0.8); c.fillRect(i + 1, 1.6, 1, 0.8) } }
  if (f === 'pistola') { forma(c, caixa(-0.5, -1.8, 8, 2.8, 0.8), '#5a6466'); forma(c, caixa(-0.3, 0, 2.6, 3.4, 0.8), '#3b4244', 0.7); brilho(c, 4, -1.2, 2.4, 0.35) }
  if (f === 'fuzil') { forma(c, caixa(-7, -1.5, 6, 3.4, 1.2), '#7a5232'); forma(c, caixa(-1.5, -2, 12, 3, 0.8), '#4d5658'); forma(c, caixa(10, -1, 7, 1.4, 0.6), '#7d888a', 0.6); forma(c, caixa(2, 0.6, 2.4, 4.4, 0.6), '#353c3e', 0.6) }
  if (f === 'arco') {
    c.beginPath(); c.arc(-4, 0, 11, -1.05, 1.05); c.lineWidth = 3.4; c.strokeStyle = TINTA; c.stroke(); c.lineWidth = 1.6; c.strokeStyle = '#9a6a3a'; c.stroke()
    const px = atirou ? 1.4 : -2.5
    c.beginPath(); c.moveTo(1.6, -9.5); c.lineTo(px, 0); c.lineTo(1.6, 9.5); c.lineWidth = 0.5; c.strokeStyle = '#efe6cf'; c.stroke()
    if (!atirou) traco(c, '#dfe8e6', 0.6, -2.5, 0, 9, 0)
  }
  if (f === 'chama') { forma(c, caixa(-4, 0.5, 8, 4, 1.5), '#a13a2a'); forma(c, caixa(-4, -2.6, 15, 3, 1), '#5a6466'); forma(c, caixa(10, -3.4, 2.2, 4.4, 0.6), '#d0aa48', 0.6) }
  c.restore()
}

// ---------- Sobreviventes ----------

const FORMA_INICIAL = { muralha: 'escudo', medico: 'pistola', atirador: 'pistola', retalhador: 'taco', engenheiro: 'pistola', batedor: 'faca' }
export const formaDa = (h) => (h.equip?.arma ? TIPOS[CATALOGO.get(h.equip.arma.nome).tipo].forma : FORMA_INICIAL[funcao(h)])
const PERTO = new Set(['taco', 'marreta', 'faca', 'espada', 'haste', 'serra', 'escudo'])

// Cabeça vista de lado (olhando para a direita), centro em (0, 0). raio ~9.
function cabeca(c, v, olhar = 1) {
  const [pele, cab, estilo, , , , ex] = v
  const ce = tom(cab, -26), cl = tom(cab, 40)
  // cabelo de trás
  const atras = {
    longo: elipse(-3.5, 3, 7.5, 11),
    franja: elipse(-3, 3, 7.5, 10.5),
    rabo: (k) => { k.ellipse(-10, 3, 3.6, 7, 0.5, 0, Math.PI * 2) },
    coque: elipse(-7, -8, 4, 4),
    dreads: (k) => { for (let i = 0; i < 5; i++) { k.moveTo(-6 + i * 2.2, 0); k.ellipse(-6 + i * 2.2, 5 + (i % 2) * 2, 1.4, 7, 0.1, 0, Math.PI * 2) } },
    cacheado: elipse(-1, -2, 11, 10.5),
  }[estilo]
  if (atras) forma(c, atras, ce)
  if (ex.includes('capuz')) forma(c, elipse(-1.5, 0, 11, 10.5), '#3a6878')
  // rosto
  const rosto = elipse(0, 0, 9, 8.6)
  forma(c, rosto, pele)
  sombrear(c, rosto, pele, -9, 0, 6, 0)
  forma(c, elipse(8, 1.5, 1.6, 2), pele, 0.8) // nariz/bochecha da frente
  c.fillStyle = tom(pele, -35); c.beginPath(); c.ellipse(-3, 2.6, 1.5, 2, 0, 0, Math.PI * 2); c.fill() // orelha
  // olhos grandes
  const olho = (x, s) => {
    c.fillStyle = TINTA; c.beginPath(); c.ellipse(x, 0.6, 1.5 * s, 2.3 * s, 0, 0, Math.PI * 2); c.fill()
    c.fillStyle = '#fffbea'; c.beginPath(); c.ellipse(x + 0.5 * s, -0.4, 0.6 * s, 0.75 * s, 0, 0, Math.PI * 2); c.fill()
  }
  olho(4.6 * olhar, 1); olho(8.2, 0.7)
  c.fillStyle = 'rgba(230,110,100,0.45)'; c.beginPath(); c.ellipse(4.5, 4.2, 1.8, 1, 0, 0, Math.PI * 2); c.fill() // bochecha
  c.strokeStyle = tom(pele, -60); c.lineWidth = 0.6; c.beginPath(); c.arc(6.6, 4.6, 1.2, 0.3, 2.2); c.stroke() // boca
  // cabelo da frente
  const topo = {
    curto: (k) => { k.moveTo(-9, 1); k.bezierCurveTo(-10, -9, 0, -12, 7, -7); k.bezierCurveTo(9, -5, 8, -3, 6, -3.5); k.bezierCurveTo(2, -5, -2, -4, -4, -1); k.bezierCurveTo(-5, 1, -7, 3, -9, 1) },
    topete: (k) => { k.moveTo(-9, 1); k.bezierCurveTo(-10, -9, -2, -13, 4, -12); k.bezierCurveTo(10, -12, 11, -8, 8, -5); k.bezierCurveTo(4, -5, -2, -4, -4, -1); k.bezierCurveTo(-5, 1, -7, 3, -9, 1) },
    longo: (k) => { k.moveTo(-9, 4); k.bezierCurveTo(-11, -9, 0, -12, 7, -7); k.bezierCurveTo(9, -5, 8, -3, 5, -3); k.bezierCurveTo(1, -4, -3, -3, -4, 2); k.closePath() },
    franja: (k) => { k.moveTo(-9, 3); k.bezierCurveTo(-11, -10, 4, -12, 9, -5); k.bezierCurveTo(9, -1, 7, 0, 6, -2); k.bezierCurveTo(3, -2, 2, -1, 0, -2); k.bezierCurveTo(-3, -1, -5, 1, -9, 3) },
    rabo: (k) => { k.moveTo(-9, 1); k.bezierCurveTo(-10, -9, 0, -12, 7, -7); k.bezierCurveTo(8, -4, 6, -3.5, 4, -4); k.bezierCurveTo(0, -4, -4, -3, -9, 1) },
    coque: (k) => { k.moveTo(-9, 1); k.bezierCurveTo(-9, -9, 1, -11, 7, -6); k.bezierCurveTo(7, -4, 5, -4, 3, -4.5); k.bezierCurveTo(-1, -4, -5, -2, -9, 1) },
    cacheado: (k) => { for (const [x, y, r] of [[-6, -6, 4], [-2, -9, 4], [3, -8.5, 3.8], [6.5, -5.5, 3], [-8.5, -1, 3.4]]) { k.moveTo(x + r, y); k.arc(x, y, r, 0, Math.PI * 2) } },
    dreads: (k) => { k.moveTo(-9, 1); k.bezierCurveTo(-10, -9, 0, -12, 7, -7); k.bezierCurveTo(7, -5, 5, -4, 3, -4); k.bezierCurveTo(-1, -4, -5, -2, -9, 1) },
    moicano: (k) => { k.moveTo(-6, -5); k.bezierCurveTo(-6, -14, 4, -14, 5, -7); k.lineTo(-1, -6); k.closePath() },
  }[estilo]
  if (topo) { forma(c, topo, cab); c.save(); c.beginPath(); topo(c); c.clip(); brilho(c, 0, -7.5, 4.5, 1.1, 0.35); c.restore() }
  if (estilo === 'careca') brilho(c, 1, -6, 3, 1.2, 0.4)
  if (ex.includes('barba')) forma(c, (k) => { k.moveTo(-1, 3); k.bezierCurveTo(0, 9.5, 8, 9.5, 9, 3.5); k.bezierCurveTo(7, 6, 3, 6, -1, 3) }, cab, 0.8)
  if (ex.includes('bigode')) forma(c, elipse(6.5, 3.6, 2.4, 0.8), cab, 0.5)
  if (ex.includes('oculos')) { c.strokeStyle = TINTA; c.lineWidth = 0.8; c.beginPath(); c.ellipse(4.8, 0.6, 2.4, 2, 0, 0, Math.PI * 2); c.moveTo(7.3, 0.6); c.lineTo(9, 0.6); c.moveTo(2.4, 0.2); c.lineTo(-2.5, -0.5); c.stroke(); c.fillStyle = 'rgba(170,220,230,0.35)'; c.fill() }
  if (ex.includes('oculosolda')) { forma(c, caixa(-8, -6, 15, 3, 1.4), '#4a3a34', 0.7); forma(c, elipse(4, -4.6, 2.2, 1.6), '#e0a040', 0.5) }
  if (ex.includes('bone')) { forma(c, (k) => { k.moveTo(-8.5, -2.5); k.bezierCurveTo(-8, -11, 6, -11, 7, -3); k.closePath() }, '#a8443a'); forma(c, (k) => { k.moveTo(4, -3.6); k.lineTo(12.5, -2.4); k.lineTo(5, -1.2); k.closePath() }, '#7a2e28', 0.8) }
  if (ex.includes('chapeu')) { forma(c, elipse(0, -4.5, 13, 2.6), '#80603a'); forma(c, (k) => { k.moveTo(-6.5, -4.5); k.bezierCurveTo(-6, -14, 6, -14, 6.5, -4.5); k.closePath() }, '#8f6c42'); c.fillStyle = '#4a3420'; c.fillRect(-6.4, -7, 12.8, 1.6) }
  if (ex.includes('bandana')) { forma(c, caixa(-8.6, -4.5, 16, 3, 1.2), '#b8382e', 0.8); forma(c, (k) => { k.moveTo(-8, -3); k.lineTo(-13, 0); k.lineTo(-11, -4.5); k.closePath() }, '#b8382e', 0.7) }
  if (ex.includes('cicatriz')) { c.strokeStyle = '#9a3a32'; c.lineWidth = 0.7; c.beginPath(); c.moveTo(3, -4); c.lineTo(5.5, 4); c.stroke() }
}

function tronco(c, v, t) {
  const [pele, , , cor, corte, calca, ex] = v
  const esc = tom(cor, -40)
  const corpo = caixa(-5.5, 8 + t, 11, 11 - t * 0.5, 4)
  forma(c, corpo, cor)
  sombrear(c, corpo, cor, -5.5, 0, 4, 0)
  c.save(); c.beginPath(); corpo(c); c.clip()
  if (corte === 'jaqueta') { c.fillStyle = '#c8bea2'; c.fillRect(1.5, 8 + t, 2.4, 11); c.fillStyle = esc; c.fillRect(0.8, 8 + t, 0.7, 11) }
  if (corte === 'colete') { c.fillStyle = tom(cor, 30); c.fillRect(-5.5, 8 + t, 11, 1.4); c.fillStyle = tom(cor, 14); c.fillRect(0.5, 12 + t, 4, 3.4); c.fillStyle = '#d0aa48'; c.fillRect(3.4, 10 + t, 1, 1) }
  if (corte === 'camisa') { c.fillStyle = tom(cor, 30); c.beginPath(); c.moveTo(0, 8 + t); c.lineTo(3, 11 + t); c.lineTo(5, 8 + t); c.fill(); c.fillStyle = esc; for (let i = 0; i < 3; i++) c.fillRect(3.4, 12 + t + i * 2.2, 0.8, 0.8) }
  if (corte === 'jaleco') { c.fillStyle = esc; c.fillRect(1.6, 8 + t, 0.6, 11); c.fillStyle = '#c0392b'; c.fillRect(-3, 11 + t, 2.6, 0.9); c.fillRect(-2.15, 10.15 + t, 0.9, 2.6) }
  if (corte === 'avental') { c.fillStyle = '#ddd2b2'; c.beginPath(); c.roundRect(0.5, 11 + t, 5, 9, 1); c.fill() }
  if (corte === 'moletom') { c.fillStyle = esc; c.beginPath(); c.roundRect(-1, 14 + t, 6, 3, 1); c.fill() }
  if (corte === 'macacao') { c.fillStyle = '#d8cfb4'; c.fillRect(-5.5, 8 + t, 11, 3.2); c.fillStyle = calca; c.fillRect(-5.5, 11.2 + t, 11, 9); c.fillStyle = '#d0aa48'; c.fillRect(2, 11.6 + t, 1, 1) }
  if (ex.includes('gravata')) { c.fillStyle = '#9a2f2a'; c.beginPath(); c.moveTo(2.6, 8.5 + t); c.lineTo(3.8, 15 + t); c.lineTo(2, 15 + t); c.fill() }
  if (ex.includes('camera')) { c.fillStyle = '#2b2420'; c.fillRect(-5, 9 + t, 10, 0.8); c.fillStyle = '#3a4244'; c.beginPath(); c.roundRect(0.4, 12.5 + t, 5, 3.6, 0.8); c.fill(); c.fillStyle = '#9fd0da'; c.beginPath(); c.arc(3.4, 14.3 + t, 1, 0, 7); c.fill() }
  c.restore()
  if (corte === 'jaleco') forma(c, caixa(-5.5, 16, 10, 6, 2), cor) // aba do jaleco
  forma(c, caixa(-5.8, 18, 11.6, 2, 1), '#3a2c22', 0.7) // cinto
  c.fillStyle = '#d0aa48'; c.fillRect(2.6, 18.4, 1.6, 1.2)
  void pele
}

// pose: 0 parado, 1 respirando, 2 golpe. Origem: pés no (0, 0).
function quadroHeroi(h, f, pose) {
  return guardar(`h ${h.nome} ${f} ${pose}`, () => quadro(56, 46, 22, 44, (c) => {
    const v = VISUAL[h.nome]
    const [pele, , , cor, corte, calca, ex] = v
    const t = pose === 1 ? 0.6 : 0
    const g = pose === 2
    const perto = PERTO.has(f)
    c.translate(0, -27)
    // mochila e braço de trás
    forma(c, caixa(-10, 9 + t, 6, 9, 2.4), '#6a5a3c'); c.fillStyle = '#857250'; c.fillRect(-9.4, 12 + t, 4.8, 1)
    traco(c, tom(cor, -24), 2.8, -2.5, 10 + t, -4.5, 16 + t)
    // pernas curtas e botas
    const passo = g && perto ? 1.6 : 0
    for (const [x, cc] of [[-2.6 - passo, tom(calca, -20)], [2.2 + passo, calca]]) { forma(c, caixa(x - 1.9, 19, 3.8, 6, 1.6), cc, 0.9); forma(c, caixa(x - 2.3, 23.6, 5.2, 3.4, 1.4), '#4a382a', 0.9) }
    tronco(c, v, t)
    const manga = corte === 'regata' || ex.includes('tatuagem') ? pele : cor
    // braço da frente com a arma
    const longe = !perto
    const mx = longe ? 9 : g ? 11 : 6.5
    const my = longe ? 12 + t : g ? 12.5 : 14 + t
    const ang = longe ? 0 : g ? 0.2 : -1.15
    if (f !== 'escudo') arma(c, f, mx + 0.8, my + 0.4, ang, longe && g ? 1.5 : 0)
    traco(c, manga, 2.8, 0.5, 9.5 + t, mx - 1.5, my)
    forma(c, elipse(mx - 0.4, my + 0.2, 1.6, 1.6), pele, 0.8)
    if (f === 'escudo') arma(c, f, mx + (g ? 3.5 : 1.5), my - 1, 0)
    c.save(); c.translate(0.5, -0.5 + t); cabeca(c, v); c.restore()
  }))
}

// (x, chão) em unidades do cenário. escala < 1 afasta a câmera.
export function desenharHeroi(c, x, chao, h, pose, caido, escala = 1) {
  const q = quadroHeroi(h, caido ? 'nada' : formaDa(h), caido ? 0 : pose)
  const k = escala
  if (!caido) return void c.drawImage(q.cv, x - q.ox * k, chao - q.oy * k, q.w * k, q.h * k)
  c.save(); c.translate(x, chao - 3 * k); c.rotate(-Math.PI / 2); c.drawImage(q.cv, -q.ox * k + 6 * k, -q.oy * k + 14 * k, q.w * k, q.h * k); c.restore()
}

// Retrato: busto, para os cartões. tamanho em pixels.
export function retrato(h, tamanho = 96) {
  return guardar(`r ${h.nome} ${tamanho}`, () => {
    const v = VISUAL[h.nome]
    const cv = document.createElement('canvas')
    cv.width = cv.height = tamanho
    const c = cv.getContext('2d')
    c.lineJoin = 'round'; c.lineCap = 'round'
    const g = c.createRadialGradient(tamanho * 0.5, tamanho * 0.35, 4, tamanho * 0.5, tamanho * 0.5, tamanho * 0.75)
    g.addColorStop(0, '#a04ad0'); g.addColorStop(1, '#2a0a44')
    c.fillStyle = g; c.fillRect(0, 0, tamanho, tamanho)
    c.scale(tamanho / 36, tamanho / 36)
    c.translate(17, 0)
    const [, , , cor] = v
    forma(c, (k) => { k.moveTo(-14, 37); k.bezierCurveTo(-13, 26, -6, 24, 0, 24); k.bezierCurveTo(6, 24, 13, 26, 14, 37); k.closePath() }, cor)
    c.translate(0, 14); c.scale(1.25, 1.25); cabeca(c, v, 0.9)
    return cv
  })
}

// ---------- Zumbis ----------

const CORPO_Z = {
  errante: { pele: ['#93a873', '#86a07c', '#a2a674', '#7f9472'], roupa: ['#5b6470', '#7a573f', '#5a6540', '#6d6076'], l: 10, alto: 0 },
  corredor: { pele: ['#adac70', '#9cab76'], roupa: ['#8a4234', '#3f5f6a', '#6c6c3a'], l: 8.5, alto: 0 },
  inchado: { pele: ['#a49d62', '#93996c'], roupa: ['#7c7046', '#5a606a'], l: 17, alto: 2 },
  blindado: { pele: ['#839468'], roupa: ['#34434c'], l: 15, alto: 9 },
}
export const corDoZumbi = (tipo) => CORPO_Z[tipo].pele[0]
function quadroZumbi(tipo, variante, passo) {
  return guardar(`z ${tipo} ${variante} ${passo}`, () => quadro(56, 64, 28, 62, (c) => {
    const m = CORPO_Z[tipo]
    const pele = m.pele[variante % m.pele.length]
    const cor = m.roupa[variante % m.roupa.length]
    const calca = ['#454850', '#544838', '#3e4850', '#4c4044'][variante % 4]
    const sangue = '#7a2420'
    const k = tipo === 'blindado' ? 1.25 : 1
    c.scale(k, k)
    const an = [[-2.4, 1.6], [0, 0], [2.4, -1.6], [0, 0]][passo]
    const sobe = passo % 2 ? 0.6 : 0
    const L = m.l / k
    // pernas
    for (const [dx, a, cc] of [[2, an[1], tom(calca, -20)], [-2, an[0], calca]]) {
      traco(c, cc, 3.2, dx, -16, dx + a, -3)
      forma(c, caixa(dx + a - 2.6, -3.4, 5, 3, 1.2), variante % 2 ? '#3a302a' : tom(pele, -20), 0.8)
    }
    // braço de trás
    traco(c, tom(pele, -30), 2.4, -3, -27 + sobe, -12, -25 + sobe)
    // tronco curvado
    const torso = tipo === 'inchado' ? elipse(-1, -21 + sobe, L / 2 + 2, 8.5) : (q) => { q.moveTo(-L / 2 + 1, -16); q.bezierCurveTo(-L / 2 - 3, -22, -L / 2 - 2, -30 + sobe, -1, -31 + sobe); q.bezierCurveTo(L / 2 + 1, -30 + sobe, L / 2 + 1, -22, L / 2, -16); q.closePath() }
    forma(c, torso, cor)
    sombrear(c, torso, cor, L / 2, 0, -L / 2, 0)
    c.save(); c.beginPath(); torso(c); c.clip()
    c.fillStyle = sangue; c.beginPath(); c.ellipse(-1, -24 + sobe, 2.4, 3, 0.3, 0, 7); c.fill()
    c.fillStyle = tom(pele, -10); c.beginPath(); c.moveTo(-L / 2, -17); for (let i = 0; i <= L; i += 2) c.lineTo(-L / 2 + i, -16 + (i % 4 ? -2 : 0)); c.lineTo(L / 2, -14); c.lineTo(-L / 2, -14); c.fill() // barra rasgada
    if (tipo === 'inchado') { c.fillStyle = pele; c.beginPath(); c.ellipse(-3, -18, 6, 4, 0, 0, 7); c.fill(); c.fillStyle = '#c4b860'; c.beginPath(); c.arc(-5, -20, 1, 0, 7); c.fill() }
    c.restore()
    if (tipo === 'blindado') { forma(c, caixa(-L / 2 - 1, -29 + sobe, L + 2, 11, 2.5), '#2c3740'); c.fillStyle = '#b8b39a'; c.fillRect(-L / 2, -25 + sobe, L, 1.6); forma(c, elipse(-L / 2, -28 + sobe, 3, 2.6), '#3c4a54', 0.8) }
    // cabeça caída para a frente
    const hx = tipo === 'corredor' ? 5 : 3.5, hy = -35 + sobe
    const rosto = elipse(hx, hy, 7, 6.6)
    forma(c, rosto, pele)
    sombrear(c, rosto, pele, hx - 7, 0, hx + 5, 0)
    if (tipo === 'blindado') { forma(c, (q) => { q.moveTo(hx - 7.5, hy + 1); q.bezierCurveTo(hx - 8, hy - 10, hx + 8, hy - 10, hx + 8, hy - 1); q.lineTo(hx + 8, hy + 1); q.closePath() }, '#2a343c'); forma(c, caixa(hx + 1, hy - 1.5, 7, 4, 1.4), 'rgba(120,170,190,0.85)', 0.7) }
    else if (variante % 3 !== 2) { const cab = ['#2c2420', '#5a4a34', '#6b675c'][variante % 3]; forma(c, (q) => { q.moveTo(hx - 7, hy); q.bezierCurveTo(hx - 7, hy - 8, hx + 4, hy - 9, hx + 6, hy - 4); q.lineTo(hx + 1, hy - 3.5); q.lineTo(hx - 2, hy - 1.5); q.closePath() }, cab, 0.9) }
    if (tipo === 'corredor') forma(c, (q) => { q.moveTo(hx - 7.5, hy + 4); q.bezierCurveTo(hx - 9, hy - 9, hx + 6, hy - 10, hx + 7, hy - 3); q.lineTo(hx + 2, hy - 4); q.lineTo(hx - 3, hy + 5); q.closePath() }, tom(cor, -10))
    // olhos que brilham e boca aberta
    for (const [x, s] of [[hx + 2.4, 1], [hx + 5.4, 0.75]]) { c.fillStyle = '#1a0f0c'; c.beginPath(); c.ellipse(x, hy + 0.5, 1.3 * s, 1.5 * s, 0, 0, 7); c.fill(); c.fillStyle = '#ffd34a'; c.beginPath(); c.arc(x + 0.2, hy + 0.4, 0.6 * s, 0, 7); c.fill() }
    forma(c, elipse(hx + 3.6, hy + 4, 2, 1.4), '#3a0f0d', 0.6)
    c.fillStyle = '#e8e0c0'; c.fillRect(hx + 2.6, hy + 2.9, 0.7, 0.7); c.fillRect(hx + 4, hy + 2.9, 0.7, 0.7)
    c.fillStyle = sangue; c.beginPath(); c.ellipse(hx - 3, hy - 2, 1.4, 1, 0, 0, 7); c.fill()
    // braço da frente, esticado
    const by = -28 + (passo > 1 ? 0.8 : -0.4) + sobe
    traco(c, tipo === 'blindado' ? '#2c3740' : cor, 3, -1, -28 + sobe, 5, by)
    traco(c, pele, 2.4, 5, by, 13, by + 0.6)
    forma(c, elipse(14, by + 0.8, 1.8, 1.5), pele, 0.7)
  }))
}
// Desenha e devolve a altura (para a barra de vida). Os zumbis olham para a esquerda.
export function desenharZumbi(c, x, chao, tipo, variante, passo, clarao, escala = 1) {
  const q = quadroZumbi(tipo, variante, passo)
  const k = escala
  c.save(); c.translate(x, chao); c.scale(-k, k)
  if (clarao) c.filter = 'brightness(2)'
  c.drawImage(q.cv, -q.ox, -q.oy, q.w, q.h)
  c.restore()
  return (36 + CORPO_Z[tipo].alto * 1.2) * k * (tipo === 'blindado' ? 1.25 : 1)
}
