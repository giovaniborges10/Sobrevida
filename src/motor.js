// Regras do jogo, sem nada de tela: roda igual no navegador, nos testes e, no futuro, no servidor.
import jogo from '../dados/jogo.json' with { type: 'json' }
import { HABILIDADES } from './habilidades.js'
import * as A from './abrigo.js'
import * as S from './saque.js'
import { PREMIOS } from './passe.js'
import * as PV from './pvp.js'
import { CANIL_MAX, NIVEL_MAX, bonusDaEquipe, criarPet, custoTreino, petValido, valorPet } from './pets.js'
import {
  AFIXOS, CATALOGO, CATEGORIAS, RARIDADES, SLOTS, TIPOS, bonusItem, categoriaDoSlot, conjuntosAtivos, criarItem, forcaItem, inteiro, limita, montarItem, pecasDoRefino, podeUsar, pot, QUANTOS, REFINO_MAX, sortear, sortearQualidade, valorSucata,
} from './itens.js'

export const PASSO = 0.05
export const LIMITE_FORA = 8 * 3600
export const EQUIPE_MAX = 5
export const BAU_X = 14 // onde o baú fica, atrás da equipe (posição do motor)
export const GRUPO_MAX = 40
export const MOCHILA_MAX = 60
const NASCE_X = 740
const FILA = 32
const FRENTE_X = 265
const ESPACO = 50

// ---------- Números de equilíbrio ----------

export const ZUMBIS = {
  errante: { nome: 'Errante', vida: 100, atq: 22, def: 0, vel: 95, xp: 6, sucata: 3 },
  corredor: { nome: 'Corredor', vida: 65, atq: 18, def: 0, vel: 190, xp: 7, sucata: 3 },
  inchado: { nome: 'Inchado', vida: 190, atq: 26, def: 0, vel: 70, xp: 12, sucata: 6 },
  blindado: { nome: 'Blindado', vida: 900, atq: 60, def: 50, vel: 60, xp: 70, sucata: 40, chefe: true },
  // Especiais dos setores altos. cura: parte da vida máxima que devolve por segundo aos zumbis por perto;
  // longe: multiplica o dano de quem ataca de longe; cospe: para a esta distância da linha de frente e cospe em quem está atrás.
  pustulento: { nome: 'Pustulento', vida: 160, atq: 14, def: 0, vel: 80, xp: 14, sucata: 7, cura: 0.04, desde: 21 },
  encouracado: { nome: 'Encouraçado', vida: 150, atq: 24, def: 20, vel: 75, xp: 14, sucata: 7, longe: 0.4, desde: 31 },
  cuspidor: { nome: 'Cuspidor', vida: 90, atq: 20, def: 0, vel: 110, xp: 12, sucata: 6, cospe: 230, desde: 41 },
}
const CRESCE = { vida: 1.16, atq: 1.12, xp: 1.14 } // por fase
// A sucata cresce devagar e em linha reta (+10% do valor da fase 1 a cada fase), para os números ficarem de jogo de sobrevivência.
export const escalaSucata = (f) => 1 + (Math.max(1, f) - 1) / 10
// Até a fase 30 os níveis e a equipe nova acompanham os zumbis. Depois quem sustenta são as melhorias, então eles crescem mais devagar.
const VIRADA = 30
const DEPOIS = { vida: 1.07, atq: 1.05 }
const forcaZumbi = (k, f) => pot(CRESCE[k], Math.min(f, VIRADA) - 1) * pot(DEPOIS[k], f - VIRADA)
const CHANCE_BAU = 0.0025 // por abate de zumbi comum
const LOOT_BAU_MAX = 0.5 // o bônus de loot da equipe aumenta os baús em até +50%
const CHEFE_REPETIDO = 0.2 // Blindado de fase já vencida solta baú só às vezes
export const EQUIPE_INICIAL = 4 // sobreviventes com que a partida começa
export const RESGATE_CHEFE = 0.25 // chefão de setor (fase 10) já vencido: chance de resgate; o primeiro é garantido
export const TREINO = 3 // vitórias antes de tentar de novo a fase em que a equipe caiu
export const GANHO_MELHORIA = 1.02
export const GANHO_NIVEL = 0.03 // vida, ataque e defesa a mais por nível
export const FERIDO = 2 * 60 // segundos para quem caiu se recuperar no abrigo, sem Enfermaria
export const RECUAR = { primeiro: 'quando alguém cai', metade: 'quando metade cai', todos: 'só quando todos caem' }
export const OFICINA = 10 // a Oficina e os pets abrem depois do primeiro Blindado

// Melhorias da equipe: não se compram mais (a aba saiu); os níveis comprados antes continuam valendo.
export const MELHORIAS = {
  ATQ: { nome: 'Afiar as armas', i: 1 },
  VID: { nome: 'Reforçar a saúde', i: 0 },
  DEF: { nome: 'Costurar proteção', i: 2 },
}
export const xpProximo = (nivel) => Math.round(45 * pot(1.32, Math.min(nivel, 20) - 1) * pot(1.18, nivel - 20))

// Como cada função luta com a arma inicial. "maos" são alvos extras com armas de perto.
const ESTILO = {
  muralha: { alcance: 95, alvos: 1, dano: 1, vel: 1, maos: 1 },
  medico: { alcance: 330, alvos: 1, dano: 1, vel: 1, maos: 0 },
  atirador: { alcance: 430, alvos: 1, dano: 1, vel: 1, maos: 0 },
  retalhador: { alcance: 95, alvos: 2, dano: 1, vel: 1, maos: 1 },
  engenheiro: { alcance: 300, alvos: 1, dano: 1, vel: 1, maos: 0 },
  batedor: { alcance: 95, alvos: 1, dano: 1, vel: 1, maos: 0 },
}

// ---------- Consultas ----------

export const FUNCOES = jogo.funcoes
const FICHAS = new Map(jogo.sobreviventes.map((s) => [s.name, s]))
export const INICIAIS = jogo.sobreviventes.filter((s) => s.rarity === 'comum')
export const ZONAS = ['Bairro Abandonado', 'Centro Comercial', 'Hospital São Lázaro', 'Porto', 'Base Militar']
export const ficha = (h) => FICHAS.get(h.nome)
export const funcao = (h) => ficha(h).role
export const nivelMaximo = (h) => RARIDADES.get(h.raridade).lvl
export const nomeFase = (f) => `${Math.floor((f - 1) / 10) + 1}-${((f - 1) % 10) + 1}`
export const zona = (f) => ZONAS[Math.min(ZONAS.length - 1, Math.floor((f - 1) / 10))]
export const doGrupo = (e, id) => e.grupo.find((h) => h.id === id)
export const membros = (e) => e.equipe.map((id) => doGrupo(e, id))
export const grupoMax = (e) => GRUPO_MAX + A.vagasExtras(e.abrigo)
export const canilMax = (e) => CANIL_MAX + A.canilExtra(e.abrigo)
// Ferido ou fora numa expedição de saque: não luta, não trabalha, não entra na equipe.
export const saudavel = (h) => !h.ferido && !h.fora
export const emSaque = (h) => h.fora === 1
export const petsDaEquipe = (e) => membros(e).filter((h) => h.pet).map((h) => h.pet)

// ---------- Sorteios ----------

