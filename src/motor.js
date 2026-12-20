// Regras do jogo, sem nada de tela: roda igual no navegador, nos testes e, no futuro, no servidor.
import jogo from '../dados/jogo.json' with { type: 'json' }

export const PASSO = 0.05
export const LIMITE_FORA = 8 * 3600
export const HEROI_X = 120
const FRENTE = 175
const FILA = 32
const NASCE_X = 740

export const INICIAIS = jogo.sobreviventes.filter((s) => s.rarity === 'comum')
export const FUNCOES = jogo.funcoes
export const ZONAS = ['Bairro Abandonado', 'Centro Comercial', 'Hospital São Lázaro', 'Porto', 'Base Militar']

// alcance em unidades da cena; alvos = quantos zumbis cada golpe acerta
export const ESTILO = {
  muralha: { alcance: 95, alvos: 2, recarga: 12, habilidade: 'Provocar', efeito: 'A cada 12 s, leva metade do dano por 4 s' },
  medico: { alcance: 330, alvos: 1, recarga: 8, habilidade: 'Curativo', efeito: 'A cada 8 s, cura 18% da vida' },
  atirador: { alcance: 430, alvos: 1, recarga: 8, habilidade: 'Rajada Otimista', efeito: 'A cada 8 s, dispara 3 tiros seguidos' },
  retalhador: { alcance: 95, alvos: 3, recarga: 0, habilidade: 'Plano B', efeito: 'Com menos de 30% de vida, +30% de ataque' },
  engenheiro: { alcance: 300, alvos: 1, recarga: 14, habilidade: 'Montar Torreta', efeito: 'A cada 14 s, uma torreta atira por 8 s' },
  batedor: { alcance: 95, alvos: 1, recarga: 0, habilidade: 'Atalho', efeito: '+10% de sucata em cada abate' },
}

export const ZUMBIS = {
  errante: { nome: 'Errante', vida: 100, atq: 22, def: 0, vel: 95, xp: 6, sucata: 3 },
  corredor: { nome: 'Corredor', vida: 65, atq: 18, def: 0, vel: 190, xp: 7, sucata: 3 },
  inchado: { nome: 'Inchado', vida: 190, atq: 26, def: 0, vel: 70, xp: 12, sucata: 6 },
  blindado: { nome: 'Blindado', vida: 900, atq: 60, def: 50, vel: 60, xp: 70, sucata: 40 },
}

export const MELHORIAS = {
  ATQ: { nome: 'Afiar a arma', i: 1 },
  VID: { nome: 'Reforçar a saúde', i: 0 },
  DEF: { nome: 'Costurar proteção', i: 2 },
}

const limita = (v, a, b) => Math.max(a, Math.min(b, v))
const inteiro = (rnd, a, b) => a + Math.floor(rnd() * (b - a + 1))
const raridade = (id) => jogo.raridades.find((r) => r.id === id)
const ficha = (e) => jogo.sobreviventes.find((s) => s.name === e.heroi)

export const faixa = (q) => jogo.faixas_qualidade.find((f) => q >= f.min && q <= f.max)
export const nivelMaximo = (e) => raridade(ficha(e).rarity).lvl
export const xpProximo = (nivel) => Math.round(45 * 1.32 ** (nivel - 1))
export const custo = (e, m) => Math.round(25 * 1.15 ** e.melhorias[m])
export const nomeFase = (f) => `${Math.floor((f - 1) / 10) + 1}-${((f - 1) % 10) + 1}`
export const zona = (f) => ZONAS[Math.min(ZONAS.length - 1, Math.floor((f - 1) / 10))]
export const funcao = (e) => ficha(e).role

export function recrutar(nome, rnd = Math.random) {
  const s = INICIAIS.find((x) => x.name === nome)
  if (!s) throw new Error(`Sobrevivente inicial desconhecido: ${nome}`)
  let sorte = rnd() * 100
  const f = jogo.faixas_qualidade.find((x) => (sorte -= x.chance) < 0) ?? jogo.faixas_qualidade[0]
  const min = raridade(s.rarity).qmin
  const qualidade = Math.round(min + (inteiro(rnd, f.min, f.max) * (100 - min)) / 100)
  return preparar({
    v: 1, heroi: nome, qualidade,
    notas: jogo.atributos.map(() => limita(qualidade + inteiro(rnd, -15, 15), 0, 100)),
    nivel: 1, xp: 0, sucata: 0, abates: 0, quedas: 0, fase: 1, recorde: 1,
    melhorias: { ATQ: 0, VID: 0, DEF: 0 },
  })
}

