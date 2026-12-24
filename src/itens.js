// Itens: tipos de arma, sorteio, afixos e quem pode usar o quê.
import jogo from '../dados/jogo.json' with { type: 'json' }

export const RARIDADES = new Map(jogo.raridades.map((r, i) => [r.id, { ...r, i, mult: r.mult ?? 0.8, qmin: r.qmin ?? 0 }]))
export const CHAVES = [...RARIDADES.keys()] // índice -> id da raridade
export const SLOTS = { arma: 'Arma', cabeca: 'Cabeça', peito: 'Peito', botas: 'Botas', acessorio1: 'Acessório 1', acessorio2: 'Acessório 2' }
export const CATEGORIAS = ['arma', 'cabeca', 'peito', 'botas', 'acessorio']
export const categoriaDoSlot = (slot) => (slot.startsWith('acessorio') ? 'acessorio' : slot)
export const CATALOGO = new Map(jogo.itens.filter((i) => CATEGORIAS.includes(i.categoria)).map((i) => [i.nome, i]))
const FUNCOES_DA_ARMA = new Map(jogo.tipos_de_arma.map((t) => [t.tipo, t.funcoes]))

// alcance, alvos por golpe, dano e velocidade; forma é só o desenho
const tipo = (alcance, alvos, dano, vel, forma, extra) => ({ alcance, alvos, dano, vel, forma, ...extra })
export const TIPOS = {
  Escudos: tipo(95, 1, 0.75, 0.95, 'escudo', { def: 0.25 }),
  'Impacto leve': tipo(95, 1, 1.05, 1.15, 'taco'),
  'Impacto pesado': tipo(100, 2, 1.3, 0.7, 'marreta'),
  'Lâminas curtas': tipo(90, 1, 0.9, 1.35, 'faca'),
  'Lâminas longas': tipo(105, 2, 1, 0.95, 'espada'),
  Machados: tipo(100, 2, 1.15, 0.8, 'marreta'),
  Hastes: tipo(130, 2, 0.95, 0.9, 'haste'),
  Motorizadas: tipo(95, 3, 0.75, 1.1, 'serra'),
  Improvisadas: tipo(95, 1, 1, 1.05, 'taco'),
  Pistolas: tipo(320, 1, 0.9, 1.1, 'pistola'),
  Revólveres: tipo(330, 1, 1.35, 0.72, 'pistola'),
  Submetralhadoras: tipo(290, 1, 0.55, 1.9, 'pistola'),
  Espingardas: tipo(220, 3, 0.9, 0.6, 'fuzil'),
  Fuzis: tipo(400, 1, 0.8, 1.35, 'fuzil'),
  'Rifles de precisão': tipo(520, 1, 2.1, 0.5, 'fuzil'),
  Metralhadoras: tipo(380, 2, 0.55, 1.3, 'fuzil'),
  Arcos: tipo(420, 1, 1.15, 0.85, 'arco'),
  Bestas: tipo(420, 1, 1.45, 0.67, 'arco'),
  'Lança-chamas': tipo(190, 3, 0.5, 1.4, 'chama'),
  Lançadores: tipo(380, 3, 1.15, 0.42, 'fuzil'),
  Ferramentas: tipo(280, 1, 0.9, 1.15, 'pistola'),
  Elétricas: tipo(220, 2, 0.75, 1, 'pistola'),
  Médicas: tipo(300, 1, 0.75, 1, 'pistola', { cura: 0.25 }),
}

// v = valor típico; peso = quanto conta no Poder; em: 'a' arma, 'o' outros itens
export const AFIXOS = {
  chefe: { texto: (v) => `+${v}% de dano em chefes`, v: 20, peso: 0.3, em: 'ao' },
  critico: { texto: (v) => `+${v}% de crítico`, v: 5, peso: 0, em: 'ao' },
  sangra: { texto: (v) => `Sangramento: +${v}% do golpe em 4 s`, v: 22, peso: 1, em: 'a' },
  fogo: { texto: (v) => `Incendiário: ${v}% do dano em quem está perto`, v: 16, peso: 1.2, em: 'a' },
  perfura: { texto: (v) => `Perfurante: ignora ${v}% da defesa`, v: 30, peso: 0.2, em: 'a' },
  roubo: { texto: (v) => `Roubo de vida: ${v}% do dano`, v: 4, peso: 2, em: 'a' },
  lento: { texto: (v) => `Lentidão: alvo ${v}% mais lento`, v: 22, peso: 0.4, em: 'a' },
  loot: { texto: (v) => `+${v}% de sucata e de chance de baú`, v: 8, peso: 0.3, em: 'ao' },
  ATQ: { texto: (v) => `+${v}% de ataque`, v: 7, peso: 0, em: 'o' },
  VID: { texto: (v) => `+${v}% de vida`, v: 9, peso: 0, em: 'o' },
  DEF: { texto: (v) => `+${v}% de defesa`, v: 10, peso: 0, em: 'o' },
  RES: { texto: (v) => `+${v} de resistência`, v: 8, peso: 0, em: 'o' },
}
export const QUANTOS = { sucata: 0, comum: 0, incomum: 1, raro: 2, epico: 3, lendario: 4, reliquia: 4 }
const CHANCES = { sucata: 34, comum: 36, incomum: 18, raro: 8, epico: 3, lendario: 0.9, reliquia: 0.1 }