// Cada assunto tem sua própria sequência guardada no save. Assim o servidor repete os mesmos sorteios,
// e mudar a hora de uma ação na luta não muda o próximo resgate nem o próximo item.
export const novasSementes = (aleatorio = () => Math.floor(Math.random() * 4294967296) | 0) => ({ luta: aleatorio(), item: aleatorio(), grupo: aleatorio() })
const sorteador = (e, qual) => () => {
  const a = (e.sementes[qual] = (e.sementes[qual] + 0x6d2b79f5) | 0)
  let t = Math.imul(a ^ (a >>> 15), 1 | a)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

// ---------- Estado ----------

// parada: fase em que o jogador mandou ficar, ou 0. treino: vitórias que faltam para tentar avançar. busca: rumo ao próximo resgate.
const RITMO = { parada: 0, treino: 0, busca: 0 }

function novoSobrevivente(e, s, rnd) {
  const qualidade = sortearQualidade(rnd, s.rarity)
  const notas = jogo.atributos.map(() => limita(qualidade + inteiro(rnd, -15, 15), 0, 100))
  return { id: e.prox++, nome: s.name, raridade: s.rarity, qualidade, notas, nivel: 1, xp: 0, equip: {} }
}

export function novoJogo(nome, sementes = novasSementes()) {
  const s = INICIAIS.find((x) => x.name === nome)
  if (!s) throw new Error(`Sobrevivente inicial desconhecido: ${nome}`)
  const e = {
    v: 19, mercado: novoMercado(), loja: novaLoja(), missoes: novasMissoes(), global: null, garantia: {}, vip: 0, ausente: null, local: 'luta', recuar: 'metade', voltam: [], saque: S.novoSaque(), sementes, prox: 1, grupo: [], equipe: [], mochila: [], pets: [], baus: [], abrigo: A.novoAbrigo(), resgates: 0, resgatados: 0, descartar: '',
    sucata: 0, abates: 0, quedas: 0, fase: 1, recorde: 1, melhorias: { ATQ: 0, VID: 0, DEF: 0 }, ...RITMO,
  }
  const h = novoSobrevivente(e, s, sorteador(e, 'grupo'))
  e.grupo.push(h)
  e.equipe.push(h.id)
  return preparar(e)
}
// Partida nova de verdade: os resgates só vêm dos chefões, então ela já começa com a equipe montada,
// o escolhido e mais 3, de funções diferentes.
export function novaPartida(nome, sementes) {
  const e = novoJogo(nome, sementes)
  e.resgates = EQUIPE_INICIAL - 1
  while (e.resgates > 0 && resgatar(e));
  return e
}

function preparar(e) {
  // Só a tela lê, por isso ficam fora do save. rev muda sempre que o painel precisa ser redesenhado.
  Object.defineProperty(e, 'eventos', { value: [] })
  Object.defineProperty(e, 'rev', { value: 0, writable: true })
  Object.defineProperty(e, 'hordas', { value: 0, writable: true }) // contagens para o resumo da volta
  Object.defineProperty(e, 'feridos', { value: 0, writable: true })
  iniciarFase(e)
  return e
}

// ---------- Atributos ----------

// Fórmula da Wiki: base x raridade x (0,7 + 0,6 x nota/100) x nível. Depois entram melhorias e equipamento.
// Vida e ataque da Wiki (e de ZUMBIS) valem 1/50 no jogo, para os números não ficarem enormes. A Defesa é uma nota e fica igual.
export const ESCALA = 50
// Poder: nível x soma dos níveis dos itens equipados x peso da raridade. É o que mais faz vida e ataque crescerem.
export const PESO_RARIDADE = { comum: 1, incomum: 2, raro: 3, epico: 4, lendario: 5, reliquia: 6 }
// Vida e ataque crescem com a raiz quarta do Poder: 16 vezes mais Poder, o dobro de vida e ataque.
// Só raízes quadradas (exatas em qualquer navegador), para o servidor e o jogo chegarem no mesmo número.
export const fatorDoPoder = (p) => Math.sqrt(Math.sqrt(p))
export const nivelDosItens = (equip) => Object.values(equip).reduce((s, it) => s + it.nv, 0)
export const poder = (e, h, equip = h.equip) => h.nivel * Math.max(1, nivelDosItens(equip)) * (PESO_RARIDADE[h.raridade] ?? 1)
// Talentos: habilidades passivas extras por função. Raro e Épico abrem o 1º; Lendário e Relíquia, os dois.
// A raridade diz quantas habilidades o sobrevivente tem (a dele mais os talentos).
export const TALENTOS = {
  muralha: [{ nome: 'Couro Grosso', efeito: '+15% de vida', t: { VID: 15 } }, { nome: 'Parede Viva', efeito: '+20% de defesa e +5 de resistência', t: { DEF: 20, RES: 5 } }],
  medico: [{ nome: 'Mãos Firmes', efeito: '+15% de vida e +10% de defesa', t: { VID: 15, DEF: 10 } }, { nome: 'Triagem Rápida', efeito: '+15% de velocidade e +5 de resistência', t: { VEL: 15, RES: 5 } }],
  atirador: [{ nome: 'Olho de Águia', efeito: '+8% de crítico', t: { CRT: 8 } }, { nome: 'Munição Pesada', efeito: '+20% de ataque', t: { ATQ: 20 } }],
  retalhador: [{ nome: 'Fúria', efeito: '+15% de ataque', t: { ATQ: 15 } }, { nome: 'Golpe Largo', efeito: '+10% de velocidade e +6% de crítico', t: { VEL: 10, CRT: 6 } }],
  engenheiro: [{ nome: 'Gambiarra', efeito: '+10% de ataque e +10% de defesa', t: { ATQ: 10, DEF: 10 } }, { nome: 'Blindagem Caseira', efeito: '+15% de vida e +10 de resistência', t: { VID: 15, RES: 10 } }],
  batedor: [{ nome: 'Pés Leves', efeito: '+15% de velocidade', t: { VEL: 15 } }, { nome: 'Ponto Fraco', efeito: '+10% de crítico e +10% de ataque', t: { CRT: 10, ATQ: 10 } }],
}
export const habilidadesDa = (r) => RARIDADES.get(r).skills ?? 1
export const talentos = (h) => TALENTOS[funcao(h)].slice(0, Math.max(0, habilidadesDa(h.raridade) - 1))
// A raridade em que cada talento abre (para mostrar os que faltam).
export const raridadeDoTalento = (i) => [...RARIDADES.values()].find((r) => (r.skills ?? 0) >= i + 2).id

export function atributos(e, h, equip = h.equip) {
  const f = funcao(h)
  const { mult } = RARIDADES.get(h.raridade)
  const fp = fatorDoPoder(poder(e, h, equip))
  const v = jogo.base_por_funcao[f].map((b, i) => (i < 2 ? (b / ESCALA) * fp : b * mult * (i === 2 ? 1 + GANHO_NIVEL * (h.nivel - 1) : 1)) * (0.7 + (0.6 * h.notas[i]) / 100))
  for (const k in MELHORIAS) v[MELHORIAS[k].i] *= pot(GANHO_MELHORIA, e.melhorias[k])
  const pt = bonusDaEquipe(petsDaEquipe(e))
  const t = { ATQ: pt.atq ?? 0, VID: pt.vid ?? 0, DEF: (pt.def ?? 0) + (f === 'muralha' ? pt.defMuralha ?? 0 : 0), VEL: 0, CRT: pt.critico ?? 0, RES: 0 }
  if (h.pet) t[h.pet.sec[0]] += h.pet.sec[1]
  for (const x of talentos(h)) for (const k in x.t) t[k] += x.t[k]
  for (const k in e.abrigo.pesq) for (const [g, v] of Object.entries(A.PESQUISAS[k].ganho)) if (g in t) t[g] += v * e.abrigo.pesq[k]
  if (A.comFome(e.abrigo) && abrigoAberto(e)) { t.ATQ -= 10; t.VID -= 10 } // sem comida ou água o grupo enfraquece
  const afixos = {}
  for (const slot in equip) {
    const b = bonusItem(equip[slot])
    for (const k in t) t[k] += b[k]
    for (const k in b.afixos) afixos[k] = (afixos[k] ?? 0) + b.afixos[k]
  }
  for (const c of conjuntosAtivos(equip)) for (const k in c.t) t[k] += c.t[k]
  const arma = equip.arma ? TIPOS[CATALOGO.get(equip.arma.nome).tipo] : ESTILO[f]
  const perto = arma.alcance < 150
  return {
    VID: v[0] * (1 + t.VID / 100),
    ATQ: v[1] * (1 + t.ATQ / 100),
    DEF: v[2] * (1 + t.DEF / 100 + (arma.def ?? 0)),
    VEL: Math.min(300, v[3] * arma.vel * (1 + t.VEL / 100)),
    CRT: Math.min(80, v[4] + t.CRT),
    RES: Math.min(90, v[5] + t.RES),
    dano: arma.dano, alcance: arma.alcance, alvos: arma.alvos + (perto ? ESTILO[f].maos : 0), perto, cura: 1 + (arma.cura ?? 0), afixos,
  }
}

// Força na luta (todos os atributos juntos): decide os itens e a equipe automáticos.
export function forca(e, h, equip) {
  const a = atributos(e, h, equip)
  let extra = 1
  for (const k in a.afixos) extra += (a.afixos[k] * AFIXOS[k].peso) / 100
  const dano = a.ATQ * a.dano * (a.VEL / 100) * (1 + 0.5 * (a.alvos - 1)) * (1 + a.CRT / 100) * ((1 + a.cura) / 2) * extra
  return Math.sqrt(dano * a.VID * (1 + a.DEF / 100))
}

// ---------- Grupo ----------

export function resgatar(e) {
  if (e.resgates < 1 || e.grupo.length >= grupoMax(e)) return null
  const rnd = sorteador(e, 'grupo')
  const r = sortear(rnd, [...RARIDADES.values()].filter((x) => x.rate), (x) => x.rate)
  let lista = jogo.sobreviventes.filter((s) => s.rarity === r.id)
  if (e.resgatados < EQUIPE_MAX - 1) { // os primeiros completam a equipe com funções diferentes
    const tem = new Set(e.grupo.map(funcao))
    const faltam = lista.filter((s) => !tem.has(s.role))
    if (faltam.length) lista = faltam
  }
  const h = novoSobrevivente(e, sortear(rnd, lista, () => 1), rnd)
  e.resgates--
  e.resgatados++
  e.grupo.push(h)
  e.rev++
  escalar(e, h.id)
  return h
}

export function escalar(e, id) {
  if (e.equipe.includes(id) || e.equipe.length >= EQUIPE_MAX || !doGrupo(e, id) || !saudavel(doGrupo(e, id))) return false
  e.equipe.push(id)
  mudouEquipe(e)
  return true
}

export function tirar(e, id) {
  if (e.equipe.length < 2 || !e.equipe.includes(id)) return false
  e.equipe = e.equipe.filter((x) => x !== id)
  mudouEquipe(e)
  return true
}

export function trocar(e, sai, entra) {
  const i = e.equipe.indexOf(sai)
  if (i < 0 || e.equipe.includes(entra) || !doGrupo(e, entra) || !saudavel(doGrupo(e, entra))) return false
  e.equipe[i] = entra
  mudouEquipe(e)
  return true
}

function mudouEquipe(e) {
  limparTrabalho(e)
  iniciarFase(e)
  e.rev++
}

// Vai para uma fase já alcançada e fica repetindo. Com 0, volta a avançar sozinha a partir do recorde.
export function irPara(e, f) {
  if (!Number.isInteger(f) || f < 0 || f > e.recorde) return false
  e.parada = f
  e.treino = 0
  e.fase = f || e.recorde
  mudouEquipe(e)
  return true
}

export const valorDispensa = (e, h) => Math.round(20 * pot(RARIDADES.get(h.raridade).mult, 2) * escalaSucata(e.recorde))
export function dispensar(e, id) {
  const h = doGrupo(e, id)
  if (!h || h.fora || e.equipe.includes(id)) return 0
  const ganho = valorDispensa(e, h)
  e.mochila.push(...Object.values(h.equip))
  if (h.pet) guardarPet(e, h.pet) // canil cheio: o pet vira sucata
  e.grupo = e.grupo.filter((x) => x !== h)
  limparTrabalho(e)
  e.sucata += ganho
  e.rev++
  return ganho
}

const ORDEM = [...RARIDADES.keys()]
export const podeSubir = (h) => RARIDADES.get(h.raridade).i < RARIDADES.get('epico').i
export const copias = (e, h) => e.grupo.filter((x) => x.nome === h.nome && x.raridade === h.raridade && !x.fora)
// Quantas cópias iguais cada raridade pede para subir: fica mais difícil quanto mais alto.
export const COPIAS = { comum: 3, incomum: 4, raro: 5 }
export const copiasPara = (h) => COPIAS[h.raridade] ?? Infinity

// As cópias iguais (3, 4 ou 5) viram 1 da raridade seguinte, com a maior Qualidade + 5 (regra da Wiki).
export function ascender(e, id) {
  const h = doGrupo(e, id)
  if (!h || h.fora || !podeSubir(h) || copias(e, h).length < copiasPara(h)) return null
  const naEquipe = (x) => Number(e.equipe.includes(x.id))
  const gastos = copias(e, h).filter((x) => x !== h)
    .sort((a, b) => naEquipe(a) - naEquipe(b) || a.nivel - b.nivel || a.qualidade - b.qualidade).slice(0, copiasPara(h) - 1)
  const todas = [h, ...gastos]
  const melhor = todas.reduce((a, b) => (b.qualidade > a.qualidade ? b : a))
  const forte = todas.reduce((a, b) => (b.nivel > a.nivel ? b : a))
  const raridade = ORDEM[RARIDADES.get(h.raridade).i + 1]
  const qualidade = limita(melhor.qualidade + 5, RARIDADES.get(raridade).qmin, 100)
  const notas = melhor.notas.map((n) => limita(n + qualidade - melhor.qualidade, 0, 100))
  Object.assign(h, { raridade, qualidade, notas, nivel: forte.nivel, xp: forte.xp })
  for (const g of gastos) { e.mochila.push(...Object.values(g.equip)); if (g.pet) guardarPet(e, g.pet) }
  e.grupo = e.grupo.filter((x) => !gastos.includes(x))
  e.equipe = e.equipe.filter((x) => doGrupo(e, x))
  if (!e.equipe.length && !h.ferido) e.equipe.push(h.id)
  mudouEquipe(e)
  return h
}

// ---------- Equipamento ----------

export const servem = (e, h, slot) => e.mochila.filter((it) => CATALOGO.get(it.nome).categoria === categoriaDoSlot(slot) && podeUsar(funcao(h), it))
export const ganhoDeForca = (e, h, slot, it) => forca(e, h, { ...h.equip, [slot]: it }) - forca(e, h)

export function equipar(e, h, slot, id) {
  if (!h || h.fora || !Object.hasOwn(SLOTS, slot)) return false
  const it = servem(e, h, slot).find((x) => x.id === id)
  if (!it) return false
  e.mochila = e.mochila.filter((x) => x !== it)
  if (h.equip[slot]) e.mochila.push(h.equip[slot])
  h.equip[slot] = it
  atualizar(e)
  return true
}

export function desequipar(e, h, slot) {
  if (!h || h.fora || !Object.hasOwn(h.equip, slot)) return false
  e.mochila.push(h.equip[slot])
  delete h.equip[slot]
  atualizar(e)
  return true
}

export function equiparMelhores(e) {
  let trocas = 0
  for (const h of membros(e)) {
    for (const slot in SLOTS) {
      let melhor = null
      let mais = 0.01
      for (const it of servem(e, h, slot)) {
        const g = ganhoDeForca(e, h, slot, it)
        if (g > mais) [melhor, mais] = [it, g]
      }
      if (melhor && equipar(e, h, slot, melhor.id)) trocas++
    }
  }
  return trocas
}

// ---------- Melhor equipe ----------

// Bônus de quem ainda pode subir muito de nível: até +15% na nota, para quem está no nível 1.
export const POTENCIAL = 0.15
export const folga = (h) => (nivelMaximo(h) - h.nivel) / nivelMaximo(h)

// Poder que o sobrevivente teria usando os melhores destes itens, um por espaço.
export function forcaComMelhores(e, h, itens) {
  const equip = {}
  const usados = new Set()
  for (const slot in SLOTS) {
    let melhor = null
    let mais = forca(e, h, equip)
    for (const it of itens) {
      if (usados.has(it) || CATALOGO.get(it.nome).categoria !== categoriaDoSlot(slot) || !podeUsar(funcao(h), it)) continue
      const p = forca(e, h, { ...equip, [slot]: it })
      if (p > mais) [melhor, mais] = [it, p]
    }
    if (melhor) { equip[slot] = melhor; usados.add(melhor) }
  }
  return forca(e, h, equip)
}

// Nota de cada sobrevivente saudável: o poder com os melhores itens do grupo (já conta nível, Qualidade e raridade)
// e o bônus de potencial. Os itens dos feridos ficam com eles.
export function notasDeEquipe(e) {
  const vivos = e.grupo.filter(saudavel)
  const itens = [...e.mochila, ...vivos.flatMap((h) => Object.values(h.equip))]
  return new Map(vivos.map((h) => [h, forcaComMelhores(e, h, itens) * (1 + POTENCIAL * folga(h))]))
}

// Põe na equipe os 5 de nota maior e passa para eles os melhores itens. Quem sai empresta os itens;
// o que ninguém da equipe quis volta para o dono. Devolve quem entrou e quem saiu, ou null se nada mudou.
export function montarMelhorEquipe(e) {
  const notas = notasDeEquipe(e)
  if (!notas.size) return null
  const melhores = [...notas.keys()].sort((a, b) => notas.get(b) - notas.get(a) || a.id - b.id).slice(0, EQUIPE_MAX)
  const novos = new Set(melhores.map((h) => h.id))
  const saem = e.equipe.filter((id) => !novos.has(id))
  const entram = melhores.filter((h) => !e.equipe.includes(h.id)).map((h) => h.id)
  // os itens de quem fica de fora vão para a mochila, anotando o dono
  const donos = new Map()
  for (const h of e.grupo) if (saudavel(h) && !novos.has(h.id)) for (const slot in h.equip) { donos.set(h.equip[slot], [h, slot]); e.mochila.push(h.equip[slot]); delete h.equip[slot] }
  if (saem.length || entram.length) {
    const fila = [...entram]
    e.equipe = e.equipe.map((id) => (novos.has(id) ? id : fila.shift()))
    e.equipe.push(...fila)
    mudouEquipe(e)
  }
  const trocas = equiparMelhores(e)
  for (const [it, [h, slot]] of donos) if (e.mochila.includes(it) && !h.equip[slot]) { e.mochila = e.mochila.filter((x) => x !== it); h.equip[slot] = it }
  atualizar(e)
  e.rev++
  return saem.length || entram.length || trocas ? { entram, saem, trocas } : null
}

export function desmontar(e, ids) {
  const vao = new Set(ids)
  let total = 0
  for (const it of e.mochila) if (vao.has(it.id)) total += valorSucata(it)
  e.mochila = e.mochila.filter((it) => !vao.has(it.id))
  e.sucata += total
  e.rev++
  return total
}

// Daqui em diante, itens achados até esta raridade viram sucata na hora. '' desliga.
export function descartarAte(e, raridade) {
  if (raridade !== '' && !RARIDADES.has(raridade)) return false
  e.descartar = raridade
  return true
}

function guardarItem(e, it) {
  e.mochila.push(it)
  e.rev++
  if (e.descartar && RARIDADES.get(it.raridade).i <= RARIDADES.get(e.descartar).i) desmontar(e, [it.id])
  else if (e.mochila.length > MOCHILA_MAX) desmontar(e, [e.mochila.reduce((a, b) => (forcaItem(b) < forcaItem(a) ? b : a)).id]) // cheia: sai o mais fraco
  return e.mochila.includes(it) // false: virou sucata
}

// ---------- Oficina ----------

export const oficinaAberta = (e) => e.recorde > OFICINA
export const custoFabricar = (e) => Math.round(250 * escalaSucata(e.recorde))
// Fabrica um item da categoria escolhida, no nível do recorde e de raridade Incomum ou melhor.
export function fabricar(e, categoria) {
  if (!oficinaAberta(e) || !CATEGORIAS.includes(categoria) || e.sucata < custoFabricar(e)) return null
  e.sucata -= custoFabricar(e)
  const it = criarItem(e.prox++, e.recorde, sorteador(e, 'item'), 2, categoria)
  e.mochila.push(it)
  if (e.mochila.length > MOCHILA_MAX) desmontar(e, [e.mochila.reduce((a, b) => (forcaItem(b) < forcaItem(a) ? b : a)).id])
  else e.rev++
  return it
}

const ondeEsta = (e, id) => {
  const it = e.mochila.find((x) => x.id === id)
  if (it) return { it }
  for (const h of e.grupo) for (const s in h.equip) if (h.equip[s].id === id) return { it: h.equip[s], h }
  return {}
}
// ---------- Forja: combinar e refinar ----------

// Chance de 4 itens de uma raridade virarem 1 da raridade de cima. Relíquia é o topo e não combina.
export const COMBINA = { comum: 0.4, incomum: 0.3, raro: 0.2, epico: 0.1, lendario: 0.08 }
export const GARANTIA = 5 // erros seguidos na mesma raridade; o próximo sobe com certeza
export const acimaDe = (r) => CHAVES_RAR[RARIDADES.get(r).i + 1]
const CHAVES_RAR = [...RARIDADES.keys()]
// Entram só itens da mochila, sem refino.
export const podeCombinar = (it) => Object.hasOwn(COMBINA, it.raridade) && !it.rf

// Base do catálogo para o resultado: o mesmo tipo de arma, senão a mesma categoria, senão qualquer item da raridade.
function baseDoResultado(rnd, raridade, molde) {
  const todos = [...CATALOGO.values()].filter((i) => i.raridade === raridade)
  const daCategoria = todos.filter((i) => i.categoria === molde.categoria)
  const doTipo = daCategoria.filter((i) => i.tipo === molde.tipo)
  return sortear(rnd, doTipo.length ? doTipo : daCategoria.length ? daCategoria : todos, () => 1)
}

// 4 itens da mesma raridade viram 1. Sobe de raridade com a chance da tabela (ou certo pela garantia);
// se não subir, volta 1 da mesma raridade. 4 do mesmo item: o resultado é desse item (ou do mesmo tipo, se subiu);
// misturados: do tipo de um dos 4, sorteado. Devolve { subiu, item } ou null.
export function combinar(e, ids) {
  if (!oficinaAberta(e) || !Array.isArray(ids) || ids.length !== 4 || new Set(ids).size !== 4) return null
  const itens = ids.map((id) => e.mochila.find((it) => it.id === id))
  if (itens.some((it) => !it || !podeCombinar(it)) || new Set(itens.map((it) => it.raridade)).size !== 1) return null
  const r = itens[0].raridade
  const rnd = sorteador(e, 'item')
  const erros = e.garantia[r] ?? 0
  const subiu = erros >= GARANTIA || rnd() < COMBINA[r]
  const molde = CATALOGO.get(itens[Math.floor(rnd() * 4)].nome)
  const raridade = subiu ? acimaDe(r) : r
  const base = subiu ? baseDoResultado(rnd, raridade, molde) : molde
  const nv = Math.max(...itens.map((it) => it.nv))
  e.mochila = e.mochila.filter((it) => !itens.includes(it))
  const novo = montarItem(e.prox++, nv, rnd, raridade, base)
  e.mochila.push(novo)
  if (subiu) delete e.garantia[r]
  else e.garantia[r] = erros + 1
  marcar(e, 'forja')
  e.rev++
  return { subiu, item: novo }
}

// Os 4 mais fracos que podem combinar, de uma raridade (ou de um mesmo item, se nome vier). null se não houver 4.
export function quatroMaisFracos(e, raridade, nome = null) {
  const lista = e.mochila.filter((it) => it.raridade === raridade && podeCombinar(it) && (!nome || it.nome === nome)).sort((a, b) => forcaItem(a) - forcaItem(b) || a.id - b.id)
  return lista.length >= 4 ? lista.slice(0, 4).map((it) => it.id) : null
}
// Item da raridade com 4 cópias ou mais na mochila, o mais fraco primeiro.
export function itemComQuatro(e, raridade) {
  const conta = new Map()
  for (const it of e.mochila) if (it.raridade === raridade && podeCombinar(it)) conta.set(it.nome, (conta.get(it.nome) ?? 0) + 1)
  return [...conta].filter(([, n]) => n >= 4).map(([nome]) => nome).sort()[0] ?? null
}
// Combina de 4 em 4, os mais fracos primeiro, até sobrarem menos de 4 da raridade. Devolve a lista de resultados.
export function combinarTodos(e, raridade) {
  const feitos = []
  for (let ids = quatroMaisFracos(e, raridade); ids && feitos.length < 100; ids = quatroMaisFracos(e, raridade)) feitos.push(combinar(e, ids))
  return feitos
}

// Custo do próximo refino: a sucata dobra a cada nível e acompanha a raridade e o nível do item.
// Do +5 em diante também gasta peças, que só a Fábrica do abrigo produz.
export const custoRefino = (it) => 2 * valorSucata(it) * pot(2, it.rf ?? 0)
export const custoRefinoTotal = (it) => ({ sucata: custoRefino(it), ...(pecasDoRefino(it.rf ?? 0) ? { pecas: pecasDoRefino(it.rf ?? 0) } : {}) })
export const podeRefinar = (e, it) => oficinaAberta(e) && (it.rf ?? 0) < REFINO_MAX && Object.entries(custoRefinoTotal(it)).every(([k, v]) => (k === 'sucata' ? e.sucata : e.abrigo.rec[k]) >= v)
// Refina um item, guardado ou equipado: +1 de refino.
export function refinar(e, id) {
  const { it } = ondeEsta(e, id)
  if (!it || !podeRefinar(e, it)) return false
  for (const [k, v] of Object.entries(custoRefinoTotal(it))) { if (k === 'sucata') e.sucata -= v; else e.abrigo.rec[k] -= v }
  it.rf = (it.rf ?? 0) + 1
  atualizar(e)
  return true
}

// ---------- Abrigo ----------

export const abrigoAberto = (e) => e.recorde > A.ABRIGO
const FERRO_VELHO = 0.25 // a sucata do Ferro-velho cresce com o recorde, mas fica bem abaixo da luta
// Bônus do trabalhador da construção (0 sem ninguém).
export function trabalhoDe(e, nome) {
  const h = doGrupo(e, e.abrigo.trab[nome])
  return h ? A.bonusTrabalho(h.qualidade, funcao(h), A.CONSTRUCOES.get(nome)) : 0
}
// Quem está na equipe ou saiu do grupo deixa o trabalho.
function limparTrabalho(e) {
  e.voltam = e.voltam.filter((id) => doGrupo(e, id))
  for (const k in e.abrigo.trab) { const h = doGrupo(e, e.abrigo.trab[k]); if (!h || !saudavel(h) || e.equipe.includes(h.id)) delete e.abrigo.trab[k] }
}
// Produção por hora de uma construção, com trabalhador e moral. n: outro nível, para mostrar o próximo.
export function producaoDe(e, nome, n = A.nivel(e.abrigo, nome)) {
  const a = e.abrigo
  const c = A.CONSTRUCOES.get(nome)
  return A.producaoBase(nome, n) * (1 + trabalhoDe(e, nome)) * A.moral(a) * (c.res === 'sucata' ? FERRO_VELHO * escalaSucata(e.recorde) * (1 + (3 * (a.pesq.reciclagem ?? 0)) / 100) : 1)
}
// Produção e gasto por hora de cada recurso, do jeito que o abrigo está agora.
export function balanco(e) {
  const a = e.abrigo
  const b = { sucata: 0, ...Object.fromEntries(Object.keys(A.RECURSOS).map((k) => [k, 0])), comida: -A.CONSUMO * e.grupo.length, agua: -A.CONSUMO * e.grupo.length }
  for (const [nome, c] of A.CONSTRUCOES) {
    const n = A.nivel(a, nome)
    if (!c.res || !n) continue
    const gasto = A.GASTO[nome]
    if (gasto && a.rec[gasto[0]] <= 0) continue // sem matéria-prima, parada
    if (gasto) b[gasto[0]] -= gasto[1] * n
    b[c.res] += producaoDe(e, nome, n)
  }
  return b
}
export const defesaDe = (e, nome, n = A.nivel(e.abrigo, nome)) => A.defesaBase(nome, n) * (1 + trabalhoDe(e, nome))
export const defesaTotal = (e) => Object.keys(A.DEFESA).reduce((s, k) => s + defesaDe(e, k), 0)
export const premioHorda = (e) => Math.round(100 * A.nivel(e.abrigo, A.CENTRAL) * escalaSucata(e.recorde))
// Resultado de uma horda contra o abrigo do jeito que ele está: vitória dá sucata; derrota leva parte do estoque.
export function previsaoHorda(e) {
  const a = e.abrigo
  const r = Math.min(1, defesaTotal(e) / A.forcaHorda(a))
  const leva = r >= 1 ? 0 : A.PERDA_MAX * (1 - r) * (1 - A.protegido(a))
  return { vitoria: r >= 1, r, leva, sucata: r >= 1 ? premioHorda(e) : 0 }
}
function horda(e) {
  const a = e.abrigo
  const p = previsaoHorda(e)
  const perdas = {}
  for (const k in a.rec) if (p.leva && a.rec[k] > 0) { perdas[k] = a.rec[k] * p.leva; a.rec[k] -= perdas[k] }
  e.sucata += p.sucata
  a.ultima = { vitoria: p.vitoria, sucata: p.sucata, perdas }
  e.hordas++
  aviso(e, 'horda', FRENTE_X, { vitoria: p.vitoria, sucata: p.sucata })
  atualizar(e)
}
function abrigoSegundo(e) {
  const a = e.abrigo
  if (S.saqueAberto(a)) saqueSegundo(e)
  mercadoSegundo(e)
  if (A.hordasAtivas(a) && --a.horda <= 0) { a.horda = A.HORDA; horda(e) }
  const obra = a.obras[0]
  if (obra && --obra.resta <= 0) {
    a.nv[obra.nome] = A.nivel(a, obra.nome) + 1
    aviso(e, 'obra', FRENTE_X, { nome: obra.nome, nivel: a.nv[obra.nome] })
    a.obras.shift()
    atualizar(e)
  }
  const fome = A.comFome(a)
  const max = A.estoqueMax(a)
  for (const [k, n] of Object.entries(balanco(e))) {
    const v = n > 0 ? n * rende(e) : n // ausente, a produção cai; o consumo não
    if (k === 'sucata') e.sucata += v / 3600
    else a.rec[k] = limita(a.rec[k] + v / 3600, 0, Math.max(max, a.rec[k]))
  }
  if (fome !== A.comFome(a)) atualizar(e)
}
// ---------- Saques ----------

export const poderDaEquipe = (e) => membros(e).reduce((s, h) => s + poder(e, h), 0)
export const saqueAberto = (e) => abrigoAberto(e) && S.saqueAberto(e.abrigo)
// Força de ataque contra um alvo com este poder de equipe (sem a sorte de cada saque).
export const ataqueSaque = (e, poderAlvo = poderDaEquipe(e)) => S.forcaBase(A.nivel(e.abrigo, A.CENTRAL)) * S.fatorEquipe(membros(e).length) *
  (1 + 0.05 * A.nivel(e.abrigo, 'Campo de Treino')) * S.fatorPoder(poderDaEquipe(e), poderAlvo)
// O que outro jogador enfrenta ao saquear este abrigo.
export const defesaSaque = (e) => defesaTotal(e) + S.defesaMinima(A.nivel(e.abrigo, A.CENTRAL))
// Quanto do estoque um saque bem-sucedido alcança: o que o Depósito não protege.
export const estoqueExposto = (e) => {
  const p = 1 - A.protegido(e.abrigo)
  return Object.fromEntries(S.RECURSOS_SAQUE.map((k) => [k, Math.floor((k === 'sucata' ? e.sucata : e.abrigo.rec[k]) * p)]))
}
function novosAlvos(e) {
  const s = e.saque
  s.seq++
  const rnd = S.sorteio(e.sementes.luta ^ Math.imul(s.seq, 2654435761))
  const ultimo = s.alvos.reduce((m, x) => Math.max(m, x.id), s.seq * 100)
  s.alvos = S.gerarNpcs(rnd, A.nivel(e.abrigo, A.CENTRAL), forcaDeReferencia(e), A.estoqueMax(e.abrigo) * 1.5, premioHorda(e) * 3, ultimo + 1)
}
// Soma dos lutadores da melhor equipe possível (os 5 de mais poder, feridos ou não): a régua dos acampamentos.
export function forcaDeReferencia(e) {
  const hs = [...e.grupo].sort((a, b) => poder(e, b) - poder(e, a) || a.id - b.id).slice(0, EQUIPE_MAX)
  const ls = hs.map((h) => PV.lutador(h.nome, h.raridade, atributos(e, h)))
  const soma = (k) => ls.reduce((t, l) => t + l[k], 0)
  const media = (k) => soma(k) / Math.max(1, ls.length)
  return { vid: Math.max(10, soma('vid')), atq: Math.max(10, soma('atq')), def: media('def'), vel: media('vel') || 100, crt: media('crt') }
}
function saqueSegundo(e) {
  const s = e.saque
  s.tempo++
  if (s.cargas < S.CARGAS && --s.recarga <= 0) { s.cargas++; s.recarga = S.RECARGA; e.rev++ }
  if (--s.renova <= 0) { s.renova = S.RENOVA; novosAlvos(e); e.rev++ }
  const x = s.exp
  if (x && --x.resta <= 0) { if (x.fase === 'ida') chegou(e, x); else voltou(e, x); e.rev++ }
}
// A expedição chega ao acampamento: luta contra os saqueadores e as estruturas. Quem desmaia é carregado na volta.
function chegou(e, x) {
  const b = S.lutaDaExpedicao(x.a, x.d, x.semente)
  x.vitoria = b.vitoria
  x.caidos = x.ids.filter((id, i) => b.restam[i] <= 0)
  x.leva = b.vitoria ? S.leva(1 + b.sobra) : 0
  x.fase = 'volta'
  x.resta = x.total = S.tempoVolta(x.alvo, x.caidos.length)
  aviso(e, 'saque', FRENTE_X, { nome: x.alvo.nome, vitoria: x.vitoria })
}
// De volta ao abrigo: entrega o saque, quem desmaiou fica ferido e a equipe de luta retoma o lugar.
function voltou(e, x) {
  const s = e.saque
  const valores = {}
  if (x.leva) {
    const max = A.estoqueMax(e.abrigo)
    for (const k of S.RECURSOS_SAQUE) {
      const v = Math.floor((x.alvo.estoque[k] ?? 0) * x.leva)
      if (!v) continue
      if (k === 'sucata') { e.sucata += v; valores[k] = v } else {
        const cabe = Math.max(0, Math.min(v, max - e.abrigo.rec[k]))
        e.abrigo.rec[k] += cabe
        if (cabe) valores[k] = cabe
      }
    }
  }
  const antes = e.equipe.length
  for (const id of x.ids) {
    const h = doGrupo(e, id)
    if (!h) continue
    delete h.fora
    if (x.caidos.includes(id)) { h.ferido = FERIDO; if (x.equipe && !e.voltam.includes(id)) e.voltam.push(id) }
    else if (x.equipe && e.equipe.length < EQUIPE_MAX) e.equipe.push(id)
  }
  s.ultima = { nome: x.alvo.nome, semente: x.semente, a: x.a, d: x.d, vitoria: x.vitoria }
  s.exp = null
  anotar(e, { tipo: 'feito', nome: x.alvo.nome, jogador: false, vitoria: x.leva > 0, valores, leva: x.leva })
  aviso(e, 'voltou', FRENTE_X, { nome: x.alvo.nome })
  if (e.local === 'curando' && !e.voltam.length && membros(e).length) sair(e)
  else if (e.equipe.length !== antes && e.local === 'luta') iniciarFase(e)
  atualizar(e)
}
function anotar(e, item) {
  e.saque.registro.unshift({ ...item, em: e.saque.tempo })
  e.saque.registro.length = Math.min(e.saque.registro.length, S.REGISTRO)
}
// alvo: { nome, defesa, poder, estoque } com o estoque já exposto. Devolve o que ficou no registro.
// Contra outro jogador (alvo.equipe), a equipe luta contra a equipe dele e o portão do abrigo.
function resolverSaque(e, alvo, jogador) {
  const s = e.saque
  const rnd = sorteador(e, 'luta')
  let parte, luta = null
  if (alvo.equipe) {
    const treino = 1 + 0.05 * A.nivel(e.abrigo, 'Campo de Treino')
    const a = membros(e).map((h) => PV.lutador(h.nome, h.raridade, atributos(e, h), 1, treino))
    const d = [...alvo.equipe, PV.portao(a, alvo.equipe, alvo.forte)]
    const b = PV.batalhar(a, d, rnd)
    parte = b.vitoria ? S.leva(1 + b.sobra) : 0
    luta = { a, d, golpes: b.golpes }
  } else {
    const forca = ataqueSaque(e, alvo.poder) * (0.85 + 0.3 * rnd())
    parte = S.leva(forca / Math.max(1, alvo.defesa))
  }
  const valores = {}
  if (parte) {
    const max = A.estoqueMax(e.abrigo)
    for (const k of S.RECURSOS_SAQUE) {
      const v = Math.floor((alvo.estoque[k] ?? 0) * parte)
      if (!v) continue
      if (k === 'sucata') { e.sucata += v; valores[k] = v } else {
        const cabe = Math.max(0, Math.min(v, max - e.abrigo.rec[k]))
        e.abrigo.rec[k] += cabe
        if (cabe) valores[k] = cabe
      }
    }
  } else {
    // a equipe volta ferida
    for (const h of membros(e)) { h.ferido = FERIDO; if (!e.voltam.includes(h.id)) e.voltam.push(h.id) }
    e.equipe = []
    if (e.local === 'luta') e.local = 'curando'
    limparTrabalho(e)
    iniciarFase(e)
  }
  if (s.cargas === S.CARGAS) s.recarga = S.RECARGA
  s.cargas--
  anotar(e, { tipo: 'feito', nome: alvo.nome, jogador, vitoria: parte > 0, valores, leva: parte })
  e.rev++
  return luta ? { ...s.registro[0], luta } : s.registro[0] // a luta não fica no save: só volta para mostrar
}
// O que o servidor manda de um abrigo para a luta: a equipe e a força do portão.
export const equipeDeLuta = (e) => membros(e).map((h) => PV.lutador(h.nome, h.raridade, atributos(e, h)))
export const forteDoAbrigo = (e) => Math.min(PV.FORTE_MAX, defesaSaque(e) / S.forcaBase(Math.max(1, A.nivel(e.abrigo, A.CENTRAL))))
const podeSaquear = (e) => saqueAberto(e) && e.saque.cargas >= 1 && membros(e).length >= 1
// Quem vai saquear: 'equipe' (a equipe de luta sai da luta) ou até 5 ids de quem está fora dela e saudável.
function escolherExpedicao(e, ids) {
  if (ids === 'equipe') { const hs = membros(e); return hs.length ? { hs, equipe: 1 } : null }
  if (!Array.isArray(ids) || !ids.length || ids.length > EQUIPE_MAX || new Set(ids).size !== ids.length) return null
  const hs = ids.map((id) => doGrupo(e, id))
  return hs.every((h) => h && saudavel(h) && !e.equipe.includes(h.id)) ? { hs, equipe: 0 } : null
}
export const lutadoresDe = (e, hs) => {
  const treino = 1 + 0.05 * A.nivel(e.abrigo, 'Campo de Treino')
  return hs.map((h) => PV.lutador(h.nome, h.raridade, atributos(e, h), 1, treino))
}
// Manda uma expedição a um acampamento: gasta um saque, a equipe anda até lá, luta e volta.
export function saquearNpc(e, id, ids = 'equipe') {
  const s = e.saque
  const alvo = s.alvos.find((x) => x.id === id)
  const quem = alvo && saqueAberto(e) && s.cargas >= 1 && !s.exp ? escolherExpedicao(e, ids) : null
  if (!quem) return null
  const a = lutadoresDe(e, quem.hs)
  const semente = Math.floor(sorteador(e, 'luta')() * 2 ** 31)
  s.alvos = s.alvos.filter((x) => x !== alvo)
  if (s.cargas === S.CARGAS) s.recarga = S.RECARGA
  s.cargas--
  for (const h of quem.hs) h.fora = 1
  if (quem.equipe) { e.equipe = []; if (e.local === 'luta') e.local = 'curando'; iniciarFase(e) }
  limparTrabalho(e)
  const ida = S.tempoIda(alvo)
  s.exp = { alvo: { id: alvo.id, nome: alvo.nome, x: alvo.x, y: alvo.y, estoque: alvo.estoque }, ids: quem.hs.map((h) => h.id), equipe: quem.equipe, fase: 'ida', resta: ida, total: ida, semente, a, d: alvo.forcas }
  marcar(e, 'saque')
  atualizar(e)
  e.rev++
  return s.exp
}
// Chance de vencer um acampamento com estes lutadores, testando algumas lutas (só para mostrar).
export function chanceContra(a, d) {
  if (!a.length) return 0
  let v = 0
  for (let i = 1; i <= 24; i++) if (S.lutaDaExpedicao(a, d, i * 7919).vitoria) v++
  return v / 24
}
// Só o servidor chama estas duas, com os dados do outro jogador.
const numero = (n, max = 1e15) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= max
export function saquearJogador(e, d) {
  if (!d || typeof d.nome !== 'string' || d.nome.length > 16 || !numero(d.defesa) || !numero(d.poder, 1e18) || !d.estoque || !S.RECURSOS_SAQUE.every((k) => numero(d.estoque[k])) || !podeSaquear(e)) return null
  if (d.equipe !== undefined && !(Array.isArray(d.equipe) && d.equipe.length <= EQUIPE_MAX && d.equipe.every(PV.lutadorValido) && numero(d.forte, PV.FORTE_MAX))) return null
  return resolverSaque(e, d, true)
}
export function sofrerSaque(e, d) {
  if (!d || typeof d.nome !== 'string' || d.nome.length > 16 || !numero(d.leva, S.LEVA_MAX)) return null
  const exposto = estoqueExposto(e)
  const valores = {}
  for (const k of S.RECURSOS_SAQUE) {
    const v = Math.floor(exposto[k] * d.leva)
    if (!v) continue
    if (k === 'sucata') e.sucata -= v; else e.abrigo.rec[k] -= v
    valores[k] = v
  }
  anotar(e, { tipo: 'sofrido', nome: d.nome, jogador: true, vitoria: d.leva > 0, valores, leva: d.leva })
  atualizar(e)
  return e.saque.registro[0]
}
function saqueValido(e) {
  const s = e.saque
  const ok = (o, max) => o && typeof o === 'object' && Object.entries(o).every(([k, v]) => S.RECURSOS_SAQUE.includes(k) && entre(v, 0, max))
  const lut = (l) => Array.isArray(l) && l.length >= 1 && l.length <= 8 && l.every(PV.lutadorValido)
  const lugar = (x) => conta(x.id, 1e12) && typeof x.nome === 'string' && x.nome.length < 40 && ok(x.estoque, 1e15) && entre(x.x, 0, 100) && entre(x.y, 0, 100)
  const x = s?.exp
  const expOk = x === null || (x && typeof x === 'object' && ['ida', 'volta'].includes(x.fase) && conta(x.total, 1e6) && conta(x.resta, x.total) && (x.equipe === 0 || x.equipe === 1) && conta(x.semente, 2 ** 31) &&
    lut(x.a) && lut(x.d) && Array.isArray(x.ids) && x.ids.length === x.a.length && new Set(x.ids).size === x.ids.length && x.ids.every((id) => emSaque(doGrupo(e, id) ?? {})) && x.alvo && lugar(x.alvo) &&
    (x.fase === 'ida' || (typeof x.vitoria === 'boolean' && Array.isArray(x.caidos) && x.caidos.every((id) => x.ids.includes(id)) && entre(x.leva, 0, S.LEVA_MAX))))
  const u = s?.ultima
  const ultimaOk = u === null || (u && typeof u.nome === 'string' && u.nome.length < 40 && conta(u.semente, 2 ** 31) && lut(u.a) && lut(u.d) && typeof u.vitoria === 'boolean')
  return s && typeof s === 'object' && conta(s.cargas, S.CARGAS) && entre(s.recarga, 0, S.RECARGA) && entre(s.renova, -1, S.RENOVA) && conta(s.tempo, 1e12) && conta(s.seq, 1e9) && expOk && ultimaOk &&
    e.grupo.every((h) => !h.fora || x?.ids.includes(h.id)) &&
    Array.isArray(s.alvos) && s.alvos.length <= S.NPCS && s.alvos.every((x) => lugar(x) && conta(x.central, A.CENTRAL_MAX + 5) && lut(x.forcas)) &&
    Array.isArray(s.registro) && s.registro.length <= S.REGISTRO && s.registro.every((r) => ['feito', 'sofrido'].includes(r.tipo) && typeof r.nome === 'string' && r.nome.length < 40 && typeof r.vitoria === 'boolean' && typeof r.jogador === 'boolean' && ok(r.valores, 1e15) && entre(r.leva, 0, S.LEVA_MAX) && conta(r.em, 1e12))
}

export function construir(e, nome) {
  const a = e.abrigo
  if (!abrigoAberto(e) || a.obras.length >= A.FILA || !A.CONSTRUCOES.has(nome) || !A.podeSubir(a, nome)) return false
  const n = A.nivelFuturo(a, nome) + 1
  const custo = A.custoObra(nome, n)
  if (!A.temRecursos(a, e.sucata, custo)) return false
  for (const [k, v] of Object.entries(custo)) if (k === 'sucata') e.sucata -= v; else a.rec[k] -= v
  a.obras.push({ nome, resta: A.tempoObra(nome, n) })
  e.rev++
  return true
}
// Põe um sobrevivente fora da equipe para trabalhar numa construção. Sem id, a vaga fica livre.
export function trabalhar(e, nome, id) {
  const a = e.abrigo
  const c = A.CONSTRUCOES.get(nome)
  if (!abrigoAberto(e) || !c || !A.TRABALHO(c) || !A.nivel(a, nome)) return false
  if (!id) delete a.trab[nome]
  else {
    if (!doGrupo(e, id) || e.equipe.includes(id) || !saudavel(doGrupo(e, id))) return false
    for (const k in a.trab) if (a.trab[k] === id) delete a.trab[k]
    a.trab[nome] = id
  }
  e.rev++
  return true
}
export function pesquisar(e, k) {
  const a = e.abrigo
  if (!abrigoAberto(e) || !Object.hasOwn(A.PESQUISAS, k)) return false
  const n = a.pesq[k] ?? 0
  const custo = A.custoPesquisa(n)
  if (n >= A.pesquisaMax(a) || !A.temRecursos(a, e.sucata, custo)) return false
  for (const [r, v] of Object.entries(custo)) a.rec[r] -= v
  a.pesq[k] = n + 1
  atualizar(e)
  return true
}
function abrigoValido(e) {
  const a = e.abrigo
  if (!a || typeof a !== 'object' || !a.nv || !a.rec || !a.trab || !a.pesq || !a.obras) return false
  const central = A.nivel(a, A.CENTRAL)
  const ids = Object.values(a.trab)
  return entre(a.relogio, 0, 1) && conta(central, A.CENTRAL_MAX) && central >= 1 &&
    Object.entries(a.nv).every(([k, n]) => A.CONSTRUCOES.has(k) && conta(n, k === A.CENTRAL ? A.CENTRAL_MAX : central)) &&
    Object.keys(A.RECURSOS).every((k) => entre(a.rec[k], 0, 1e12)) && Object.keys(a.rec).length === Object.keys(A.RECURSOS).length &&
    Array.isArray(a.obras) && a.obras.length <= A.FILA && a.obras.every((o, i) => A.CONSTRUCOES.has(o.nome) && entre(o.resta, 0, A.tempoObra(o.nome, A.nivel(a, o.nome) + 1 + a.obras.slice(0, i).filter((x) => x.nome === o.nome).length))) &&
    [...A.CONSTRUCOES.keys()].every((k) => A.nivelFuturo(a, k) <= (k === A.CENTRAL ? A.CENTRAL_MAX : A.nivelFuturo(a, A.CENTRAL))) &&
    Object.entries(a.trab).every(([k, id]) => A.CONSTRUCOES.has(k) && A.TRABALHO(A.CONSTRUCOES.get(k)) && A.nivel(a, k) > 0 && doGrupo(e, id) && !e.equipe.includes(id)) && new Set(ids).size === ids.length &&
    Object.entries(a.pesq).every(([k, n]) => Object.hasOwn(A.PESQUISAS, k) && conta(n, A.pesquisaMax(a)) && n >= 1) && entre(a.horda, 0, A.HORDA) &&
    (a.ultima === null || (typeof a.ultima.vitoria === 'boolean' && entre(a.ultima.sucata, 0, 1e15) && Object.entries(a.ultima.perdas).every(([k, v]) => Object.hasOwn(A.RECURSOS, k) && entre(v, 0, 1e12))))
}

// ---------- Pets ----------

export function darPet(e, heroi, petId) {
  const h = doGrupo(e, heroi)
  const pet = e.pets.find((p) => p.id === petId)
  if (!h || !pet) return false
  e.pets = e.pets.filter((p) => p !== pet)
  if (h.pet) e.pets.push(h.pet)
  h.pet = pet
  atualizar(e)
  return true
}
export function tirarPet(e, heroi) {
  const h = doGrupo(e, heroi)
  if (!h?.pet || e.pets.length >= canilMax(e)) return false // canil cheio: o pet fica com o herói
  e.pets.push(h.pet)
  delete h.pet
  atualizar(e)
  return true
}
const acharPet = (e, id) => e.pets.find((p) => p.id === id) ?? e.grupo.find((h) => h.pet?.id === id)?.pet
export function treinarPet(e, id) {
  const pet = acharPet(e, id)
  if (!pet || pet.nv >= NIVEL_MAX || e.sucata < custoTreino(pet, e.recorde)) return false
  e.sucata -= custoTreino(pet, e.recorde)
  pet.nv++
  marcar(e, 'treino')
  atualizar(e)
  return true
}
export function soltarPet(e, id) {
  const pet = e.pets.find((p) => p.id === id)
  if (!pet) return 0
  const ganho = valorPet(pet, e.recorde)
  e.pets = e.pets.filter((p) => p !== pet)
  e.sucata += ganho
  e.rev++
  return ganho
}
function guardarPet(e, pet) {
  if (e.pets.length >= canilMax(e)) e.sucata += valorPet(pet, e.recorde) // canil cheio: vira sucata
  else e.pets.push(pet)
  e.rev++
}

// ---------- Baús ----------

// Os zumbis soltam baús, que ficam guardados até o jogador abrir. min: raridade mínima de item, pet e sobrevivente (índice em RARIDADES).
export const BAUS = {
  comum: { nome: 'Baú Comum', chance: 60, itens: 1, item: 1, pet: 0.05, gente: 0.0075, min: 1 },
  incomum: { nome: 'Baú Incomum', chance: 26, itens: 2, item: 2, pet: 0.12, gente: 0.02, min: 1 },
  raro: { nome: 'Baú Raro', chance: 10, itens: 2, item: 3, pet: 0.3, gente: 0.05, min: 2 },
  epico: { nome: 'Baú Épico', chance: 3.4, itens: 3, item: 4, pet: 0.6, gente: 0.11, min: 3 },
  lendario: { nome: 'Baú Lendário', chance: 0.6, itens: 3, item: 5, pet: 1, gente: 0.25, min: 4 },
}
const ORDEM_BAUS = Object.keys(BAUS)
export const BAUS_MAX = 100
export const valorBau = (e, r) => Math.round(15 * pot(RARIDADES.get(r).mult, 4) * escalaSucata(e.recorde))

// minimo: posição em ORDEM_BAUS. Blindado: Incomum ou melhor; Blindado inédito: Raro ou melhor e sempre com pet (depois da Oficina).
function soltarBau(e, rnd, minimo, x, pet = false) {
  const r = sortear(rnd, ORDEM_BAUS.slice(minimo), (k) => BAUS[k].chance)
  if (e.baus.length >= BAUS_MAX) e.sucata += valorBau(e, r) // sem lugar: vira sucata
  else e.baus.push({ id: e.prox++, r, nv: e.fase, ...(pet ? { pet: 1 } : {}) })
  aviso(e, 'achado', x, { raridade: r })
  e.rev++
}

function novoDoBau(e, rnd, min) {
  const r = sortear(rnd, [...RARIDADES.values()].filter((x) => x.rate && x.i >= min), (x) => x.rate)
  const h = novoSobrevivente(e, sortear(rnd, jogo.sobreviventes.filter((s) => s.rarity === r.id), () => 1), rnd)
  e.grupo.push(h)
  escalar(e, h.id)
  return h
}

// Abre um baú: itens vão para a mochila, pets para o canil e sobreviventes para o grupo. Devolve o que saiu, ou null.
export function abrirBau(e, id) {
  const i = e.baus.findIndex((b) => b.id === id)
  if (i < 0) return null
  const [bau] = e.baus.splice(i, 1)
  marcar(e, 'baus')
  const t = BAUS[bau.r]
  const rnd = sorteador(e, 'item')
  const achados = []
  for (let n = 0; n < t.itens; n++) {
    const it = criarItem(e.prox++, bau.nv, rnd, t.item)
    const guardou = guardarItem(e, it)
    achados.push({ tipo: 'item', nome: it.nome, raridade: it.raridade, id: it.id, sucata: !guardou })
  }
  if (oficinaAberta(e) && (bau.pet || rnd() < t.pet)) {
    const pet = criarPet(e.prox++, rnd, t.min)
    const cabe = e.pets.length < canilMax(e)
    guardarPet(e, pet)
    achados.push({ tipo: 'pet', nome: pet.nome, raridade: pet.raridade, id: pet.id, sucata: !cabe })
  }
  if (rnd() < t.gente) {
    if (e.grupo.length < grupoMax(e)) { const h = novoDoBau(e, rnd, t.min); achados.push({ tipo: 'gente', nome: h.nome, raridade: h.raridade, id: h.id }) }
    else { const v = valorBau(e, bau.r); e.sucata += v; achados.push({ tipo: 'gente', nome: 'Grupo cheio', raridade: 'sucata', sucata: true }) }
  }
  e.rev++
  return { r: bau.r, achados }
}

// ---------- VIP e ausência ----------
// Com o jogo fechado, a equipe continua, mas rende menos: 50%, ou 80% com VIP. Só o servidor marca as duas coisas.
export const RENDE_FORA = 0.5
export const RENDE_FORA_VIP = 0.8
export const rende = (e) => (e.ausente ? e.ausente[1] : 1)
export function definirVip(e, sim) {
  e.vip = sim ? 1 : 0
  e.rev++
  return true
}
// Os próximos "passos" contam como ausência, rendendo "fator" do normal.
export function ausentar(e, passos, fator) {
  if (!Number.isInteger(passos) || passos < 1 || !(fator >= 0 && fator <= 1)) return false
  e.ausente = [Math.min(passos, Math.round(LIMITE_FORA / PASSO)), fator]
  return true
}

// ---------- Passe de temporada ----------
// O servidor põe o prêmio do dia na partida (ação "premio"). Só aceita prêmios que existem no passe.
const PREMIOS_VALIDOS = new Set(PREMIOS.flatMap((d) => [JSON.stringify(d.gratis), JSON.stringify(d.vip)]))
// ---------- Mercado: o comerciante que passa no abrigo ----------
// A cada 24 h de abrigo ele chega com ofertas novas: vende e compra recursos por sucata e traz um baú.
// Cada oferta pode ser usada poucas vezes por visita. Os preços crescem com o setor, como o resto da sucata.
export const MERCADO_RENOVA = 24 * 3600
export const PRECO = { comida: 1.2, agua: 1, remedios: 4, combustivel: 2, energia: 2, pecas: 3 } // sucata por unidade, antes do crescimento
export const MERCADO_VENDA = 0.6 // quando ele compra, paga 60% do que cobraria
export const MERCADO_VEZES = 3 // usos de cada oferta de recurso por visita
const BAU_DO_MERCADO = 3 // o baú custa 3 vezes o que ele vale em sucata
export const novoMercado = () => ({ dia: 0, renova: 0, ofertas: [] })
function novasOfertas(e) {
  const m = e.mercado, rnd = S.sorteio(e.sementes.item ^ Math.imul(m.dia + 1, 2654435761))
  const central = A.nivel(e.abrigo, A.CENTRAL), esc = escalaSucata(e.recorde)
  const tira = (lista) => lista.splice(Math.floor(rnd() * lista.length), 1)[0]
  const qtd = () => Math.max(10, Math.round((30 * central * (0.7 + 0.6 * rnd())) / 10) * 10)
  const ofertas = []
  for (const [k, fator] of [['compra', 1], ['venda', MERCADO_VENDA]]) {
    const recursos = Object.keys(PRECO)
    for (let i = 0; i < 3; i++) { const r = tira(recursos), q = qtd(); ofertas.push({ k, r, q, preco: Math.max(1, Math.round(q * PRECO[r] * fator * esc)), resta: MERCADO_VEZES }) }
  }
  const x = rnd(), r = x < 0.05 ? 'raro' : x < 0.3 ? 'incomum' : 'comum'
  ofertas.push({ k: 'bau', r, q: 1, preco: valorBau(e, r) * BAU_DO_MERCADO, resta: 1 })
  m.ofertas = ofertas
}
function mercadoSegundo(e) {
  const m = e.mercado
  if (--m.renova <= 0) { m.renova = MERCADO_RENOVA; m.dia++; novasOfertas(e); e.rev++ }
}
// k 'compra': o jogador compra o recurso; 'venda': o jogador vende; 'bau': compra o baú. Devolve a oferta ou null.
export function negociar(e, i) {
  const a = e.abrigo, o = Number.isInteger(i) ? e.mercado.ofertas[i] : null
  if (!abrigoAberto(e) || !o || o.resta <= 0) return null
  if (o.k === 'compra') {
    if (e.sucata < o.preco || a.rec[o.r] + o.q > A.estoqueMax(a)) return null
    e.sucata -= o.preco; a.rec[o.r] += o.q
  } else if (o.k === 'venda') {
    if (a.rec[o.r] < o.q) return null
    a.rec[o.r] -= o.q; e.sucata += o.preco
  } else {
    if (e.sucata < o.preco || e.baus.length >= BAUS_MAX) return null
    e.sucata -= o.preco; e.baus.push({ id: e.prox++, r: o.r, nv: e.recorde })
  }
  o.resta--
  e.rev++
  atualizar(e)
  return o
}
const ofertaValida = (o) => o && typeof o === 'object' && Object.keys(o).length === 5 && conta(o.preco, 1e15) && o.preco >= 1 &&
  (o.k === 'bau' ? Object.hasOwn(BAUS, o.r) && o.q === 1 && conta(o.resta, 1) : (o.k === 'compra' || o.k === 'venda') && Object.hasOwn(PRECO, o.r) && conta(o.q, 1e12) && o.q >= 1 && conta(o.resta, MERCADO_VEZES))
const mercadoValido = (m) => m && typeof m === 'object' && Object.keys(m).length === 3 && conta(m.dia) && entre(m.renova, -1, MERCADO_RENOVA) &&
  Array.isArray(m.ofertas) && m.ofertas.length <= 7 && m.ofertas.every(ofertaValida)

// ---------- Troca entre jogadores ----------
// Recursos por sucata. O servidor guarda os anúncios: o recurso sai do abrigo ao anunciar e volta se o anúncio for retirado.
// Quem vende recebe a sucata menos a taxa quando passa no Mercado. Todas estas ações só o servidor põe na partida.
export const TROCA_ANUNCIOS = 5 // abertos ao mesmo tempo, por jogador (recursos, itens e pets juntos)
export const TROCA_MIN = 10 // quantidade mínima de um anúncio
export const TROCA_TAXA = 0.1 // fica com o comerciante
export const TROCA_FAIXA = [0.5, 3] // o preço fica entre 50% e 300% do que o comerciante cobraria
export const faixaDaTroca = (e, r, q) => [Math.max(1, Math.floor(q * PRECO[r] * TROCA_FAIXA[0])), Math.ceil(q * PRECO[r] * TROCA_FAIXA[1] * escalaSucata(e.recorde))]
export const liquidoDaTroca = (preco) => preco - Math.ceil(preco * TROCA_TAXA)
export const cabeNoDeposito = (e, r, q) => e.abrigo.rec[r] + q <= A.estoqueMax(e.abrigo)
const troca = (d) => d && typeof d === 'object' && Object.hasOwn(PRECO, d.r) && Number.isInteger(d.q) && d.q >= TROCA_MIN && d.q <= 1e12
export function anunciar(e, d) {
  if (!abrigoAberto(e) || !troca(d) || e.abrigo.rec[d.r] < d.q) return null
  const [min, max] = faixaDaTroca(e, d.r, d.q)
  if (!Number.isInteger(d.preco) || d.preco < min || d.preco > max) return null
  e.abrigo.rec[d.r] -= d.q
  e.rev++
  return { r: d.r, q: d.q, preco: d.preco }
}
export function comprarAnuncio(e, d) {
  if (!abrigoAberto(e) || !troca(d) || !Number.isInteger(d.preco) || d.preco < 1 || e.sucata < d.preco || !cabeNoDeposito(e, d.r, d.q)) return null
  e.sucata -= d.preco
  e.abrigo.rec[d.r] += d.q
  e.rev++
  return { r: d.r, q: d.q, preco: d.preco }
}
export function retirarAnuncio(e, d) {
  if (!troca(d) || !cabeNoDeposito(e, d.r, d.q)) return null
  e.abrigo.rec[d.r] += d.q
  e.rev++
  return { r: d.r, q: d.q }
}
// Itens: só da mochila (equipados não). O preço fica entre o que ele vale desmontado e 100 vezes isso.
// Quem compra precisa de lugar na mochila e de recorde no nível do item.
export const FAIXA_ITEM = [1, 100]
export const faixaDoItem = (it) => FAIXA_ITEM.map((x) => valorSucata(it) * x)
const CHAVES_ITEM = new Set(['id', 'nome', 'raridade', 'q', 'nv', 'afixos', 'rf'])
const itemDeTroca = (e, it) => !!it && typeof it === 'object' && !Array.isArray(it) && Object.keys(it).every((k) => CHAVES_ITEM.has(k)) && Array.isArray(it.afixos) && it.afixos.every((a) => Array.isArray(a) && a.length === 2) && itemValido(e, it)
export const podeReceberItem = (e, it) => e.mochila.length < MOCHILA_MAX && it.nv <= e.recorde
export function anunciarItem(e, d) {
  const it = d && Number.isInteger(d.id) ? e.mochila.find((x) => x.id === d.id) : null
  if (!abrigoAberto(e) || !it) return null
  const [min, max] = faixaDoItem(it)
  if (!Number.isInteger(d.preco) || d.preco < min || d.preco > max) return null
  e.mochila = e.mochila.filter((x) => x !== it)
  e.rev++
  return { item: structuredClone(it), preco: d.preco }
}
function guardarDaTroca(e, it) {
  const novo = { ...structuredClone(it), id: e.prox++ }
  e.mochila.push(novo)
  e.rev++
  return novo
}
export function comprarItem(e, d) {
  if (!abrigoAberto(e) || !d || !itemDeTroca(e, d.item) || !Number.isInteger(d.preco) || d.preco < 1 || e.sucata < d.preco || !podeReceberItem(e, d.item)) return null
  e.sucata -= d.preco
  return { item: guardarDaTroca(e, d.item), preco: d.preco }
}
export function retirarItem(e, it) {
  if (!itemDeTroca(e, it) || !podeReceberItem(e, it)) return null
  return { item: guardarDaTroca(e, it) }
}
// Pets: só os soltos no canil (o de um sobrevivente não). O preço fica entre o que ele vale solto e 100 vezes isso.
// Quem compra precisa ter os pets liberados e lugar no canil. O pet chega com o nível e a Qualidade que tinha.
export const FAIXA_PET = [1, 100]
export const faixaDoPet = (e, pet) => FAIXA_PET.map((x) => valorPet(pet, e.recorde) * x)
const CHAVES_PET = new Set(['id', 'nome', 'raridade', 'q', 'nv', 'sec'])
const petDeTroca = (pet) => !!pet && typeof pet === 'object' && !Array.isArray(pet) && Object.keys(pet).every((k) => CHAVES_PET.has(k)) && Array.isArray(pet.sec) && pet.sec.length === 2 && petValido(pet)
export const podeReceberPet = (e) => oficinaAberta(e) && e.pets.length < canilMax(e)
export function anunciarPet(e, d) {
  const pet = d && Number.isInteger(d.id) ? e.pets.find((p) => p.id === d.id) : null
  if (!abrigoAberto(e) || !pet) return null
  const [min, max] = faixaDoPet(e, pet)
  if (!Number.isInteger(d.preco) || d.preco < min || d.preco > max) return null
  e.pets = e.pets.filter((p) => p !== pet)
  e.rev++
  return { pet: structuredClone(pet), preco: d.preco }
}
function guardarPetDaTroca(e, pet) {
  const novo = { ...structuredClone(pet), id: e.prox++ }
  e.pets.push(novo)
  e.rev++
  return novo
}
export function comprarPet(e, d) {
  if (!abrigoAberto(e) || !d || !petDeTroca(d.pet) || !Number.isInteger(d.preco) || d.preco < 1 || e.sucata < d.preco || !podeReceberPet(e)) return null
  e.sucata -= d.preco
  return { pet: guardarPetDaTroca(e, d.pet), preco: d.preco }
}
export function retirarPet(e, pet) {
  if (!petDeTroca(pet) || !podeReceberPet(e)) return null
  return { pet: guardarPetDaTroca(e, pet) }
}
// ---------- Clãs: doação de recursos entre membros ----------
// O recurso sai de quem doa na hora; quem recebe pega no clã, se couber no Depósito. Só o servidor põe na partida.
export const DOACOES_DIA = 5 // por jogador, por dia
export const DOACAO_MAX = 5000 // por doação
export function doar(e, d) {
  if (!abrigoAberto(e) || !troca(d) || d.q > DOACAO_MAX || e.abrigo.rec[d.r] < d.q) return null
  e.abrigo.rec[d.r] -= d.q
  e.rev++
  return { r: d.r, q: d.q }
}
export function receberDoacao(e, d) {
  if (!abrigoAberto(e) || !troca(d) || !cabeNoDeposito(e, d.r, d.q)) return null
  e.abrigo.rec[d.r] += d.q
  e.rev++
  return { r: d.r, q: d.q }
}

export function receberVendas(e, v) {
  if (!Number.isInteger(v) || v < 1 || v > 1e15) return null
  e.sucata += v
  e.rev++
  return { sucata: v }
}

// ---------- Loja (por enquanto paga com sucata) ----------
// Ofertas da semana: uma compra de cada por dia (o dia do comerciante do Mercado). Fundador e Pacto: uma compra só.
// O preço cresce com o setor, como o resto da sucata. Recursos param no limite do Depósito; baús sem lugar viram sucata.
export const LOJA = {
  kit: { nome: 'Kit do Sobrevivente', vezes: 'dia', preco: 900, baus: ['raro'], rec: { comida: 500, agua: 500 } },
  saqueador: { nome: 'Saqueador', vezes: 'dia', preco: 500, baus: ['incomum', 'incomum'], rec: { combustivel: 300 } },
  forja: { nome: 'Mestre da Forja', vezes: 'dia', preco: 600, baus: ['epico'], rec: { pecas: 200 } },
  muro: { nome: 'Reforço do Muro', vezes: 'dia', preco: 900, baus: [], rec: { remedios: 200, energia: 200 } },
  fundador: { nome: 'Pacote Fundador', vezes: 'uma', preco: 2500, baus: ['lendario', 'epico', 'epico'], rec: {}, pet: 'raro' },
  pacto: { nome: 'Pacto do Sobrevivente', vezes: 'uma', preco: 2000, baus: ['raro'], rec: {}, gente: 'epico' },
}
export const novaLoja = () => ({ dia: 0, hoje: [], unicos: [] })
export const precoDaLoja = (e, k) => Math.round(LOJA[k].preco * escalaSucata(e.recorde))
// Já comprou hoje (ofertas da semana) ou alguma vez (compra única)?
export const comprouNaLoja = (e, k) => (LOJA[k].vezes === 'dia' ? e.loja.dia === e.mercado.dia && e.loja.hoje.includes(k) : e.loja.unicos.includes(k))
export const podeComprarNaLoja = (e, k) => Object.hasOwn(LOJA, k) && abrigoAberto(e) && !comprouNaLoja(e, k) && e.sucata >= precoDaLoja(e, k)
export function comprarNaLoja(e, k) {
  if (typeof k !== 'string' || !podeComprarNaLoja(e, k)) return null
  const p = LOJA[k], l = e.loja, a = e.abrigo
  e.sucata -= precoDaLoja(e, k)
  if (p.vezes === 'dia') { if (l.dia !== e.mercado.dia) { l.dia = e.mercado.dia; l.hoje = [] } l.hoje.push(k) } else l.unicos.push(k)
  const ganhos = { baus: [], rec: {}, sucata: 0 }
  for (const r of p.baus) {
    if (e.baus.length >= BAUS_MAX) { const v = valorBau(e, r); e.sucata += v; ganhos.sucata += v }
    else { e.baus.push({ id: e.prox++, r, nv: e.recorde }); ganhos.baus.push(r) }
  }
  for (const [r, q] of Object.entries(p.rec)) { const entra = Math.max(0, Math.min(q, A.estoqueMax(a) - a.rec[r])); a.rec[r] += entra; ganhos.rec[r] = entra }
  if (p.pet) {
    const pet = criarPet(e.prox++, sorteador(e, 'item'), RARIDADES.get(p.pet).i)
    const cabe = e.pets.length < canilMax(e)
    guardarPet(e, pet)
    ganhos.pet = { nome: pet.nome, raridade: pet.raridade, sucata: !cabe }
  }
  if (p.gente) {
    if (e.grupo.length < grupoMax(e)) { const h = novoDoBau(e, sorteador(e, 'grupo'), RARIDADES.get(p.gente).i); ganhos.gente = { nome: h.nome, raridade: h.raridade } }
    else { const v = valorBau(e, 'raro'); e.sucata += v; ganhos.sucata += v; ganhos.gente = { nome: 'Grupo cheio', raridade: 'sucata' } }
  }
  e.rev++
  return { k, ganhos }
}
const lojaValida = (l) => l && typeof l === 'object' && Object.keys(l).length === 3 && conta(l.dia) &&
  Array.isArray(l.hoje) && l.hoje.length <= 10 && l.hoje.every((k) => LOJA[k]?.vezes === 'dia') && new Set(l.hoje).size === l.hoje.length &&
  Array.isArray(l.unicos) && l.unicos.length <= 10 && l.unicos.every((k) => LOJA[k]?.vezes === 'uma') && new Set(l.unicos).size === l.unicos.length

// ---------- Missões diárias e semanais, e o bônus de presença ----------
// O dia das missões é de 24 h do jogo e anda sempre, com o abrigo aberto ou não. A semana vira a cada 7 dias.
export const DIA_MISSAO = 24 * 3600
export const MISSOES = {
  d: {
    abates: { nome: 'Abata 300 zumbis', meta: 300 },
    vitorias: { nome: 'Vença 15 fases', meta: 15 },
    baus: { nome: 'Abra 3 baús', meta: 3 },
    forja: { nome: 'Combine itens 2 vezes na forja', meta: 2, aberta: (e) => oficinaAberta(e) },
    saque: { nome: 'Mande 2 expedições de saque', meta: 2, aberta: (e) => saqueAberto(e) },
  },
  s: {
    abates: { nome: 'Abata 3.000 zumbis', meta: 3000 },
    vitorias: { nome: 'Vença 100 fases', meta: 100 },
    chefes: { nome: 'Vença 5 chefões de setor', meta: 5 },
    baus: { nome: 'Abra 20 baús', meta: 20 },
    forja: { nome: 'Combine itens 10 vezes na forja', meta: 10, aberta: (e) => oficinaAberta(e) },
    treino: { nome: 'Treine pets 10 vezes', meta: 10, aberta: (e) => oficinaAberta(e) },
  },
}
export const PREMIO_MISSAO = { d: 'incomum', s: 'raro' } // baú de cada missão
export const PREMIO_TUDO = { d: 'raro', s: 'epico' } // baú de quem fecha todas as abertas
export const PRESENCA_CICLO = 7
export const novasMissoes = () => ({ t: 0, dia: 0, d: {}, s: {}, pegas: [], pres: { dia: -1, seq: 0 }, ev: 0 })
// Eventos: os 2 últimos dias de cada semana de missões, um por semana, em rodízio. Durante o evento,
// vencer chefões conta para a meta dele, que dá um Baú Lendário.
export const EVENTOS = {
  sucata: { nome: 'Chuva de Sucata', efeito: '+50% de sucata dos zumbis', sucata: 0.5 },
  baus: { nome: 'Caçada aos Baús', efeito: '+50% de chance de baú', bau: 0.5 },
  xp: { nome: 'Treino Intensivo', efeito: '+50% de XP', xp: 0.5 },
}
export const DIAS_DE_EVENTO = 2
export const META_EVENTO = 3 // chefões vencidos durante o evento
export const PREMIO_EVENTO = 'lendario'
const ORDEM_EVENTOS = Object.keys(EVENTOS)
export const eventoDaSemana = (e, semana = Math.floor(e.missoes.dia / 7)) => ORDEM_EVENTOS[semana % ORDEM_EVENTOS.length]
export function eventoAtivo(e) {
  if (e.global) return { k: e.global[0], ...EVENTOS[e.global[0]], fim: e.global[1] * PASSO, global: true }
  const m = e.missoes
  if (m.dia % 7 < 7 - DIAS_DE_EVENTO) return null
  const k = eventoDaSemana(e)
  return { k, ...EVENTOS[k], fim: fimDaSemanaMissao(e) }
}
// Quando começa o próximo (em segundos) e qual será.
export const proximoEvento = (e) => { const d = e.missoes.dia % 7; return { k: eventoDaSemana(e), em: (7 - DIAS_DE_EVENTO - d - 1) * DIA_MISSAO + fimDoDiaMissao(e) } }
// Evento global: ligado pela administração, com prazo no calendário real e igual para todos.
// Só o servidor põe na partida (ação "global"): o evento e quantos passos ainda dura. Enquanto dura, vale no lugar do da semana.
export const GLOBAL_MAX = Math.round((14 * 24 * 3600) / PASSO)
const globalValido = (g) => g === null || (Array.isArray(g) && g.length === 2 && Object.hasOwn(EVENTOS, g[0]) && conta(g[1], GLOBAL_MAX) && g[1] > 0)
export function definirGlobal(e, k, passos) {
  if (k === null) { e.global = null; return true }
  if (!Object.hasOwn(EVENTOS, k) || !Number.isInteger(passos) || passos < 1) return false
  e.global = [k, Math.min(passos, GLOBAL_MAX)]
  return true
}
export const podePegarEvento = (e) => !e.missoes.pegas.includes('e:evento') && e.missoes.ev >= META_EVENTO
export function pegarEvento(e) {
  if (!podePegarEvento(e)) return null
  e.missoes.pegas.push('e:evento')
  e.rev++
  return darBau(e, PREMIO_EVENTO)
}
function missoesSegundo(e) {
  const m = e.missoes
  if (++m.t < DIA_MISSAO) return
  m.t = 0
  m.dia++
  m.d = {}
  m.pegas = m.pegas.filter((k) => !k.startsWith('d:'))
  if (m.dia % 7 === 0) { m.s = {}; m.pegas = []; m.ev = 0 }
  e.rev++
}
function marcar(e, k) {
  const m = e.missoes
  if (Object.hasOwn(MISSOES.d, k)) m.d[k] = Math.min((m.d[k] ?? 0) + 1, MISSOES.d[k].meta)
  if (Object.hasOwn(MISSOES.s, k)) m.s[k] = Math.min((m.s[k] ?? 0) + 1, MISSOES.s[k].meta)
  if (k === 'chefes' && eventoAtivo(e)) m.ev = Math.min(m.ev + 1, META_EVENTO)
}
export const missoesAbertas = (e, tipo) => Object.entries(MISSOES[tipo]).filter(([, x]) => !x.aberta || x.aberta(e)).map(([k]) => k)
export const progressoMissao = (e, tipo, k) => e.missoes[tipo][k] ?? 0
export const pegouMissao = (e, chave) => e.missoes.pegas.includes(chave)
export const fimDoDiaMissao = (e) => DIA_MISSAO - e.missoes.t
export const fimDaSemanaMissao = (e) => (6 - (e.missoes.dia % 7)) * DIA_MISSAO + fimDoDiaMissao(e)
// chave: 'd:abates', 's:chefes'... ou 'd:tudo' / 's:tudo' para o baú de fechar todas.
export function podePegarMissao(e, chave) {
  if (typeof chave !== 'string' || pegouMissao(e, chave)) return false
  const [tipo, k] = chave.split(':')
  if (!Object.hasOwn(MISSOES, tipo)) return false
  const abertas = missoesAbertas(e, tipo)
  if (k === 'tudo') return abertas.every((x) => pegouMissao(e, `${tipo}:${x}`))
  return abertas.includes(k) && progressoMissao(e, tipo, k) >= MISSOES[tipo][k].meta
}
function darBau(e, r) {
  if (e.baus.length >= BAUS_MAX) { const v = valorBau(e, r); e.sucata += v; return { sucata: v } }
  e.baus.push({ id: e.prox++, r, nv: e.recorde })
  return { bau: r }
}
export function pegarMissao(e, chave) {
  if (!podePegarMissao(e, chave)) return null
  const [tipo, k] = chave.split(':')
  e.missoes.pegas.push(chave)
  e.rev++
  return { chave, ...darBau(e, k === 'tudo' ? PREMIO_TUDO[tipo] : PREMIO_MISSAO[tipo]) }
}
// Presença: um prêmio por dia de missões. Pegar dias seguidos sobe a sequência; o 7º dia dá um Baú Épico e o ciclo recomeça.
// Pular um dia volta a sequência para 1.
export const podePegarPresenca = (e) => e.missoes.pres.dia !== e.missoes.dia
export const proximaPresenca = (e) => { const p = e.missoes.pres; return p.dia === e.missoes.dia - 1 ? (p.seq % PRESENCA_CICLO) + 1 : 1 }
export const premioPresenca = (e, n) => (n === PRESENCA_CICLO ? { bau: 'epico' } : { sucata: valorBau(e, 'comum') * 2 * n })
export function pegarPresenca(e) {
  if (!podePegarPresenca(e)) return null
  const n = proximaPresenca(e), p = premioPresenca(e, n)
  e.missoes.pres = { dia: e.missoes.dia, seq: n }
  e.rev++
  if (p.bau) return { n, ...darBau(e, p.bau) }
  e.sucata += p.sucata
  return { n, sucata: p.sucata }
}
const missoesValida = (m) => m && typeof m === 'object' && Object.keys(m).length === 7 && conta(m.ev, META_EVENTO) && conta(m.t, DIA_MISSAO) && conta(m.dia) &&
  ['d', 's'].every((t) => m[t] && typeof m[t] === 'object' && !Array.isArray(m[t]) && Object.entries(m[t]).every(([k, n]) => Object.hasOwn(MISSOES[t], k) && conta(n, MISSOES[t][k].meta))) &&
  Array.isArray(m.pegas) && m.pegas.length <= 20 && new Set(m.pegas).size === m.pegas.length && m.pegas.every((c) => typeof c === 'string' && (c === 'e:evento' || (/^[ds]:\w+$/.test(c) && (c.endsWith(':tudo') || Object.hasOwn(MISSOES[c[0]], c.slice(2)))))) &&
  m.pres && typeof m.pres === 'object' && Object.keys(m.pres).length === 2 && Number.isInteger(m.pres.dia) && m.pres.dia >= -1 && m.pres.dia <= m.dia && conta(m.pres.seq, PRESENCA_CICLO)

// Presentes da administração: um baú (de pet ou não), sucata (n vezes um Baú Comum, até 100) ou um sobrevivente de Raro a Lendário.
export const PRESENTE_GENTE = ['raro', 'epico', 'lendario']
export function presenteValido(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p)) return false
  const k = Object.keys(p).sort().join()
  if (k === 'bau' || k === 'bau,pet') return Object.hasOwn(BAUS, p.bau) && (p.pet === undefined || p.pet === 1)
  if (k === 'sucata') return Number.isInteger(p.sucata) && p.sucata >= 1 && p.sucata <= 100
  return k === 'gente' && PRESENTE_GENTE.includes(p.gente)
}
export function premiar(e, p) {
  if (!p || typeof p !== 'object' || !(PREMIOS_VALIDOS.has(JSON.stringify(p)) || presenteValido(p))) return null
  e.rev++
  if (p.sucata) { const v = valorBau(e, 'comum') * p.sucata; e.sucata += v; return { sucata: v } }
  if (p.bau) {
    if (e.baus.length >= BAUS_MAX) { const v = valorBau(e, p.bau); e.sucata += v; return { sucata: v } } // sem lugar: vira sucata
    e.baus.push({ id: e.prox++, r: p.bau, nv: e.recorde, ...(p.pet ? { pet: 1 } : {}) })
    return { bau: p.bau }
  }
  if (e.grupo.length >= grupoMax(e)) { const v = valorBau(e, 'raro'); e.sucata += v; return { sucata: v } }
  const h = novoDoBau(e, sorteador(e, 'grupo'), RARIDADES.get(p.gente).i)
  return { gente: h.nome, raridade: h.raridade }
}

