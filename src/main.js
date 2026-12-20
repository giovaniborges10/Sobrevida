import * as M from './motor.js'
import * as P from './partida.js'
import * as I from './itens.js'
import * as Pt from './pets.js'
import { HABILIDADES } from './habilidades.js'
import { desenhar, CENA } from './cena.js'
import { retrato as pintarRetrato, retratoPet, icone, iconeDoItem, vestirPagina, RETRATO } from './pixel.js'
import { cenario } from './cenario.js'
import { auth, pedir, criarEnvio } from './nuvem.js'

const CHAVE = 'sobrevida-fase1' // mantém a chave antiga: o motor converte o save da Fase 1
const $ = (id) => document.getElementById(id)
const fmt = (n) => (n < 1e4 ? Math.floor(n).toLocaleString('pt-BR') : Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(n))
const pct = (n) => n.toFixed(1).replace('.', ',').replace(',0', '') + '%'
const texto = (id, s) => { const el = $(id); if (el.textContent !== s) el.textContent = s }
const tempo = (s) => { const m = Math.floor(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min` }
const ROTULOS = { VID: 'Vida', ATQ: 'Ataque', DEF: 'Defesa', VEL: 'Velocidade', CRT: 'Crítico', RES: 'Resistência' }
const FORMAS = { muralha: 'escudo', medico: 'pistola', atirador: 'pistola', retalhador: 'taco', engenheiro: 'pistola', batedor: 'faca' } // armas iniciais
const CATEGORIAS = { arma: 'Armas', cabeca: 'Cabeça', peito: 'Peito', botas: 'Botas', acessorio: 'Acessórios' }

let partida = null
let e = null // o estado da partida aberta
let conta = null // { email, enviar } quando a pessoa entrou
const agir = (nome, ...args) => P.agir(partida, nome, ...args)
let aba = 'equipe'
let escolhido = null // sobrevivente aberto na aba Equipe
let filtro = ''
let velocidade = 1
let ultimo = Date.now()
let sobra = 0
vestirPagina()
Object.assign($('tela'), { width: CENA.largura, height: CENA.altura })
const c = $('tela').getContext('2d')

// ---------- Pedaços de HTML ----------

const rar = (x) => I.RARIDADES.get(x.raridade)
const retrato = (h) => `<canvas class="retrato" width="${RETRATO}" height="${RETRATO}" data-retrato="${h.nome}" aria-hidden="true"></canvas>`
const desenho = (nome) => `<canvas class="icone" width="24" height="24" data-icone="${nome}" aria-hidden="true"></canvas>`
const botao = (acao, rotulo, dados = {}, extra = '') => `<button type="button" data-a="${acao}" data-k="${acao}${Object.values(dados).join('-')}" ${Object.entries(dados).map(([k, v]) => `data-${k}="${v}"`).join(' ')} ${extra}>${rotulo}</button>`
const tipoItem = (it) => { const b = I.CATALOGO.get(it.nome); return b.categoria === 'arma' ? b.tipo : b.categoria === 'acessorio' ? 'Acessório' : `${CATEGORIAS[b.categoria]}, ${b.tipo.toLowerCase()}` }

function bonus(it) {
  const b = I.bonusItem({ ...it, afixos: [] })
  const partes = Object.keys(ROTULOS).filter((k) => b[k]).map((k) => `+${Math.round(b[k])}${k === 'RES' ? '' : '%'} ${ROTULOS[k].toLowerCase()}`)
  return `<li>${partes.join(', ')}</li>${it.afixos.map(([k, v]) => `<li class="afixo">${I.AFIXOS[k].texto(v)}</li>`).join('')}`
}
const item = (it, lado) => `<div class="item" style="--c:${rar(it).color}">${desenho(iconeDoItem(it))}<div><b>${it.nome}</b><div class="mut">${rar(it).name} · ${tipoItem(it)} · Qualidade ${it.q} · nível ${it.nv}</div><ul>${bonus(it)}</ul></div><div>${lado}</div></div>`
const fotoPet = (nome) => `<canvas class="retrato" width="${RETRATO}" height="${RETRATO}" data-pet="${nome}" aria-hidden="true"></canvas>`
const petsTodos = () => [...e.pets, ...e.grupo.filter((h) => h.pet).map((h) => h.pet)]
const donoDe = (pet) => e.grupo.find((h) => h.pet === pet)
const familia = (pet) => Pt.FAMILIAS[Pt.PETS.get(pet.nome).familia].nome
function cartaoPet(pet, lado) {
  return `<article class="cartao" style="--c:${rar(pet).color}">${fotoPet(pet.nome)}<div><h3>${pet.nome}</h3><p class="mut">${familia(pet)} · ${rar(pet).name} · Qualidade ${pet.q} · nível ${pet.nv} de ${Pt.NIVEL_MAX}</p>
    <ul class="efeitos"><li>${Pt.textoPet(pet)}.</li><li class="afixo">${Pt.textoSecundario(pet)}.</li></ul><div class="acoes">${lado}</div></div></article>`
}
const treino = (p) => (p.nv < Pt.NIVEL_MAX ? botao('treinarPet', `Treinar<br><span class="mut">${fmt(Pt.custoTreino(p, e.recorde))}</span>`, { id: p.id }, `class="forte" data-preco="${Pt.custoTreino(p, e.recorde)}"`) : '<span class="mut">Nível máximo</span>')
const reforco = (it) => (M.oficinaAberta(e) && it.nv < e.recorde ? botao('reforcar', `Reforçar (nível ${e.recorde})<br><span class="mut">${fmt(M.custoReforco(e, it))} de sucata</span>`, { id: it.id }, `data-preco="${M.custoReforco(e, it)}"`) : '')
const diferenca = (n) => (Math.abs(n) < 0.5 ? '<span class="mut">igual</span>' : `<span class="${n > 0 ? 'mais' : 'menos'}">${n > 0 ? '+' : '−'}${fmt(Math.abs(n))} de poder</span>`)

// ---------- Abas ----------

const ABAS = {
  equipe: ['Equipe', () => 0, () => {
    const time = M.membros(e)
    const h = time.find((x) => x.id === escolhido) ?? time[0]
    escolhido = h.id
    const a = M.atributos(e, h)
    const q = I.faixa(h.qualidade)
    const slots = Object.entries(I.SLOTS).map(([s, nome]) => {
      const it = h.equip[s]
      const melhor = Math.max(0, ...M.servem(e, h, s).map((x) => M.ganhoDePoder(e, h, s, x)))
      const inicial = s === 'arma' ? `${M.ficha(h).weapon} <span class="mut">(inicial)</span>` : '<span class="mut">Vazio</span>'
      const figura = it ? iconeDoItem(it) : s === 'arma' ? FORMAS[M.funcao(h)] : s.replace(/\d/, '')
      return `<button type="button" data-a="slot" data-k="slot${s}" data-s="${s}" class="${it || s === 'arma' ? '' : 'livre'}" ${it ? `style="--c:${rar(it).color}"` : ''}>${desenho(figura)}<span><span class="mut">${nome}</span><br>${it ? `<b>${it.nome}</b> <span class="mut">${rar(it).name}, Q${it.q}</span>` : inicial}</span>${melhor > 0.5 ? '<span class="mais">Há melhor</span>' : '<span></span>'}</button>`
    }).join('')
    return `<div class="detalhe"><div>
        <div class="linha ficha">${retrato(h)}<div><h2 class="r" style="--c:${rar(h).color}">${h.nome}</h2><p class="mut">${M.FUNCOES[M.funcao(h)]}, ${rar(h).name}</p></div><div class="qual" style="color:${q.color}"><b>${h.qualidade}</b><span>${q.name}</span></div></div>
        <p class="linha mut" style="margin-top:10px"><span>Nível ${h.nivel} de ${M.nivelMaximo(h)}</span><span data-xpt="${h.id}"></span></p><div class="barra"><i data-xp="${h.id}"></i></div>
        <dl class="atributos">${Object.entries(ROTULOS).map(([k, n]) => `<div><dt>${n}</dt><dd>${k === 'CRT' ? pct(a.CRT) : fmt(a[k])}</dd></div>`).join('')}</dl>
        <p class="mut"><b>${M.ficha(h).skill.split(':')[0]}:</b> ${HABILIDADES[h.nome].efeito}.</p>
        <p class="mut" style="margin-top:6px">${a.perto ? 'Luta de perto' : 'Ataca de longe'}, acerta ${a.alvos} ${a.alvos > 1 ? 'alvos' : 'alvo'} por golpe. Poder ${fmt(M.poder(e, h))}.</p>
        <div class="acoes">${botao('tirar', 'Tirar da equipe', { id: h.id }, time.length < 2 ? 'disabled' : '')}</div>
      </div><div class="slots">${slots}${M.oficinaAberta(e) ? `<button type="button" data-a="escolherPet" data-k="escolherPet" class="${h.pet ? '' : 'livre'}" ${h.pet ? `style="--c:${rar(h.pet).color}"` : ''}>${h.pet ? fotoPet(h.pet.nome) : desenho('pets')}<span><span class="mut">Pet</span><br>${h.pet ? `<b>${h.pet.nome}</b> <span class="mut">${rar(h.pet).name}, nível ${h.pet.nv}</span>` : '<span class="mut">Nenhum</span>'}</span>${!h.pet && e.pets.length ? '<span class="mais">Há pets livres</span>' : '<span></span>'}</button>` : ''}</div></div>`
  }],

  grupo: ['Grupo', () => e.resgates, () => {
    const cheio = e.grupo.length >= M.GRUPO_MAX
    const ordem = [...e.grupo].sort((a, b) => e.equipe.includes(b.id) - e.equipe.includes(a.id) || M.poder(e, b) - M.poder(e, a))
    return `<div class="linha"><div><h2>Grupo</h2><p class="mut">${e.grupo.length} de ${M.GRUPO_MAX} sobreviventes. Um novo aparece a cada 2 fases inéditas e a cada ${M.BUSCA} vitórias em fases já vencidas (${e.busca} de ${M.BUSCA}).</p></div>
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
    const oficina = M.oficinaAberta(e) ? `<section class="oficina"><div class="linha"><div><h2>Oficina</h2><p class="mut">Fabrica um item Incomum ou melhor, no nível do seu recorde (${e.recorde}). Também reforça itens antigos até esse nível.</p></div></div>
      <div class="acoes">${Object.entries(CATEGORIAS).map(([k, n]) => botao('fabricar', `${n}<br><span class="mut">${fmt(M.custoFabricar(e))}</span>`, { c: k }, `data-preco="${M.custoFabricar(e)}"`)).join('')}</div></section>` : ''
    return `${oficina}<div class="linha"><div><h2>Mochila</h2><p class="mut">${e.mochila.length} de ${M.MOCHILA_MAX} itens. Quando enche, o mais fraco vira sucata.</p></div>
      <label class="mut">Desmontar ao achar: <select data-descartar data-k="descartar">${opcoes}</select></label></div>
      <div class="filtros">${botao('filtro', 'Tudo', { v: '' }, `aria-pressed="${!filtro}"`)}${Object.entries(CATEGORIAS).map(([k, n]) => botao('filtro', n, { v: k }, `aria-pressed="${filtro === k}"`)).join('')}</div>
      ${fracos.length ? `<div class="acoes">${botao('limpar', `Desmontar ${fracos.length} de Sucata e Comum`)}</div>` : ''}
      ${lista.length ? `<div class="lista">${lista.map((it) => item(it, botao('desmontar', `Desmontar<br><span class="mut">+${fmt(I.valorSucata(it))}</span>`, { id: it.id }) + reforco(it))).join('')}</div>` : '<p class="mut" style="margin-top:20px">Nada por aqui. Os zumbis às vezes deixam itens, e os Blindados sempre deixam um.</p>'}`
  }],

  pets: ['Pets', () => (M.oficinaAberta(e) ? Math.min(M.membros(e).filter((h) => !h.pet).length, e.pets.length) : 0), () => {
    if (!M.oficinaAberta(e)) return `<h2>Pets</h2><p class="mut">Cães, gatos, pássaros, robôs e uns bichos estranhos andam pelas ruas. O primeiro aparece quando a equipe vence o Blindado do setor 1 (fase ${M.nomeFase(M.OFICINA)}).</p>`
    const ativos = Pt.bonusDaEquipe(M.petsDaEquipe(e)).familias
    const ordem = [...e.pets].sort((a, b) => rar(b).i - rar(a).i || Pt.forcaPet(b) - Pt.forcaPet(a))
    const vagas = M.membros(e).map((h) => `<button type="button" data-a="petDe" data-k="petDe${h.id}" data-id="${h.id}" class="${h.pet ? '' : 'livre'}" ${h.pet ? `style="--c:${rar(h.pet).color}"` : ''}>${retrato(h)}<span><b>${h.nome}</b><br>${h.pet ? `<span class="mut">com</span> ${h.pet.nome}` : '<span class="mut">sem pet</span>'}</span>${h.pet ? fotoPet(h.pet.nome) : '<span></span>'}</button>`).join('')
    return `<h2>Pets</h2><p class="mut">Cada sobrevivente da equipe leva um pet. O efeito do pet vale para a equipe toda, e o dono ganha um bônus a mais. Cópias do mesmo pet não somam. Todo Blindado vencido pela primeira vez traz um pet.</p>
      <div class="vagas">${vagas}</div>
      <h3>Famílias</h3><p class="mut">Três pets diferentes da mesma família na equipe dão um bônus extra.</p>
      <ul class="familias">${Object.entries(Pt.FAMILIAS).map(([k, f]) => `<li class="${ativos.includes(k) ? 'ativa' : ''}"><b>${f.nome}</b> ${f.texto}${ativos.includes(k) ? ' <span class="mais">ativo</span>' : ''}</li>`).join('')}</ul>
      <div class="linha"><h3>Canil</h3><p class="mut">${e.pets.length} de ${Pt.CANIL_MAX}. Com o canil cheio, um pet novo vira sucata.</p></div>
      ${ordem.length ? `<div class="lista">${ordem.map((p) => cartaoPet(p, treino(p) + botao('soltarPet', `Soltar<br><span class="mut">+${fmt(Pt.valorPet(p, e.recorde))}</span>`, { id: p.id }))).join('')}</div>` : '<p class="mut">Todos os pets estão com a equipe.</p>'}
      ${M.petsDaEquipe(e).length ? `<h3>Com a equipe</h3><div class="lista">${M.petsDaEquipe(e).map((p) => cartaoPet(p, `<span class="mut">Com ${donoDe(p).nome}</span>` + treino(p))).join('')}</div>` : ''}`
  }],

  mapa: ['Mapa', () => 0, () => {
    const atual = Math.floor((e.fase - 1) / 10)
    const ultimo = Math.max(5, Math.ceil(e.recorde / 10))
    const setores = Array.from({ length: 5 }, (_, i) => ultimo - 5 + i) // depois da Base Militar, mostra os 5 mais novos
    return `<div class="linha"><div><h2>Mapa</h2><p class="mut">${e.parada ? `A equipe fica repetindo a fase ${M.nomeFase(e.parada)}. Se cair, recua uma e continua lá.` : `A equipe avança sozinha. Quando cai, recua uma fase e vence ${M.TREINO} lutas antes de tentar de novo.`} Toque numa fase já alcançada para ficar nela.</p></div>
      ${e.parada ? botao('ir', 'Voltar a avançar', { f: 0 }, 'class="forte"') : ''}</div>
      <ol class="mapa">${setores.map((i) => {
        const base = i * 10
        const aberta = e.recorde > base
        const nos = Array.from({ length: 10 }, (_, k) => {
          const f = base + k + 1
          const estado = e.fase === f ? 'aqui' : f < e.recorde ? 'feita' : f === e.recorde ? 'nova' : ''
          return botao('ir', k + 1, { f }, `class="${estado}${k === 9 ? ' chefe' : ''}" aria-label="Fase ${M.nomeFase(f)}${estado === 'aqui' ? ', equipe aqui' : ''}" aria-pressed="${e.parada === f}" ${f <= e.recorde ? '' : 'disabled'}`)
        }).join('')
        return `<li class="${aberta ? '' : 'fechada'}" ${i === atual ? 'aria-current="true"' : ''}><canvas width="200" height="80" data-zona="${Math.min(4, i)}" aria-hidden="true"></canvas><div><h3>Setor ${i + 1}: ${M.zona(base + 1)}</h3><p class="mut">${!aberta ? `Abre ao vencer o setor ${M.nomeFase(base)}` : e.recorde > base + 10 ? 'Blindado vencido' : 'O Blindado espera na fase 10'}</p><div class="nos">${nos}</div></div></li>`
      }).join('')}</ol>`
  }],

  melhorias: ['Melhorias', () => 0, () => `<h2>Melhorias</h2><p class="mut">Valem para a equipe inteira. Cada nível dá mais 4% sobre o anterior.</p>
      <div class="melhorias">${Object.entries(M.MELHORIAS).map(([k, m]) => botao('melhorar', `<span>${m.nome}<small>Nível ${e.melhorias[k]}: +${fmt((I.pot(M.GANHO_MELHORIA, e.melhorias[k]) - 1) * 100)}% de ${ROTULOS[k].toLowerCase()}</small></span><b>${fmt(M.custo(e, k))}</b>`, { m: k }, `class="forte" data-preco="${M.custo(e, k)}"`)).join('')}</div>
      <h2>Partida</h2><p class="mut">${conta ? '' : 'A velocidade é só para teste e não existe na conta. '}Com a aba fechada, o jogo continua por até 8 horas.</p>
      <div class="acoes">${conta ? '' : botao('velocidade', `Velocidade ${velocidade}×`)}${botao('recomecar', 'Recomeçar do zero')}</div>`],
}

