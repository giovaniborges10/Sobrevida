// Sprites desenhados à mão (public/sprites): cada sobrevivente usa o seu sprite, virado para a direita,
// e ganha a arma em pixel na mão. Os zumbis vêm virados para a esquerda, na direção da equipe.
// Os quadros são nativos (32 px; 40 nos zumbis grandes) e aparecem ampliados 2x, sem suavizar.
import { CATALOGO_SPRITES as C } from './spritesDados.js'
import { formaDa } from './arte.js'

const BASE = `${import.meta.env.BASE_URL}sprites/`
const K = 1.5 // ampliação dos quadros nativos
const CEL = C.celulas.sobrevivente
const PES = C.linhaPes.sobrevivente
export const ANIM = C.animacoes // parado, andar, ataque_corpo_a_corpo, recuo, dano, caido
export const ANIM_ZUMBI = C.animacoesZumbi // andar, ataque, dano, morte

const imgs = new Map()
let pronto = false
export const spritesProntos = () => pronto
const idDe = (h) => C.personagens[h.nome]

const carregar = (caminho) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = BASE + caminho })

export async function carregarSprites() {
  const tarefas = []
  for (const id of new Set(Object.values(C.personagens))) {
    for (const a in ANIM) tarefas.push(carregar(`personagens/${id}/${a}.png`).then((i) => imgs.set(`${id}/${a}`, i)))
    tarefas.push(carregar(`personagens/${id}/retrato.png`).then((i) => imgs.set(`${id}/retrato`, i)))
  }
  for (const z in C.celulas) if (z !== 'sobrevivente') for (const a in ANIM_ZUMBI) tarefas.push(carregar(`zumbis/${z}/${a}.png`).then((i) => imgs.set(`${z}/${a}`, i)))
  await Promise.all(tarefas)
  pronto = [...imgs.values()].every(Boolean)
  return pronto
}

// ---------- Armas em pixel ----------

const TINTA = '#1d1418'
// Partes ao longo do eixo da arma, a partir da mão, em pixels nativos: [de, até, espessura, cor]; 'travessa' é perpendicular.
const ARMAS = {
  faca: { partes: [[-1, 0, 1, '#5a3418'], [1, 4, 1, '#dfe3ec']] },
  taco: { partes: [[-1, 4, 1, '#a8743a'], [4, 8, 2, '#b8844a']] },
  marreta: { partes: [[-1, 7, 1, '#7a5028']], travessa: [7, 4, 2, '#8a8e9a'] },
  espada: { partes: [[-1, 0, 1, '#5a3418'], [1, 9, 1, '#e4e8f0']], travessa: [1, 3, 1, '#e8a83a'] },
  haste: { partes: [[-4, 11, 1, '#8a6030'], [11, 14, 1, '#dfe3ec']] },
  serra: { partes: [[-1, 2, 3, '#e07020'], [3, 8, 2, '#a0a4b0']] },
  pistola: { partes: [[0, 3, 2, '#3a3a44']], fogo: true },
  fuzil: { partes: [[-4, -2, 2, '#6a4422'], [-1, 6, 2, '#3a3a44'], [6, 8, 1, '#24242c']], fogo: true },
  chama: { partes: [[-3, 5, 2, '#c0302a'], [5, 7, 1, '#3a3a44']], fogo: true },
  arco: { arco: true, fogo: true },
}
const DESCANSO = -1.1 // corpo a corpo em repouso: apontada para cima e para a frente
const GOLPE = [-2.0, -1.5, -0.05, -0.6] // ângulo em cada quadro do ataque
function pixel(c, x, y, e, cor) { c.fillStyle = cor; c.fillRect(Math.round(x - e / 2), Math.round(y - e / 2), e, e) }
function segmento(c, hx, hy, ang, de, ate, e, cor) {
  const dx = Math.cos(ang), dy = Math.sin(ang)
  for (let d = de; d <= ate; d += 0.5) pixel(c, hx + dx * d, hy + dy * d, e, cor)
}
function travessa(c, hx, hy, ang, [d, comp, e, cor]) {
  const cx = hx + Math.cos(ang) * d, cy = hy + Math.sin(ang) * d
  const px = -Math.sin(ang), py = Math.cos(ang)
  for (let t = -comp / 2; t <= comp / 2; t += 0.5) pixel(c, cx + px * t, cy + py * t, e, cor)
}
// Desenha a arma com contorno escuro: primeiro tudo um pixel mais grosso em tinta, depois as cores.
function desenharArma(c, forma, hx, hy, ang) {
  if (forma === 'escudo') {
    c.fillStyle = TINTA; c.fillRect(hx - 1, hy - 5, 6, 9)
    c.fillStyle = '#c8ccd8'; c.fillRect(hx, hy - 4, 4, 7)
    c.fillStyle = '#6a7488'; c.fillRect(hx + 1, hy - 3, 2, 5)
    c.fillStyle = '#e8a83a'; c.fillRect(hx + 1, hy - 1, 2, 1)
    return
  }
  const a = ARMAS[forma]
  if (!a) return
  if (a.arco) {
    for (const [cor, e] of [[TINTA, 2], ['#8a5a28', 1]]) for (let t = -4; t <= 4; t += 0.5) pixel(c, hx + 2 - (t * t) / 8, hy + t, e, cor)
    c.fillStyle = '#e8e0d0'; c.fillRect(hx, hy - 4, 1, 9)
    return
  }
  for (const [de, ate, e] of a.partes) segmento(c, hx, hy, ang, de, ate, e + 2, TINTA)
  if (a.travessa) travessa(c, hx, hy, ang, [a.travessa[0], a.travessa[1] + 2, a.travessa[2] + 2, TINTA])
  for (const [de, ate, e, cor] of a.partes) segmento(c, hx, hy, ang, de, ate, e, cor)
  if (a.travessa) travessa(c, hx, hy, ang, a.travessa)
  if (forma === 'pistola') { c.fillStyle = TINTA; c.fillRect(hx - 1, hy, 3, 3); c.fillStyle = '#5a3a24'; c.fillRect(hx, hy + 1, 1, 1) }
}
export const deFogo = (forma) => !!ARMAS[forma]?.fogo