// Abre todos, do melhor para o pior.
// r: só os dessa raridade (sem r, todos; partidas antigas mandam assim).
export function abrirBaus(e, r) {
  if (r !== undefined && !Object.hasOwn(BAUS, r)) return null
  const deles = e.baus.filter((b) => r === undefined || b.r === r)
  if (!e.vip || !deles.length) return null // abrir todos de uma vez é do VIP
  const ordem = [...deles].sort((a, b) => ORDEM_BAUS.indexOf(b.r) - ORDEM_BAUS.indexOf(a.r))
  const achados = []
  for (const b of ordem) achados.push(...abrirBau(e, b.id).achados)
  return { r: ordem[0].r, achados, baus: ordem.length }
}


// Recalcula quem está lutando sem reiniciar a fase.
function atualizar(e) {
  e.rev++
  e.luta.pet = bonusDaEquipe(petsDaEquipe(e))
  for (const p of e.luta.herois) {
    const antes = p.a.VID
    p.a = atributos(e, p.h)
    if (!p.caido) p.vida = Math.min(p.a.VID, p.vida + Math.max(0, p.a.VID - antes))
  }
  posicionar(e.luta)
}

// ---------- Luta ----------

export function tiposDaFase(f) {
  const n = ((f - 1) % 10) + 1
  const setor = Math.floor((f - 1) / 10)
  const lista = Array.from({ length: 6 + Math.ceil(n / 2) + Math.min(6, setor * 2) }, (_, i) =>
    f >= ZUMBIS.cuspidor.desde && i % 6 === 5 ? 'cuspidor' : f >= ZUMBIS.encouracado.desde && i % 7 === 3 ? 'encouracado' : f >= ZUMBIS.pustulento.desde && i % 8 === 7 ? 'pustulento'
      : f >= 5 && i % 5 === 4 ? 'inchado' : f >= 3 && i % 3 === 2 ? 'corredor' : 'errante')
  if (n === 10) lista.push('blindado')
  return lista
}

