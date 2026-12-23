// Pets: o que cada um faz, sorteio e bônus da equipe. Sem nada de tela.
import jogo from '../dados/jogo.json' with { type: 'json' }
import { RARIDADES, inteiro, pot, sortear, sortearQualidade } from './itens.js'

export const FAMILIAS = {
  caes: { nome: 'Cães', bonus: { vid: 5 }, texto: '+5% de vida' },
  gatos: { nome: 'Gatos', bonus: { critico: 5 }, texto: '+5% de crítico' },
  passaros: { nome: 'Pássaros', bonus: { xp: 10 }, texto: '+10% de XP' },
  robos: { nome: 'Robôs', bonus: { sucata: 10 }, texto: '+10% de sucata' },
  exoticos: { nome: 'Exóticos', bonus: { item: 10 }, texto: '+10% de chance de baú' },
}
export const NIVEL_MAX = 90
export const NIVEL_CURVA = 10 // até aqui cada nível pesa mais; depois a curva fica mais suave
export const CANIL_MAX = 30

// Valores com Qualidade 50 no nível 1. "fixo" não cresce com Qualidade nem nível.
const EFEITOS = {
  Neguinho: [{ atq: 3 }, (v) => `+${v.atq}% de ataque da equipe`],
  Julie: [{ cura: 5 }, (v) => `+${v.cura}% de cura recebida. Com o Niko na equipe, +5% de ataque`],
  Mila: [{ inicio: 10 }, (v) => `Fareja emboscadas: -${v.inicio}% de dano recebido nos primeiros 10 s de cada fase`],
  Niko: [{ defMuralha: 8 }, (v) => `Cão-Leão: +${v.defMuralha}% de defesa para Muralhas. Com a Julie na equipe, +5% de ataque`],
  Timão: [{ lento: 15 }, (v) => `Alerta Total: zumbis ${v.lento}% mais lentos para chegar`],
  Fumaça: [{ critico: 2 }, (v) => `+${v.critico}% de crítico`],
  Faísca: [{ esquiva: 4 }, (v) => `${v.esquiva}% de chance de desviar de cada golpe`],
  Pipoca: [{ dobro: 6 }, (v) => `${v.dobro}% de chance de sucata dobrada por abate`],
  Milo: [{ danoCrit: 10 }, (v) => `+${v.danoCrit}% de dano crítico`],
  Luna: [{ reviver: 30 }, (v) => `Sete Vidas: uma vez por fase, quem cai levanta com ${v.reviver}% da vida`],
  Correio: [{ xp: 3 }, (v) => `+${v.xp}% de XP`],
  Falador: [{ chefe: 5 }, (v) => `Avisa o chefe: +${v.chefe}% de dano em chefes`],
  Sentinela: [{ sucata: 8 }, (v) => `+${v.sucata}% de sucata`],
  Harpia: [{ item: 15 }, (v) => `Acha esconderijos: +${v.item}% de chance de baú`],
  Celeste: [{ xp: 10, sucata: 5 }, (v) => `+${v.xp}% de XP e +${v.sucata}% de sucata`],
  'Varre-Varre': [{ sucata: 5 }, (v) => `+${v.sucata}% de sucata`],
  Zumbido: [{ busca: 5, fixo: true }, () => 'Drone de entrega: 30% de chance de resgate ao vencer de novo um chefão de setor, em vez de 25%'],
  'K9-Ferrugem': [{ escudo: 5 }, (v) => `Escudo de ${v.escudo}% da vida no começo de cada fase`],
  'Sentinela-7': [{ tiro: 30 }, (v) => `Atira junto: a cada segundo, ${v.tiro}% do ataque do dono`],
  ÍRIS: [{ atq: 6, vid: 6, def: 6 }, (v) => `IA tática: +${v.atq}% de ataque, vida e defesa da equipe`],
  Fuinha: [{ item: 10, sucata: 5 }, (v) => `Rouba dos zumbis: +${v.item}% de chance de baú e +${v.sucata}% de sucata`],
  'Cobaia 47': [{ soro: 1, fixo: true }, () => 'Soro: uma vez por fase, cura toda a equipe quando alguém fica com menos de 30% da vida'],
}
export const PETS = new Map(jogo.pets.map((p) => [p.nome, { ...p, efeito: EFEITOS[p.nome] }]))

