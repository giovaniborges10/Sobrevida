// Toda a arte do jogo é desenhada aqui em pixels e guardada em cache: sobreviventes, zumbis, retratos, ícones e molduras.
import { CATALOGO, TIPOS } from './itens.js'
import { funcao } from './motor.js'

export function tela(w, h) {
  const cv = Object.assign(document.createElement('canvas'), { width: w, height: h })
  return [cv, cv.getContext('2d', { willReadFrequently: true })]
}
// Clareia (n > 0) ou escurece. A sombra puxa para o frio e a luz para o quente.
export function tom(cor, n) {
  const v = parseInt(cor.slice(1), 16)
  const f = (x, k) => Math.max(0, Math.min(255, Math.round(x + n * k)))
  return '#' + ((f(v >> 16, 1.05) << 16) | (f((v >> 8) & 255, 1) << 8) | f(v & 255, n > 0 ? 0.7 : 0.8)).toString(16).padStart(6, '0')
}
export function pincel(c) {
  const r = (cor, x, y, w = 1, h = 1) => { c.fillStyle = cor; c.fillRect(Math.round(x), Math.round(y), w, h) }
  return {
    r,
    // bloco com volume: luz na frente (direita), sombra atrás e embaixo
    b(cor, x, y, w, h) { r(cor, x, y, w, h); r(tom(cor, -26), x, y, Math.max(1, Math.round(w * 0.28)), h); r(tom(cor, 20), x + w - 1, y, 1, h - 1); r(tom(cor, -34), x, y + h - 1, w, 1) },
    lin(cor, x0, y0, x1, y1, e = 1) {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))))
      for (let i = 0; i <= n; i++) r(cor, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, e, e)
    },
  }
}
const PRETO = '#0d0f0e'
function contornar(cv, cor = PRETO) {
  const c = cv.getContext('2d')
  const { width: w, height: h } = cv
  const d = c.getImageData(0, 0, w, h).data
  const cheio = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 120
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.fillStyle = cor
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!cheio(x, y) && (cheio(x - 1, y) || cheio(x + 1, y) || cheio(x, y - 1) || cheio(x, y + 1))) c.fillRect(x, y, 1, 1)
  return cv
}
const guardados = new Map()
function guardar(chave, fazer) {
  if (!guardados.has(chave)) guardados.set(chave, fazer())
  return guardados.get(chave)
}

// ---------- Sobreviventes ----------

// pele, cabelo, penteado, roupa, corte da roupa, calça, acessórios
const VISUAL = {
  'Chico Tatuado': ['#c99a70', '#2a211c', 'careca', '#33343a', 'colete', '#39445a', 'barba tatuagem'],
  'Dona Carol': ['#d8ac86', '#a9a39b', 'coque', '#7d8a5c', 'avental', '#5a4a42', 'oculos'],
  Treinador: ['#83573a', '#1d1613', 'curto', '#5b4c86', 'moletom', '#3a3a44', 'bone bigode'],
  'Cris Ruivo': ['#dab08c', '#a5512a', 'topete', '#38583f', 'colete', '#3b3f36', 'barba'],
  'Sang-ho': ['#dcb48e', '#1c1716', 'curto', '#80868c', 'camisa', '#33363f', ''],
  Selene: ['#8a5c3e', '#1d1512', 'cacheado', '#cfc8b6', 'jaleco', '#4b6a70', ''],
  'Seu Ercílio': ['#d9b08c', '#d6d1c4', 'curto', '#8a7a58', 'camisa', '#5b4b38', 'chapeu bigode'],
  'Dr. Roberto Nevile': ['#7c5238', '#1b1512', 'curto', '#dcd7c8', 'jaleco', '#3c4250', 'oculos barba'],
  Elis: ['#dcb490', '#8a4b2a', 'rabo', '#74404c', 'moletom', '#46506a', 'cicatriz'],
  'Luís do TI': ['#87593c', '#1c1512', 'cacheado', '#c4c1b4', 'camisa', '#454a58', 'oculos gravata'],
  Zoé: ['#e0b894', '#3c241b', 'longo', '#b0433f', 'moletom', '#3d4660', ''],
  'Jéssica Valentim': ['#dcb08a', '#4a2a1c', 'franja', '#437a9c', 'regata', '#4a4238', ''],
  Tocantins: ['#cfa27a', '#c39a60', 'longo', '#9a6d33', 'jaqueta', '#4b4a44', 'chapeu'],
  Xande: ['#d6aa84', '#8f5a30', 'curto', '#8c3a2e', 'camisa', '#3c3f48', 'gravata'],
  Micaela: ['#6f4630', '#17110f', 'dreads', '#6e5f41', 'colete', '#3f3a34', 'bandana'],
  Cinza: ['#d4a882', '#1b1614', 'topete', '#46639a', 'camisa', '#5a4a3c', 'cicatriz'],
  Diácono: ['#d2a57e', '#3a2b20', 'curto', '#41392f', 'jaqueta', '#39404e', 'barba bone'],
  Erre: ['#98a78a', '#241a17', 'topete', '#8a3430', 'moletom', '#34343c', 'cicatriz'],
  'Nina Gambiarra': ['#c08f66', '#7a2f5c', 'moicano', '#4e6097', 'macacao', '#4e6097', 'oculosolda'],
  'Elinho Mecânico': ['#dcb08a', '#8a5a2c', 'curto', '#c8a63a', 'macacao', '#4a5568', 'bone'],
  'Dr. Gerson Freire': ['#d6a982', '#5c3820', 'curto', '#c46f2b', 'jaqueta', '#4a4640', 'oculos barba'],
  Glênio: ['#d9ae88', '#1d1714', 'franja', '#64803a', 'jaqueta', '#4b3f35', 'bandana'],
  'Franco Oeste': ['#d0a27a', '#1b1513', 'curto', '#80613a', 'jaqueta', '#4b4b44', 'camera'],
  'Caio Grua': ['#cfa27a', '#3b2c20', 'curto', '#3f7080', 'moletom', '#4a4238', 'capuz'],
  'Dario Dias': ['#cca078', '#4b3424', 'longo', '#47523a', 'colete', '#3f3a30', 'barba'],
}
const FORMA_INICIAL = { muralha: 'escudo', medico: 'pistola', atirador: 'pistola', retalhador: 'taco', engenheiro: 'pistola', batedor: 'faca' }
const formaDa = (h) => (h.equip.arma ? TIPOS[CATALOGO.get(h.equip.arma.nome).tipo].forma : FORMA_INICIAL[funcao(h)])