// Muralhas na frente; depois, quem tem arma de menor alcance.
function posicionar(l) {
  l.herois.sort((p, q) => (funcao(q.h) === 'muralha') - (funcao(p.h) === 'muralha') || p.a.alcance - q.a.alcance)
  l.herois.forEach((p, i) => { p.x = FRENTE_X - i * ESPACO })
}

function iniciarFase(e) {
  const espera = tiposDaFase(e.fase)
  const herois = membros(e).map((h, i) => {
    const a = atributos(e, h)
    const hab = HABILIDADES[h.nome]
    return {
      h, a, hab, vida: a.VID, x: 0, golpe: 0.2 + i * 0.13, espera: hab.recarga / 2, caido: false, ultimo: null,
      guarda: 0, escudo: 0, esquiva: 0, certeiro: 0, pressa: 0, regen: 0, regenV: 0, infec: 0,
    }
  })
  const pet = bonusDaEquipe(petsDaEquipe(e))
  if (pet.escudo) for (const p of herois) p.escudo = (p.a.VID * pet.escudo) / 100
  e.luta = {
    // vidas e soro: uma vez por fase, só valem com o pet certo na equipe
    pet, vidas: 1, soro: 1, tiroPet: 1, herois, espera, total: espera.length, nasce: 0.4, zumbis: [], frente: FRENTE_X, pausa: 0, perdeu: false, tempo: 0,
    provocador: null, bAtq: 0, bDef: 0, imune: 0, torreta: 0, tiro: 0, dono: null,
  }
  posicionar(e.luta)
}