// ---------- Ações ----------

const ACOES = {
  aba: ({ v }) => { aba = v },
  abrir: ({ id }) => { escolhido = Number(id); aba = 'equipe' },
  slot: ({ s }) => abrirSlot(s),
  melhores: () => { const n = agir('equiparMelhores'); recado(n ? `${n} ${n > 1 ? 'itens equipados' : 'item equipado'}` : 'A equipe já usa os melhores itens') },
  resgatar: () => { const h = agir('resgatar'); if (h) mostrarAchado(h, 'Sobrevivente resgatado') },
  entrar: ({ id }) => { if (!agir('escalar', Number(id))) abrirTroca(Number(id)) },
  trocar: ({ sai, entra }) => { agir('trocar', Number(sai), Number(entra)); escolhido = Number(entra); $('caixa').close() },
  tirar: ({ id }) => agir('tirar', Number(id)),
  ascender: async ({ id }) => {
    const h = M.doGrupo(e, Number(id))
    if (await perguntar('Ascender?', `3 cópias de ${h.nome} viram uma só, de raridade maior. Os itens das outras voltam para a mochila.`, 'Ascender')) {
      const novo = agir('ascender', h.id)
      if (novo) mostrarAchado(novo, 'Ascensão')
    }
  },
  dispensar: async ({ id }) => {
    const h = M.doGrupo(e, Number(id))
    if (await perguntar(`Dispensar ${h.nome}?`, `Você recebe ${fmt(M.valorDispensa(e, h))} de sucata e não dá para desfazer.`, 'Dispensar')) agir('dispensar', h.id)
  },
  filtro: ({ v }) => { filtro = v },
  desmontar: async ({ id }) => {
    const it = e.mochila.find((x) => x.id === Number(id))
    if (it && (rar(it).i < 4 || (await perguntar(`Desmontar ${it.nome}?`, `É um item ${rar(it).name} e não dá para desfazer.`, 'Desmontar')))) recado(`+${fmt(agir('desmontar', [it.id]))} de sucata`)
  },
  limpar: () => recado(`+${fmt(agir('desmontar', e.mochila.filter((it) => rar(it).i <= 1 && (!filtro || I.CATALOGO.get(it.nome).categoria === filtro)).map((it) => it.id)))} de sucata`),
  ir: ({ f }) => { agir('irPara', Number(f)) },
  fabricar: ({ c }) => { const it = agir('fabricar', c); if (it) recado(`Fabricado: ${it.nome} (${rar(it).name})`) },
  reforcar: ({ id }) => { if (agir('reforcar', Number(id))) { recado('Item reforçado'); if ($('caixa').open && slotAberto) abrirSlot(slotAberto) } },
  escolherPet: () => abrirPets(escolhido),
  petDe: ({ id }) => abrirPets(Number(id)),
  darPet: ({ h, id }) => { agir('darPet', Number(h), Number(id)); $('caixa').close() },
  tirarPet: ({ h }) => { agir('tirarPet', Number(h)); $('caixa').close() },
  treinarPet: ({ id }) => agir('treinarPet', Number(id)),
  soltarPet: async ({ id }) => {
    const p = e.pets.find((x) => x.id === Number(id))
    if (p && (await perguntar(`Soltar ${p.nome}?`, `Você recebe ${fmt(Pt.valorPet(p, e.recorde))} de sucata e não dá para desfazer.`, 'Soltar'))) agir('soltarPet', p.id)
  },
  melhorar: ({ m }) => agir('melhorar', m),
  equipar: ({ s, id }) => { agir('equipar', escolhido, s, Number(id)); $('caixa').close() },
  desequipar: ({ s }) => { agir('desequipar', escolhido, s); $('caixa').close() },
  velocidade: () => { velocidade = { 1: 3, 3: 10, 10: 1 }[velocidade] },
  recomecar: async () => {
    if (await perguntar('Recomeçar do zero?', 'Você perde todos os sobreviventes, itens e progresso.', 'Apagar e recomeçar')) {
      if (!conta) localStorage.removeItem(CHAVE)
      mostrarEscolha(true)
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
  if (e && ev.target.matches('[data-descartar]')) { agir('descartar', ev.target.value); guardar() }
})

function abrirCaixa(html) {
  $('caixac').innerHTML = html
  pintar($('caixac'))
  if (!$('caixa').open) $('caixa').showModal()
}
let slotAberto = null
function abrirSlot(s) {
  slotAberto = s
  const h = M.doGrupo(e, escolhido)
  const atual = h.equip[s]
  const lista = M.servem(e, h, s).map((it) => [it, M.ganhoDePoder(e, h, s, it)]).sort((a, b) => b[1] - a[1])
  abrirCaixa(`<h2>${I.SLOTS[s]} de ${h.nome}</h2>${atual ? item(atual, botao('desequipar', 'Tirar', { s }) + reforco(atual)) : '<p>Nada equipado.</p>'}
    <div class="lista">${lista.map(([it, g]) => item(it, `${diferenca(g)}<br>${botao('equipar', 'Equipar', { s, id: it.id }, g > 0 ? 'class="forte"' : '')}`)).join('') || `<p>Nenhum item da mochila serve para ${M.FUNCOES[M.funcao(h)]} aqui.</p>`}</div>`)
}
function abrirPets(id) {
  slotAberto = null
  const h = M.doGrupo(e, id)
  const ordem = [...e.pets].sort((a, b) => rar(b).i - rar(a).i || Pt.forcaPet(b) - Pt.forcaPet(a))
  abrirCaixa(`<h2>Pet de ${h.nome}</h2>${h.pet ? cartaoPet(h.pet, botao('tirarPet', 'Tirar', { h: h.id })) : '<p>Sem pet.</p>'}
    <div class="lista">${ordem.map((p) => cartaoPet(p, `${M.petsDaEquipe(e).some((x) => x.nome === p.nome && x !== h.pet) ? '<span class="mut">Já tem um igual na equipe</span>' : ''}${botao('darPet', 'Levar', { h: h.id, id: p.id }, 'class="forte"')}`)).join('') || '<p>Nenhum pet no canil.</p>'}</div>`)
}
const abrirTroca = (entra) => abrirCaixa(`<h2>Quem sai da equipe?</h2><p>${M.doGrupo(e, entra).nome} entra no lugar. Cada um mantém os próprios itens.</p>
  <div class="lista">${M.membros(e).map((h) => `<article class="cartao" style="--c:${rar(h).color}">${retrato(h)}<div><h3>${h.nome}</h3><p class="mut">${M.FUNCOES[M.funcao(h)]} · poder ${fmt(M.poder(e, h))}</p></div>${botao('trocar', 'Trocar', { sai: h.id, entra })}</article>`).join('')}</div>`)
function mostrarAchado(h, titulo) {
  const q = I.faixa(h.qualidade)
  abrirCaixa(`<div class="achado" style="--c:${rar(h).color}"><p>${titulo}</p>${retrato(h)}<h2>${h.nome}</h2><p><b class="r">${rar(h).name}</b>, ${rar(h).title}<br>${M.FUNCOES[M.funcao(h)]}</p><div class="nota" style="color:${q.color}">${h.qualidade}</div><p>Qualidade: ${q.name}</p>
    <p style="margin-top:12px">${M.ficha(h).story}</p><p style="margin-top:8px">${e.equipe.includes(h.id) ? 'Está na equipe.' : 'Está no grupo, esperando uma vaga.'}</p>
    ${titulo !== 'Ascensão' && e.resgates && e.grupo.length < M.GRUPO_MAX ? `<div class="acoes" style="justify-content:center">${botao('resgatar', `Resgatar outro (${e.resgates})`, {}, 'class="forte"')}</div>` : ''}</div>`)
}
function perguntar(titulo, detalhe, sim, nao = 'Cancelar') {
  texto('perguntat', titulo)
  texto('perguntad', detalhe)
  texto('perguntas', sim)
  texto('perguntan', nao)
  const d = $('pergunta')
  d.returnValue = ''
  d.showModal()
  return new Promise((ok) => d.addEventListener('close', () => ok(d.returnValue === 'sim'), { once: true }))
}
function avisar(titulo, detalhe, botao) {
  texto('avisot', titulo)
  texto('avisod', detalhe)
  texto('avisob', botao)
  const d = $('aviso')
  d.showModal()
  return new Promise((ok) => d.addEventListener('close', ok, { once: true }))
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

// Copia para a página os desenhos já prontos.
function pintar(onde) {
  for (const t of onde.querySelectorAll('[data-retrato]')) t.getContext('2d').drawImage(pintarRetrato({ nome: t.dataset.retrato }), 0, 0)
  for (const t of onde.querySelectorAll('[data-pet]')) t.getContext('2d').drawImage(retratoPet(t.dataset.pet), 0, 0)
  for (const t of onde.querySelectorAll('[data-icone]')) t.getContext('2d').drawImage(icone(t.dataset.icone), 0, 0)
  for (const t of onde.querySelectorAll('[data-zona]')) t.getContext('2d').drawImage(cenario(Number(t.dataset.zona)), 90, 44, 200, 80, 0, 0, 200, 80)
}

function faixaDaEquipe() {
  const cartoes = M.membros(e).map((h) => `<button type="button" data-a="abrir" data-k="abrir${h.id}" data-id="${h.id}" aria-pressed="${aba === 'equipe' && h.id === escolhido}" style="--c:${rar(h).color}">
    <span class="foto">${retrato(h)}<em data-caido="${h.id}" hidden>Caiu</em></span>
    <span class="dados"><b>${h.nome}</b><small>Nv. ${h.nivel}<span>${fmt(M.poder(e, h))}</span></small><span class="barra vida"><i data-vida="${h.id}"></i></span><span class="barra"><i data-xp="${h.id}"></i></span><small class="hab" data-hab="${h.id}"></small></span></button>`)
  while (cartoes.length < M.EQUIPE_MAX) cartoes.push(`<button type="button" class="vazio" data-a="aba" data-k="vaga${cartoes.length}" data-v="grupo">Vaga livre</button>`)
  return cartoes.join('')
}

function painel(ja) {
  const marca = `${e.rev} ${aba}`
  const ocupado = apertando || document.activeElement?.tagName === 'SELECT'
  if (ja || (marca !== desenhado && !ocupado)) {
    desenhado = marca
    const foco = document.activeElement?.closest?.('#painel, #abas, #time') ? document.activeElement.dataset.k : null
    $('abas').innerHTML = Object.entries(ABAS).map(([k, [n, conta]]) => botao('aba', desenho(k) + `<span>${n}</span>` + (conta() ? `<i>${conta()}</i>` : ''), { v: k }, `aria-current="${k === aba}"`)).join('')
    $('painel').innerHTML = ABAS[aba][2]()
    $('time').innerHTML = faixaDaEquipe()
    for (const id of ['abas', 'painel', 'time']) pintar($(id))
    if (foco) document.querySelector(`main [data-k="${foco}"]`)?.focus({ preventScroll: true })
    texto('poder', fmt(M.membros(e).reduce((s, h) => s + M.poder(e, h), 0)))
  }
  aoVivo()
}

function aoVivo() {
  const l = e.luta
  texto('fase', 'Setor ' + M.nomeFase(e.fase))
  texto('zona', e.parada ? 'Repetindo esta fase' : e.treino ? `Treinando: ${e.treino} para tentar de novo` : M.zona(e.fase))
  texto('resto', `${l.espera.length + l.zumbis.length} de ${l.total} zumbis, ${Math.max(0, Math.ceil(l.resta))} s`)
  texto('recorde', 'Recorde ' + M.nomeFase(e.recorde))
  texto('sucata', fmt(e.sucata))
  const trilha = Array.from({ length: 10 }, (_, i) => (i < (e.fase - 1) % 10 ? 'f' : i === (e.fase - 1) % 10 ? 'a' : '')).join()
  if ($('trilha').dataset.v !== trilha) { $('trilha').dataset.v = trilha; $('trilha').innerHTML = trilha.split(',').map((x) => `<i class="${x}"></i>`).join('') }
  for (const p of l.herois) {
    const cheio = p.h.nivel >= M.nivelMaximo(p.h)
    for (const v of document.querySelectorAll(`[data-vida="${p.h.id}"]`)) v.style.transform = `scaleX(${Math.max(0, p.vida) / p.a.VID})`
    for (const x of document.querySelectorAll(`[data-xp="${p.h.id}"]`)) x.style.transform = `scaleX(${cheio ? 1 : p.h.xp / M.xpProximo(p.h.nivel)})`
    const t = document.querySelector(`[data-xpt="${p.h.id}"]`)
    if (t) t.textContent = cheio ? 'Nível máximo' : `${fmt(p.h.xp)} / ${fmt(M.xpProximo(p.h.nivel))} XP`
    const caido = document.querySelector(`[data-caido="${p.h.id}"]`)
    if (caido) caido.hidden = !p.caido
    const hab = document.querySelector(`[data-hab="${p.h.id}"]`)
    const s = p.hab.recarga ? `${p.caido ? '' : `${Math.max(0, Math.ceil(p.espera))} s `}${M.ficha(p.h).skill.split(':')[0]}` : M.ficha(p.h).skill.split(':')[0]
    if (hab && hab.textContent !== s) hab.textContent = s
  }
  for (const b of document.querySelectorAll('[data-preco]')) b.disabled = e.sucata < Number(b.dataset.preco)
}

// ---------- Início, tempo e save ----------

function guardar() {
  if (!e) return
  if (conta) return void (enviarEm = Math.min(enviarEm, Date.now() + 5000))
  P.esquecer(partida)
  try { localStorage.setItem(CHAVE, M.salvar(e, ultimo)) } catch { /* sem espaço ou modo privado: segue sem salvar */ }
}

function telas(qual) {
  for (const id of ['carregando', 'escolha', 'jogo']) $(id).hidden = id !== qual
  texto('abrirconta', conta ? 'Conta' : 'Entrar ou criar conta')
}

// Para a partida e fecha as janelas dela, para nenhuma resposta atrasada cair em outra partida.
function parar(tela = 'carregando') {
  partida = e = null
  if (conta) conta.enviar = null
  for (const id of ['caixa', 'pergunta', 'volta', 'conta']) if ($(id).open) { $(id).returnValue = ''; $(id).close() }
  texto('situacao', '')
  telas(tela)
}

function mostrarEscolha(substituir = false) {
  parar('escolha')
  $('lista').innerHTML = M.INICIAIS.map((s, i) => `<button type="button" data-inicial="${i}">${retrato({ nome: s.name })}<div><h3>${s.name}</h3><small>${M.FUNCOES[s.role]}</small><span><b>${s.skill.split(':')[0]}:</b> ${HABILIDADES[s.name].efeito}</span></div></button>`).join('')
  pintar($('lista'))
  $('lista').querySelectorAll('button').forEach((b, i) => {
    const s = M.INICIAIS[i]
    b.onclick = async () => {
      if (!conta) { comecar(P.criarPartida(M.novoJogo(s.name))); return guardar() }
      telas('carregando')
      receber(await insistir({ op: 'novo', inicial: s.name, substituir }))
    }
  })
}

function comecar(p) {
  partida = p
  e = p.e
  aba = 'equipe'
  escolhido = null
  desenhado = ''
  if (conta) velocidade = 1
  ultimo = Date.now()
  sobra = 0
  telas('jogo')
  painel(true)
  scrollTo(0, 0)
}

function recuperar(segundos) {
  const g = P.pular(partida, segundos)
  e.eventos.length = 0
  if (segundos >= 60) {
    const limite = conta ? segundos >= M.LIMITE_FORA : segundos > M.LIMITE_FORA
    texto('voltat', `Sua equipe lutou por ${tempo(g.segundos)}${limite ? ', o máximo por ausência' : ''}.`)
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
    const passos = Math.floor(sobra / M.PASSO)
    P.andar(partida, partida.passos + passos)
    sobra -= passos * M.PASSO
  }
  desenhar(c, e, t / 1000, dt, fmt)
  if (t - painelEm > 200) { painelEm = t; painel() }
}

function abrirLocal() {
  conta = null
  const salvo = M.carregar(localStorage.getItem(CHAVE))
  if (!salvo) return mostrarEscolha()
  parar()
  comecar(P.criarPartida(salvo.estado))
  if (salvo.fora > 1) recuperar(salvo.fora)
}

// ---------- Conta e nuvem ----------

let enviarEm = 0

async function insistir(corpo) {
  for (;;) {
    const r = await pedir(corpo)
    if (r.status && r.status < 500) return r
    await avisar('Sem conexão com o servidor', 'A partida está guardada na nuvem. Confira sua internet.', 'Tentar de novo')
  }
}

// entrando: a pessoa acabou de digitar a senha, então vale perguntar sobre a partida deste aparelho.
async function abrirNuvem(entrando = false) {
  parar()
  let r = await insistir({ op: 'abrir' })
  const local = r.status === 200 && (r.vazio || entrando) ? M.carregar(localStorage.getItem(CHAVE)) : null
  if (local && !r.vazio) {
    const daConta = M.nomeFase(JSON.parse(r.estado).recorde)
    if (!(await perguntar('Com qual partida você quer ficar?', `A da conta chegou ao setor ${daConta}. A deste aparelho chegou ao setor ${M.nomeFase(local.estado.recorde)}. Se usar a deste aparelho, a da conta é apagada.`, 'Usar a deste aparelho', 'Usar a da conta'))) return receber(r)
  }
  if (local) {
    M.avancar(local.estado, local.fora)
    r = await insistir({ op: 'importar', estado: JSON.parse(M.serializar(local.estado)), substituir: !r.vazio })
    if (r.status === 200) localStorage.removeItem(CHAVE)
  }
  receber(r)
}

function receber(r) {
  if (r.status === 401) return sairDaConta('Sua sessão terminou. Entre de novo para continuar a partida da conta.')
  if (r.status === 426) return atualizar()
  if (r.status === 409) return abrirNuvem()
  if (r.status !== 200 || r.vazio) return mostrarEscolha()
  const p = P.refazer(M.restaurar(JSON.parse(r.estado)), r.acoes, r.passos)
  conta.enviar = criarEnvio(p, r.rev)
  enviarEm = Date.now() + 3000
  comecar(p)
  if (r.fora > 1) recuperar(r.fora)
  texto('situacao', 'Salvo na nuvem')
}

async function atualizar() {
  parar()
  await avisar('O jogo foi atualizado', 'Recarregue a página para continuar com a versão nova.', 'Recarregar')
  location.reload()
}

async function sincronizar(saindo = false) {
  const enviar = conta?.enviar
  if (!enviar || !e) return
  enviarEm = Date.now() + 60000
  const r = await enviar(saindo)
  if (conta?.enviar !== enviar) return
  if (r === 'ok') return texto('situacao', 'Salvo na nuvem')
  if (r === 'depois') { enviarEm = Date.now() + 15000; return texto('situacao', 'Sem conexão, tentando de novo') }
  if (r === 'versao') return atualizar()
  if (r === 'login') return receber({ status: 401 })
  if (r === 'outro') {
    parar()
    await avisar('Partida aberta em outro lugar', 'Sua conta está jogando em outra aba ou aparelho.', 'Continuar aqui')
  }
  abrirNuvem()
}

async function sairDaConta(motivo) {
  await auth.signOut({ scope: 'local' })
  abrirLocal()
  if (motivo) avisar('Você saiu da conta', motivo, 'Entendi')
}

const ERROS = {
  invalid_credentials: 'E-mail ou senha incorretos.',
  email_not_confirmed: 'Confirme o e-mail pelo link que enviamos e entre de novo.',
  user_already_exists: 'Já existe uma conta com esse e-mail. Use Entrar.',
  email_exists: 'Já existe uma conta com esse e-mail. Use Entrar.',
  weak_password: 'Escolha uma senha mais forte, com 8 caracteres ou mais.',
  same_password: 'A senha nova precisa ser diferente da atual.',
  email_address_invalid: 'Esse e-mail não é válido.',
  email_address_not_authorized: 'O jogo ainda não consegue enviar e-mail para esse endereço.',
  over_email_send_rate_limit: 'Muitos e-mails enviados agora há pouco. Tente de novo mais tarde.',
  over_request_rate_limit: 'Muitas tentativas. Espere alguns minutos.',
  email_provider_disabled: 'O login por e-mail está desligado no servidor do jogo. Sua partida continua salva.',
  signup_disabled: 'O jogo não está aceitando contas novas agora.',
}
const explicar = (erro) => ERROS[erro.code] ?? (erro.status ? `O servidor recusou o pedido (${erro.code ?? erro.status}). Tente de novo mais tarde.` : 'Sem conexão com o servidor. Confira a internet e tente de novo.')

function abrirConta(qual = conta ? 'logado' : 'entrar') {
  for (const id of ['entrar', 'novasenha', 'logado']) $(id).hidden = id !== qual
  for (const p of $('conta').querySelectorAll('.erro')) p.textContent = ''
  texto('email', conta?.email ?? '')
  if (!$('conta').open) $('conta').showModal()
}

async function entrou(sessao, entrando) {
  if (!conta) guardar()
  conta = { email: sessao.user.email, enviar: null }
  await abrirNuvem(entrando)
}

// Roda o envio de um formulário com os botões travados; fazer() devolve a mensagem a mostrar, se houver.
function formulario(id, fazer) {
  $(id).addEventListener('submit', async (ev) => {
    ev.preventDefault()
    const f = ev.target
    const botoes = [...f.querySelectorAll('button')]
    const msg = f.querySelector('.erro')
    msg.textContent = ''
    for (const b of botoes) b.disabled = true
    try { msg.textContent = (await fazer(f, ev.submitter?.value)) ?? '' } finally { for (const b of botoes) b.disabled = false }
  })
}
formulario('entrar', async (f, acao) => {
  const email = f.email.value.trim()
  const password = f.senha.value
  const redirectTo = location.origin + location.pathname
  if (acao === 'esqueci') {
    if (!email || !f.email.checkValidity()) return 'Digite seu e-mail acima e toque de novo em Esqueci a senha.'
    const { error } = await auth.resetPasswordForEmail(email, { redirectTo })
    return error ? explicar(error) : 'Se houver uma conta com esse e-mail, o link para trocar a senha chega em alguns minutos.'
  }
  const { data, error } = acao === 'criar' ? await auth.signUp({ email, password, options: { emailRedirectTo: redirectTo } }) : await auth.signInWithPassword({ email, password })
  if (error) return explicar(error)
  if (!data.session) return 'Enviamos um link de confirmação para o seu e-mail. Abra-o neste aparelho para levar a partida junto.'
  f.reset()
  await entrou(data.session, true)
})
formulario('novasenha', async (f) => {
  const { error } = await auth.updateUser({ password: f.senha.value })
  if (error) return explicar(error)
  f.reset()
  $('conta').close()
  recado('Senha trocada')
})
$('abrirconta').onclick = () => abrirConta()
$('sair').onclick = async () => {
  $('sair').disabled = true
  await sincronizar()
  await sairDaConta()
  $('sair').disabled = false
}

let trocandoSenha = false
auth.onAuthStateChange((evento) => { if (evento === 'PASSWORD_RECOVERY') trocandoSenha = true })

setInterval(() => { if (conta) { if (Date.now() >= enviarEm) sincronizar() } else guardar() }, 1000)
const aoSair = () => (conta ? sincronizar(true) : guardar())
addEventListener('pagehide', aoSair)
document.addEventListener('visibilitychange', () => (document.hidden ? aoSair() : (enviarEm = Math.min(enviarEm, Date.now() + 3000))))
requestAnimationFrame(quadro)
pintar(document.querySelector('.recursos'))

const { data: { session } } = await auth.getSession()
if (session) await entrou(session, false)
else abrirLocal()
if (trocandoSenha && conta) abrirConta('novasenha')