// d: direção da arma a partir da mão. Armas de fogo ficam sempre na horizontal.
function arma({ r, b, lin }, forma, x, y, d, atirou = 0) {
  const em = (n, s = 0) => [x + d[0] * n - d[1] * s, y + d[1] * n + d[0] * s]
  const eixo = (cor, a, z, e, s = 0) => lin(cor, ...em(a, s), ...em(z, s), e)
  const ACO = '#9aa3a3'
  x -= atirou
  if (forma === 'escudo') { b('#4b5960', x, y - 15, 5, 26); r('#7f9aa0', x + 1, y - 11, 3, 6); r('#aebfc0', x + 3, y - 11, 1, 3); r('#b89a3c', x + 1, y - 1, 3, 2) }
  if (forma === 'taco') { eixo('#7c5633', -3, 16, 2); eixo('#b98650', 7, 16, 3); eixo('#d6a86c', 8, 15, 1); eixo('#7a2c26', 13, 14, 3) }
  if (forma === 'marreta') { eixo('#6d4a2b', -4, 16, 2); lin('#6f7a7c', ...em(16, -4), ...em(16, 5), 4); lin(ACO, ...em(17, -4), ...em(17, 4), 1) }
  if (forma === 'faca') { eixo('#3b2a20', -1, 2, 2); eixo(ACO, 3, 10, 2); eixo('#dbe3e0', 3, 11, 1) }
  if (forma === 'espada') { eixo('#3b2a20', -3, 1, 2); lin('#b89a3c', ...em(2, -2), ...em(2, 2), 1); eixo(ACO, 3, 19, 2); eixo('#e3ebe8', 3, 20, 1) }
  if (forma === 'haste') { const g = d[0] > 0.8 ? 5 : 0; lin('#7c5633', x - 8 + g, y + 3, x + 14 + g, y - 2, 1); lin('#5c3f26', x - 8 + g, y + 4, x + 14 + g, y - 1, 1); lin('#dbe3e0', x + 14 + g, y - 3, x + 19 + g, y - 3, 1); r(ACO, x + 14 + g, y - 4, 2, 4) }
  if (forma === 'serra') { b('#b4571f', x - 3, y - 4, 8, 7); r('#2d2f30', x - 2, y - 6, 5, 1); b(ACO, x + 5, y - 2, 13, 4); for (let i = 0; i < 13; i += 2) { r('#3a4040', x + 5 + i, y - 3); r('#3a4040', x + 6 + i, y + 2) } }
  if (forma === 'pistola') { b('#4d5657', x, y - 3, 8, 3); r('#869090', x + 1, y - 3, 6, 1); b('#33383a', x, y, 3, 3) }
  if (forma === 'fuzil') { b('#6d4a2b', x - 7, y - 2, 6, 4); b('#454d4f', x - 1, y - 3, 11, 3); r('#757f80', x + 10, y - 2, 7, 1); b('#2f3537', x + 2, y, 3, 5); r('#757f80', x, y - 5, 5, 1) }
  if (forma === 'arco') { for (let i = -10; i <= 10; i++) r('#7c5633', x + 5 - Math.round((i * i) / 18), y + i, 2, 1); lin('#d9cfae', x, y - 10, atirou ? x : x - 4, y); lin('#d9cfae', atirou ? x : x - 4, y, x, y + 10); if (!atirou) lin('#dbe3e0', x - 4, y, x + 9, y) }
  if (forma === 'chama') { b('#8a3226', x - 4, y + 1, 8, 4); b('#4d5657', x - 4, y - 3, 14, 3); r('#b89a3c', x + 10, y - 4, 2, 4) }
}

function roupaDeLado(p, corte, cor, calca, t) {
  const { r, b } = p
  b(cor, -6, 27 + t, 12, 15 - t)
  const esc = tom(cor, -40)
  if (corte === 'jaqueta') { r('#b9ae92', 2, 28 + t, 2, 10); r(esc, 1, 28 + t, 1, 13); r(esc, -3, 35 + t, 4, 1); r(tom(cor, 30), 3, 27 + t, 3, 2) }
  if (corte === 'colete') { r(tom(cor, 45), -6, 30 + t, 12, 1); b(tom(cor, 12), 0, 33 + t, 5, 4); r(esc, -3, 33 + t, 2, 7); r('#b89a3c', 4, 31 + t) }
  if (corte === 'camisa') { r(tom(cor, 35), 2, 27 + t, 3, 2); for (let i = 0; i < 4; i++) r(esc, 4, 30 + t + i * 3) }
  if (corte === 'jaleco') { b(cor, -6, 38, 11, 10); r(esc, 2, 29 + t, 1, 18); r('#a8322a', -3, 31 + t, 3, 1); r('#a8322a', -2, 30 + t, 1, 3) }
  if (corte === 'avental') { b('#cfc4a4', 0, 31 + t, 6, 15); r('#9a8f74', 1, 38, 4, 1) }
  if (corte === 'moletom') { r(esc, -1, 37 + t, 6, 3); r(tom(cor, 30), 3, 28 + t, 1, 4); b(tom(cor, -14), -6, 26 + t, 5, 3) }
  if (corte === 'macacao') { r('#c9c1a8', -1, 27 + t, 6, 5); b(calca, -5, 32 + t, 11, 10 - t); r(calca, 0, 27 + t, 2, 6); r('#b89a3c', 1, 32 + t) }
  r('#2b2420', -6, 41, 12, 2); r('#b89a3c', 3, 41, 2, 2)
}
function cabecaDeLado(p, pele, cab, estilo, ex, t) {
  const { r, b } = p
  const y = 15 + t
  const cesc = tom(cab, -18)
  const cluz = tom(cab, 24)
  if (estilo === 'longo') b(cab, -7, y, 6, 16)
  if (estilo === 'rabo') { b(cab, -9, y + 1, 4, 11) }
  if (estilo === 'dreads') for (let i = 0; i < 4; i++) r(i % 2 ? cab : cluz, -8 + i, y + 2, 1, 12 - i)
  if (estilo === 'coque') b(cab, -8, y - 3, 5, 5)
  b(pele, -5, y, 10, 12); r(pele, 5, y + 6, 1, 2); r(tom(pele, -30), -2, y + 12, 5, 1)
  r('#171412', 2, y + 5, 2, 2); r('#e8e2d0', 2, y + 5); r(cesc, 1, y + 3, 4, 1); r(tom(pele, -45), 2, y + 9, 3, 1); r(tom(pele, -24), -2, y + 5, 2, 3)
  if (estilo !== 'careca') { r(cab, -6, y - 2, 11, 4); r(cab, -6, y, 4, 7); r(cluz, -2, y - 2, 5, 1); r(cesc, -6, y + 4, 2, 3) } else r(tom(pele, 30), 0, y, 3, 1)
  if (estilo === 'topete') { b(cab, 0, y - 4, 6, 4); r(cluz, 2, y - 4, 3, 1) }
  if (estilo === 'cacheado') for (const [a, k] of [[-7, -3], [-4, -5], [0, -5], [3, -3], [-8, 1], [-7, 5]]) { b(cab, a, y + k, 4, 4); r(cluz, a + 2, y + k) }
  if (estilo === 'moicano') { b(cab, -5, y - 6, 8, 6); r(cluz, -3, y - 6, 5, 1) }
  if (estilo === 'franja') { r(cab, 0, y, 5, 3); r(cab, -7, y, 4, 12) }
  if (ex.includes('barba')) { r(cab, -2, y + 8, 7, 4); r(cesc, -2, y + 11, 7, 1); r(tom(pele, -45), 2, y + 9, 2, 1) }
  if (ex.includes('bigode')) r(cab, 2, y + 8, 4, 1)
  if (ex.includes('oculos')) { r('#1b1f22', 0, y + 4, 6, 1); r('#8fb0b5', 2, y + 5, 3, 2); r('#1b1f22', -4, y + 4, 4, 1) }
  if (ex.includes('oculosolda')) { r('#3a3030', -6, y - 1, 11, 2); r('#c98a35', 1, y - 2, 4, 3) }
  if (ex.includes('bone')) { b('#8a3a30', -6, y - 3, 11, 4); r('#6a2a24', 4, y, 5, 1) }
  if (ex.includes('chapeu')) { b('#6f5433', -5, y - 5, 9, 5); r('#3f2f1d', -5, y - 1, 9, 1); b('#7d6040', -9, y, 18, 2) }
  if (ex.includes('bandana')) { r('#a8322a', -6, y + 1, 11, 2); r('#a8322a', -8, y + 2, 2, 4) }
  if (ex.includes('cicatriz')) r('#8f3a34', 1, y + 2, 1, 6)
  if (ex.includes('capuz')) { r('#305663', -7, y - 2, 4, 12); r('#305663', -6, y - 3, 8, 2) }
}