const aviso = (e, tipo, x, extra) => e.eventos.length < 80 && e.eventos.push({ tipo, x, ...extra })
const lootEquipe = (l) => l.herois.reduce((t, p) => t + (p.hab.loot ?? 0) + (p.a.afixos.loot ?? 0), 0) / 100

// O que o motor e as habilidades podem fazer na luta atual.
function acoes(e, rnd) {
  const l = e.luta
  const m = {
    golpear(p, z, mult = 1, critico = null) {
      if (z.vida <= 0) return
      const af = p.a.afixos
      const mira = p.ultimo === z ? p.hab.mira ?? 0 : 0
      const crit = critico ?? rnd() * 100 < p.a.CRT + mira
      let d = p.a.ATQ * p.a.dano * mult * (0.9 + rnd() * 0.2) * (crit ? 2 + (l.pet.danoCrit ?? 0) / 100 : 1) * (l.bAtq > 0 ? 1.15 : 1)
      if (p.hab.furia && p.vida < p.a.VID * 0.3) d *= p.hab.furia
      if (p.hab.caca === z.tipo) d *= 1.5
      if (ZUMBIS[z.tipo].chefe) d *= 1 + ((af.chefe ?? 0) + (l.pet.chefe ?? 0)) / 100
      if (ZUMBIS[z.tipo].longe && !p.a.perto) d *= ZUMBIS[z.tipo].longe
      d *= 100 / (100 + z.def * (1 - Math.min(90, af.perfura ?? 0) / 100))
      z.vida -= d
      z.autor = p
      p.ultimo = z
      if (af.sangra) { z.sangra = 4; z.sangraV = Math.max(z.sangraV, (d * af.sangra) / 400) }
      if (af.lento) { z.lento = 2; z.lentoV = Math.min(60, af.lento) }
      if (af.roubo) m.curar(p, (d * af.roubo) / 100, true)
      if (af.fogo) for (const q of l.zumbis) if (q !== z && Math.abs(q.x - z.x) < 50) { q.vida -= (d * af.fogo) / 100; q.autor = p }
      aviso(e, 'dano', z.x, { valor: d, critico: crit })
    },
    atacar(p) {
      const ref = p.a.perto ? l.frente : p.x // quem luta de perto avança até a linha de frente
      const alvos = l.zumbis.filter((z) => z.vida > 0 && z.x - ref <= p.a.alcance).slice(0, p.a.alvos)
      if (!alvos.length) return false
      for (const z of alvos) m.golpear(p, z, 1, p.certeiro > 0 ? true : null)
      if (p.certeiro > 0) p.certeiro--
      aviso(e, 'golpe', alvos[0].x, { id: p.h.id })
      return true
    },
    curar(p, v, quieto) {
      if (p.caido) return
      const antes = p.vida
      p.vida = Math.min(p.a.VID, p.vida + v * (1 + (l.pet.cura ?? 0) / 100))
      if (!quieto && p.vida - antes > 0.02) aviso(e, 'cura', p.x, { valor: p.vida - antes })
    },
    ferir(p, dano, z) {
      if (p.caido || l.imune > 0) return
      if (p.esquiva > 0) {
        p.esquiva--
        if (z) m.golpear(p, z, 1, true)
        return
      }
      if (l.pet.esquiva && rnd() * 100 < l.pet.esquiva) return
      let d = ((dano * 100) / (100 + p.a.DEF * (l.bDef > 0 ? 1.15 : 1))) * (p.guarda > 0 ? 0.5 : 1)
      if (l.pet.inicio && l.tempo < 10) d *= 1 - l.pet.inicio / 100
      const barra = Math.min(p.escudo, d)
      p.escudo -= barra
      d -= barra
      p.vida -= d
      if (d > 0) aviso(e, 'ferido', p.x, { valor: d })
    },
    atordoar(t, zumbis) {
      for (const z of zumbis) z.atordoado = Math.max(z.atordoado, ZUMBIS[z.tipo].chefe ? t / 2 : t)
    },
  }
  return m
}

