// Regras do jogo, sem nada de tela: roda igual no navegador, nos testes e, no futuro, no servidor.
import jogo from '../dados/jogo.json' with { type: 'json' }
import { HABILIDADES } from './habilidades.js'
import {
  AFIXOS, CATALOGO, RARIDADES, SLOTS, TIPOS, bonusItem, categoriaDoSlot, criarItem, forcaItem, inteiro, limita, podeUsar, sortear, sortearQualidade, valorSucata,
} from './itens.js'

export const PASSO = 0.05
export const LIMITE_FORA = 8 * 3600
export const EQUIPE_MAX = 5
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
}
const CRESCE = { vida: 1.23, atq: 1.18, xp: 1.14, sucata: 1.12 } // por fase
const CHANCE_ITEM = 0.035 // por abate
const CHANCE_RESGATE = 0.03 // por fase vencida

export const MELHORIAS = {
  ATQ: { nome: 'Afiar as armas', i: 1 },
  VID: { nome: 'Reforçar a saúde', i: 0 },
  DEF: { nome: 'Costurar proteção', i: 2 },
}
export const custo = (e, m) => Math.round(25 * 1.15 ** e.melhorias[m])
export const xpProximo = (nivel) => Math.round(45 * 1.32 ** (Math.min(nivel, 20) - 1) * 1.18 ** Math.max(0, nivel - 20))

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

// ---------- Estado ----------

function novoSobrevivente(e, s, rnd) {
  const qualidade = sortearQualidade(rnd, s.rarity)
  const notas = jogo.atributos.map(() => limita(qualidade + inteiro(rnd, -15, 15), 0, 100))
  return { id: e.prox++, nome: s.name, raridade: s.rarity, qualidade, notas, nivel: 1, xp: 0, equip: {} }
}

export function novoJogo(nome, rnd = Math.random) {
  const s = INICIAIS.find((x) => x.name === nome)
  if (!s) throw new Error(`Sobrevivente inicial desconhecido: ${nome}`)
  const e = {
    v: 2, prox: 1, grupo: [], equipe: [], mochila: [], resgates: 0, resgatados: 0, descartar: '',
    sucata: 0, abates: 0, quedas: 0, fase: 1, recorde: 1, melhorias: { ATQ: 0, VID: 0, DEF: 0 },
  }
  const h = novoSobrevivente(e, s, rnd)
  e.grupo.push(h)
  e.equipe.push(h.id)
  return preparar(e)
}

function preparar(e) {
  // Só a tela lê, por isso ficam fora do save. rev muda sempre que o painel precisa ser redesenhado.
  Object.defineProperty(e, 'eventos', { value: [] })
  Object.defineProperty(e, 'rev', { value: 0, writable: true })
  iniciarFase(e)
  return e
}

// ---------- Atributos ----------