const HW = 68, HH = 64, HX = 26 // tamanho do quadro e centro do corpo
function quadroHeroi(h, forma, pose) {
  return guardar(`h ${h.nome} ${forma} ${pose}`, () => {
    const [pele, cab, estilo, cor, corte, calca, ex] = VISUAL[h.nome]
    const [cv, c] = tela(HW, HH)
    c.translate(HX, 4)
    const p = pincel(c)
    const { r, b } = p
    const t = pose === 1 ? 1 : 0
    const g = pose === 2
    const perto = ['taco', 'marreta', 'faca', 'espada', 'haste', 'serra', 'escudo'].includes(forma)
    // mochila e braço de trás
    b('#5c5136', -11, 28 + t, 6, 12); r('#7a6c48', -10, 32 + t, 4, 1)
    b(tom(cor, -22), -2, 30 + t, 4, 8)
    // pernas e botas
    b(tom(calca, -16), -5 - (g && perto ? 2 : 0), 42, 5, 11); b(calca, 1 + (g && perto ? 2 : 0), 42, 5, 11)
    r(tom(calca, -38), 2, 47, 3, 1)
    b('#3a2c22', -6 - (g && perto ? 2 : 0), 52, 6, 4); b('#4a382a', 1 + (g && perto ? 2 : 0), 52, 7, 4)
    r(tom(pele, -24), -2, 25 + t, 5, 3)
    roupaDeLado(p, corte, cor, calca, t)
    cabecaDeLado(p, pele, cab, estilo, ex, t)
    if (ex.includes('gravata')) r('#8a2f2a', 3, 29 + t, 1, 7)
    if (ex.includes('camera')) { r('#2b2420', -4, 28 + t, 8, 1); b('#33383a', 0, 33 + t, 6, 4); r('#8fb0b5', 3, 34 + t, 2, 2) }
    // braço da frente com a arma
    const manga = corte === 'regata' || ex.includes('tatuagem') ? pele : cor
    const longe = !perto
    const mx = longe ? 10 : g ? 13 : 8
    const my = longe ? 32 + t : g ? 33 : 35 + t
    const dir = longe ? [1, 0] : g ? [0.98, 0.2] : [0.42, -0.9]
    if (forma !== 'escudo') arma(p, forma, mx + 1, my + 1, dir, longe && g ? 2 : 0)
    p.lin(tom(manga, -14), -1, 30 + t, mx - 3, my, 4); p.lin(tom(manga, 14), 0, 30 + t, mx - 3, my, 1)
    if (ex.includes('tatuagem')) { r('#4a5a5a', 2, 32 + t, 2, 1); r('#4a5a5a', 4, 34 + t, 2, 1) }
    b(pele, mx - 1, my, 3, 3)
    if (forma === 'escudo') arma(p, forma, mx + (g ? 5 : 2), my - 2, dir)
    return contornar(cv)
  })
}
// (x, chão) em pixels do cenário.
export function desenharHeroi(c, x, chao, h, pose, caido) {
  const q = quadroHeroi(h, caido ? 'nada' : formaDa(h), caido ? 0 : pose)
  if (!caido) return void c.drawImage(q, x - HX, chao - 60)
  c.save(); c.translate(x, chao - 4); c.rotate(-Math.PI / 2); c.drawImage(q, -HX + 10, -40); c.restore()
}

// ---------- Retratos ----------

export const RETRATO = 36
export function retrato(h) {
  return guardar('r ' + h.nome, () => {
    const [pele, cab, estilo, cor, corte, , ex] = VISUAL[h.nome]
    const [corpo, c] = tela(RETRATO, RETRATO)
    const { r } = pincel(c)
    const s1 = tom(pele, -24), s2 = tom(pele, -46), luz = tom(pele, 22)
    const ce = tom(cab, -20), cl = tom(cab, 26)
    // cabelo de trás
    if (estilo === 'longo' || estilo === 'franja') { r(ce, 8, 7, 20, 22); r(cab, 8, 9, 3, 19); r(cab, 25, 9, 3, 19) }
    if (estilo === 'dreads') for (let i = 0; i < 8; i++) r(i % 2 ? ce : cab, 7 + i * 3, 8, 2, 20 + (i % 3) * 2)
    if (estilo === 'rabo') r(ce, 25, 6, 5, 18)
    if (estilo === 'coque') { r(cab, 13, 1, 10, 6); r(cl, 18, 2, 3, 1) }
    // ombros
    r(tom(cor, -24), 3, 29, 30, 7); r(cor, 6, 28, 25, 8); r(tom(cor, 22), 26, 28, 5, 2); r(tom(cor, -40), 6, 33, 1, 3); r(tom(cor, -40), 29, 33, 1, 3)
    if (corte === 'jaqueta') { r('#b9ae92', 15, 29, 7, 7); r(tom(cor, -40), 14, 28, 1, 8); r(tom(cor, -40), 22, 28, 1, 8); r(tom(cor, 30), 10, 28, 4, 3) }
    if (corte === 'jaleco') { r('#587a80', 15, 29, 7, 7); r('#a8322a', 25, 31, 3, 1); r('#a8322a', 26, 30, 1, 3) }
    if (corte === 'colete') { r(tom(cor, 40), 10, 29, 2, 7); r(tom(cor, 40), 25, 29, 2, 7); r(tom(cor, -30), 15, 32, 7, 1) }
    if (corte === 'macacao') { r('#c9c1a8', 12, 28, 13, 4); r('#b89a3c', 11, 32); r('#b89a3c', 25, 32) }
    if (corte === 'avental') r('#cfc4a4', 12, 31, 13, 5)
    if (corte === 'moletom') { r(tom(cor, -30), 10, 27, 4, 4); r(tom(cor, -30), 23, 27, 4, 4); r('#d9cfae', 16, 31, 1, 4); r('#d9cfae', 20, 31, 1, 4) }
    if (corte === 'camisa') { r(tom(cor, 30), 13, 28, 4, 3); r(tom(cor, 30), 20, 28, 4, 3) }
    if (corte === 'regata') { r(pele, 4, 28, 7, 5); r(luz, 26, 28, 6, 4) }
    if (ex.includes('gravata')) { r('#8a2f2a', 17, 29, 3, 7); r('#a8463e', 18, 30, 1, 5) }
    if (ex.includes('camera')) { r('#2b2420', 11, 28, 2, 8); r('#2b2420', 24, 28, 2, 8) }
    // pescoço e rosto
    r(s2, 14, 24, 8, 5); r(s1, 16, 25, 6, 4)
    r(pele, 11, 8, 14, 15); r(pele, 12, 23, 12, 1); r(pele, 14, 24, 8, 1)
    r(s1, 11, 8, 4, 14); r(s1, 12, 22, 4, 2); r(luz, 22, 11, 2, 4); r(luz, 21, 18, 2, 2)
    r(s1, 10, 14, 1, 4); r(pele, 25, 14, 1, 4)
    // olhos, nariz e boca
    for (const x of [14, 20]) { r('#e9e2cf', x, 15, 3, 2); r('#1d1714', x + 1, 15, 2, 2); r(ce, x - 1, 13, 4, 1); r(s2, x, 17, 3, 1) }
    r(s1, 18, 16, 1, 4); r(s2, 17, 20, 3, 1); r('#7a3a34', 16, 22, 5, 1)
    // cabelo
    if (estilo === 'careca') r(luz, 19, 8, 4, 1)
    else { r(cab, 10, 5, 16, 5); r(cab, 12, 4, 12, 1); r(ce, 10, 8, 2, 7); r(cab, 24, 8, 2, 6); r(cl, 18, 5, 5, 1); r(ce, 11, 9, 5, 1) }
    if (estilo === 'topete') { r(cab, 13, 2, 12, 4); r(cl, 18, 2, 6, 1); r(ce, 13, 5, 5, 1) }
    if (estilo === 'cacheado') for (const [a, b] of [[7, 5], [9, 2], [13, 1], [17, 1], [21, 2], [24, 5], [7, 9], [25, 9]]) { r(cab, a, b, 5, 5); r(cl, a + 3, b + 1); r(ce, a, b + 4, 3, 1) }
    if (estilo === 'moicano') { r(s1, 11, 7, 4, 4); r(pele, 21, 7, 4, 4); r(ce, 14, 0, 8, 9); r(cab, 16, 0, 6, 9); r(cl, 19, 1, 1, 6) }
    if (estilo === 'franja') { r(cab, 11, 8, 14, 4); r(ce, 14, 11, 3, 1); r(cl, 19, 8, 4, 1) }
    if (ex.includes('barba')) { r(ce, 11, 20, 3, 4); r(cab, 13, 21, 11, 4); r(ce, 14, 25, 8, 1); r(cab, 23, 19, 2, 4); r('#7a3a34', 16, 22, 4, 1) }
    if (ex.includes('bigode')) { r(cab, 14, 21, 8, 1); r(ce, 14, 21, 3, 1) }
    if (ex.includes('oculos') && !ex.includes('solda')) { for (const x of [13, 19]) { r('#1b1f22', x, 14, 5, 4); r('#6f8f95', x + 1, 15, 3, 2); r('#c4d6d4', x + 3, 15) } r('#1b1f22', 18, 15) }
    if (ex.includes('oculosolda')) { r('#3a3030', 10, 7, 16, 3); for (const x of [12, 19]) { r('#2b2420', x, 6, 5, 5); r('#c98a35', x + 1, 7, 3, 3); r('#f0c070', x + 3, 7) } }
    if (ex.includes('bone')) { r('#6a2a24', 9, 3, 18, 6); r('#8a3a30', 12, 2, 14, 5); r('#a8544a', 19, 3, 5, 1); r('#4e1f1b', 9, 8, 20, 2) }
    if (ex.includes('chapeu')) { r('#5a4329', 10, 1, 16, 7); r('#7d6040', 14, 1, 12, 5); r('#3f2f1d', 10, 6, 16, 2); r('#6f5433', 4, 8, 28, 2); r('#8d6e4a', 18, 8, 12, 1) }
    if (ex.includes('bandana')) { r('#7a2420', 10, 8, 16, 3); r('#a8322a', 14, 8, 12, 2); r('#7a2420', 7, 10, 3, 6) }
    if (ex.includes('capuz')) { r('#305663', 7, 3, 22, 4); r('#274652', 7, 5, 4, 22); r('#3f7080', 26, 5, 3, 22) }
    if (ex.includes('cicatriz')) { r('#9a4038', 22, 12, 1, 7); r('#9a4038', 21, 15) }
    if (ex.includes('tatuagem')) { r('#4a5a5a', 12, 25, 3, 1); r('#4a5a5a', 13, 12, 1, 2) }
    r(s2, 13, 19, 2, 1); r('#5c4a38', 22, 20, 1, 1) // sujeira
    contornar(corpo)
    const [cv, f] = tela(RETRATO, RETRATO)
    const q = pincel(f).r
    q('#2b3431', 0, 0, 36, 36); q('#37423c', 0, 0, 36, 14)
    for (let y = 10; y < 26; y++) for (let x = y % 2; x < 36; x += 2) q(y < 18 ? '#2b3431' : '#212927', x, y)
    q('#212927', 0, 26, 36, 10)
    q('#171d1b', 2, 4, 5, 14); q('#171d1b', 29, 2, 5, 18) // janelas ao fundo
    f.drawImage(corpo, 0, 0)
    return cv
  })
}