function ganharXp(e, xp) {
  let mudou = false
  for (const { h, x } of e.luta.herois) {
    const max = nivelMaximo(h)
    if (h.nivel >= max) continue
    const antes = h.nivel
    h.xp += xp
    while (h.nivel < max && h.xp >= xpProximo(h.nivel)) h.xp -= xpProximo(h.nivel++)
    if (h.nivel >= max) h.xp = 0
    if (h.nivel > antes) {
      mudou = true
      aviso(e, 'nivel', x, { nivel: h.nivel })
    }
  }
  const parte = A.xpReservas(e.abrigo) * (1 + trabalhoDe(e, 'Campo de Treino'))
  if (parte && abrigoAberto(e)) for (const h of e.grupo) if (!e.equipe.includes(h.id) && h.nivel < nivelMaximo(h)) { // Campo de Treino
    h.xp += xp * parte
    while (h.nivel < nivelMaximo(h) && h.xp >= xpProximo(h.nivel)) { h.xp -= xpProximo(h.nivel++); mudou = true }
    if (h.nivel >= nivelMaximo(h)) h.xp = 0
  }
  if (mudou) atualizar(e)
}

function abater(e, m, z) {
  const rnd = sorteador(e, 'item')
  const l = e.luta
  const base = ZUMBIS[z.tipo]
  if (z.tipo === 'inchado' && z.x < l.frente + 100) {
    const p = l.herois.find((q) => !q.caido)
    if (p) m.ferir(p, z.atq * 1.5)
  }
  const bonus = 1 + lootEquipe(l)
  e.abates++
  marcar(e, 'abates')
  const dobra = l.pet.dobro && rnd() * 100 < l.pet.dobro ? 2 : 1
  e.sucata += base.sucata * escalaSucata(e.fase) * bonus * (1 + ((l.pet.sucata ?? 0) + 3 * (e.abrigo.pesq.reciclagem ?? 0)) / 100) * dobra * rende(e) * (1 + (eventoAtivo(e)?.sucata ?? 0))
  if (z.autor?.hab.fome) m.curar(z.autor, z.autor.a.VID * z.autor.hab.fome)
  aviso(e, 'abate', z.x, { zumbi: z.tipo })
  const inedito = e.fase === e.recorde
  if (base.chefe) { if (inedito || rnd() < CHEFE_REPETIDO) soltarBau(e, rnd, inedito ? 2 : 1, z.x, inedito && e.fase > OFICINA - 1) } // todo Blindado inédito traz um pet
  else if (rnd() < CHANCE_BAU * Math.min(bonus, 1 + LOOT_BAU_MAX) * (1 + (l.pet.item ?? 0) / 100) * rende(e) * (1 + (eventoAtivo(e)?.bau ?? 0))) soltarBau(e, rnd, 0, z.x)
  ganharXp(e, base.xp * pot(CRESCE.xp, e.fase - 1) * (1 + (l.pet.xp ?? 0) / 100) * rende(e) * (1 + (eventoAtivo(e)?.xp ?? 0)))
}

