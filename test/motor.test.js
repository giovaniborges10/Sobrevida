import test from 'node:test'
import assert from 'node:assert/strict'
import * as M from '../src/motor.js'

const sorteio = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646

test('há um sobrevivente inicial de cada função', () => {
  assert.deepEqual(new Set(M.INICIAIS.map((s) => s.role)), new Set(Object.keys(M.FUNCOES)))
})

test('atributos seguem a fórmula da Wiki', () => {
  const e = M.recrutar('Luís do TI', sorteio(1))
  e.notas = [50, 50, 50, 50, 50, 50]
  const a = M.atributos(e)
  assert.deepEqual(Object.values(a).map(Math.round), [650, 90, 20, 105, 12, 20])
  e.notas[1] = 100
  assert.equal(Math.round(M.atributos(e).ATQ), 117)
})

test('toda função passa do começo e continua progredindo', () => {
  for (const s of M.INICIAIS) {
    const e = M.recrutar(s.name, sorteio(7))
    M.avancar(e, 600, sorteio(8))
    assert.ok(e.recorde >= 4, `${s.name} parou em ${e.recorde}`)
    assert.ok(e.nivel > 3 && e.sucata > 0)
  }
})

test('melhoria cobra sucata e aumenta o atributo', () => {
  const e = M.recrutar('Xande', sorteio(3))
  assert.equal(M.melhorar(e, 'ATQ'), false)
  e.sucata = 30
  const antes = e.luta.a.ATQ
  assert.equal(M.melhorar(e, 'ATQ'), true)
  assert.equal(e.sucata, 5)
  assert.ok(e.luta.a.ATQ > antes)
})

test('nível para no máximo da raridade', () => {
  const e = M.recrutar('Glênio', sorteio(3))
  e.nivel = 19
  e.xp = 1e9
  M.avancar(e, 60, sorteio(4))
  assert.equal(e.nivel, 20)
})

test('save volta igual, conta o tempo fora e recusa lixo', () => {
  const e = M.recrutar('Selene', sorteio(5))
  M.avancar(e, 120, sorteio(6))
  const { estado, fora } = M.carregar(M.salvar(e, 1000), 61000)
  assert.equal(fora, 60)
  assert.equal(estado.xp, e.xp)
  assert.equal(M.carregar(M.salvar(e, 1000), 0).fora, 0) // relógio atrasado não dá prejuízo
  for (const ruim of [null, '', '{}', 'x', '{"v":1}']) assert.equal(M.carregar(ruim), null)
})

test('o tempo fora é limitado a 8 horas', () => {
  const e = M.recrutar('Xande', sorteio(5))
  const t0 = Date.now()
  assert.equal(M.avancar(e, 1e9, sorteio(2)).segundos, M.LIMITE_FORA)
  assert.ok(Date.now() - t0 < 5000)
})