// ---------- Pets ----------

// Cada pet: desenho da família e as cores dele.
const VISUAL_PET = {
  Neguinho: ['cao', { pelo: '#26221f', claro: '#3a3430', orelha: 'caida' }],
  Julie: ['cao', { pelo: '#e6e1d6', claro: '#f4f0e6', mancha: '#2a2522', orelha: 'franja', laco: '#c0506a' }],
  Mila: ['cao', { pelo: '#c79a52', claro: '#dcb46a', mancha: '#2a2420', orelha: 'pe', sela: true }],
  Niko: ['cao', { pelo: '#e6e1d6', claro: '#f4f0e6', mancha: '#2a2522', orelha: 'franja', juba: true }],
  Timão: ['cao', { pelo: '#ece8de', claro: '#faf7f0', mancha: '#8a5a32', orelha: 'dobrada' }],
  Fumaça: ['gato', { pelo: '#7d8287', claro: '#9aa0a4', olho: '#d8c050' }],
  Faísca: ['gato', { pelo: '#d4823a', claro: '#e8a45a', listra: '#a85a24', olho: '#6aa84a' }],
  Pipoca: ['gato', { pelo: '#ece8e0', claro: '#faf8f2', olho: '#5a9ad0' }],
  Milo: ['gato', { pelo: '#e2a868', claro: '#f0c48a', listra: '#c4864a', olho: '#c09a3a' }],
  Luna: ['gato', { pelo: '#ece8e0', claro: '#faf8f2', metade: '#7d8287', olho: '#7ab06a' }],
  Correio: ['ave', { pena: '#8a9096', clara: '#a8aeb4', peito: '#6a7a8a', pescoco: '#4e8a7a', bico: '#3a3634', olho: '#d06a2a' }],
  Falador: ['ave', { pena: '#3f9a4a', clara: '#5ab45a', peito: '#d8c040', pescoco: '#c8402e', bico: '#2a2624', olho: '#e8dcc0', curvo: true }],
  Sentinela: ['ave', { pena: '#25272c', clara: '#3a3e48', peito: '#2e3038', pescoco: '#2a2c34', bico: '#1a1a1e', olho: '#1a1a1a' }],
  Harpia: ['ave', { pena: '#6e7076', clara: '#b8b8b4', peito: '#e2e0d8', pescoco: '#3a3a3e', bico: '#2a2624', olho: '#c89a3a', curvo: true, crista: true }],
  Celeste: ['ave', { pena: '#2e6eb4', clara: '#4a90d0', peito: '#e8c040', pescoco: '#2e6eb4', bico: '#1e1e22', olho: '#e8dcc0', curvo: true }],
  'Varre-Varre': ['aspirador', {}],
  Zumbido: ['drone', {}],
  'K9-Ferrugem': ['robocao', {}],
  'Sentinela-7': ['torre', {}],
  ÍRIS: ['tela', {}],
  Fuinha: ['furao', {}],
  'Cobaia 47': ['rato', {}],
}
const DESENHO_PET = {
  cao({ r }, v) {
    const s = tom(v.pelo, -22), mancha = v.mancha ?? s
    if (v.orelha === 'caida') { r(s, 7, 10, 5, 12); r(s, 24, 10, 5, 12) }
    if (v.orelha === 'franja') { r(mancha, 6, 9, 6, 16); r(mancha, 24, 9, 6, 16); r(tom(mancha, 20), 7, 11, 2, 10); r(tom(mancha, 20), 27, 11, 2, 10) }
    if (v.orelha === 'pe') { for (let i = 0; i < 7; i++) { r(mancha, 10 + Math.floor(i / 2), 3 + i, 5 - i * 0.6, 1); r(mancha, 22 - Math.floor(i / 3), 3 + i, 4, 1) } r('#c98a7a', 12, 7, 1, 3); r('#c98a7a', 23, 7, 1, 3) }
    if (v.orelha === 'dobrada') { r(mancha, 10, 7, 5, 4); r(mancha, 21, 7, 5, 4); r(tom(mancha, -20), 13, 10, 2, 1); r(tom(mancha, -20), 21, 10, 2, 1) }
    if (v.juba) { r(s, 8, 6, 20, 22); r(v.pelo, 9, 5, 18, 3) }
    // ombros e cabeça
    r(s, 6, 28, 24, 8); r(v.pelo, 8, 27, 20, 9); r(v.claro, 14, 28, 8, 8)
    r(v.pelo, 10, 8, 16, 17); r(v.pelo, 11, 25, 14, 2); r(s, 10, 8, 3, 16); r(v.claro, 22, 10, 2, 5)
    if (v.sela) { r(mancha, 11, 7, 14, 5); r(tom(mancha, 20), 17, 7, 4, 1) }
    if (v.mancha && !v.sela && v.orelha === 'dobrada') { r(mancha, 19, 9, 6, 8); r(tom(mancha, 20), 22, 10, 2, 2) }
    if (v.orelha === 'franja') { r(v.claro, 14, 5, 8, 4); r(v.laco ?? v.claro, 16, 3, 4, 3); if (v.laco) { r(tom(v.laco, 30), 17, 3, 1, 1); r(v.laco, 14, 4, 2, 2); r(v.laco, 20, 4, 2, 2) } }
    // focinho, nariz, olhos
    r(v.claro, 13, 17, 10, 8); r(tom(v.claro, -14), 13, 23, 10, 2); r('#151312', 16, 17, 4, 3); r('#5a5450', 17, 17, 1, 1)
    r('#151312', 17, 20, 1, 3); r('#151312', 15, 23, 6, 1); r('#a8464a', 17, 24, 2, 2)
    for (const x of [13, 20]) { r('#151312', x, 13, 3, 3); r('#efe8d8', x + 1, 13) }
    if (v.pelo === '#26221f') for (const x of [13, 20]) r('#5a4a3a', x - 1, 11, 4, 1)
  },
  gato({ r }, v) {
    const s = tom(v.pelo, -22)
    const meio = (cor, x, y, w, h) => { r(cor, x, y, w, h); if (v.metade && x + w > 18) r(v.metade, Math.max(18, x), y, x + w - Math.max(18, x), h) }
    // orelhas pontudas
    for (let i = 0; i < 5; i++) { meio(v.pelo, 11 - i, 6 + i, 2 + i * 1.4, 1); meio(v.pelo, 25 - i * 0.4, 6 + i, 2 + i * 1.4, 1) }
    r('#d88a8a', 10, 9, 2, 2); r('#d88a8a', 25, 9, 2, 2)
    meio(s, 6, 29, 24, 7); meio(v.pelo, 8, 28, 20, 8); meio(v.claro, 14, 29, 8, 7)
    meio(v.pelo, 9, 10, 18, 16); meio(v.pelo, 11, 26, 14, 1); meio(v.pelo, 8, 14, 20, 8)
    r(tom(v.metade ?? v.pelo, -18), 8, 13, 3, 10)
    if (v.listra) for (const x of [14, 17, 20]) r(v.listra, x, 10, 2, 4)
    if (v.listra) { r(v.listra, 8, 17, 3, 1); r(v.listra, 25, 17, 3, 1) }
    meio(v.claro, 13, 19, 10, 6)
    for (const x of [12, 20]) { r(v.olho, x, 14, 4, 3); r('#141414', x + 1, 14, 2, 3); r('#f4f0e0', x + 3, 14) }
    r('#d07a82', 17, 19, 2, 2); r('#5a3a3a', 17, 21, 1, 2); r('#5a3a3a', 15, 23, 6, 1)
    for (const [x, y] of [[4, 19], [4, 22], [28, 19], [28, 22]]) r('#e8e2d2', x, y, 4, 1)
  },
  ave({ r }, v) {
    const s = tom(v.pena, -24)
    // corpo de lado, olhando para a direita
    r(s, 6, 22, 20, 14); r(v.pena, 8, 21, 18, 15); r(v.peito, 18, 22, 9, 14); r(tom(v.peito, -18), 18, 30, 9, 2)
    r(s, 5, 26, 6, 8); for (let i = 0; i < 4; i++) r(tom(v.clara, -10 * i), 7 + i * 3, 25 + i, 2, 8)
    r(v.pescoco, 14, 15, 12, 8); r(tom(v.pescoco, 24), 20, 17, 4, 3)
    r(v.pena, 12, 5, 15, 13); r(v.clara, 21, 6, 5, 5); r(s, 12, 6, 3, 11)
    if (v.crista) { for (const [x, h] of [[11, 7], [14, 9], [17, 6]]) r(v.pescoco, x, 5 - h + 3, 3, h); r(v.peito, 18, 8, 9, 9) }
    // bico
    if (v.curvo) { r(v.bico, 26, 9, 5, 4); r(v.bico, 28, 12, 3, 3); r(v.bico, 29, 15, 2, 1); r(tom(v.bico, 40), 27, 9, 3, 1) }
    else { r(v.bico, 26, 10, 6, 3); r(tom(v.bico, 40), 26, 10, 3, 1); r('#e8e0d0', 25, 9, 2, 2) }
    r(v.olho, 21, 9, 3, 3); r('#101010', 22, 10, 1, 1); r('#f4f0e0', 23, 9)
    if (v.pena === '#3f9a4a') { r('#c8402e', 24, 6, 3, 3); r('#d8c040', 13, 14, 5, 3) }
  },
  aspirador({ r }) {
    r('#3a3e44', 4, 18, 28, 14); r('#5a6068', 5, 16, 26, 14); r('#7a828a', 7, 15, 22, 4); r('#9aa4ac', 12, 15, 10, 1)
    r('#2a2e32', 4, 28, 28, 3); r('#c04a3a', 15, 20, 6, 4); r('#f07a5a', 16, 21, 2, 1)
    for (const x of [8, 25]) { r('#1e2024', x, 31, 4, 3) }
    r('#6a5a3a', 2, 30, 6, 2); r('#8a7a52', 28, 31, 6, 1) // poeira
  },
  drone({ r, lin }) {
    for (const x of [3, 25]) { r('#2a2e32', x, 9, 8, 2); r('#8a929a', x + 1, 8, 6, 1); r('#4a4e54', x + 3, 11, 2, 5) }
    lin('#4a4e54', 9, 15, 13, 18, 2); lin('#4a4e54', 27, 15, 23, 18, 2)
    r('#c89a3a', 11, 16, 14, 9); r('#e0b44a', 13, 16, 10, 2); r('#8a6a2a', 11, 23, 14, 2)
    r('#1a1c20', 15, 19, 6, 4); r('#5ac0d0', 16, 20, 2, 2)
    r('#7a5a3a', 13, 26, 10, 7); r('#9a7a50', 14, 26, 8, 2); r('#5a3a22', 17, 27, 2, 6) // caixinha
  },
  robocao({ r }) {
    const ferro = '#8a6a50', fer = '#a8603a'
    r(ferro, 9, 3, 5, 7); r(ferro, 23, 3, 5, 7); r('#5a4434', 10, 4, 3, 5); r('#5a4434', 24, 4, 3, 5)
    r('#5a4a40', 6, 28, 24, 8); r('#7a6858', 8, 27, 20, 9); r('#c07a3a', 16, 29, 4, 3)
    r(ferro, 9, 8, 18, 18); r('#a88a6a', 21, 10, 4, 5); r('#5a4434', 9, 8, 3, 18)
    r(fer, 11, 21, 4, 3); r(fer, 23, 12, 2, 4); r(fer, 13, 9, 3, 2) // ferrugem
    r('#6a5444', 12, 18, 12, 7); r('#2a2420', 16, 18, 4, 2)
    r('#2a2420', 13, 23, 10, 1); for (let x = 14; x < 22; x += 2) r('#cfc6b4', x, 22)
    for (const x of [12, 20]) { r('#1a1614', x, 12, 5, 4); r('#e04a2a', x + 1, 13, 3, 2); r('#ffb07a', x + 2, 13) }
    r('#3a302a', 17, 3, 2, 5); r('#e04a2a', 17, 2, 2, 1)
  },
  torre({ r, lin }) {
    lin('#4a4e54', 12, 26, 7, 35, 2); lin('#4a4e54', 24, 26, 29, 35, 2); lin('#3a3e44', 18, 27, 18, 35, 2)
    r('#5a6460', 8, 14, 20, 13); r('#7a8682', 10, 14, 16, 3); r('#3e4644', 8, 24, 20, 3)
    r('#2a2e30', 26, 17, 9, 4); r('#4a5250', 26, 17, 9, 1); r('#1a1c1e', 33, 18, 2, 2)
    r('#c8a03a', 11, 19, 3, 3); r('#1a1c1e', 15, 18, 8, 5); r('#e04a2a', 16, 19, 2, 2)
    r('#3e4644', 14, 9, 8, 6); r('#5a6460', 15, 9, 6, 2); r('#7aa0a8', 20, 11, 1, 2)
    r('#c8a03a', 9, 27, 2, 1)
  },
  tela({ r }) {
    r('#3a3e44', 5, 5, 26, 22); r('#5a6068', 6, 4, 24, 2); r('#0e1418', 7, 7, 22, 17)
    for (let y = 8; y < 24; y += 2) r('#122028', 7, y, 22, 1)
    r('#1e5a6a', 11, 10, 14, 11); r('#2a90a8', 13, 11, 10, 9); r('#7ae0f0', 15, 13, 6, 5); r('#e8fcff', 16, 14, 3, 3); r('#0e1418', 17, 15, 1, 1)
    r('#2a2e32', 15, 27, 6, 4); r('#4a4e54', 9, 31, 18, 3); r('#7ae0f0', 26, 25, 2, 1)
  },
  furao({ r }) {
    r('#c8b898', 4, 26, 30, 10); r('#e0d4b8', 8, 25, 22, 10); r('#5a4a3a', 2, 30, 6, 6)
    r('#d8ccb0', 10, 9, 18, 17); r('#efe6d0', 12, 18, 14, 8); r('#b8a888', 10, 9, 3, 16)
    r('#c8b898', 9, 6, 5, 5); r('#c8b898', 24, 6, 5, 5); r('#d88a8a', 10, 7, 3, 3); r('#d88a8a', 25, 7, 3, 3)
    r('#4a3a2e', 10, 13, 18, 5); r('#6a5644', 11, 12, 16, 1) // máscara
    for (const x of [12, 21]) { r('#141210', x, 14, 4, 3); r('#efe8d8', x + 2, 14) }
    r('#a85a5a', 17, 20, 3, 2); r('#5a3a3a', 18, 22, 1, 2); r('#5a3a3a', 16, 24, 5, 1)
    for (const [x, y] of [[5, 21], [27, 21]]) r('#efe6d0', x, y, 5, 1)
  },
  rato({ r }) {
    r('#e2ddd2', 6, 27, 24, 9); r('#f4f0e8', 8, 26, 20, 10)
    r('#e8b0b0', 4, 5, 10, 10); r('#e8b0b0', 22, 5, 10, 10); r('#f4d0d0', 6, 7, 6, 6); r('#f4d0d0', 24, 7, 6, 6)
    r('#ece8de', 10, 10, 16, 15); r('#f8f6f0', 13, 17, 10, 9); r('#d0cabe', 10, 10, 3, 14)
    for (const x of [12, 21]) { r('#c01e24', x, 14, 3, 3); r('#ff8a80', x + 2, 14) }
    r('#e88a90', 17, 21, 3, 2); r('#9a6a6a', 18, 23, 1, 2)
    for (const [x, y] of [[4, 22], [4, 25], [27, 22], [27, 25]]) r('#d8d2c4', x, y, 5, 1)
    r('#4a8ac0', 22, 30, 6, 3); r('#ffffff', 23, 31, 4, 1) // etiqueta de laboratório
  },
}
const FUNDO_PET = { cao: '#3a3328', gato: '#33303a', ave: '#2c3640', aspirador: '#2e3434', drone: '#2e3434', robocao: '#2e3434', torre: '#2e3434', tela: '#2e3434', furao: '#3a3328', rato: '#2c3a34' }
export function retratoPet(nome) {
  return guardar('p ' + nome, () => {
    const [forma, v] = VISUAL_PET[nome]
    const [corpo, c] = tela(RETRATO, RETRATO)
    DESENHO_PET[forma](pincel(c), v)
    contornar(corpo)
    const [cv, f] = tela(RETRATO, RETRATO)
    const q = pincel(f).r
    const fundo = FUNDO_PET[forma]
    q(fundo, 0, 0, 36, 36); q(tom(fundo, 10), 0, 0, 36, 12)
    for (let y = 22; y < 36; y++) for (let x = y % 2; x < 36; x += 2) q(tom(fundo, -10), x, y)
    f.drawImage(corpo, 0, 0)
    return cv
  })
}