function nascer(e) {
  const l = e.luta
  const tipo = l.espera.shift()
  const z = ZUMBIS[tipo]
  const vida = (z.vida / ESCALA) * forcaZumbi('vida', e.fase)
  l.zumbis.push({
    tipo, vida, max: vida, atq: (z.atq / ESCALA) * forcaZumbi('atq', e.fase), def: z.def, vel: z.vel, x: NASCE_X, golpe: 0.5, autor: null,
    atordoado: 0, lento: 0, lentoV: 0, sangra: 0, sangraV: 0,
  })
  l.nasce = 0.8
}

function agirHeroi(e, m, p, dt) {
  const l = e.luta
  if (p.hab.recarga && (p.espera -= dt) <= 0) {
    const usou = l.zumbis.length > 0 && p.hab.usar(m, l, p) !== false
    p.espera = usou ? p.hab.recarga : 0.5
    if (usou) aviso(e, 'habilidade', p.x, { id: p.h.id, nome: ficha(p.h).skill.split(':')[0] })
  }
  if (p.guarda > 0) p.guarda -= dt
  if (p.pressa > 0) p.pressa -= dt
  if (p.regen > 0) { p.regen -= dt; m.curar(p, p.regenV * dt, true) }
  if ((p.golpe -= dt) <= 0 && m.atacar(p)) p.golpe = 100 / (p.a.VEL * (p.pressa > 0 ? 1.4 : 1))
  if (p.infec > 0) { p.infec -= dt; p.vida -= p.a.VID * 0.015 * (1 - p.a.RES / 100) * dt }
}

function agirZumbis(e, m, dt, rnd) {
  const l = e.luta
  const deFrente = l.herois.find((p) => !p.caido)
  const atirador = l.herois.find((p) => !p.caido && funcao(p.h) === 'atirador')
  let fila = 0
  // o Cuspidor só fica longe enquanto há outros para segurar a frente; sozinho, ele avança e luta de perto
  const cobertos = l.espera.length > 0 || l.zumbis.some((q) => q.vida > 0 && !ZUMBIS[q.tipo].cospe)
  for (const z of l.zumbis) {
    if (z.sangra > 0) { z.sangra -= dt; z.vida -= z.sangraV * dt; if (z.sangra <= 0) z.sangraV = 0 }
    if (z.vida <= 0) continue
    const base = ZUMBIS[z.tipo]
    if (base.cura) for (const q of l.zumbis) if (q !== z && q.vida > 0 && Math.abs(q.x - z.x) < 140) q.vida = Math.min(q.max, q.vida + q.max * base.cura * dt)
    // Corredores passam pela linha de frente e vão nos Atiradores; os outros fazem fila no primeiro.
    const presa = z.tipo === 'corredor' ? atirador : null
    const longe = base.cospe && cobertos
    const lugar = presa || longe ? 0 : fila++
    if (z.atordoado > 0) { z.atordoado -= dt; continue }
    let ritmo = 1
    if (z.lento > 0) { z.lento -= dt; ritmo = 1 - z.lentoV / 100 }
    if (longe) { // fica longe e cospe em quem está mais atrás
      const parada = deFrente.x + base.cospe
      z.x = z.x > parada ? Math.max(parada, z.x - z.vel * ritmo * (1 - (l.pet.lento ?? 0) / 100) * dt) : parada
      if (z.x <= parada + 1 && (z.golpe -= dt * ritmo) <= 0) {
        const alvo = l.provocador ?? l.herois.filter((p) => !p.caido).reduce((a, b) => (b.x < a.x ? b : a))
        z.golpe = 2
        m.ferir(alvo, z.atq, z)
        aviso(e, 'cuspe', z.x, { alvo: alvo.x })
      }
      continue
    }
    const parada = (presa ?? deFrente).x + 55 + lugar * FILA
    const anda = z.vel * ritmo * (1 - (l.pet.lento ?? 0) / 100) * dt
    z.x = z.x > parada ? Math.max(parada, z.x - anda) : Math.min(parada, z.x + anda) // volta se alguém da frente reviveu
    if (lugar < 3 && z.x <= parada + 1 && (z.golpe -= dt * ritmo) <= 0) { // só os 3 da frente alcançam
      const alvo = l.provocador ?? presa ?? deFrente
      z.golpe = 1.2
      m.ferir(alvo, z.atq, z)
      if (rnd() < 0.12) alvo.infec = 5
    }
  }
}

export function passo(e) {
  const dt = PASSO
  const l = e.luta
  if (e.ausente && --e.ausente[0] <= 0) e.ausente = null
  if (e.global && --e.global[1] <= 0) e.global = null
  if ((e.abrigo.relogio += dt) >= 1) { e.abrigo.relogio -= 1; recuperar(e); missoesSegundo(e); if (abrigoAberto(e)) abrigoSegundo(e) }
  // no abrigo ninguém luta; uma luta que começou agora (a equipe saiu do abrigo) só anda no próximo passo
  if (e.local !== 'luta' || e.luta !== l) return
  if (l.pausa > 0) {
    if ((l.pausa -= dt) <= 0) iniciarFase(e)
    return
  }
  const rnd = sorteador(e, 'luta')
  const m = acoes(e, rnd)
  if (l.espera.length && (l.nasce -= dt) <= 0) nascer(e)
  for (const k of ['bAtq', 'bDef', 'imune']) if (l[k] > 0) l[k] -= dt
  if (l.provocador && (l.provocador.caido || l.provocador.guarda <= 0)) l.provocador = null
  l.frente = l.herois.find((p) => !p.caido).x
  l.zumbis.sort((p, q) => p.x - q.x)

  for (const p of l.herois) if (!p.caido) agirHeroi(e, m, p, dt)
  if (l.torreta > 0) {
    l.torreta -= dt
    const z = l.zumbis.find((q) => q.vida > 0)
    if ((l.tiro -= dt) <= 0 && z) {
      l.tiro = 0.5
      m.golpear(l.dono, z, 0.4, false)
      aviso(e, 'torreta', z.x)
    }
  }
  if (l.pet.tiro && (l.tiroPet -= dt) <= 0) {
    l.tiroPet = 1
    const dono = l.herois.find((p) => !p.caido && p.h.pet?.nome === 'Sentinela-7')
    const z = l.zumbis.find((q) => q.vida > 0)
    if (dono && z) { m.golpear(dono, z, l.pet.tiro / 100, false); aviso(e, 'torreta', z.x) }
  }
  agirZumbis(e, m, dt, rnd)

  const mortos = l.zumbis.filter((z) => z.vida <= 0)
  if (mortos.length) l.zumbis = l.zumbis.filter((z) => z.vida > 0)
  for (const z of mortos) abater(e, m, z)
  for (const p of l.herois) if (!p.caido && p.vida <= 0) {
    if (l.vidas > 0 && l.pet.reviver) { l.vidas--; p.vida = (p.a.VID * l.pet.reviver) / 100; aviso(e, 'habilidade', p.x, { id: p.h.id, nome: 'Sete Vidas' }); continue }
    p.vida = 0
    p.caido = true
  }
  if (l.soro && l.pet.soro && l.herois.some((p) => !p.caido && p.vida < p.a.VID * 0.3)) {
    l.soro = 0
    for (const p of l.herois) if (!p.caido) p.vida = p.a.VID
    aviso(e, 'habilidade', FRENTE_X, { id: 0, nome: 'Soro da Cobaia 47' })
  }

  l.tempo += dt
  // sem limite de tempo: a luta só acaba quando a horda morre ou a equipe cai
  if (caiuDemais(e)) perdeu(e)
  else if (!l.zumbis.length && !l.espera.length) venceu(e)
}