// ---------- Sobreviventes ----------

const montados = new Map()
function montar(h, anim, semArma = false) {
  const id = idDe(h)
  const forma = anim === 'caido' || semArma ? '' : formaDa(h)
  const k = `${id}|${anim}|${forma}`
  if (montados.has(k)) return montados.get(k)
  const n = ANIM[anim]
  const cv = Object.assign(document.createElement('canvas'), { width: CEL * n, height: CEL })
  const c = cv.getContext('2d')
  c.drawImage(imgs.get(`${id}/${anim}`), 0, 0)
  if (forma) C.maos[id][anim].forEach(([x, y], f) => {
    const fogo = deFogo(forma)
    const ang = fogo ? 0 : anim === 'ataque_corpo_a_corpo' ? GOLPE[f] : DESCANSO
    c.save(); c.beginPath(); c.rect(f * CEL, 0, CEL, CEL); c.clip()
    desenharArma(c, forma, f * CEL + x, y, ang)
    c.restore()
  })
  montados.set(k, cv)
  return cv
}

// Desenha um quadro nativo ampliado K vezes, com os pés em (x, chao), em unidades do cenário (px pixels por unidade).
function quadro(c, folha, f, cel, pes, x, chao, px) {
  const dx = (Math.round(x * px) - (cel * K) / 2) / px
  const dy = (Math.round(chao * px) - pes * K) / px
  const suave = c.imageSmoothingEnabled
  c.imageSmoothingEnabled = false
  c.drawImage(folha, f * cel, 0, cel, cel, dx, dy, (cel * K) / px, (cel * K) / px)
  c.imageSmoothingEnabled = suave
}

// Ponta da arma de fogo, em pixels do buffer (já ampliados) a partir dos pés.
export function bocaDaArma(h, anim, f) {
  if (!pronto || !idDe(h)) return null
  const [x, y] = C.maos[idDe(h)][anim][f % ANIM[anim]]
  return [(x + 4 - CEL / 2) * K, (y - PES) * K]
}

// anim: parado, andar, ataque_corpo_a_corpo, recuo, dano ou caido. Devolve false se os sprites não carregaram.
export function desenharSprite(c, x, chao, h, anim, f, px) {
  if (!pronto || !idDe(h)) return false
  quadro(c, montar(h, anim), f % ANIM[anim], CEL, PES, x, chao, px)
  return true
}

// Retrato do próprio pacote de sprites, sobre um fundo roxo.
export function retratoSprite(h, tam) {
  if (!pronto || !idDe(h)) return null
  const img = imgs.get(`${idDe(h)}/retrato`)
  const cv = Object.assign(document.createElement('canvas'), { width: tam, height: tam })
  const c = cv.getContext('2d')
  const g = c.createRadialGradient(tam / 2, tam * 0.4, 4, tam / 2, tam / 2, tam * 0.75)
  g.addColorStop(0, '#a04ad0'); g.addColorStop(1, '#2a0a44')
  c.fillStyle = g; c.fillRect(0, 0, tam, tam)
  c.imageSmoothingEnabled = false
  c.drawImage(img, 0, 0, tam, tam)
  return cv
}

// ---------- Zumbis ----------

const alturas = new Map()
// Altura do zumbi em pixels do buffer: da linha dos pés até o primeiro pixel do quadro andando.
function alturaDe(tipo) {
  if (alturas.has(tipo)) return alturas.get(tipo)
  const img = imgs.get(`${tipo}/andar`)
  const cel = C.celulas[tipo]
  const cv = Object.assign(document.createElement('canvas'), { width: cel, height: cel })
  const c = cv.getContext('2d', { willReadFrequently: true })
  c.drawImage(img, 0, 0, cel, cel, 0, 0, cel, cel)
  const p = c.getImageData(0, 0, cel, cel).data
  let topo = 0
  while (topo < cel && ![...Array(cel).keys()].some((x) => p[(topo * cel + x) * 4 + 3])) topo++
  alturas.set(tipo, (C.linhaPes[tipo] - topo) * K)
  return alturas.get(tipo)
}
// Devolve a altura em unidades do cenário, ou 0 se os sprites não carregaram.
export function desenharZumbiSprite(c, x, chao, tipo, anim, f, px, brilho = false) {
  if (!pronto) return 0
  if (brilho) c.filter = 'brightness(1.8)'
  quadro(c, imgs.get(`${tipo}/${anim}`), f % ANIM_ZUMBI[anim], C.celulas[tipo], C.linhaPes[tipo], x, chao, px)
  if (brilho) c.filter = 'none'
  return alturaDe(tipo) / px
}