// ---------- Zumbis ----------

const CORPO_Z = {
  errante: { pele: ['#8b9a6e', '#7f8f72', '#97996c', '#77876a'], roupa: ['#5b6470', '#75533f', '#57613f', '#6b5f72'], l: 12, alto: 0 },
  corredor: { pele: ['#a2a06a', '#93a070'], roupa: ['#7a3f33', '#3f5a63', '#66663a'], l: 10, alto: 0 },
  inchado: { pele: ['#9a945e', '#8a9268'], roupa: ['#756a44', '#5a5f68'], l: 21, alto: 2 },
  blindado: { pele: ['#7d8c6a'], roupa: ['#34414a'], l: 20, alto: 12 },
}
const ZW = 72, ZH = 80, ZX = 40
export const corDoZumbi = (tipo) => CORPO_Z[tipo].pele[0]
export function desenharZumbi(c, x, chao, tipo, variante, passo, clarao) {
  const q = guardar(`z ${tipo} ${variante} ${passo}`, () => {
    const m = CORPO_Z[tipo]
    const pele = m.pele[variante % m.pele.length]
    const cor = m.roupa[variante % m.roupa.length]
    const [cv, g] = tela(ZW, ZH)
    g.translate(ZX, 76)
    const p = pincel(g)
    const { r, b, lin } = p
    const L = m.l, e = Math.round(L / 2)
    const A = -15 - m.alto // quadril
    const T = A - 15 - Math.round(m.alto * 0.6) // ombros
    const an = [[-3, 2], [0, 0], [3, -2], [0, 0]][passo]
    const sobe = passo % 2
    const calca = ['#3f4248', '#4a4034', '#39424a', '#453a3e'][variante % 4]
    const inclina = tipo === 'corredor' ? 5 : 2
    const sangue = '#6e211c'
    // pernas
    const grossa = tipo === 'blindado' ? 7 : 5
    lin(tom(calca, -20), e - 5, A, e - 4 + an[1], -4, grossa); lin(calca, -e + 1, A, -e + 1 + an[0], -4, grossa)
    b(variante % 2 ? pele : '#2c2522', e - 5 + an[1], -3, grossa + 1, 3); b('#352b25', -e - 1 + an[0], -3, grossa + 2, 3)
    r(sangue, -e + 1 + an[0], -10, 3, 3)
    // braço de trás
    lin(tom(pele, -30), -e - 1, T + 5, -e - 10, T + 7 + sobe, 3)
    // tronco torto
    const alt = A - T
    for (let i = 0; i < alt; i++) { const d = -Math.round(inclina * (1 - i / alt)); r(cor, -e + d, T + i + sobe, L, 1); r(tom(cor, 18), -e + d, T + i + sobe, 2, 1); r(tom(cor, -26), e - 4 + d, T + i + sobe, 4, 1) }
    if (tipo === 'inchado') { b(cor, -e - 4, T + 6, L + 4, alt - 3); b(pele, -e - 4, A - 7, 13, 6); r(tom(pele, -30), -e + 1, A - 4); r('#b5ab5a', -e + 5, T + 9, 2, 2); r(sangue, -e - 2, T + 8, 6, 5) }
    else if (tipo !== 'blindado') { r(tom(pele, -22), -e, T + 8 + sobe, 5, 4); r('#c9bf9e', -e + 1, T + 9 + sobe, 3, 1); r('#c9bf9e', -e + 1, T + 11 + sobe, 3, 1); r(sangue, -e + 1, T + 3 + sobe, 6, 4); r(sangue, -e + 3, T + 7 + sobe, 2, 6) }
    for (let i = 0; i < L; i += 3) r(cor, -e + i, A, 2, 2 + (i % 2))
    // cabeça
    const hx = -e - inclina + (tipo === 'inchado' ? 4 : 1), hy = T - 11 + sobe
    b(tom(pele, -20), hx + 3, hy + 9, 5, 4)
    r(pele, hx, hy, 11, 11); r(tom(pele, 18), hx, hy, 2, 10); r(tom(pele, -26), hx + 8, hy, 3, 11); r(tom(pele, -34), hx, hy + 10, 11, 1)
    r('#15100e', hx + 1, hy + 4, 3, 3); r('#e2b54a', hx + 1, hy + 5); r('#15100e', hx + 5, hy + 5, 2, 2)
    r('#2a0f0d', hx, hy + 8, 5, 3); r('#d9cfae', hx + 1, hy + 8); r('#d9cfae', hx + 3, hy + 8); r(sangue, hx, hy + 11, 4, 2)
    r(sangue, hx + 6, hy + 1, 3, 3)
    if (tipo === 'blindado') {
      b('#2a343c', hx - 1, hy - 4, 14, 8); r('#5d7480', hx - 2, hy + 3, 8, 5); r('#93abb0', hx - 1, hy + 3, 2, 3); r('#e2b54a', hx, hy + 5)
      b('#26303a', -e - 2, T + 2 + sobe, L + 2, 15); r('#a9a48e', -e, T + 7 + sobe, 12, 3); r('#26303a', -e + 2, T + 8 + sobe, 8, 1)
      b('#3b4852', -e - 5, T + sobe, 7, 7); b('#303c45', e - 4, T + sobe, 6, 7); r(sangue, -e + 3, T + 12 + sobe, 6, 4)
    } else if (variante % 3 !== 2) { const cab = ['#2c2420', '#5a4a34', '#6b675c'][variante % 3]; r(cab, hx + 3, hy - 2, 8, 3); r(cab, hx + 8, hy, 4, 7); r(cab, hx + 1, hy - 1, 3, 1) }
    if (tipo === 'corredor') { b(tom(cor, -10), hx + 6, hy - 2, 6, 13); r(cor, hx + 2, hy - 3, 8, 3) }
    // braço da frente, estendido
    const by = T + 4 + (passo > 1 ? 1 : -1)
    const comp = tipo === 'blindado' ? 15 : 12
    lin(cor, -e + 3, T + 4, -e - 3, by + 1, 4); lin(pele, -e - 4, by + 1, -e - comp, by + 2, 3); lin(tom(pele, 18), -e - 4, by + 1, -e - comp, by + 2, 1)
    r(pele, -e - comp - 3, by + 1, 3, 1); r(pele, -e - comp - 2, by + 4, 3, 1); r(sangue, -e - comp, by + 4, 3, 1)
    return contornar(cv)
  })
  if (clarao) c.filter = 'brightness(2.2)'
  c.drawImage(q, x - ZX, chao - 76)
  if (clarao) c.filter = 'none'
  return 41 + CORPO_Z[tipo].alto * 1.6 // altura, para a barra de vida
}