// Potência só com multiplicações: "**" pode dar resultados diferentes entre navegadores, e o servidor precisa repetir a conta.
export function pot(base, n) {
  let r = 1
  for (; n > 0; n--) r *= base
  return r
}
export const limita = (v, a, b) => Math.max(a, Math.min(b, v))
export const inteiro = (rnd, a, b) => a + Math.floor(rnd() * (b - a + 1))
export function sortear(rnd, lista, peso) {
  let s = rnd() * lista.reduce((t, x) => t + peso(x), 0)
  return lista.find((x) => (s -= peso(x)) < 0) ?? lista[0]
}
export function sortearQualidade(rnd, raridade) {
  const f = sortear(rnd, jogo.faixas_qualidade, (x) => x.chance)
  const min = RARIDADES.get(raridade).qmin
  return Math.round(min + (inteiro(rnd, f.min, f.max) * (100 - min)) / 100)
}
export const faixa = (q) => jogo.faixas_qualidade.find((f) => q >= f.min && q <= f.max)

const nota = (q) => 0.7 + (0.6 * q) / 100
export const GANHO_NV_ITEM = 0.016 // por nível do item
// Refino: cada +1 dá 5% nos atributos base do item (não nos afixos). Até o +4 com sucata; depois, com material da Fábrica.
export const REFINO_GANHO = 0.05
export const REFINO_MAX = 10
export const REFINO_SUCATA = 4
export const pecasDoRefino = (rf) => (rf < REFINO_SUCATA ? 0 : 20 * pot(2, rf - REFINO_SUCATA)) // rf: refino atual; do +5 ao +10: 20, 40, 80…
export const forcaItem = (it) => RARIDADES.get(it.raridade).mult * nota(it.q) * (1 + GANHO_NV_ITEM * (it.nv - 1)) * (1 + REFINO_GANHO * (it.rf ?? 0))
export const valorSucata = (it) => Math.round(6 * pot(RARIDADES.get(it.raridade).mult, 3) * (1 + (it.nv - 1) / 10))

// min: raridade mínima (índice em RARIDADES). categoria: só a Oficina escolhe; no sorteio normal fica de fora e não muda a sequência dos sorteios.
export function criarItem(id, fase, rnd, min = 0, escolhida = null) {
  const possiveis = Object.keys(CHANCES).filter((r) => RARIDADES.get(r).i >= min)
  const raridade = sortear(rnd, possiveis, (r) => CHANCES[r])
  const categoria = escolhida ?? sortear(rnd, CATEGORIAS, (c) => (c === 'arma' ? 36 : 16))
  const todos = [...CATALOGO.values()].filter((i) => i.raridade === raridade)
  const daCategoria = todos.filter((i) => i.categoria === categoria)
  const base = sortear(rnd, daCategoria.length ? daCategoria : todos, () => 1)
  return montarItem(id, fase, rnd, raridade, base)
}

// Item novo de uma base do catálogo: sorteia a Qualidade e os afixos.
export function montarItem(id, fase, rnd, raridade, base) {
  const q = sortearQualidade(rnd, raridade)
  const letra = base.categoria === 'arma' ? 'a' : 'o'
  const livres = Object.keys(AFIXOS).filter((k) => AFIXOS[k].em.includes(letra))
  const afixos = []
  for (let n = QUANTOS[raridade]; n > 0; n--) {
    const k = livres.splice(Math.floor(rnd() * livres.length), 1)[0]
    afixos.push([k, Math.max(1, Math.round(AFIXOS[k].v * nota(q) * (0.75 + rnd() * 0.5)))])
  }
  return { id, nome: base.nome, raridade, q, nv: fase, afixos }
}

