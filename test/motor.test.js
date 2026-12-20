import test from 'node:test'
import assert from 'node:assert/strict'
import jogo from '../dados/jogo.json' with { type: 'json' }
import * as M from '../src/motor.js'
import * as I from '../src/itens.js'
import { HABILIDADES } from '../src/habilidades.js'

const sementes = (n) => ({ luta: n, item: n + 1000, grupo: n + 2000 })
const gerador = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646
const item = (nome, extra) => ({ id: 900, nome, raridade: I.CATALOGO.get(nome).raridade, q: 50, nv: 1, afixos: [], ...extra })
function comGrupo(nomes, seed = 1) {
  const e = M.novoJogo('Xande', sementes(seed))
  for (const nome of nomes) e.grupo.push({ ...structuredClone(e.grupo[0]), id: e.prox++, nome, raridade: jogo.sobreviventes.find((s) => s.name === nome).rarity })
  return e
}

test('há um inicial por função, e todo sobrevivente e tipo de arma tem regra', () => {
  assert.deepEqual(new Set(M.INICIAIS.map((s) => s.role)), new Set(Object.keys(M.FUNCOES)))
  assert.deepEqual(Object.keys(HABILIDADES).sort(), jogo.sobreviventes.map((s) => s.name).sort())
  assert.deepEqual(Object.keys(I.TIPOS).sort(), jogo.tipos_de_arma.map((t) => t.tipo).sort())
})

test('atributos seguem a fórmula da Wiki', () => {
  const e = M.novoJogo('Luís do TI', sementes(1))
  const h = e.grupo[0]
  h.notas = [50, 50, 50, 50, 50, 50]
  const { VID, ATQ, DEF, VEL, CRT, RES } = M.atributos(e, h)
  assert.deepEqual([VID, ATQ, DEF, VEL, CRT, RES].map(Math.round), [650, 90, 20, 105, 12, 20])
  h.raridade = 'lendario'
  assert.equal(Math.round(M.atributos(e, h).ATQ), 180)
})

test('todas as habilidades rodam em combate sem quebrar os números', () => {
  for (const s of jogo.sobreviventes) {
    const e = comGrupo([s.name, 'Selene', 'Nina Gambiarra'])
    e.grupo.slice(1).forEach((h) => M.escalar(e, h.id))
    e.fase = 12
    M.avancar(e, 120)
    assert.ok(e.luta.herois.every((p) => Number.isFinite(p.vida)) && Number.isFinite(e.sucata), s.name)
  }
})

test('zumbi que avançou volta para a frente quando alguém revive', () => {
  const e = comGrupo(['Chico Tatuado'])
  M.escalar(e, 2)
  const l = e.luta
  const [frente, tras] = l.herois
  for (const p of l.herois) p.a.VID = p.vida = 1e9
  frente.caido = true
  for (let i = 0; i < 200; i++) M.passo(e)
  assert.ok(l.zumbis[0].x < frente.x + 55)
  frente.caido = false
  for (const z of l.zumbis) z.vida = 1e9
  for (let i = 0; i < 60; i++) M.passo(e)
  assert.ok(l.zumbis.every((z) => z.x >= frente.x + 54) && tras.x < frente.x)
})

test('os primeiros resgates completam a equipe com funções diferentes', () => {
  for (let seed = 1; seed < 40; seed++) {
    const e = M.novoJogo('Xande', sementes(seed))
    e.resgates = 5
    for (let i = 0; i < 4; i++) assert.ok(M.resgatar(e))
    assert.equal(e.equipe.length, 5)
    assert.equal(e.resgates, 1)
    assert.ok(new Set(M.membros(e).map(M.funcao)).size >= 4)
  }
  assert.equal(M.resgatar(M.novoJogo('Xande')), null)
})

test('equipe: no máximo 5, sem repetir, e nunca vazia', () => {
  const e = comGrupo(['Selene', 'Glênio', 'Zoé', 'Cinza', 'Elis'])
  assert.equal(M.tirar(e, 1), false)
  e.grupo.slice(1).forEach((h) => M.escalar(e, h.id))
  assert.equal(e.equipe.length, 5)
  assert.equal(M.escalar(e, 6), false)
  assert.equal(M.trocar(e, 1, 6), true)
  assert.ok(e.equipe.includes(6) && !e.equipe.includes(1))
  assert.equal(M.dispensar(e, 6), 0)
  assert.ok(M.dispensar(e, 1) > 0)
})

