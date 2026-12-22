// Sprites desenhados à mão (public/sprites): cada sobrevivente usa o seu sprite, virado para a direita,
// e ganha a arma em pixel na mão. Os zumbis vêm virados para a esquerda, na direção da equipe.
// Os quadros são nativos (32 px; 40 nos zumbis grandes) e aparecem ampliados 2x, sem suavizar.
import { CATALOGO_SPRITES as C } from './spritesDados.js'
import { formaDa } from './arte.js'
import { CATALOGO } from './itens.js'
import { ARMAS_PNG, PNG_DO_ICONE, IMAGENS_ITENS, chaveDoItem } from './iconesItens.js'
import { carregarPets, faixaPet, quadrosPet, CEL_PET, PES_PET } from './petsSprites.js'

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
  // desenhos das armas: servem aos ícones e à mão dos personagens; se faltar algum, fica o desenho do código
  tarefas.push(carregarPets(import.meta.env.BASE_URL))
  for (const k in ARMAS_PNG) tarefas.push(new Promise((ok) => { const i = new Image(); i.onload = () => { IMAGENS_ITENS.set(k, i); ok() }; i.onerror = ok; i.src = `${import.meta.env.BASE_URL}itens/${k}.png` }))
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

// Desenho do pacote que o sobrevivente segura, ou null para usar o do código.
const ESC = 0.5 // tamanho da arma em relação ao desenho de 32 px
const R = 2 // os quadros com arma são montados no dobro da resolução, para a arma reduzida não perder os detalhes
function pngDa(h) {
  const chave = h.equip?.arma ? chaveDoItem(CATALOGO.get(h.equip.arma.nome)) : formaDa(h)
  const k = PNG_DO_ICONE[chave]
  return k && IMAGENS_ITENS.has(k) ? k : null
}
const anguloDo = (d) => Math.atan2(d.eixo[1][1] - d.eixo[0][1], d.eixo[1][0] - d.eixo[0][0])
// Giro aplicado ao desenho para a arma apontar no ângulo pedido.
// Espelhado, o eixo do desenho passa a apontar para -ângulo; por isso o giro soma em vez de subtrair.
const giroDe = (d, ang) => (d.fixo ? 0 : (d.alvo ?? ang) + (d.espelhar ? 1 : -1) * anguloDo(d))
function desenharPng(c, k, hx, hy, ang) {
  const d = ARMAS_PNG[k]
  c.save()
  c.translate(hx, hy)
  c.rotate(giroDe(d, ang))
  if (d.espelhar) c.scale(1, -1) // espelha no eixo da arma: o arco fica com a corda do lado de quem segura
  c.scale(d.esc ?? ESC, d.esc ?? ESC)
  c.drawImage(IMAGENS_ITENS.get(k), -d.pega[0], -d.pega[1])
  c.restore()
}

// ---------- Sobreviventes ----------

const montados = new Map()
const anguloNa = (forma, anim, f) => (deFogo(forma) ? 0 : anim === 'ataque_corpo_a_corpo' ? GOLPE[f] : DESCANSO)
function montar(h, anim, semArma = false) {
  const id = idDe(h)
  const forma = anim === 'caido' || semArma ? '' : formaDa(h)
  const png = forma ? pngDa(h) : null
  const k = `${id}|${anim}|${forma}|${png}`
  if (montados.has(k)) return montados.get(k)
  const n = ANIM[anim]
  const cv = Object.assign(document.createElement('canvas'), { width: CEL * n * R, height: CEL * R })
  const c = cv.getContext('2d')
  c.imageSmoothingEnabled = false
  c.drawImage(imgs.get(`${id}/${anim}`), 0, 0, CEL * n * R, CEL * R)
  if (forma) C.maos[id][anim].forEach(([x, y], f) => {
    const ang = anguloNa(forma, anim, f)
    c.save(); c.beginPath(); c.rect(f * CEL * R, 0, CEL * R, CEL * R); c.clip()
    c.scale(R, R)
    if (png) desenharPng(c, png, f * CEL + x, y, ang)
    else desenharArma(c, forma, f * CEL + x, y, ang)
    c.restore()
  })
  montados.set(k, cv)
  return cv
}

