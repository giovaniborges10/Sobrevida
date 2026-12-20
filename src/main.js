import * as M from './motor.js'
import * as I from './itens.js'
import { HABILIDADES } from './habilidades.js'
import { desenhar, heroi } from './cena.js'

const CHAVE = 'sobrevida-fase1' // mantém a chave antiga: o motor converte o save da Fase 1
const $ = (id) => document.getElementById(id)
const fmt = (n) => (n < 1e4 ? Math.floor(n).toLocaleString('pt-BR') : Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(n))
const pct = (n) => n.toFixed(1).replace('.', ',').replace(',0', '') + '%'
const texto = (id, s) => { const el = $(id); if (el.textContent !== s) el.textContent = s }
const tempo = (s) => { const m = Math.floor(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min` }
const ROTULOS = { VID: 'Vida', ATQ: 'Ataque', DEF: 'Defesa', VEL: 'Velocidade', CRT: 'Crítico', RES: 'Resistência' }
const CATEGORIAS = { arma: 'Armas', cabeca: 'Cabeça', peito: 'Peito', botas: 'Botas', acessorio: 'Acessórios' }

let e = null
let aba = 'equipe'
let escolhido = null // sobrevivente aberto na aba Equipe
let filtro = ''
let velocidade = 1
let ultimo = Date.now()
let sobra = 0
const c = $('tela').getContext('2d')

// ---------- Pedaços de HTML ----------

const rar = (x) => I.RARIDADES.get(x.raridade)
const retrato = (h) => `<canvas width="100" height="120" data-retrato="${h.id}" aria-hidden="true"></canvas>`
const botao = (acao, rotulo, dados = {}, extra = '') => `<button type="button" data-a="${acao}" data-k="${acao}${Object.values(dados).join('-')}" ${Object.entries(dados).map(([k, v]) => `data-${k}="${v}"`).join(' ')} ${extra}>${rotulo}</button>`
const tipoItem = (it) => { const b = I.CATALOGO.get(it.nome); return b.categoria === 'arma' ? b.tipo : b.categoria === 'acessorio' ? 'Acessório' : `${CATEGORIAS[b.categoria]}, ${b.tipo.toLowerCase()}` }

function bonus(it) {
  const b = I.bonusItem({ ...it, afixos: [] })
  const partes = Object.keys(ROTULOS).filter((k) => b[k]).map((k) => `+${Math.round(b[k])}${k === 'RES' ? '' : '%'} ${ROTULOS[k].toLowerCase()}`)
  return `<li>${partes.join(', ')}</li>${it.afixos.map(([k, v]) => `<li class="afixo">${I.AFIXOS[k].texto(v)}</li>`).join('')}`
}
const item = (it, lado) => `<div class="item" style="--c:${rar(it).color}"><div><b>${it.nome}</b><div class="mut">${rar(it).name} · ${tipoItem(it)} · Qualidade ${it.q} · nível ${it.nv}</div><ul>${bonus(it)}</ul></div><div>${lado}</div></div>`
const diferenca = (n) => (Math.abs(n) < 0.5 ? '<span class="mut">igual</span>' : `<span class="${n > 0 ? 'mais' : 'menos'}">${n > 0 ? '+' : '−'}${fmt(Math.abs(n))} de poder</span>`)

// ---------- Abas ----------

const ABAS = {
  equipe: ['Equipe', () => 0, () => {
    const time = M.membros(e)
    const h = time.find((x) => x.id === escolhido) ?? time[0]
    escolhido = h.id
    const a = M.atributos(e, h)
    const q = I.faixa(h.qualidade)
    const cartoes = time.map((x) => `<button type="button" data-a="abrir" data-k="abrir${x.id}" data-id="${x.id}" aria-pressed="${x === h}" style="--c:${rar(x).color}">${retrato(x)}<b>${x.nome}</b><small>Nível ${x.nivel}</small><span class="barra vida"><i data-vida="${x.id}"></i></span></button>`)
    while (cartoes.length < M.EQUIPE_MAX) cartoes.push(`<button type="button" class="vazio" data-a="aba" data-k="vaga${cartoes.length}" data-v="grupo">Vaga livre</button>`)
    const slots = Object.entries(I.SLOTS).map(([s, nome]) => {
      const it = h.equip[s]
      const melhor = Math.max(0, ...M.servem(e, h, s).map((x) => M.ganhoDePoder(e, h, s, x)))
      const inicial = s === 'arma' ? `${M.ficha(h).weapon} <span class="mut">(inicial)</span>` : '<span class="mut">Vazio</span>'
      return `<button type="button" data-a="slot" data-k="slot${s}" data-s="${s}" ${it ? `style="--c:${rar(it).color}"` : ''}><span class="mut">${nome}</span><span>${it ? `<b>${it.nome}</b> <span class="mut">${rar(it).name}, Q${it.q}</span>` : inicial}</span>${melhor > 0.5 ? '<span class="mais">Há melhor</span>' : '<span></span>'}</button>`
    }).join('')
    return `<div class="linha"><h2>Equipe</h2>${botao('melhores', 'Equipar os melhores itens', {}, 'class="forte"')}</div>
      <div class="time">${cartoes.join('')}</div>
      <div class="detalhe"><div>
        <div class="linha"><div><h2 class="r" style="--c:${rar(h).color}">${h.nome}</h2><p class="mut">${M.FUNCOES[M.funcao(h)]}, ${rar(h).name}</p></div><div class="qual" style="color:${q.color}"><b>${h.qualidade}</b><span>${q.name}</span></div></div>
        <p class="linha mut" style="margin-top:10px"><span>Nível ${h.nivel} de ${M.nivelMaximo(h)}</span><span data-xpt="${h.id}"></span></p><div class="barra"><i data-xp="${h.id}"></i></div>
        <dl class="atributos">${Object.entries(ROTULOS).map(([k, n]) => `<div><dt>${n}</dt><dd>${k === 'CRT' ? pct(a.CRT) : fmt(a[k])}</dd></div>`).join('')}</dl>
        <p class="mut"><b>${M.ficha(h).skill.split(':')[0]}:</b> ${HABILIDADES[h.nome].efeito}.</p>
        <p class="mut" style="margin-top:6px">${a.perto ? 'Luta de perto' : 'Ataca de longe'}, acerta ${a.alvos} ${a.alvos > 1 ? 'alvos' : 'alvo'} por golpe. Poder ${fmt(M.poder(e, h))}.</p>
        <div class="acoes">${botao('tirar', 'Tirar da equipe', { id: h.id }, time.length < 2 ? 'disabled' : '')}</div>
      </div><div class="slots">${slots}</div></div>`
  }],

  grupo: ['Grupo', () => e.resgates, () => {
    const cheio = e.grupo.length >= M.GRUPO_MAX
    const ordem = [...e.grupo].sort((a, b) => e.equipe.includes(b.id) - e.equipe.includes(a.id) || M.poder(e, b) - M.poder(e, a))
    return `<div class="linha"><div><h2>Grupo</h2><p class="mut">${e.grupo.length} de ${M.GRUPO_MAX} sobreviventes. Novos aparecem a cada 2 fases inéditas e, às vezes, em fases já vencidas.</p></div>
      ${botao('resgatar', cheio ? 'Grupo cheio' : e.resgates ? `Resgatar (${e.resgates})` : 'Nenhum resgate agora', {}, `class="forte" ${e.resgates && !cheio ? '' : 'disabled'}`)}</div>
      <div class="lista">${ordem.map((h) => {
        const dentro = e.equipe.includes(h.id)
        const iguais = M.copias(e, h).length
        const entrar = dentro ? botao('tirar', 'Tirar', { id: h.id }, e.equipe.length < 2 ? 'disabled' : '') : botao('entrar', e.equipe.length < M.EQUIPE_MAX ? 'Colocar na equipe' : 'Trocar por alguém', { id: h.id })
        return `<article class="cartao" style="--c:${rar(h).color}">${retrato(h)}<div><h3>${h.nome}</h3><p class="mut">${M.FUNCOES[M.funcao(h)]} · ${rar(h).name}<br>Qualidade ${h.qualidade} · nível ${h.nivel} · poder ${fmt(M.poder(e, h))}${M.podeSubir(h) && iguais > 1 ? `<br>${iguais} de 3 cópias para ascender` : ''}</p>
          <div class="acoes">${entrar}${M.podeSubir(h) && iguais > 2 ? botao('ascender', 'Ascender', { id: h.id }, 'class="forte"') : ''}${dentro ? '' : botao('dispensar', 'Dispensar', { id: h.id })}</div></div></article>`
      }).join('')}</div>`
  }],

  mochila: ['Mochila', () => 0, () => {
    const lista = e.mochila.filter((it) => !filtro || I.CATALOGO.get(it.nome).categoria === filtro).sort((a, b) => rar(b).i - rar(a).i || I.forcaItem(b) - I.forcaItem(a))
    const opcoes = ['', 'sucata', 'comum', 'incomum', 'raro'].map((r) => `<option value="${r}" ${r === e.descartar ? 'selected' : ''}>${r ? `até ${I.RARIDADES.get(r).name}` : 'nada'}</option>`).join('')
    const fracos = lista.filter((it) => rar(it).i <= 1)
    return `<div class="linha"><div><h2>Mochila</h2><p class="mut">${e.mochila.length} de ${M.MOCHILA_MAX} itens. Quando enche, o mais fraco vira sucata.</p></div>
      <label class="mut">Desmontar ao achar: <select data-descartar data-k="descartar">${opcoes}</select></label></div>
      <div class="filtros">${botao('filtro', 'Tudo', { v: '' }, `aria-pressed="${!filtro}"`)}${Object.entries(CATEGORIAS).map(([k, n]) => botao('filtro', n, { v: k }, `aria-pressed="${filtro === k}"`)).join('')}</div>
      ${fracos.length ? `<div class="acoes">${botao('limpar', `Desmontar ${fracos.length} de Sucata e Comum`)}</div>` : ''}
      ${lista.length ? `<div class="lista">${lista.map((it) => item(it, botao('desmontar', `Desmontar<br><span class="mut">+${fmt(I.valorSucata(it))}</span>`, { id: it.id }))).join('')}</div>` : '<p class="mut" style="margin-top:20px">Nada por aqui. Os zumbis às vezes deixam itens, e os Blindados sempre deixam um.</p>'}`
  }],

  melhorias: ['Melhorias', () => 0, () => `<h2>Melhorias</h2><p class="mut">Valem para a equipe inteira.</p>
      <div class="melhorias">${Object.entries(M.MELHORIAS).map(([k, m]) => botao('melhorar', `<span>${m.nome}<small>+6% de ${ROTULOS[k].toLowerCase()}, nível ${e.melhorias[k]}</small></span><b>${fmt(M.custo(e, k))}</b>`, { m: k }, `class="forte" data-preco="${M.custo(e, k)}"`)).join('')}</div>
      <h2>Partida</h2><p class="mut">A velocidade é só para teste. Com a aba fechada, o jogo continua por até 8 horas.</p>
      <div class="acoes">${botao('velocidade', `Velocidade ${velocidade}×`)}${botao('recomecar', 'Recomeçar do zero')}</div>`],
}

// ---------- Ações ----------

const ACOES = {
  aba: ({ v }) => { aba = v },
  abrir: ({ id }) => { escolhido = Number(id) },
  slot: ({ s }) => abrirSlot(s),
  melhores: () => { const n = M.equiparMelhores(e); recado(n ? `${n} ${n > 1 ? 'itens equipados' : 'item equipado'}` : 'A equipe já usa os melhores itens') },
  resgatar: () => { const h = M.resgatar(e); if (h) mostrarAchado(h, 'Sobrevivente resgatado') },
  entrar: ({ id }) => { if (!M.escalar(e, Number(id))) abrirTroca(Number(id)) },
  trocar: ({ sai, entra }) => { M.trocar(e, Number(sai), Number(entra)); escolhido = Number(entra); $('caixa').close() },
  tirar: ({ id }) => M.tirar(e, Number(id)),
  ascender: async ({ id }) => {
    const h = M.doGrupo(e, Number(id))
    if (await perguntar('Ascender?', `3 cópias de ${h.nome} viram uma só, de raridade maior. Os itens das outras voltam para a mochila.`, 'Ascender')) {
      const novo = M.ascender(e, h.id)
      if (novo) mostrarAchado(novo, 'Ascensão')
    }
  },
  dispensar: async ({ id }) => {
    const h = M.doGrupo(e, Number(id))
    if (await perguntar(`Dispensar ${h.nome}?`, `Você recebe ${fmt(M.valorDispensa(e, h))} de sucata e não dá para desfazer.`, 'Dispensar')) M.dispensar(e, h.id)
  },
  filtro: ({ v }) => { filtro = v },
  desmontar: async ({ id }) => {
    const it = e.mochila.find((x) => x.id === Number(id))
    if (it && (rar(it).i < 4 || (await perguntar(`Desmontar ${it.nome}?`, `É um item ${rar(it).name} e não dá para desfazer.`, 'Desmontar')))) recado(`+${fmt(M.desmontar(e, [it.id]))} de sucata`)
  },
  limpar: () => recado(`+${fmt(M.desmontar(e, e.mochila.filter((it) => rar(it).i <= 1 && (!filtro || I.CATALOGO.get(it.nome).categoria === filtro)).map((it) => it.id)))} de sucata`),
  melhorar: ({ m }) => M.melhorar(e, m),
  equipar: ({ s, id }) => { M.equipar(e, M.doGrupo(e, escolhido), s, Number(id)); $('caixa').close() },
  desequipar: ({ s }) => { M.desequipar(e, M.doGrupo(e, escolhido), s); $('caixa').close() },
  velocidade: () => { velocidade = { 1: 3, 3: 10, 10: 1 }[velocidade] },
  recomecar: async () => {
    if (await perguntar('Recomeçar do zero?', 'Você perde todos os sobreviventes, itens e progresso.', 'Apagar e recomeçar')) {
      localStorage.removeItem(CHAVE)
      mostrarEscolha()
    }
  },
}
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-a]')
  if (!b || b.disabled || !e) return
  await ACOES[b.dataset.a](b.dataset)
  if (!e) return
  painel(true)
  guardar()
})
document.addEventListener('change', (ev) => {
  if (e && ev.target.matches('[data-descartar]')) { e.descartar = ev.target.value; guardar() }
})

function abrirCaixa(html) {
  $('caixac').innerHTML = html
  retratos($('caixac'))
  if (!$('caixa').open) $('caixa').showModal()
}
function abrirSlot(s) {
  const h = M.doGrupo(e, escolhido)
  const atual = h.equip[s]
  const lista = M.servem(e, h, s).map((it) => [it, M.ganhoDePoder(e, h, s, it)]).sort((a, b) => b[1] - a[1])
  abrirCaixa(`<h2>${I.SLOTS[s]} de ${h.nome}</h2>${atual ? item(atual, botao('desequipar', 'Tirar', { s })) : '<p>Nada equipado.</p>'}
    <div class="lista">${lista.map(([it, g]) => item(it, `${diferenca(g)}<br>${botao('equipar', 'Equipar', { s, id: it.id }, g > 0 ? 'class="forte"' : '')}`)).join('') || `<p>Nenhum item da mochila serve para ${M.FUNCOES[M.funcao(h)]} aqui.</p>`}</div>`)
}
const abrirTroca = (entra) => abrirCaixa(`<h2>Quem sai da equipe?</h2><p>${M.doGrupo(e, entra).nome} entra no lugar. Cada um mantém os próprios itens.</p>
  <div class="lista">${M.membros(e).map((h) => `<article class="cartao" style="--c:${rar(h).color}">${retrato(h)}<div><h3>${h.nome}</h3><p class="mut">${M.FUNCOES[M.funcao(h)]} · poder ${fmt(M.poder(e, h))}</p></div>${botao('trocar', 'Trocar', { sai: h.id, entra })}</article>`).join('')}</div>`)
function mostrarAchado(h, titulo) {
  const q = I.faixa(h.qualidade)
  abrirCaixa(`<div class="achado" style="--c:${rar(h).color}"><p>${titulo}</p>${retrato(h)}<h2>${h.nome}</h2><p><b class="r">${rar(h).name}</b>, ${rar(h).title}<br>${M.FUNCOES[M.funcao(h)]}</p><div class="nota" style="color:${q.color}">${h.qualidade}</div><p>Qualidade: ${q.name}</p>
    <p style="margin-top:12px">${M.ficha(h).story}</p><p style="margin-top:8px">${e.equipe.includes(h.id) ? 'Está na equipe.' : 'Está no grupo, esperando uma vaga.'}</p>
    ${titulo !== 'Ascensão' && e.resgates && e.grupo.length < M.GRUPO_MAX ? `<div class="acoes" style="justify-content:center">${botao('resgatar', `Resgatar outro (${e.resgates})`, {}, 'class="forte"')}</div>` : ''}</div>`)
}
function perguntar(titulo, detalhe, sim) {
  texto('perguntat', titulo)
  texto('perguntad', detalhe)
  texto('perguntas', sim)
  const d = $('pergunta')
  d.returnValue = ''
  d.showModal()
  return new Promise((ok) => d.addEventListener('close', () => ok(d.returnValue === 'sim'), { once: true }))
}
let recadoFim
function recado(s) {
  texto('recado', s)
  clearTimeout(recadoFim)
  recadoFim = setTimeout(() => texto('recado', ''), 2500)
}

// ---------- Redesenho do painel ----------

let desenhado = ''
let apertando = false // não troca o HTML no meio de um clique
addEventListener('pointerdown', () => { apertando = true }, true)
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => setTimeout(() => { apertando = false }), true)

function retratos(onde) {
  for (const t of onde.querySelectorAll('[data-retrato]')) heroi(t.getContext('2d'), 32, 112, M.doGrupo(e, Number(t.dataset.retrato)))
}

function painel(ja) {
  const marca = `${e.rev} ${aba}`
  const ocupado = apertando || document.activeElement?.tagName === 'SELECT'
  if (ja || (marca !== desenhado && !ocupado)) {
    desenhado = marca
    const foco = document.activeElement?.closest?.('#painel, #abas') ? document.activeElement.dataset.k : null
    $('abas').innerHTML = Object.entries(ABAS).map(([k, [n, conta]]) => botao('aba', n + (conta() ? `<i>${conta()}</i>` : ''), { v: k }, `aria-current="${k === aba}"`)).join('')
    $('painel').innerHTML = ABAS[aba][2]()
    retratos($('painel'))
    if (foco) document.querySelector(`main [data-k="${foco}"]`)?.focus({ preventScroll: true })
    texto('poder', fmt(M.membros(e).reduce((s, h) => s + M.poder(e, h), 0)))
  }
  aoVivo()
}

function aoVivo() {
  const l = e.luta
  texto('fase', 'Setor ' + M.nomeFase(e.fase))
  texto('zona', M.zona(e.fase))
  texto('resto', `${l.espera.length + l.zumbis.length} de ${l.total} zumbis`)
  texto('recorde', 'Recorde ' + M.nomeFase(e.recorde))
  texto('sucata', fmt(e.sucata))
  for (const p of l.herois) {
    const v = document.querySelector(`[data-vida="${p.h.id}"]`)
    if (v) v.style.transform = `scaleX(${Math.max(0, p.vida) / p.a.VID})`
    const x = document.querySelector(`[data-xp="${p.h.id}"]`)
    if (!x) continue
    const cheio = p.h.nivel >= M.nivelMaximo(p.h)
    x.style.transform = `scaleX(${cheio ? 1 : p.h.xp / M.xpProximo(p.h.nivel)})`
    document.querySelector(`[data-xpt="${p.h.id}"]`).textContent = cheio ? 'Nível máximo' : `${fmt(p.h.xp)} / ${fmt(M.xpProximo(p.h.nivel))} XP`
  }
  for (const b of document.querySelectorAll('[data-preco]')) b.disabled = e.sucata < Number(b.dataset.preco)
}

// ---------- Início, tempo e save ----------

function guardar() {
  if (!e) return
  try { localStorage.setItem(CHAVE, M.salvar(e, ultimo)) } catch { /* sem espaço ou modo privado: segue sem salvar */ }
}

function mostrarEscolha() {
  e = null
  $('jogo').hidden = true
  $('escolha').hidden = false
  $('lista').innerHTML = M.INICIAIS.map((s, i) => `<button type="button" data-inicial="${i}"><canvas width="100" height="120" aria-hidden="true"></canvas><div><h3>${s.name}</h3><small>${M.FUNCOES[s.role]}</small><span><b>${s.skill.split(':')[0]}:</b> ${HABILIDADES[s.name].efeito}</span></div></button>`).join('')
  $('lista').querySelectorAll('button').forEach((b, i) => {
    const s = M.INICIAIS[i]
    heroi(b.firstChild.getContext('2d'), 32, 112, { id: 0, nome: s.name, equip: {} })
    b.onclick = () => { comecar(M.novoJogo(s.name)); guardar() }
  })
}

function comecar(estado) {
  e = estado
  aba = 'equipe'
  escolhido = null
  ultimo = Date.now()
  sobra = 0
  $('escolha').hidden = true
  $('jogo').hidden = false
  painel(true)
  scrollTo(0, 0)
}

function recuperar(segundos) {
  const g = M.avancar(e, segundos)
  e.eventos.length = 0
  if (segundos >= 60) {
    texto('voltat', `Sua equipe lutou por ${tempo(g.segundos)}${segundos > M.LIMITE_FORA ? ', o máximo por ausência' : ''}.`)
    $('ganhos').innerHTML = [['Zumbis abatidos', g.abates], ['Sucata', g.sucata], ['Itens achados', g.itens], ['Resgates', g.resgates], ['Fases novas', g.recorde]].map(([n, v]) => `<div><dt>${n}</dt><dd>+${fmt(v)}</dd></div>`).join('')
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
  desenhar(c, e, t / 1000, dt, fmt)
  if (t - painelEm > 200) { painelEm = t; painel() }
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