// Fórmula da Wiki: base x raridade x (0,7 + 0,6 x nota/100) x nível. Depois entram melhorias e equipamento.
export function atributos(e, h, equip = h.equip) {
  const f = funcao(h)
  const { mult } = RARIDADES.get(h.raridade)
  const v = jogo.base_por_funcao[f].map((b, i) => b * mult * (0.7 + (0.6 * h.notas[i]) / 100) * (i < 3 ? 1 + 0.08 * (h.nivel - 1) : 1))
  for (const k in MELHORIAS) v[MELHORIAS[k].i] *= 1 + 0.06 * e.melhorias[k]
  const t = { ATQ: 0, VID: 0, DEF: 0, VEL: 0, CRT: 0, RES: 0 }
  const afixos = {}
  for (const slot in equip) {
    const b = bonusItem(equip[slot])
    for (const k in t) t[k] += b[k]
    for (const k in b.afixos) afixos[k] = (afixos[k] ?? 0) + b.afixos[k]
  }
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

export function poder(e, h, equip) {
  const a = atributos(e, h, equip)
  let extra = 1
  for (const k in a.afixos) extra += (a.afixos[k] * AFIXOS[k].peso) / 100
  const dano = a.ATQ * a.dano * (a.VEL / 100) * (1 + 0.5 * (a.alvos - 1)) * (1 + a.CRT / 100) * ((1 + a.cura) / 2) * extra
  return Math.sqrt(dano * a.VID * (1 + a.DEF / 100))
}

// ---------- Grupo ----------

export function resgatar(e, rnd = Math.random) {
  if (e.resgates < 1 || e.grupo.length >= GRUPO_MAX) return null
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
  if (e.equipe.includes(id) || e.equipe.length >= EQUIPE_MAX || !doGrupo(e, id)) return false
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
  if (i < 0 || e.equipe.includes(entra) || !doGrupo(e, entra)) return false
  e.equipe[i] = entra
  mudouEquipe(e)
  return true
}

function mudouEquipe(e) {
  iniciarFase(e)
  e.rev++
}

export const valorDispensa = (e, h) => Math.round(20 * RARIDADES.get(h.raridade).mult ** 2 * CRESCE.sucata ** (e.recorde - 1))
export function dispensar(e, id) {
  const h = doGrupo(e, id)
  if (!h || e.equipe.includes(id)) return 0
  const ganho = valorDispensa(e, h)
  e.mochila.push(...Object.values(h.equip))
  e.grupo = e.grupo.filter((x) => x !== h)
  e.sucata += ganho
  e.rev++
  return ganho
}

const ORDEM = [...RARIDADES.keys()]
export const podeSubir = (h) => RARIDADES.get(h.raridade).i < RARIDADES.get('epico').i
export const copias = (e, h) => e.grupo.filter((x) => x.nome === h.nome && x.raridade === h.raridade)

// 3 cópias iguais viram 1 da raridade seguinte, com a maior Qualidade + 5 (regra da Wiki).
export function ascender(e, id) {
  const h = doGrupo(e, id)
  if (!h || !podeSubir(h) || copias(e, h).length < 3) return null
  const naEquipe = (x) => Number(e.equipe.includes(x.id))
  const gastos = copias(e, h).filter((x) => x !== h)
    .sort((a, b) => naEquipe(a) - naEquipe(b) || a.nivel - b.nivel || a.qualidade - b.qualidade).slice(0, 2)
  const tres = [h, ...gastos]
  const melhor = tres.reduce((a, b) => (b.qualidade > a.qualidade ? b : a))
  const forte = tres.reduce((a, b) => (b.nivel > a.nivel ? b : a))
  const raridade = ORDEM[RARIDADES.get(h.raridade).i + 1]
  const qualidade = limita(melhor.qualidade + 5, RARIDADES.get(raridade).qmin, 100)
  const notas = melhor.notas.map((n) => limita(n + qualidade - melhor.qualidade, 0, 100))
  Object.assign(h, { raridade, qualidade, notas, nivel: forte.nivel, xp: forte.xp })
  for (const g of gastos) e.mochila.push(...Object.values(g.equip))
  e.grupo = e.grupo.filter((x) => !gastos.includes(x))
  e.equipe = e.equipe.filter((x) => doGrupo(e, x))
  if (!e.equipe.length) e.equipe.push(h.id)
  mudouEquipe(e)
  return h
}

// ---------- Equipamento ----------

export const servem = (e, h, slot) => e.mochila.filter((it) => CATALOGO.get(it.nome).categoria === categoriaDoSlot(slot) && podeUsar(funcao(h), it))
export const ganhoDePoder = (e, h, slot, it) => poder(e, h, { ...h.equip, [slot]: it }) - poder(e, h)

export function equipar(e, h, slot, id) {
  const it = servem(e, h, slot).find((x) => x.id === id)
  if (!it) return false
  e.mochila = e.mochila.filter((x) => x !== it)
  if (h.equip[slot]) e.mochila.push(h.equip[slot])
  h.equip[slot] = it
  atualizar(e)
  return true
}

export function desequipar(e, h, slot) {
  if (!h.equip[slot]) return false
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
        const g = ganhoDePoder(e, h, slot, it)
        if (g > mais) [melhor, mais] = [it, g]
      }
      if (melhor && equipar(e, h, slot, melhor.id)) trocas++
    }
  }
  return trocas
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

function guardarItem(e, it) {
  e.mochila.push(it)
  e.rev++
  if (e.descartar && RARIDADES.get(it.raridade).i <= RARIDADES.get(e.descartar).i) desmontar(e, [it.id])
  else if (e.mochila.length > MOCHILA_MAX) desmontar(e, [e.mochila.reduce((a, b) => (forcaItem(b) < forcaItem(a) ? b : a)).id]) // cheia: sai o mais fraco
}