test('ascensão gasta 3 cópias, sobe a raridade e devolve os itens', () => {
  const e = comGrupo(['Xande', 'Xande'])
  e.grupo[0].qualidade = 40
  e.grupo[1].qualidade = 60
  e.grupo[2].equip.botas = item('Tênis de Corrida')
  const h = M.ascender(e, 1)
  assert.deepEqual([h.raridade, h.qualidade, e.grupo.length, e.mochila.length], ['incomum', 65, 1, 1])
  assert.equal(M.ascender(e, 1), null)
})

test('equipamento respeita a função, troca com a mochila e aumenta o poder', () => {
  const e = M.novoJogo('Luís do TI', sementes(2))
  const h = e.grupo[0]
  e.mochila = [item('Marreta de Obra', { id: 901 }), item('Kalash 47', { id: 902 }), item('Armadura de Pneus', { id: 903 })]
  assert.equal(M.equipar(e, h, 'arma', 901), false)
  assert.equal(M.equipar(e, h, 'peito', 903), false)
  const antes = M.poder(e, h)
  assert.equal(M.equiparMelhores(e), 1)
  assert.equal(h.equip.arma.nome, 'Kalash 47')
  assert.ok(M.poder(e, h) > antes)
  assert.equal(M.desequipar(e, h, 'arma'), true)
  assert.equal(e.mochila.length, 3)
})

test('itens sorteados são válidos e a mochila não passa do limite', () => {
  const rnd = gerador(9)
  for (let i = 0; i < 3000; i++) {
    const it = I.criarItem(i, 5, rnd, i % 10 === 0)
    assert.ok(it.q >= I.RARIDADES.get(it.raridade).qmin && it.q <= 100)
    assert.equal(I.CATALOGO.get(it.nome).raridade, it.raridade)
    assert.equal(new Set(it.afixos.map(([k]) => k)).size, it.afixos.length)
    assert.ok(Object.keys(M.FUNCOES).some((f) => I.podeUsar(f, it)))
    if (i % 10 === 0) assert.ok(I.RARIDADES.get(it.raridade).i >= 2)
  }
  const e = M.novoJogo('Glênio', sementes(3))
  M.avancar(e, 3 * 3600)
  assert.ok(e.mochila.length <= M.MOCHILA_MAX && e.mochila.length > 20)
  e.descartar = 'reliquia'
  e.mochila = []
  M.avancar(e, 1800)
  assert.equal(e.mochila.length, 0)
})

test('toda função passa do começo sozinha', () => {
  for (const s of M.INICIAIS) {
    // Um sorteio só depende da sorte; a mediana de 15 mostra se a função está fraca demais.
    const jogos = Array.from({ length: 15 }, (_, i) => M.novoJogo(s.name, sementes((i + 1) * 7919)))
    for (const e of jogos) M.avancar(e, 600)
    const meio = jogos.sort((x, y) => x.recorde - y.recorde)[7]
    assert.ok(meio.recorde >= 4 && meio.grupo[0].nivel > 3 && meio.resgates >= 1, `${s.name} parou em ${meio.recorde}`)
  }
})

test('escolher a fase: fica nela, não passa do recorde e volta a avançar', () => {
  const e = comGrupo(['Selene', 'Luís do TI'])
  e.grupo.slice(1).forEach((h) => M.escalar(e, h.id))
  e.melhorias = { ATQ: 60, VID: 60, DEF: 60 }
  e.recorde = 6
  assert.equal(M.irPara(e, 7), false)
  assert.equal(M.irPara(e, 2), true)
  M.avancar(e, 1200)
  assert.deepEqual([e.fase, e.recorde], [2, 6])
  assert.ok(e.resgates >= 1 && e.busca < M.BUSCA) // repetir fases também rende resgate
  M.irPara(e, 0)
  assert.equal(e.fase, 6)
  M.avancar(e, 120)
  assert.ok(e.recorde > 6)
})

test('quem cai recua e vence algumas lutas antes de tentar de novo', () => {
  const e = M.novoJogo('Xande', sementes(1))
  e.fase = e.recorde = 2
  M.irPara(e, 0)
  for (const p of e.luta.herois) p.vida = 0
  M.passo(e)
  assert.deepEqual([e.fase, e.treino, e.quedas], [1, M.TREINO, 1])
  let vitorias = 0
  for (let i = 0; i < 1e5 && e.fase === 1; i++) { const b = e.busca; M.passo(e); if (e.busca !== b) vitorias++ }
  assert.equal(vitorias, M.TREINO)
})

