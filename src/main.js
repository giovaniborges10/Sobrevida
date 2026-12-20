import * as M from './motor.js'
import { desenhar, heroi } from './cena.js'

const CHAVE = 'sobrevida-fase1'
const $ = (id) => document.getElementById(id)
const fmt = (n) => (n < 1e4 ? Math.floor(n).toLocaleString('pt-BR') : Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(n))
const texto = (id, s) => { const el = $(id); if (el.textContent !== s) el.textContent = s }
const tempo = (s) => { const m = Math.floor(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min` }
const ROTULOS = { VID: 'Vida', ATQ: 'Ataque', DEF: 'Defesa', VEL: 'Velocidade', CRT: 'Crítico', RES: 'Resistência' }

let e = null
let velocidade = 1
let ultimo = Date.now()
let sobra = 0
const c = $('tela').getContext('2d')

function guardar() {
  if (!e) return
  try { localStorage.setItem(CHAVE, M.salvar(e, ultimo)) } catch { /* sem espaço ou modo privado: segue sem salvar */ }
}

function mostrarEscolha() {
  e = null
  $('jogo').hidden = true
  $('escolha').hidden = false
  $('lista').replaceChildren(...M.INICIAIS.map((s) => {
    const b = document.createElement('button')
    b.type = 'button'
    const t = Object.assign(document.createElement('canvas'), { width: 100, height: 120 })
    heroi(t.getContext('2d'), 30, 110, s.role)
    const d = document.createElement('div')
    d.innerHTML = `<h3>${s.name}</h3><small>${M.FUNCOES[s.role]}</small><span><b>${M.ESTILO[s.role].habilidade}:</b> ${M.ESTILO[s.role].efeito}</span>`
    b.append(t, d)
    b.onclick = () => { comecar(M.recrutar(s.name)); guardar() }
    return b
  }))
}

function comecar(estado) {
  e = estado
  ultimo = Date.now()
  sobra = 0
  $('escolha').hidden = true
  $('jogo').hidden = false
  const f = M.funcao(e)
  const q = M.faixa(e.qualidade)
  texto('nome', e.heroi)
  texto('funcao', `${M.FUNCOES[f]}, Comum`)
  texto('qual', String(e.qualidade))
  texto('faixa', q.name)
  $('qual').parentElement.style.color = q.color
  texto('hab', M.ESTILO[f].habilidade + ':')
  texto('habd', M.ESTILO[f].efeito)
  painel()
  window.scrollTo(0, 0)
}

$('atributos').innerHTML = Object.entries(ROTULOS).map(([k, n]) => `<div><dt>${n}</dt><dd id="a-${k}"></dd></div>`).join('')
for (const k in M.MELHORIAS) {
  const b = document.createElement('button')
  b.type = 'button'
  b.id = 'm-' + k
  b.innerHTML = `<span>${M.MELHORIAS[k].nome}<small>+6% de ${ROTULOS[k]} · nível <i id="mn-${k}"></i></small></span><b id="mc-${k}"></b>`
  b.onclick = () => { if (M.melhorar(e, k)) { painel(); guardar() } }
  $('melhorias').append(b)
}

function painel() {
  const l = e.luta
  texto('fase', 'Setor ' + M.nomeFase(e.fase))
  texto('zona', M.zona(e.fase))
  texto('resto', `${l.espera.length + l.zumbis.length} de ${l.total} zumbis`)
  texto('recorde', 'Recorde ' + M.nomeFase(e.recorde))
  const max = M.nivelMaximo(e)
  const cheio = e.nivel >= max
  texto('nivel', `Nível ${e.nivel} de ${max}`)
  texto('xp', cheio ? 'Nível máximo' : `${fmt(e.xp)} / ${fmt(M.xpProximo(e.nivel))} XP`)
  $('xpb').style.transform = `scaleX(${cheio ? 1 : e.xp / M.xpProximo(e.nivel)})`
  for (const k in ROTULOS) texto('a-' + k, k === 'CRT' ? l.a.CRT.toFixed(1).replace('.', ',') + '%' : fmt(l.a[k]))
  texto('sucata', fmt(e.sucata))
  for (const k in M.MELHORIAS) {
    const p = M.custo(e, k)
    texto('mn-' + k, String(e.melhorias[k]))
    texto('mc-' + k, fmt(p))
    $('m-' + k).disabled = e.sucata < p
  }
}

$('veloc').onclick = () => { velocidade = { 1: 3, 3: 10, 10: 1 }[velocidade]; rotuloVeloc() }
const rotuloVeloc = () => texto('veloc', `Velocidade ${velocidade}×`)
rotuloVeloc()

$('novo').onclick = () => { $('apagar').returnValue = ''; $('apagar').showModal() }
$('apagar').onclose = () => {
  if ($('apagar').returnValue !== 'sim') return
  localStorage.removeItem(CHAVE)
  mostrarEscolha()
}

function recuperar(segundos) {
  const g = M.avancar(e, segundos)
  e.eventos.length = 0
  if (segundos >= 60) {
    texto('voltat', `Seu sobrevivente lutou por ${tempo(g.segundos)}${segundos > M.LIMITE_FORA ? ', o máximo por ausência' : ''}.`)
    $('ganhos').innerHTML = [['Zumbis abatidos', g.abates], ['Sucata', g.sucata], ['Níveis', g.nivel], ['Fases novas', g.recorde]].map(([n, v]) => `<div><dt>${n}</dt><dd>+${fmt(v)}</dd></div>`).join('')
    if (!$('volta').open) $('volta').showModal()
  }
  guardar()
}

let quadroAntes = 0
let painelEm = 0
function quadro(t) {
  requestAnimationFrame(quadro)
  const dt = Math.min(0.1, (t - quadroAntes) / 1000)
  quadroAntes = t
  if (!e) return
  const agora = Date.now()
  const real = Math.max(0, (agora - ultimo) / 1000)
  ultimo = agora
  if (real > 5) recuperar(real) // aba escondida ou computador suspenso
  else {
    sobra += real * velocidade
    while (sobra >= M.PASSO) { M.passo(e); sobra -= M.PASSO }
  }
  desenhar(c, e, M.funcao(e), t / 1000, dt, fmt)
  if (t - painelEm > 100) { painelEm = t; painel() }
}

const salvo = M.carregar(localStorage.getItem(CHAVE))
if (salvo) {
  comecar(salvo.estado)
  if (salvo.fora > 1) recuperar(salvo.fora)
} else mostrarEscolha()
setInterval(guardar, 5000)
addEventListener('pagehide', guardar)
document.addEventListener('visibilitychange', () => document.hidden && guardar())
requestAnimationFrame(quadro)