export function melhorar(e, m) {
  const preco = custo(e, m)
  if (e.sucata < preco) return false
  e.sucata -= preco
  e.melhorias[m]++
  atualizar(e)
  return true
}

// Recalcula quem está lutando sem reiniciar a fase.
function atualizar(e) {
  e.rev++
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
    f >= 5 && i % 5 === 4 ? 'inchado' : f >= 3 && i % 3 === 2 ? 'corredor' : 'errante')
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
  e.luta = {
    herois, espera, total: espera.length, nasce: 0.4, zumbis: [], frente: FRENTE_X, pausa: 0, perdeu: false,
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
      let d = p.a.ATQ * p.a.dano * mult * (0.9 + rnd() * 0.2) * (crit ? 2 : 1) * (l.bAtq > 0 ? 1.15 : 1)
      if (p.hab.furia && p.vida < p.a.VID * 0.3) d *= p.hab.furia
      if (p.hab.caca === z.tipo) d *= 1.5
      if (ZUMBIS[z.tipo].chefe) d *= 1 + (af.chefe ?? 0) / 100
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
      p.vida = Math.min(p.a.VID, p.vida + v)
      if (!quieto && p.vida - antes > 1) aviso(e, 'cura', p.x, { valor: p.vida - antes })
    },
    ferir(p, dano, z) {
      if (p.caido || l.imune > 0) return
      if (p.esquiva > 0) {
        p.esquiva--
        if (z) m.golpear(p, z, 1, true)
        return
      }
      let d = ((dano * 100) / (100 + p.a.DEF * (l.bDef > 0 ? 1.15 : 1))) * (p.guarda > 0 ? 0.5 : 1)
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
  if (mudou) atualizar(e)
}

function abater(e, m, z, rnd) {
  const l = e.luta
  const base = ZUMBIS[z.tipo]
  if (z.tipo === 'inchado' && z.x < l.frente + 100) {
    const p = l.herois.find((q) => !q.caido)
    if (p) m.ferir(p, z.atq * 1.5)
  }
  const bonus = 1 + lootEquipe(l)
  e.abates++
  e.sucata += base.sucata * CRESCE.sucata ** (e.fase - 1) * bonus
  if (z.autor?.hab.fome) m.curar(z.autor, z.autor.a.VID * z.autor.hab.fome)
  aviso(e, 'abate', z.x, { zumbi: z.tipo })
  if (base.chefe || rnd() < CHANCE_ITEM * bonus) {
    const it = criarItem(e.prox++, e.fase, rnd, base.chefe)
    guardarItem(e, it)
    aviso(e, 'item', z.x, { raridade: it.raridade, nome: it.nome })
  }
  ganharXp(e, base.xp * CRESCE.xp ** (e.fase - 1))
}