const PESO = { Leve: 0.8, Média: 1, Pesada: 1.4 }
// ATQ, VID, DEF e VEL são % sobre o sobrevivente; RES e CRT somam direto.
// Conjuntos: peças que combinam. Vestir 2 dá o 1º bônus; vestir as 4, os dois. Contam peças diferentes do mesmo sobrevivente.
export const CONJUNTOS = {
  estrada: { nome: 'Pé na Estrada', pecas: ['Capacete de Moto', 'Jaqueta de Couro', 'Tênis de Corrida', 'Mochila de Trilha'], b2: { VEL: 6 }, b4: { VEL: 8, CRT: 4 } },
  bombeiro: { nome: 'Brigada de Incêndio', pecas: ['Capacete de Bombeiro', 'Traje de Bombeiro', 'Bota de Bombeiro', 'Machado de Bombeiro'], b2: { VID: 10 }, b4: { DEF: 15, RES: 10 } },
  militar: { nome: 'Tropa de Elite', pecas: ['Capacete Balístico', 'Colete à Prova de Balas', 'Coturno Militar', 'Plaqueta de Identificação'], b2: { DEF: 10 }, b4: { ATQ: 15 } },
  choque: { nome: 'Tropa de Choque', pecas: ['Escudo Antimotim', 'Armadura Antimotim', 'Máscara de Gás', 'Bota com Biqueira de Aço'], b2: { DEF: 10 }, b4: { VID: 20 } },
  noturno: { nome: 'Caçador Noturno', pecas: ['Máscara de Hóquei', 'Tênis de Parkour', 'Lanterna de Cabeça', 'Óculos de Visão Noturna'], b2: { CRT: 6 }, b4: { ATQ: 20 } },
}
export const conjuntoDoItem = (nome) => Object.keys(CONJUNTOS).find((k) => CONJUNTOS[k].pecas.includes(nome)) ?? null
// Os conjuntos com 2 peças ou mais neste equipamento: [{ k, n, t }], t com os bônus que valem.
export function conjuntosAtivos(equip) {
  const nomes = new Set(Object.values(equip).filter(Boolean).map((it) => it.nome))
  return Object.entries(CONJUNTOS).map(([k, c]) => {
    const n = c.pecas.filter((p) => nomes.has(p)).length
    const t = {}
    for (const b of n >= 4 ? [c.b2, c.b4] : n >= 2 ? [c.b2] : []) for (const [a, v] of Object.entries(b)) t[a] = (t[a] ?? 0) + v
    return { k, n, t }
  }).filter((x) => x.n >= 2)
}
const ROTULO_BONUS = { VID: 'de vida', ATQ: 'de ataque', DEF: 'de defesa', VEL: 'de velocidade', CRT: 'de crítico', RES: 'de resistência' }
export const textoBonus = (b) => Object.entries(b).map(([k, v]) => `+${v}${k === 'RES' ? '' : '%'} ${ROTULO_BONUS[k]}`).join(' e ')

export function bonusItem(it) {
  const b = { ATQ: 0, VID: 0, DEF: 0, VEL: 0, CRT: 0, RES: 0, afixos: {} }
  const { categoria, tipo: t } = CATALOGO.get(it.nome)
  const { mult } = RARIDADES.get(it.raridade)
  const f = forcaItem(it)
  const p = PESO[t] ?? 1
  if (categoria === 'arma') b.ATQ = 25 * f
  if (categoria === 'cabeca') { b.DEF = 14 * f * p; b.RES = 4 * mult }
  if (categoria === 'peito') { b.VID = 14 * f * p; b.DEF = 8 * f * p }
  if (categoria === 'botas') { b.VID = 6 * f * p; b.VEL = (t === 'Leve' ? 6 : t === 'Média' ? 4 : 1) * mult }
  if (categoria === 'acessorio') { b.ATQ = 7 * f; b.VID = 7 * f }
  for (const [k, v] of it.afixos) {
    if (k === 'critico') b.CRT += v
    else if (k in b) b[k] += v
    else b.afixos[k] = (b.afixos[k] ?? 0) + v
  }
  return b
}

export function podeUsar(funcao, it) {
  const base = CATALOGO.get(it.nome)
  if (base.categoria === 'arma') return FUNCOES_DA_ARMA.get(base.tipo).includes(funcao)
  if (base.tipo === 'Pesada') return funcao === 'muralha'
  if (base.tipo === 'Média') return ['muralha', 'retalhador', 'medico', 'engenheiro'].includes(funcao)
  return true
}