// Desenha um quadro nativo ampliado K vezes, com os pés em (x, chao), em unidades do cenário (px pixels por unidade).
function quadro(c, folha, f, cel, pes, x, chao, px, res = 1, k = K) {
  const dx = (Math.round(x * px) - (cel * k) / 2) / px
  const dy = (Math.round(chao * px) - pes * k) / px
  const suave = c.imageSmoothingEnabled
  c.imageSmoothingEnabled = false
  c.drawImage(folha, f * cel * res, 0, cel * res, cel * res, dx, dy, (cel * k) / px, (cel * k) / px)
  c.imageSmoothingEnabled = suave
}

// Ponta da arma de fogo, em pixels do buffer (já ampliados) a partir dos pés.
export function bocaDaArma(h, anim, f) {
  if (!pronto || !idDe(h)) return null
  const [x, y] = C.maos[idDe(h)][anim][f % ANIM[anim]]
  const png = pngDa(h)
  if (png && !ARMAS_PNG[png].fixo && !ARMAS_PNG[png].espelhar) { // ponta do desenho, girada como na mão
    const d = ARMAS_PNG[png], g = giroDe(d, anguloNa(formaDa(h), anim, f)), e = d.esc ?? ESC
    const vx = (d.eixo[1][0] - d.pega[0]) * e, vy = (d.eixo[1][1] - d.pega[1]) * e
    return [(x + vx * Math.cos(g) - vy * Math.sin(g) - CEL / 2) * K, (y + vx * Math.sin(g) + vy * Math.cos(g) - PES) * K]
  }
  return [(x + 4 - CEL / 2) * K, (y - PES) * K]
}

// Moradores andando pelo abrigo: sem arma na mão, virados para o lado em que andam (vira = -1 é para a esquerda).
export function desenharAndante(c, x, chao, h, f, px, vira = 1) {
  if (!pronto || !idDe(h)) return false
  c.save(); c.translate(x, 0); c.scale(vira, 1)
  quadro(c, montar(h, 'andar', true), f % ANIM.andar, CEL, PES, 0, chao, px, R)
  c.restore()
  return true
}
export const nomesComSprite = () => Object.keys(C.personagens)

// anim: parado, andar, ataque_corpo_a_corpo, recuo, dano ou caido. Devolve false se os sprites não carregaram.
export function desenharSprite(c, x, chao, h, anim, f, px) {
  if (!pronto || !idDe(h)) return false
  quadro(c, montar(h, anim), f % ANIM[anim], CEL, PES, x, chao, px, R)
  return true
}

// No abrigo, parado com a arma nas costas (pacote de animações). As faixas carregam na primeira vez;
// até lá, e para armas sem desenho, fica o quadro parado comum.
const costas = new Map()
export function desenharSpriteAbrigo(c, x, chao, h, f, px) {
  if (!pronto || !idDe(h)) return false
  const png = pngDa(h)
  const k = png && `${idDe(h)}/${png}`
  if (k && !costas.has(k)) { costas.set(k, null); carregar(`../animacoes/${k}.png`).then((i) => costas.set(k, i)) }
  const img = k && costas.get(k)
  if (img) quadro(c, img, f % 4, CEL, PES, x, chao, px)
  else quadro(c, montar(h, 'parado', true), f % ANIM.parado, CEL, PES, x, chao, px, R)
  return true
}

// Pet na cena: anim parado, andar, reacao, voar ou levitar. Devolve false se não houver desenho.
export function desenharPet(c, x, chao, nome, anim, f, px) {
  const faixa = faixaPet(nome, anim)
  if (!faixa) return false
  quadro(c, faixa, f % quadrosPet(anim), CEL_PET, PES_PET, x, chao, px, 1, 1) // 1 pixel do buffer por pixel: 2/3 do tamanho de quem segura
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