function nascer(e) {
  const l = e.luta
  const tipo = l.espera.shift()
  const z = ZUMBIS[tipo]
  const vida = z.vida * CRESCE.vida ** (e.fase - 1)
  l.zumbis.push({
    tipo, vida, max: vida, atq: z.atq * CRESCE.atq ** (e.fase - 1), def: z.def, vel: z.vel, x: NASCE_X, golpe: 0.5, autor: null,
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
  for (const z of l.zumbis) {
    if (z.sangra > 0) { z.sangra -= dt; z.vida -= z.sangraV * dt; if (z.sangra <= 0) z.sangraV = 0 }
    if (z.vida <= 0) continue
    // Corredores passam pela linha de frente e vão nos Atiradores; os outros fazem fila no primeiro.
    const presa = z.tipo === 'corredor' ? atirador : null
    const lugar = presa ? 0 : fila++
    if (z.atordoado > 0) { z.atordoado -= dt; continue }
    let ritmo = 1
    if (z.lento > 0) { z.lento -= dt; ritmo = 1 - z.lentoV / 100 }
    const parada = (presa ?? deFrente).x + 55 + lugar * FILA
    const anda = z.vel * ritmo * dt
    z.x = z.x > parada ? Math.max(parada, z.x - anda) : Math.min(parada, z.x + anda) // volta se alguém da frente reviveu
    if (lugar < 3 && z.x <= parada + 1 && (z.golpe -= dt * ritmo) <= 0) { // só os 3 da frente alcançam
      const alvo = l.provocador ?? presa ?? deFrente
      z.golpe = 1.2
      m.ferir(alvo, z.atq, z)
      if (rnd() < 0.12) alvo.infec = 5
    }
  }
}

export function passo(e, rnd = Math.random) {
  const l = e.luta
  const dt = PASSO
  if (l.pausa > 0) {
    if ((l.pausa -= dt) <= 0) iniciarFase(e)
    return
  }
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
  agirZumbis(e, m, dt, rnd)

  const mortos = l.zumbis.filter((z) => z.vida <= 0)
  if (mortos.length) l.zumbis = l.zumbis.filter((z) => z.vida > 0)
  for (const z of mortos) abater(e, m, z, rnd)
  for (const p of l.herois) if (!p.caido && p.vida <= 0) { p.vida = 0; p.caido = true }

  if (l.herois.every((p) => p.caido)) {
    l.perdeu = true
    l.pausa = 3
    e.quedas++
    e.fase = Math.max(1, e.fase - 1) // recua, ganha força e tenta de novo
  } else if (!l.zumbis.length && !l.espera.length) {
    l.pausa = 1
    const inedita = e.fase === e.recorde
    if ((inedita && e.fase % 2 === 0) || rnd() < CHANCE_RESGATE) {
      e.resgates++
      e.rev++
      aviso(e, 'resgate', FRENTE_X)
    }
    e.fase++
    e.recorde = Math.max(e.recorde, e.fase)
  }
}

// Avança o tempo e devolve o que foi ganho.
export function avancar(e, segundos, rnd = Math.random) {
  const antes = { recorde: e.recorde, abates: e.abates, sucata: e.sucata, resgates: e.resgates, prox: e.prox }
  const t = limita(segundos, 0, LIMITE_FORA)
  for (let i = Math.round(t / PASSO); i > 0; i--) passo(e, rnd)
  const { prox: itens, ...g } = Object.fromEntries(Object.keys(antes).map((k) => [k, e[k] - antes[k]]))
  return { segundos: t, itens, ...g }
}

// ---------- Save ----------

export const salvar = (e, agora = Date.now()) => JSON.stringify({ ...e, luta: undefined, t: agora })

// O save da Fase 1 tinha um sobrevivente só: ele abre o grupo e ganha os resgates das fases já vencidas.
function converterV1({ heroi, qualidade, notas, nivel, xp, ...resto }) {
  return {
    ...resto, v: 2, prox: 2, equipe: [1], mochila: [], resgates: Math.floor((resto.recorde - 1) / 2), resgatados: 0, descartar: '',
    grupo: [{ id: 1, nome: heroi, raridade: 'comum', qualidade, notas, nivel, xp, equip: {} }],
  }
}

const numeros = (...v) => v.every(Number.isFinite)
const itemValido = (it) => CATALOGO.has(it.nome) && RARIDADES.has(it.raridade) && numeros(it.id, it.q, it.nv) && it.afixos.every(([k, v]) => k in AFIXOS && numeros(v))
const heroiValido = (h) => FICHAS.has(h.nome) && RARIDADES.get(h.raridade)?.lvl > 0 && h.notas.length === 6 && numeros(h.id, h.qualidade, h.nivel, h.xp, ...h.notas) &&
  Object.entries(h.equip).every(([s, it]) => s in SLOTS && itemValido(it))
const saveValido = (e) => e.v === 2 && numeros(e.prox, e.resgates, e.resgatados, e.sucata, e.abates, e.quedas, e.fase, e.recorde, e.t, ...Object.keys(MELHORIAS).map((k) => e.melhorias[k])) &&
  e.fase >= 1 && (e.descartar === '' || RARIDADES.has(e.descartar)) && e.grupo.every(heroiValido) && e.mochila.every(itemValido) &&
  e.equipe.length >= 1 && e.equipe.length <= EQUIPE_MAX && new Set(e.equipe).size === e.equipe.length && e.equipe.every((id) => doGrupo(e, id))

// Devolve { estado, fora } ou null se o save não existir ou estiver estragado.
export function carregar(texto, agora = Date.now()) {
  try {
    let e = JSON.parse(texto)
    if (e.v === 1) e = converterV1(e)
    return saveValido(e) ? { estado: preparar(e), fora: Math.max(0, (agora - e.t) / 1000) } : null
  } catch {
    return null
  }
}