// ---------- Ícones ----------

export const ICONE = 24
const ICONES = {
  equipe({ r, b }) { b('#8a3a30', 7, 12, 10, 9); b('#d0a27a', 8, 4, 8, 8); r('#2b2420', 7, 3, 9, 3); b('#5c5136', 3, 12, 4, 8); r('#b89a3c', 12, 14, 1, 5) },
  grupo({ r, b }) { for (const [x, cor, y] of [[2, '#437a9c', 2], [13, '#64803a', 2], [7, '#a4532a', 5]]) { b(cor, x, y + 9, 9, 8); b('#d0a27a', x + 1, y + 1, 7, 8); r('#2b2420', x + 1, y, 7, 3) } },
  mochila({ r, b }) { r('#3d3522', 9, 2, 6, 2); b('#7a6c48', 5, 4, 14, 17); b('#5c5136', 7, 13, 10, 6); r('#b89a3c', 11, 14, 2, 2); r('#3d3522', 5, 9, 14, 1); b('#8a3a30', 4, 2, 16, 3) },
  melhorias({ r, b, lin }) { lin('#6d4a2b', 5, 19, 14, 10, 3); lin('#8f6a42', 5, 18, 13, 10, 1); b('#7b8687', 11, 4, 9, 6); r('#aeb8b6', 12, 4, 7, 1); b('#7b8687', 17, 8, 3, 4) },
  mapa({ r, b, lin }) { b('#b8a878', 3, 5, 6, 14); b('#d1c290', 9, 4, 6, 14); b('#b8a878', 15, 5, 6, 14); lin('#7a6c48', 5, 15, 11, 11); lin('#7a6c48', 11, 11, 17, 13); r('#a8322a', 15, 8, 3, 1); r('#a8322a', 16, 7, 1, 3); r('#5c7a86', 4, 7, 3, 3) },
  sucata({ r, b, lin }) { b('#7b8687', 7, 7, 10, 10); for (const [x, y] of [[10, 4], [10, 17], [4, 10], [17, 10], [6, 5], [15, 5], [6, 16], [15, 16]]) b('#7b8687', x, y, 4, 3); r('#1b1f1e', 10, 10, 4, 4); lin('#a4532a', 7, 14, 11, 17, 2); r('#aeb8b6', 9, 7, 6, 1) },
  poder({ r, b }) { r('#3c1512', 5, 5, 14, 12); b('#a8322a', 6, 4, 12, 12); r('#d9cfae', 8, 7, 3, 3); r('#d9cfae', 13, 7, 3, 3); r('#d9cfae', 11, 11, 2, 2); r('#d9cfae', 9, 14, 6, 3); r('#3c1512', 11, 14, 1, 3) },
  cabeca({ r, b }) { b('#6f7a5a', 5, 6, 14, 9); r('#8f9a74', 9, 5, 8, 2); b('#545d43', 3, 14, 18, 3); r('#2b2420', 7, 17, 1, 4); r('#2b2420', 16, 17, 1, 4) },
  peito({ r, b }) { b('#4f5a48', 5, 4, 5, 6); b('#4f5a48', 14, 4, 5, 6); b('#5f6b56', 4, 8, 16, 13); b('#4a5443', 6, 14, 5, 5); b('#4a5443', 13, 14, 5, 5); r('#b89a3c', 12, 9, 1, 11) },
  botas({ r, b }) { b('#5a4230', 6, 4, 7, 12); b('#6b4f39', 6, 14, 14, 5); r('#2b211a', 5, 19, 16, 2); for (let i = 0; i < 4; i++) r('#c9b98c', 11, 6 + i * 2, 2, 1) },
  abrigo({ r, b }) { b('#7a6c48', 4, 10, 16, 11); for (let i = 0; i < 8; i++) r('#8a3a30', 3 + i, 9 - i, 18 - 2 * i, 1); b('#3d3522', 10, 14, 4, 7); r('#c8a03a', 15, 13, 3, 3); r('#5c7a86', 6, 13, 3, 3) },
  comida({ r, b }) { b('#a8322a', 5, 8, 14, 12); r('#d8564a', 14, 9, 3, 4); r('#6b4f39', 11, 3, 2, 6); b('#64803a', 13, 4, 6, 3) },
  agua({ r, b }) { for (let i = 0; i < 6; i++) r('#4a90c0', 11 - i, 4 + i, 2 + 2 * i, 1); b('#4a90c0', 5, 10, 14, 8); r('#2e6a94', 7, 18, 10, 2); r('#a8d8f0', 14, 11, 2, 4) },
  remedios({ r, b }) { b('#d9cfae', 4, 6, 16, 14); r('#a8322a', 10, 8, 4, 10); r('#a8322a', 7, 11, 10, 4); r('#5c5136', 8, 4, 8, 2) },
  combustivel({ r, b }) { b('#8a3a30', 5, 6, 14, 15); r('#a8544a', 14, 8, 3, 10); b('#5c5136', 7, 3, 4, 4); r('#2b2420', 9, 12, 6, 1); r('#2b2420', 9, 15, 6, 1) },
  energia({ r }) { for (const [x, y, w] of [[12, 2, 5], [10, 6, 5], [8, 10, 9], [11, 13, 4], [10, 16, 3], [9, 19, 2]]) r('#e8c040', x, y, w, 4); r('#fff0a0', 13, 3, 2, 2) },
  laboratorio({ r, b }) { b('#7b8687', 9, 3, 6, 7); for (let i = 0; i < 6; i++) r('#5ab45a', 9 - i, 10 + i * 1.5, 6 + 2 * i, 2); r('#2b3431', 3, 19, 18, 2); r('#b8f0a0', 11, 14, 2, 2) },
  muros({ r, b }) { for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) b(y % 2 ? '#7b8687' : '#8f9a9a', 2 + x * 7 - (y % 2) * 3, 8 + y * 5, 7, 5); r('#5c6466', 2, 6, 20, 2); for (const x of [3, 9, 15]) r('#5c6466', x, 3, 4, 3) },
  torre({ r, b, lin }) { lin('#6b4f39', 6, 22, 9, 9, 2); lin('#6b4f39', 18, 22, 15, 9, 2); r('#5a4230', 8, 15, 8, 2); b('#7a5a3a', 6, 4, 12, 6); r('#8a3a30', 5, 2, 14, 2); r('#2b2420', 9, 6, 6, 2) },
  armadilhas({ r, lin }) { r('#5a4230', 3, 18, 18, 3); for (const x of [4, 8, 12, 16]) { lin('#aeb8b6', x, 18, x + 2, 9, 1); lin('#aeb8b6', x + 4, 18, x + 2, 9, 1) } r('#a8322a', 11, 9, 2, 2) },
  saquear({ r, b, lin }) { b('#7a6c48', 9, 8, 11, 12); r('#5c5136', 11, 6, 7, 3); r('#3d3522', 13, 11, 3, 3); lin('#9aa3a3', 3, 21, 12, 4, 2); r('#a8322a', 2, 20, 3, 2); r('#c8a03a', 16, 15, 2, 2) },
  pets({ r, b }) { b('#7a5a3a', 7, 11, 10, 9); for (const [x, y] of [[4, 6], [9, 3], [14, 3], [19, 6]]) b('#7a5a3a', x, y, 4, 5); r('#a07a52', 9, 12, 5, 2) },
  oficina({ r, b, lin }) { b('#5a5040', 3, 15, 18, 6); r('#7a6e58', 3, 15, 18, 1); lin('#8a929a', 6, 13, 15, 4, 2); b('#8a929a', 13, 2, 7, 5); r('#2b2420', 15, 4, 3, 1); b('#a8322a', 4, 9, 4, 6) },
  acessorio({ r, b }) { b('#454d4f', 6, 8, 12, 12); r('#757f80', 8, 2, 1, 7); r('#a8322a', 14, 10, 2, 2); for (let i = 0; i < 4; i++) r('#1b1f1e', 8, 11 + i * 2, 5, 1); r('#8fb0b5', 14, 14, 3, 3) },
}
export function icone(nome) {
  return guardar('i ' + nome, () => {
    const [cv, c] = tela(ICONE, ICONE)
    const p = pincel(c)
    if (ICONES[nome]) ICONES[nome](p)
    else {
      const curta = ['pistola', 'faca'].includes(nome)
      const [x, y] = { escudo: [9, 14], pistola: [8, 12], fuzil: [8, 12], chama: [7, 12], serra: [5, 13], arco: [9, 12], haste: [8, 13], faca: [7, 16] }[nome] ?? [6, 17]
      arma(p, nome, x, y, curta ? [0.72, -0.7] : [0.7, -0.72])
    }
    return contornar(cv)
  })
}
export const iconeDoItem = (it) => { const b = CATALOGO.get(it.nome); return b.categoria === 'arma' ? TIPOS[b.tipo].forma : b.categoria }