// ---------- Feridos e recuo ----------
// local: 'luta'; 'abrigo' (você mandou voltar, fica até mandar sair); 'curando' (recuou sozinho e sai quando todos se curam).

// Quem caiu na luta fica ferido: sai da equipe, se recupera no abrigo e depois volta para ela.
function ferirCaidos(e) {
  const caidos = e.luta.herois.filter((p) => p.caido && doGrupo(e, p.h.id))
  for (const p of caidos) {
    p.h.ferido = FERIDO
    e.equipe = e.equipe.filter((id) => id !== p.h.id)
    if (!e.voltam.includes(p.h.id)) e.voltam.push(p.h.id)
    e.feridos++
  }
  if (caidos.length) limparTrabalho(e)
  return caidos.length
}
function caiuDemais(e) {
  const l = e.luta
  const n = l.herois.filter((p) => p.caido).length
  return n > 0 && (n === l.herois.length || e.recuar === 'primeiro' || (e.recuar === 'metade' && n >= l.herois.length / 2))
}
// Com a Enfermaria a recuperação é mais rápida.
export const ritmoCura = (e) => 1 + 0.3 * A.nivel(e.abrigo, 'Enfermaria')
function recuperar(e) {
  const r = ritmoCura(e)
  for (const h of e.grupo) if (h.ferido && (h.ferido = Math.max(0, h.ferido - r)) === 0) curou(e, h)
  if (e.local === 'curando' && !e.voltam.length && membros(e).length) sair(e)
}
function curou(e, h) {
  delete h.ferido
  if (e.voltam.includes(h.id)) {
    e.voltam = e.voltam.filter((id) => id !== h.id)
    if (e.equipe.length < EQUIPE_MAX) e.equipe.push(h.id)
  }
  e.rev++
}
function sair(e) {
  e.local = 'luta'
  iniciarFase(e)
  e.rev++
}
export function voltarAoAbrigo(e) {
  if (e.local === 'abrigo') return false
  if (e.local === 'luta') ferirCaidos(e)
  e.local = 'abrigo'
  iniciarFase(e)
  e.rev++
  return true
}
export function sairParaLutar(e) {
  if (e.local === 'luta' || !membros(e).length) return false
  sair(e)
  return true
}
export function definirRecuo(e, quando) {
  if (!Object.hasOwn(RECUAR, quando) || e.recuar === quando) return false
  e.recuar = quando
  e.rev++
  return true
}
// Remédios curam na hora, se houver Enfermaria.
export function tratar(e, id) {
  const h = doGrupo(e, id)
  if (!h?.ferido || !A.nivel(e.abrigo, 'Enfermaria') || e.abrigo.rec.remedios < A.CURATIVO) return false
  e.abrigo.rec.remedios -= A.CURATIVO
  curou(e, h)
  if (e.local === 'curando' && !e.voltam.length && membros(e).length) sair(e)
  return true
}

function perdeu(e) {
  const l = e.luta
  if (ferirCaidos(e)) e.local = 'curando' // recua para cuidar dos feridos
  l.perdeu = true
  l.pausa = 3
  e.quedas++
  e.fase = Math.max(1, e.fase - 1) // recua, ganha força e tenta de novo
  if (e.parada) e.parada = e.fase
  else e.treino = TREINO
  e.rev++
}

function venceu(e) {
  e.luta.pausa = 1
  ferirCaidos(e)
  const inedita = e.fase === e.recorde
  // resgates só no chefão do setor: garantido na primeira vitória, 25% (30% com o Zumbido) nas repetições
  const chefe = e.fase % 10 === 0
  marcar(e, 'vitorias')
  if (chefe) marcar(e, 'chefes')
  if (chefe && (inedita || sorteador(e, 'luta')() < RESGATE_CHEFE + (e.luta.pet.busca ?? 0) / 100)) {
    e.resgates++
    aviso(e, 'resgate', FRENTE_X)
  }
  if (inedita) e.recorde++
  if (e.treino > 0) e.treino--
  if (!e.parada && !e.treino) e.fase++
  e.rev++
}

// Avança o tempo e devolve o que foi ganho.
export function avancar(e, segundos, andar = (n) => { while (n-- > 0) passo(e) }) {
  const antes = { recorde: e.recorde, abates: e.abates, sucata: e.sucata, resgates: e.resgates, baus: e.baus.length, hordas: e.hordas, feridos: e.feridos }
  const t = limita(segundos, 0, LIMITE_FORA)
  andar(Math.round(t / PASSO))
  const g = Object.fromEntries(Object.keys(antes).map((k) => [k, (k === 'baus' ? e.baus.length : e[k]) - antes[k]]))
  return { segundos: t, ...g }
}

// ---------- Save ----------

export const serializar = (e) => JSON.stringify({ ...e, luta: undefined })
export const salvar = (e, agora = Date.now()) => JSON.stringify({ ...e, luta: undefined, t: agora })

// Saves antigos. Fase 1: um sobrevivente só, que abre o grupo e ganha os resgates das fases já vencidas. Fase 2: sem sementes. v3: sem escolha de fase.
const converterV3 = (e) => ({ ...e, ...RITMO, v: 4 })
// v4: sem pets. Quem já venceu Blindados recebe um pet por Blindado, até 10, sorteados com a semente do save.
function converterV4(e) {
  const novo = { ...e, v: 5, pets: [], sementes: { ...e.sementes } }
  const rnd = sorteador(novo, 'item')
  for (let i = 0; i < Math.min(10, Math.floor((novo.recorde - 1) / 10)); i++) novo.pets.push(criarPet(novo.prox++, rnd))
  return novo
}
function converterV1({ heroi, qualidade, notas, nivel, xp, ...resto }) {
  return {
    ...resto, v: 2, prox: 2, equipe: [1], mochila: [], resgates: Math.floor((resto.recorde - 1) / 2), resgatados: 0, descartar: '',
    grupo: [{ id: 1, nome: heroi, raridade: 'comum', qualidade, notas, nivel, xp, equip: {} }],
  }
}

const entre = (v, a, b) => Number.isFinite(v) && v >= a && v <= b
const conta = (v, max = 1e9) => Number.isInteger(v) && entre(v, 0, max)
const itemValido = (e, it) => CATALOGO.get(it.nome)?.raridade === it.raridade && conta(it.id) && conta(it.q, 100) && conta(it.nv, e.recorde) && it.nv >= 1 && (it.rf === undefined || (conta(it.rf, REFINO_MAX) && it.rf >= 1)) &&
  it.afixos.length <= QUANTOS[it.raridade] && it.afixos.every(([k, v]) => Object.hasOwn(AFIXOS, k) && entre(v, 1, AFIXOS[k].v * 1.7))
const heroiValido = (e, h) => FICHAS.has(h.nome) && RARIDADES.get(h.raridade)?.lvl > 0 && RARIDADES.get(h.raridade).i >= RARIDADES.get(ficha(h).rarity).i &&
  conta(h.id) && conta(h.qualidade, 100) && h.notas.length === 6 && h.notas.every((n) => conta(n, 100)) && conta(h.nivel, nivelMaximo(h)) && h.nivel >= 1 && entre(h.xp, 0, 1e15) &&
  (h.ferido === undefined || entre(h.ferido, 1e-9, FERIDO)) && (h.fora === undefined || h.fora === 1) && (h.pet === undefined || petValido(h.pet)) && Object.entries(h.equip).every(([s, it]) => Object.hasOwn(SLOTS, s) && CATALOGO.get(it.nome)?.categoria === categoriaDoSlot(s) && itemValido(e, it) && podeUsar(funcao(h), it))
function saveValido(e) {
  const itens = [...e.mochila, ...e.grupo.flatMap((h) => Object.values(h.equip))]
  const pets = [...e.pets, ...e.grupo.filter((h) => h.pet).map((h) => h.pet)]
  const ids = [...itens, ...e.grupo, ...pets, ...e.baus].map((x) => x.id)
  return e.v === 19 && globalValido(e.global) && mercadoValido(e.mercado) && lojaValida(e.loja) && missoesValida(e.missoes) && e.garantia && typeof e.garantia === 'object' && !Array.isArray(e.garantia) && Object.entries(e.garantia).every(([r, n]) => Object.hasOwn(COMBINA, r) && conta(n, GARANTIA)) && (e.vip === 0 || e.vip === 1) && (e.ausente === null || (Array.isArray(e.ausente) && e.ausente.length === 2 && conta(e.ausente[0], LIMITE_FORA / PASSO + 10) && entre(e.ausente[1], 0, 1))) && Array.isArray(e.baus) && e.baus.length <= BAUS_MAX && e.baus.every((b) => Object.hasOwn(BAUS, b.r) && conta(b.id) && conta(b.nv, e.recorde) && b.nv >= 1 && (b.pet === undefined || b.pet === 1) && Object.keys(b).length <= 4) && (['luta', 'abrigo', 'curando'].includes(e.local)) && Array.isArray(e.voltam) && e.voltam.length <= e.grupo.length && new Set(e.voltam).size === e.voltam.length && e.voltam.every((id) => doGrupo(e, id)?.ferido) && Object.hasOwn(RECUAR, e.recuar) && Array.isArray(e.pets) && e.pets.length <= canilMax(e) && e.pets.every(petValido) && abrigoValido(e) && saqueValido(e) && conta(e.parada, e.recorde) && conta(e.treino, TREINO) && conta(e.busca, 19) /* campo antigo, sem uso desde os resgates no chefão */ && [e.prox, e.resgates, e.resgatados, e.abates, e.quedas].every((n) => conta(n)) && entre(e.sucata, 0, 1e15) &&
    conta(e.recorde, 500) && conta(e.fase, e.recorde) && e.fase >= 1 && Object.keys(MELHORIAS).every((k) => conta(e.melhorias[k], 400)) &&
    ['luta', 'item', 'grupo'].every((k) => Number.isInteger(e.sementes[k])) && (e.descartar === '' || RARIDADES.has(e.descartar)) &&
    e.grupo.length <= grupoMax(e) && e.mochila.length <= 400 && e.grupo.every((h) => heroiValido(e, h)) && e.mochila.every((it) => itemValido(e, it)) &&
    new Set(ids).size === ids.length && ids.every((id) => id < e.prox) &&
    (e.equipe.length >= 1 || e.local !== 'luta') && e.equipe.every((id) => saudavel(doGrupo(e, id) ?? {})) && e.equipe.length <= EQUIPE_MAX && new Set(e.equipe).size === e.equipe.length && e.equipe.every((id) => doGrupo(e, id))
}

// Recebe o save já lido do JSON, converte se for antigo e devolve o estado pronto para jogar, ou null se for inválido.
export function restaurar(e) {
  try {
    if (e.v === 1) e = converterV1(e)
    if (e.v === 2) e = { ...e, v: 3, sementes: novasSementes() }
    if (e.v === 3) e = converterV3(e)
    if (e.v === 4) e = converterV4(e)
    if (e.v === 5) e = { ...e, v: 6, abrigo: A.novoAbrigo() }
    if (e.v === 6) e = { ...e, v: 7, abrigo: { horda: A.HORDA, ultima: null, ...e.abrigo } }
    if (e.v === 7) e = { local: 'luta', recuar: 'metade', voltam: [], ...e, v: 8 }
    if (e.v === 8) e = { saque: S.novoSaque(), ...e, v: 9 }
    if (e.v === 9) e = { baus: [], ...e, v: 10 }
    if (e.v === 10) e = { vip: 0, ausente: null, ...e, v: 11 }
    if (e.v === 11) e = { garantia: {}, ...e, v: 12 }
    if (e.v === 12) e = { ...e, v: 13, abrigo: { ...e.abrigo, rec: { pecas: 0, ...e.abrigo.rec } } }
    // v14: a economia da sucata recomeçou (números menores) e o saque virou expedição. A sucata zera e o mapa se refaz.
    if (e.v === 13) e = { ...e, v: 14, sucata: 0, saque: { ...e.saque, alvos: [], renova: 0, registro: [], exp: null, ultima: null } }
    // v15: o mapa de saque virou o estado. Os acampamentos se refazem nas vilas da arte nova; uma expedição em andamento continua.
    if (e.v === 14) e = { ...e, v: 15, saque: { ...e.saque, alvos: [], renova: 0 } }
    // v16: o comerciante do Mercado. Ele chega no primeiro segundo de abrigo.
    if (e.v === 15) e = { ...e, v: 16, mercado: novoMercado() }
    if (e.v === 16) e = { ...e, v: 17, loja: novaLoja() }
    if (e.v === 17) e = { ...e, v: 18, missoes: novasMissoes() }
    if (e.v === 18) e = { ...e, v: 19, global: null }
    const { t, ...limpo } = e
    consertarCanil(limpo)
    return saveValido(limpo) ? preparar(limpo) : null
  } catch {
    return null
  }
}

// Saves de antes da correção podiam ter mais pets que o canil (tirar o pet de um herói, dispensar ou evoluir com o canil cheio).
// Os que sobram, do fim da lista, viram sucata como qualquer pet que não cabe.
function consertarCanil(e) {
  if (!Array.isArray(e.pets) || !e.abrigo) return
  const max = canilMax(e)
  if (e.pets.length <= max) return
  for (const pet of e.pets.splice(max)) e.sucata += valorPet(pet, e.recorde)
}

// Save do navegador: { estado, fora } ou null se não existir ou estiver estragado.
export function carregar(texto, agora = Date.now()) {
  try {
    const bruto = JSON.parse(texto)
    const estado = Number.isFinite(bruto.t) ? restaurar(bruto) : null
    return estado && { estado, fora: Math.max(0, (agora - bruto.t) / 1000) }
  } catch {
    return null
  }
}