// Fórmula da Wiki: base x raridade x (0,7 + 0,6 x nota/100) x nível. Crítico e Resistência não crescem com o nível.
export function atributos(e) {
  const s = ficha(e)
  const mult = raridade(s.rarity).mult
  const v = jogo.base_por_funcao[s.role].map((b, i) => b * mult * (0.7 + (0.6 * e.notas[i]) / 100) * (i < 3 ? 1 + 0.08 * (e.nivel - 1) : 1))
  for (const k in MELHORIAS) v[MELHORIAS[k].i] *= 1 + 0.06 * e.melhorias[k]
  return { VID: v[0], ATQ: v[1], DEF: v[2], VEL: v[3], CRT: v[4], RES: v[5] }
}

export function tiposDaFase(f) {
  const n = ((f - 1) % 10) + 1
  const lista = Array.from({ length: 6 + Math.ceil(n / 2) }, (_, i) =>
    f >= 5 && i % 5 === 4 ? 'inchado' : f >= 3 && i % 3 === 2 ? 'corredor' : 'errante')
  if (n === 10) lista.push('blindado')
  return lista
}

function iniciarFase(e) {
  const a = atributos(e)
  const espera = tiposDaFase(e.fase)
  e.luta = { a, vida: a.VID, espera, total: espera.length, nasce: 0.5, zumbis: [], golpe: 0.4, hab: ESTILO[funcao(e)].recarga / 2, guarda: 0, torreta: 0, tiro: 0, infec: 0, pausa: 0, caido: false }
}

function preparar(e) {
  Object.defineProperty(e, 'eventos', { value: [], writable: true }) // só a tela lê; fica fora do save
  iniciarFase(e)
  return e
}

export function melhorar(e, m) {
  const preco = custo(e, m)
  if (e.sucata < preco) return false
  e.sucata -= preco
  e.melhorias[m]++
  atualizar(e)
  return true
}

function atualizar(e) {
  const antes = e.luta.a.VID
  e.luta.a = atributos(e)
  if (!e.luta.caido) e.luta.vida += e.luta.a.VID - antes
}

const aviso = (e, tipo, x, extra) => e.eventos.length < 60 && e.eventos.push({ tipo, x, ...extra })

function ferirZumbi(e, z, dano, critico) {
  const d = (dano * 100) / (100 + z.def)
  z.vida -= d
  aviso(e, 'dano', z.x, { valor: d, critico, zumbi: z.tipo })
}

function atacar(e, rnd, mult = 1) {
  const l = e.luta
  const s = ESTILO[funcao(e)]
  const alvos = l.zumbis.filter((z) => z.vida > 0 && z.x - HEROI_X <= s.alcance).slice(0, s.alvos)
  if (!alvos.length) return false
  const furia = funcao(e) === 'retalhador' && l.vida < l.a.VID * 0.3 ? 1.3 : 1
  for (const z of alvos) {
    const critico = rnd() * 100 < l.a.CRT
    ferirZumbi(e, z, l.a.ATQ * mult * furia * (0.9 + rnd() * 0.2) * (critico ? 2 : 1), critico)
  }
  aviso(e, 'golpe', alvos[0].x)
  return true
}

function ferirHeroi(e, dano) {
  const l = e.luta
  const d = ((dano * 100) / (100 + l.a.DEF)) * (l.guarda > 0 ? 0.5 : 1)
  l.vida -= d
  aviso(e, 'ferido', HEROI_X, { valor: d })
}

function habilidade(e, rnd) {
  const l = e.luta
  const f = funcao(e)
  if (f === 'muralha') l.guarda = 4
  else if (f === 'medico') {
    if (l.vida > l.a.VID * 0.85) return false
    l.vida = Math.min(l.a.VID, l.vida + l.a.VID * 0.18)
  } else if (f === 'atirador') {
    if (!atacar(e, rnd)) return false
    atacar(e, rnd)
    atacar(e, rnd)
  } else if (f === 'engenheiro') l.torreta = 8
  aviso(e, 'habilidade', HEROI_X)
  return true
}

function ganharXp(e, xp) {
  const max = nivelMaximo(e)
  if (e.nivel >= max) return
  e.xp += xp
  let subiu = false
  while (e.nivel < max && e.xp >= xpProximo(e.nivel)) {
    e.xp -= xpProximo(e.nivel)
    e.nivel++
    subiu = true
  }
  if (e.nivel >= max) e.xp = 0
  if (subiu) {
    atualizar(e)
    aviso(e, 'nivel', HEROI_X)
  }
}