// ---------- Molduras e texturas da página ----------

const sorteio = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647
function ampliar(cv, k) {
  const [g, c] = tela(cv.width * k, cv.height * k)
  c.imageSmoothingEnabled = false
  c.drawImage(cv, 0, 0, g.width, g.height)
  return `url(${g.toDataURL()})`
}
export function vestirPagina() {
  const raiz = document.documentElement.style
  // chapa enferrujada com parafusos nos cantos (fatias de 8)
  const N = 48
  const [m, mc] = tela(N, N)
  const a = sorteio(5)
  const p = pincel(mc)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.min(x, y, N - 1 - x, N - 1 - y)
    if (d > 7) continue
    const s = a()
    const cor = d === 0 || d === 7 ? '#0d0f0e' : d === 1 ? (s < 0.3 ? '#8a5634' : '#6b726c') : d === 6 ? '#2a2f2c' : s < 0.2 ? '#8a4a28' : s < 0.34 ? '#6a3a22' : s < 0.42 ? '#59605b' : '#474e49'
    p.r(cor, x, y)
  }
  for (const [x, y] of [[2, 2], [N - 6, 2], [2, N - 6], [N - 6, N - 6]]) { p.r('#0d0f0e', x, y, 4, 4); p.r('#a3aaa2', x, y, 3, 3); p.r('#59605b', x + 1, y + 1, 2, 2) }
  raiz.setProperty('--moldura', ampliar(m, 2))
  // hera que cresce por cima dos painéis
  const [h, hc] = tela(200, 16)
  const b = sorteio(11)
  const q = pincel(hc).r
  for (let x = 0; x < 200; x++) {
    const fundo = 2 + Math.round(2 * Math.abs(Math.sin(x / 9)) + 2 * Math.abs(Math.sin(x / 23)) + b() * 1.5)
    for (let y = 0; y < fundo; y++) q(['#31442a', '#3f5733', '#26361f'][Math.floor(b() * 3)], x, y)
  }
  for (let i = 0; i < 26; i++) {
    const x = Math.floor(b() * 194), n = 4 + Math.floor(b() * 9)
    for (let y = 3; y < n + 2; y++) { q('#26361f', x + (y % 4 === 0 ? 1 : 0), y); if (y % 3 === 0) { q('#58733f', x - 1, y, 2, 1); q('#3f5733', x + 1, y + 1, 2, 1) } }
  }
  for (let i = 0; i < 60; i++) q('#6f8a4a', Math.floor(b() * 200), Math.floor(b() * 3))
  raiz.setProperty('--hera', ampliar(h, 3))
  // parede de blocos do fundo
  const [w, wc] = tela(96, 64)
  const g = sorteio(23)
  const k = pincel(wc).r
  k('#1d2321', 0, 0, 96, 64)
  for (let l = 0; l < 4; l++) for (let x = -24; x < 96; x += 24) { const ox = x + (l % 2) * 12; k(['#202725', '#1f2523', '#222a27'][Math.floor(g() * 3)], ox + 1, l * 16 + 1, 23, 15); k('#262e2b', ox + 1, l * 16 + 1, 22, 1) }
  for (let i = 0; i < 260; i++) k(g() < 0.5 ? '#1a1f1d' : '#28302c', Math.floor(g() * 96), Math.floor(g() * 64))
  raiz.setProperty('--parede', ampliar(w, 3))
}