const SECUNDARIOS = { VID: 'vida', ATQ: 'ataque', DEF: 'defesa', VEL: 'velocidade', CRT: 'crítico', RES: 'resistência' }
export const textoSecundario = (pet) => `+${pet.sec[1]}${pet.sec[0] === 'RES' ? '' : '%'} de ${SECUNDARIOS[pet.sec[0]]} para o dono`

// +10% por nível até o 10; depois, +3% por nível sobre isso (um pet 90 fica uns 3,4 vezes mais forte que um 10).
export const forcaPet = (pet) => (0.7 + (0.6 * pet.q) / 100) * (1 + 0.1 * (Math.min(pet.nv, NIVEL_CURVA) - 1)) * (1 + 0.03 * Math.max(0, pet.nv - NIVEL_CURVA))
export function valoresPet(pet) {
  const [base] = PETS.get(pet.nome).efeito
  const f = base.fixo ? 1 : forcaPet(pet)
  const v = {}
  for (const k in base) if (k !== 'fixo') v[k] = base.fixo ? base[k] : Math.round(base[k] * f * 10) / 10
  return v
}
export const textoPet = (pet) => PETS.get(pet.nome).efeito[1](Object.fromEntries(Object.entries(valoresPet(pet)).map(([k, x]) => [k, String(x).replace('.', ',')])))

export function criarPet(id, rnd, min = 0) {
  const raridades = [...RARIDADES.values()].filter((r) => r.rate && r.i >= min && jogo.pets.some((p) => p.raridade === r.id))
  const r = sortear(rnd, raridades, (x) => x.rate)
  const base = sortear(rnd, jogo.pets.filter((p) => p.raridade === r.id), () => 1)
  const q = sortearQualidade(rnd, r.id)
  const sec = Object.keys(SECUNDARIOS)[inteiro(rnd, 0, 5)]
  return { id, nome: base.nome, raridade: r.id, q, nv: 1, sec: [sec, Math.round(1 + (5 * q) / 100)] }
}
export const petValido = (p) => PETS.get(p.nome)?.raridade === p.raridade && Number.isInteger(p.id) && Number.isInteger(p.q) && p.q >= RARIDADES.get(p.raridade).qmin && p.q <= 100 &&
  Number.isInteger(p.nv) && p.nv >= 1 && p.nv <= NIVEL_MAX && Array.isArray(p.sec) && Object.hasOwn(SECUNDARIOS, p.sec[0]) && Number.isInteger(p.sec[1]) && p.sec[1] >= 1 && p.sec[1] <= 6

// O treino fica 1,5 vez mais caro a cada nível até o 10; depois, só 6% a cada nível.
export const custoTreino = (pet, recorde) => Math.round(60 * RARIDADES.get(pet.raridade).mult * pot(1.5, Math.min(pet.nv, NIVEL_CURVA) - 1) * pot(1.06, Math.max(0, pet.nv - NIVEL_CURVA)) * pot(1.12, recorde - 1))
export const valorPet = (pet, recorde) => Math.round(25 * pot(RARIDADES.get(pet.raridade).mult, 2) * pot(1.12, recorde - 1))

// Bônus de quem está na equipe. Cópias do mesmo pet não somam: vale a mais forte.
export function bonusDaEquipe(pets) {
  const melhores = new Map()
  for (const p of pets) if (!melhores.has(p.nome) || forcaPet(p) > forcaPet(melhores.get(p.nome))) melhores.set(p.nome, p)
  const t = {}
  const somar = (v) => { for (const k in v) t[k] = (t[k] ?? 0) + v[k] }
  for (const p of melhores.values()) somar(valoresPet(p))
  if (melhores.has('Julie') && melhores.has('Niko')) somar({ atq: 5 })
  const familias = {}
  for (const p of melhores.values()) familias[PETS.get(p.nome).familia] = (familias[PETS.get(p.nome).familia] ?? 0) + 1
  const ativas = Object.keys(familias).filter((f) => familias[f] >= 3)
  for (const f of ativas) somar(FAMILIAS[f].bonus)
  return { ...t, familias: ativas }
}