export function passo(e, rnd = Math.random) {
  const l = e.luta
  const dt = PASSO
  if (l.pausa > 0) {
    if ((l.pausa -= dt) <= 0) iniciarFase(e)
    return
  }

  if (l.espera.length && (l.nasce -= dt) <= 0) {
    const tipo = l.espera.shift()
    const z = ZUMBIS[tipo]
    const vida = z.vida * 1.13 ** (e.fase - 1)
    l.zumbis.push({ tipo, vida, max: vida, atq: z.atq * 1.1 ** (e.fase - 1), def: z.def, vel: z.vel, x: NASCE_X, golpe: 0.5 })
    l.nasce = 0.9
  }

  const s = ESTILO[funcao(e)]
  if (s.recarga && (l.hab -= dt) <= 0 && l.zumbis.length) l.hab = habilidade(e, rnd) ? s.recarga : 0.5
  if (l.guarda > 0) l.guarda -= dt
  if (l.torreta > 0) {
    l.torreta -= dt
    if ((l.tiro -= dt) <= 0) {
      l.tiro = 0.5
      const z = l.zumbis.find((q) => q.vida > 0)
      if (z) {
        ferirZumbi(e, z, l.a.ATQ * 0.4, false)
        aviso(e, 'torreta', z.x)
      }
    }
  }
  if ((l.golpe -= dt) <= 0 && atacar(e, rnd)) l.golpe = 100 / l.a.VEL

  l.zumbis.sort((p, q) => p.x - q.x)
  l.zumbis.forEach((z, i) => {
    if (z.vida <= 0) return
    z.x = Math.max(Math.min(z.x, FRENTE + i * FILA), z.x - z.vel * dt)
    if (z.x <= FRENTE + 2 * FILA + 1 && (z.golpe -= dt) <= 0) { // só os 3 da frente alcançam
      z.golpe = 1.2
      ferirHeroi(e, z.atq)
      if (rnd() < 0.12) l.infec = 5
    }
  })

  for (const z of l.zumbis) {
    if (z.vida > 0) continue
    if (z.tipo === 'inchado' && z.x < FRENTE + 60) ferirHeroi(e, z.atq * 1.5)
    const base = ZUMBIS[z.tipo]
    e.abates++
    e.sucata += base.sucata * 1.1 ** (e.fase - 1) * (funcao(e) === 'batedor' ? 1.1 : 1)
    aviso(e, 'abate', z.x, { zumbi: z.tipo })
    ganharXp(e, base.xp * 1.12 ** (e.fase - 1))
  }
  l.zumbis = l.zumbis.filter((z) => z.vida > 0)

  if (l.infec > 0) {
    l.infec -= dt
    l.vida -= l.a.VID * 0.015 * (1 - limita(l.a.RES, 0, 90) / 100) * dt
  }

  if (l.vida <= 0) {
    l.vida = 0
    l.caido = true
    l.pausa = 3
    e.quedas++
    e.fase = Math.max(1, e.fase - 1) // recua, ganha força e tenta de novo
    aviso(e, 'queda', HEROI_X)
  } else if (!l.zumbis.length && !l.espera.length) {
    l.pausa = 1.2
    e.fase++
    e.recorde = Math.max(e.recorde, e.fase)
    aviso(e, 'vitoria', HEROI_X)
  }
}

// Avança o tempo e devolve o que foi ganho.
export function avancar(e, segundos, rnd = Math.random) {
  const antes = { nivel: e.nivel, recorde: e.recorde, abates: e.abates, sucata: e.sucata }
  const t = limita(segundos, 0, LIMITE_FORA)
  for (let i = Math.round(t / PASSO); i > 0; i--) passo(e, rnd)
  return { segundos: t, ...Object.fromEntries(Object.keys(antes).map((k) => [k, e[k] - antes[k]])) }
}

export const salvar = (e, agora = Date.now()) => JSON.stringify({ ...e, luta: undefined, t: agora })

// Devolve { estado, fora } ou null se o save não existir ou estiver estragado.
export function carregar(texto, agora = Date.now()) {
  try {
    const e = JSON.parse(texto)
    const numeros = [e.qualidade, e.nivel, e.xp, e.sucata, e.abates, e.quedas, e.fase, e.recorde, e.t, ...e.notas, e.melhorias.ATQ, e.melhorias.VID, e.melhorias.DEF]
    if (e.v !== 1 || e.notas.length !== 6 || !ficha(e) || !numeros.every(Number.isFinite)) return null
    return { estado: preparar(e), fora: Math.max(0, (agora - e.t) / 1000) }
  } catch {
    return null
  }
}
