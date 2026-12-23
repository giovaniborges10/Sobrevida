import test from 'node:test'
import assert from 'node:assert/strict'
import * as M from '../src/motor.js'
import * as P from '../src/partida.js'

const inicio = () => JSON.stringify({ ...JSON.parse(M.serializar(M.novoJogo('Xande', { luta: 1, item: 2, grupo: 3 }))), resgates: 12, sucata: 4000 })
const abrir = (texto) => M.restaurar(JSON.parse(texto))

// Joga com ações variadas em momentos quebrados, como uma pessoa faria.
function jogar(p, voltas) {
  for (let i = 0; i < voltas; i++) {
    P.andar(p, p.passos + 137 + (i % 7) * 31)
    const { e } = p
    if (i % 3 === 0) P.agir(p, 'resgatar')
    if (i % 4 === 1) P.agir(p, 'equiparMelhores')
    if (i % 2) P.agir(p, 'recuo', ['primeiro', 'metade', 'todos'][i % 3])
    const fora = e.grupo.find((h) => !e.equipe.includes(h.id))
    if (i % 5 === 2 && fora) P.agir(p, 'trocar', e.equipe[0], fora.id)
    if (i % 11 === 10 && fora) P.agir(p, 'dispensar', fora.id)
    if (i % 9 === 8 && e.mochila.length) P.agir(p, 'desmontar', [e.mochila[0].id])
    if (i === 20) P.agir(p, 'descartar', 'comum')
    if (i % 17 === 16) P.agir(p, 'irPara', i % 2 ? 0 : 1)
    if (i === 30) { P.agir(p, 'fabricar', 'arma'); P.agir(p, 'refinar', e.mochila[0]?.id) }
    if (i % 7 === 3) { P.agir(p, 'construir', ['Horta', 'Cisterna', 'Central de Comando'][i % 3]); P.agir(p, 'trabalhar', 'Horta', e.grupo.find((h) => !e.equipe.includes(h.id))?.id) }
    const h = e.grupo.find((x) => x.equip.botas)
    if (i % 13 === 12 && h) P.agir(p, 'desequipar', h.id, 'botas')
  }
}

test('o servidor refaz a partida e chega ao mesmo estado', () => {
  const texto = inicio()
  const p = P.criarPartida(abrir(texto))
  jogar(p, 120)
  const s = P.refazer(abrir(texto), JSON.parse(JSON.stringify(p.acoes)), p.passos)
  assert.equal(M.serializar(s.e), M.serializar(p.e))
  assert.deepEqual(s.marco, p.marco)
})

test('salvar em pedaços, com ações no meio da fase, dá o mesmo resultado', () => {
  const texto = inicio()
  const p = P.criarPartida(abrir(texto))
  let banco = { estado: texto, acoes: [] }
  let base = 0
  let enviadas = 0
  for (let i = 0; i < 25; i++) {
    jogar(p, 5)
    const novas = p.acoes.slice(enviadas).map(([n, ...a]) => [n - base, ...a])
    const s = P.refazer(abrir(banco.estado), [...banco.acoes, ...novas], p.passos - base)
    enviadas = p.acoes.length
    base += s.marco.passos
    assert.equal(P.resumo(s.marco.estado), p.marcos.get(base))
    banco = JSON.parse(JSON.stringify({ estado: s.marco.estado, acoes: P.pendentes(s) }))
  }
  const fim = P.refazer(abrir(banco.estado), banco.acoes, p.passos - base)
  assert.equal(M.serializar(fim.e), M.serializar(p.e))
})

test('ações sem sentido são recusadas ou não fazem nada', () => {
  const texto = inicio()
  for (const a of [['x'], [[5, 'sucata', 99]], [[5, 'constructor']], [[9, 'resgatar'], [5, 'resgatar']], [[500, 'resgatar']], [[-1, 'resgatar']], [[1.5, 'resgatar']]]) assert.equal(P.refazer(abrir(texto), a, 100), null)
  const nada = M.serializar(P.refazer(abrir(texto), [], 100).e)
  const inuteis = [['equipar', 99, 'arma', 1], ['equipar', 1, '__proto__', 1], ['desequipar', 1, 'constructor'], ['recuo', 'toString'], ['escalar', 77], ['tirar', 1], ['trocar', 1, 1], ['dispensar', 1], ['ascender', null], ['desmontar', 'tudo'], ['desmontar', [null, {}]], ['descartar', 'x'], ['irPara', 99], ['irPara', -1], ['irPara', '1'], ['irPara', 0.5], ['fabricar', 'x'], ['refinar', 'x'], ['combinar', [1, 1, 1, 1]], ['combinar', 'x'], ['combinarTodos', 'reliquia'], ['combinarTodos', '__proto__'], ['darPet', 1, 99], ['tirarPet', 1], ['treinarPet', null], ['soltarPet', {}], ['construir', 'Muros'], ['construir', '__proto__'], ['trabalhar', 'Horta', 1], ['pesquisar', 'toString']]
  assert.equal(M.serializar(P.refazer(abrir(texto), inuteis.map((a) => [50, ...a]), 100).e), nada)
})

test('regras mudaram? suba VERSAO em src/partida.js e atualize este valor', () => {
  const p = P.criarPartida(abrir(inicio()))
  jogar(p, 60)
  assert.deepEqual([P.VERSAO, P.resumo(M.serializar(p.e))], [31, 'f98f64ba4501d986'])
})