test('luta sem desfecho acaba no limite de tempo', () => {
  const e = M.novoJogo('Chico Tatuado', sementes(1))
  for (const p of e.luta.herois) p.a.VID = p.vida = 1e12
  for (const p of e.luta.herois) p.a.ATQ = 0
  for (let i = 0; i < (M.LIMITE_LUTA + 1) / M.PASSO; i++) M.passo(e)
  assert.equal(e.quedas, 1)
})

test('melhoria cobra sucata, e o nível para no máximo da raridade', () => {
  const e = M.novoJogo('Glênio', sementes(3))
  assert.equal(M.melhorar(e, 'ATQ'), false)
  e.sucata = 30
  assert.equal(M.melhorar(e, 'ATQ'), true)
  assert.equal(e.sucata, 5)
  Object.assign(e.grupo[0], { nivel: 19, xp: 1e9 })
  M.avancar(e, 60)
  assert.equal(e.grupo[0].nivel, 20)
})

test('save volta igual e recusa lixo', () => {
  const e = comGrupo(['Selene', 'Elis'])
  M.escalar(e, 2)
  M.avancar(e, 1200)
  M.equiparMelhores(e)
  const { estado, fora } = M.carregar(M.salvar(e, 1000), 61000)
  assert.equal(fora, 60)
  assert.equal(M.salvar(estado, 0), M.salvar(e, 0))
  assert.equal(M.carregar(M.salvar(e, 1000), 0).fora, 0) // relógio atrasado não dá prejuízo
  const ruim = (f) => { const x = JSON.parse(M.salvar(e)); f(x); return JSON.stringify(x) }
  for (const t of [null, '', '{}', 'x', '{"v":1}', ruim((x) => { x.equipe = [99] }), ruim((x) => { x.grupo[0].nome = '<b>' }), ruim((x) => { x.sucata = null }), ruim((x) => { x.grupo[0].nivel = 99 }), ruim((x) => { x.grupo[0].notas[0] = 101 }), ruim((x) => { x.mochila.push(x.mochila[0]) }), ruim((x) => { x.grupo[0].id = x.grupo[1].id }), ruim((x) => { x.mochila[0].nv = 900 })]) assert.equal(M.carregar(t), null)
})

test('save da Fase 1 é convertido sem perder progresso', () => {
  const v1 = { v: 1, heroi: 'Nina Gambiarra', qualidade: 78, notas: [80, 70, 78, 90, 60, 75], nivel: 14, xp: 50, sucata: 321, abates: 400, quedas: 3, fase: 11, recorde: 12, melhorias: { ATQ: 4, VID: 3, DEF: 2 }, t: 1000 }
  const { estado: e } = M.carregar(JSON.stringify(v1), 2000)
  const h = e.grupo[0]
  assert.deepEqual([h.nome, h.nivel, h.qualidade, e.sucata, e.recorde, e.melhorias.ATQ, e.resgates], ['Nina Gambiarra', 14, 78, 321, 12, 4, 5])
  assert.ok(M.carregar(M.salvar(e)))
})

test('save v3, de antes da escolha de fase, abre com tudo no lugar', () => {
  const e = comGrupo(['Selene'])
  M.avancar(e, 600)
  const { parada, treino, busca, ...antigo } = JSON.parse(M.salvar(e, 1000))
  const { estado } = M.carregar(JSON.stringify({ ...antigo, v: 3 }), 1000)
  assert.deepEqual([estado.v, estado.recorde, estado.sucata, estado.parada, estado.treino, estado.busca], [4, e.recorde, e.sucata, 0, 0, 0])
})

test('8 horas fora com equipe cheia são calculadas rápido', () => {
  const e = comGrupo(['Chico Tatuado', 'Selene', 'Luís do TI', 'Nina Gambiarra'])
  e.grupo.slice(1).forEach((h) => M.escalar(e, h.id))
  const t0 = Date.now()
  assert.equal(M.avancar(e, 1e9).segundos, M.LIMITE_FORA)
  assert.ok(Date.now() - t0 < 5000)
})
