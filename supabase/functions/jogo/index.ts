import { createClient } from 'npm:@supabase/supabase-js@2'
import { atender, apelidoValido, saquear, pegarPremio, momentoDoPasse, trocar, TROCA_ANUNCIOS, pegarPremioSemanal, premioDaPosicao, semanaDe, fimDaSemana, doarNoCla, receberDoacoes, DOACOES_DIA, PREMIO_CHEFE_CLA, nomeValidoDeCla, mensagemValida } from './regras.gen.js' // gerado por "npm run servidor" a partir de src/servidor.js

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Max-Age': '86400' }
const responder = (status: number, corpo: unknown) => Response.json(corpo, { status, headers: cors })

const chaves = Deno.env.get('SUPABASE_SECRET_KEYS')
const banco = createClient(Deno.env.get('SUPABASE_URL')!, chaves ? JSON.parse(chaves).default : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } })

const DIA = 24 * 3600 * 1000
// VIP de lançamento: toda conta, nova ou antiga, tem VIP até esta data (30 dias a partir de 23/12/2026, fim do dia em Brasília).
const VIP_LANCAMENTO = Date.parse('2027-01-23T03:00:00Z')
// VIP liberado à mão (tabela vips, função dar_vip) ou o de lançamento, o que durar mais. Devolve a data de fim, ou null.
async function vipAte(user_id: string): Promise<number | null> {
  const { data, error } = await banco.from('vips').select('ate').eq('user_id', user_id).maybeSingle()
  if (error) throw error
  const ate = Math.max(data ? Date.parse(data.ate) : 0, VIP_LANCAMENTO)
  return ate > Date.now() ? ate : null
}
// Apelido e ranking. Devolve [status, corpo].
async function social(pedido: { op: string, apelido?: unknown, tipo?: unknown }, user_id: string): Promise<[number, unknown]> {
  const perfil = await banco.from('perfis').select('apelido, mudou_em').eq('user_id', user_id).maybeSingle()
  if (perfil.error) throw perfil.error
  if (pedido.op === 'perfil') return [200, { apelido: perfil.data?.apelido ?? null, vip_ate: await vipAte(user_id) }]
  if (pedido.op === 'ranking') {
    const { data, error } = await banco.rpc('ranking', { tipo: pedido.tipo === 'poder' ? 'poder' : 'recorde', eu: user_id })
    if (error) throw error
    const save = await banco.from('saves').select('importada').eq('user_id', user_id).maybeSingle()
    return [200, { linhas: data, apelido: perfil.data?.apelido ?? null, importada: save.data?.importada ?? false }]
  }
  const apelido = apelidoValido(pedido.apelido)
  if (!apelido) return [400, { erro: 'apelido' }]
  if (perfil.data && perfil.data.apelido !== apelido && Date.now() - Date.parse(perfil.data.mudou_em) < DIA) return [429, { erro: 'cedo' }]
  const { error } = await banco.from('perfis').upsert({ user_id, apelido, mudou_em: new Date().toISOString() })
  if (error?.code === '23505') return [409, { erro: 'em_uso' }]
  if (error) throw error
  return [200, { apelido }]
}

const LINHA = 'user_id, rev, estado, acoes, passos, marco_em, recorde, central, escudo_ate'
const lerLinha = (d: Record<string, unknown> | null) => d && { ...d, marco_em: Date.parse(d.marco_em as string), escudo_ate: d.escudo_ate ? Date.parse(d.escudo_ate as string) : null }

// Saques entre jogadores: a lista do mapa e o ataque. Devolve [status, corpo].
async function saques(pedido: { op: string, alvo?: unknown, rev?: unknown, versao?: unknown }, user_id: string): Promise<[number, unknown]> {
  const meu = await banco.from('saves').select(LINHA).eq('user_id', user_id).maybeSingle()
  if (meu.error) throw meu.error
  if (!meu.data) return [404, { erro: 'vazio' }]
  const perfil = await banco.from('perfis').select('apelido').eq('user_id', user_id).maybeSingle()
  if (perfil.error) throw perfil.error
  if (pedido.op === 'alvos') {
    const { data, error } = await banco.rpc('alvos', { eu: user_id, nivel: meu.data.central })
    if (error) throw error
    return [200, { alvos: data, escudo_ate: meu.data.escudo_ate, apelido: perfil.data?.apelido ?? null }]
  }
  if (typeof pedido.alvo !== 'string' || pedido.alvo.length > 16) return [400, { erro: 'alvo' }]
  const dono = await banco.from('perfis').select('user_id, apelido').ilike('apelido', pedido.alvo.replace(/[\\%_]/g, '\\$&')).maybeSingle()
  if (dono.error) throw dono.error
  const dele = dono.data ? await banco.from('saves').select(LINHA).eq('user_id', dono.data.user_id).maybeSingle() : { data: null, error: null }
  if (dele.error) throw dele.error
  const atacante = { ...lerLinha(meu.data), apelido: perfil.data?.apelido ?? null }
  const defensor = dele.data && { ...lerLinha(dele.data), apelido: dono.data!.apelido }
  const r = saquear(pedido, atacante, defensor, Date.now())
  if (r.status !== 200) return [r.status, r.corpo]
  const iso = (ms: number | null) => (ms ? new Date(ms).toISOString() : null)
  const { data: gravou, error } = await banco.rpc('aplicar_saque', {
    atacante: user_id, rev_atacante: atacante.rev, linha_atacante: { ...r.linha, marco_em: iso(r.linha.marco_em) },
    defensor: defensor!.user_id, rev_defensor: defensor!.rev, linha_defensor: { ...r.defensor, escudo_ate: iso(r.defensor.escudo_ate) },
  })
  if (error?.code === 'P0001' || (!error && !gravou)) return [409, { erro: 'rev' }]
  if (error) throw error
  if ((r.corpo as any).resultado?.vitoria) { const m = await banco.rpc('marcar_pvp', { dono: user_id }); if (m.error) console.error(m.error) } // o saque já está gravado: o ranking não o desfaz
  return [200, r.corpo]
}

// Ranking semanal: as listas da semana e o prêmio da semana passada. Devolve [status, corpo].
async function semanal(pedido: { op: string, tipo?: unknown, rev?: unknown, versao?: unknown }, user_id: string): Promise<[number, unknown]> {
  const agora = Date.now()
  const passada = await banco.rpc('minha_semana_passada', { eu: user_id })
  if (passada.error) throw passada.error
  const { posicao, pego } = passada.data?.[0] ?? { posicao: null, pego: false }
  const premio = premioDaPosicao(posicao)
  if (pedido.op === 'semanal') {
    const { data, error } = await banco.rpc('ranking_semanal', { tipo: pedido.tipo === 'pvp' ? 'pvp' : 'fases', eu: user_id, sem: semanaDe(agora) })
    if (error) throw error
    return [200, { linhas: data, fim: fimDaSemana(agora), passada: { posicao, pego, premio } }]
  }
  if (pego) return [409, { erro: 'pegou' }]
  const meu = await banco.from('saves').select(LINHA).eq('user_id', user_id).maybeSingle()
  if (meu.error) throw meu.error
  const r: any = pegarPremioSemanal(pedido, lerLinha(meu.data), premio)
  if (r.status !== 200) return [r.status, r.corpo]
  const { data: gravou, error } = await banco.rpc('pegar_premio_semanal', { dono: user_id, rev_antes: meu.data!.rev, linha: { ...r.linha, marco_em: new Date(r.linha.marco_em).toISOString() } })
  if (error?.code === 'P0001') return [409, { erro: 'rev' }]
  if (error) throw error
  if (!gravou) return [409, { erro: 'pegou' }]
  return [200, r.corpo]
}

// Clãs: o estado do clã (ou a lista para entrar), criar, entrar, sair, chat, chefão e doações. Devolve [status, corpo].
const CLA_MAX = 20
const DIA_MS = 24 * 3600 * 1000
const OPS_CLA = new Set(['cla', 'criarCla', 'entrarCla', 'sairCla', 'mensagem', 'golpearChefe', 'premioCla', 'doar', 'receberDoacoes'])
async function estadoDoCla(user_id: string, cla_id: number): Promise<unknown> {
  const sem = semanaDe(Date.now())
  const [cla, membros, msgs, chefe, golpes, premio, pendentes, hoje] = await Promise.all([
    banco.from('clas').select('id, nome, dono').eq('id', cla_id).single(),
    banco.rpc('membros_do_cla', { cla: cla_id }),
    banco.from('cla_mensagens').select('id, user_id, texto, criado_em').eq('cla_id', cla_id).order('id', { ascending: false }).limit(50),
    banco.from('cla_chefes').select('vida, dano').eq('cla_id', cla_id).eq('semana', sem).maybeSingle(),
    banco.from('cla_golpes').select('dia').eq('cla_id', cla_id).eq('semana', sem).eq('user_id', user_id),
    banco.from('cla_premios').select('user_id').eq('cla_id', cla_id).eq('semana', sem).eq('user_id', user_id).maybeSingle(),
    banco.from('doacoes').select('id, de, recurso, quantidade, criado_em').eq('para', user_id).eq('estado', 'pendente').order('id').limit(50),
    banco.from('doacoes').select('id', { count: 'exact', head: true }).eq('de', user_id).gte('criado_em', new Date(Date.now() - DIA_MS).toISOString()),
  ])
  for (const r of [cla, membros, msgs, chefe, golpes, premio, pendentes, hoje]) if (r.error) throw r.error
  const nomes = new Map((membros.data ?? []).map((m: any) => [m.user_id, m.apelido]))
  const hojeDia = Math.floor((Date.now() - Date.UTC(2026, 11, 21, 3)) / DIA_MS)
  const nomeDe = async (ids: string[]) => { // quem doou e já saiu do clã ainda aparece pelo apelido
    const faltam = ids.filter((id) => id && !nomes.has(id))
    if (faltam.length) { const r = await banco.from('perfis').select('user_id, apelido').in('user_id', faltam); for (const p of r.data ?? []) nomes.set(p.user_id, p.apelido) }
  }
  await nomeDe([...(msgs.data ?? []).map((m: any) => m.user_id), ...(pendentes.data ?? []).map((d: any) => d.de)])
  return {
    cla: { nome: cla.data!.nome, dono: cla.data!.dono === user_id },
    membros: (membros.data ?? []).map((m: any) => ({ apelido: m.apelido, poder: m.poder, recorde: m.recorde, eu: m.user_id === user_id, dono: m.user_id === cla.data!.dono })),
    mensagens: (msgs.data ?? []).reverse().map((m: any) => ({ apelido: nomes.get(m.user_id) ?? 'Ex-membro', texto: m.texto, em: m.criado_em, eu: m.user_id === user_id })),
    chefe: { vida: chefe.data?.vida ?? null, dano: chefe.data?.dano ?? 0, bateuHoje: (golpes.data ?? []).some((g: any) => g.dia === hojeDia), bateu: (golpes.data ?? []).length > 0, premioPego: !!premio.data, fim: fimDaSemana(Date.now()) },
    pendentes: (pendentes.data ?? []).map((d: any) => ({ id: d.id, de: nomes.get(d.de) ?? 'Ex-membro', recurso: d.recurso, quantidade: d.quantidade })),
    doacoesHoje: hoje.count ?? 0, limite: CLA_MAX, doacoesDia: DOACOES_DIA,
  }
}
async function clas(pedido: { op: string, nome?: unknown, id?: unknown, texto?: unknown, para?: unknown, r?: unknown, q?: unknown, rev?: unknown, versao?: unknown }, user_id: string): Promise<[number, unknown]> {
  const perfil = await banco.from('perfis').select('apelido').eq('user_id', user_id).maybeSingle()
  if (perfil.error) throw perfil.error
  const membro = await banco.from('cla_membros').select('cla_id').eq('user_id', user_id).maybeSingle()
  if (membro.error) throw membro.error
  const cla_id = membro.data?.cla_id ?? null
  const listar = async (): Promise<[number, unknown]> => {
    const { data, error } = await banco.rpc('clas_abertos', { limite: CLA_MAX })
    if (error) throw error
    return [200, { cla: null, abertos: data, apelido: perfil.data?.apelido ?? null }]
  }
  if (pedido.op === 'cla') return cla_id ? [200, await estadoDoCla(user_id, cla_id)] : await listar()
  if (!perfil.data?.apelido) return [403, { erro: 'apelido' }]
  if (pedido.op === 'criarCla') {
    const nome = nomeValidoDeCla(pedido.nome)
    if (!nome) return [400, { erro: 'nome' }]
    const { data, error } = await banco.rpc('criar_cla', { eu: user_id, nome_cla: nome })
    if (error) throw error
    if (!data) return [409, { erro: cla_id ? 'membro' : 'nome_em_uso' }]
    return [200, await estadoDoCla(user_id, data)]
  }
  if (pedido.op === 'entrarCla') {
    if (!Number.isSafeInteger(pedido.id)) return [400, { erro: 'cla' }]
    const { data, error } = await banco.rpc('entrar_cla', { eu: user_id, cla: pedido.id, limite: CLA_MAX })
    if (error) throw error
    if (!data) return [409, { erro: 'cheio' }]
    return [200, await estadoDoCla(user_id, pedido.id as number)]
  }
  if (!cla_id) return [404, { erro: 'sem_cla' }]
  if (pedido.op === 'sairCla') {
    const { error } = await banco.rpc('sair_cla', { eu: user_id })
    if (error) throw error
    return await listar()
  }
  if (pedido.op === 'mensagem') {
    const texto = mensagemValida(pedido.texto)
    if (!texto) return [400, { erro: 'texto' }]
    const recentes = await banco.from('cla_mensagens').select('id', { count: 'exact', head: true }).eq('user_id', user_id).gte('criado_em', new Date(Date.now() - 60e3).toISOString())
    if (recentes.error) throw recentes.error
    if ((recentes.count ?? 0) >= 10) return [429, { erro: 'rapido' }]
    const { error } = await banco.from('cla_mensagens').insert({ cla_id, user_id, texto })
    if (error) throw error
    return [200, await estadoDoCla(user_id, cla_id)]
  }
  if (pedido.op === 'golpearChefe') {
    const { data, error } = await banco.rpc('golpear_chefe_cla', { eu: user_id })
    if (error) throw error
    return [200, { ...(await estadoDoCla(user_id, cla_id) as object), golpe: data }]
  }
  const meu = await banco.from('saves').select(LINHA).eq('user_id', user_id).maybeSingle()
  if (meu.error) throw meu.error
  const linha = lerLinha(meu.data)
  const gravar = (r: any) => ({ dono: user_id, rev_antes: meu.data!.rev, linha: { ...r.linha, marco_em: new Date(r.linha.marco_em).toISOString() } })
  if (pedido.op === 'premioCla') {
    const r: any = pegarPremioSemanal(pedido, linha, PREMIO_CHEFE_CLA)
    if (r.status !== 200) return [r.status, r.corpo]
    const { data, error } = await banco.rpc('pegar_premio_cla', gravar(r))
    if (error?.code === 'P0001') return [409, { erro: 'rev' }]
    if (error) throw error
    if (!data) return [409, { erro: 'premio' }]
    return [200, { ...r.corpo, ...(await estadoDoCla(user_id, cla_id) as object) }]
  }
  if (pedido.op === 'doar') {
    if (typeof pedido.para !== 'string' || pedido.para.length > 16) return [400, { erro: 'membro' }]
    const alvo = await banco.from('perfis').select('user_id').ilike('apelido', pedido.para.replace(/[\\%_]/g, '\\$&')).maybeSingle()
    if (alvo.error) throw alvo.error
    const dele = alvo.data ? await banco.from('cla_membros').select('cla_id').eq('user_id', alvo.data.user_id).maybeSingle() : { data: null, error: null }
    if (dele.error) throw dele.error
    const hoje = await banco.from('doacoes').select('id', { count: 'exact', head: true }).eq('de', user_id).gte('criado_em', new Date(Date.now() - DIA_MS).toISOString())
    if (hoje.error) throw hoje.error
    const mesmoCla = !!alvo.data && alvo.data.user_id !== user_id && dele.data?.cla_id === cla_id
    const r: any = doarNoCla(pedido, linha, { mesmoCla, hoje: hoje.count ?? 0 })
    if (r.status !== 200) return [r.status, r.corpo]
    const { data, error } = await banco.rpc('doar_cla', { ...gravar(r), para_quem: alvo.data!.user_id, rec: r.corpo.resultado.r, qtd: r.corpo.resultado.q })
    if (error?.code === 'P0001') return [409, { erro: 'rev' }]
    if (error) throw error
    if (!data) return [404, { erro: 'membro' }]
    return [200, { ...r.corpo, ...(await estadoDoCla(user_id, cla_id) as object) }]
  }
  if (pedido.op === 'receberDoacoes') {
    const pend = await banco.from('doacoes').select('id, recurso, quantidade').eq('para', user_id).eq('estado', 'pendente').order('id').limit(50)
    if (pend.error) throw pend.error
    if (!pend.data.length) return [404, { erro: 'nada' }]
    const r: any = receberDoacoes(pedido, linha, pend.data)
    if (r.status !== 200) return [r.status, r.corpo]
    const { data, error } = await banco.rpc('receber_doacoes', { ...gravar(r), ids: r.ids })
    if (error?.code === 'P0001') return [409, { erro: 'rev' }]
    if (error) throw error
    if (!data) return [409, { erro: 'nada' }]
    return [200, { ...r.corpo, ...(await estadoDoCla(user_id, cla_id) as object) }]
  }
  return [400, { erro: 'op' }]
}

// Passe de temporada: o que já foi pego e o resgate do prêmio do dia. Devolve [status, corpo].
async function passe(pedido: { op: string, trilha?: unknown, rev?: unknown, versao?: unknown }, user_id: string): Promise<[number, unknown]> {
  const agora = Date.now()
  const { temporada, dia, fim } = momentoDoPasse(agora)
  const lido = await banco.from('passe').select('gratis, vip').eq('user_id', user_id).eq('temporada', temporada).maybeSingle()
  if (lido.error) throw lido.error
  const pegos = { gratis: lido.data?.gratis ?? 0, vip: lido.data?.vip ?? 0 }
  const vip_ate = await vipAte(user_id)
  if (pedido.op === 'passe') return [200, { temporada, dia, fim, pegos, vip_ate }]
  const meu = await banco.from('saves').select(LINHA).eq('user_id', user_id).maybeSingle()
  if (meu.error) throw meu.error
  const r = pegarPremio(pedido, lerLinha(meu.data), agora, vip_ate !== null, pegos)
  if (r.status !== 200) return [r.status, r.corpo]
  const { data: gravou, error } = await banco.rpc('pegar_premio', {
    dono: user_id, temp: r.temporada, trilha: pedido.trilha, marca: r.bit, rev_antes: meu.data!.rev,
    linha: { ...r.linha, marco_em: new Date(r.linha.marco_em).toISOString() },
  })
  if (error?.code === 'P0001') return [409, { erro: 'rev' }]
  if (error) throw error
  if (!gravou) return [409, { erro: 'pegou' }]
  return [200, r.corpo]
}

// Troca entre jogadores no Mercado: a lista, anunciar, comprar, retirar e receber as vendas. Devolve [status, corpo].
const RECURSOS = ['comida', 'agua', 'remedios', 'combustivel', 'energia', 'pecas']
async function troca(pedido: { op: string, r?: unknown, de?: unknown, id?: unknown, rev?: unknown, versao?: unknown }, user_id: string): Promise<[number, unknown]> {
  const perfil = await banco.from('perfis').select('apelido').eq('user_id', user_id).maybeSingle()
  if (perfil.error) throw perfil.error
  const apelido = perfil.data?.apelido ?? null
  const meus = await banco.from('anuncios').select('id, recurso, item, pet, quantidade, preco, liquido, estado, criado_em').eq('vendedor', user_id).in('estado', ['aberto', 'vendido']).order('criado_em')
  if (meus.error) throw meus.error
  if (pedido.op === 'anuncios' && pedido.de !== undefined) { // o que um jogador está vendendo (aberto pelo abrigo dele no PVP)
    if (typeof pedido.de !== 'string' || pedido.de.length > 16) return [400, { erro: 'alvo' }]
    const dono = await banco.from('perfis').select('user_id, apelido').ilike('apelido', pedido.de.replace(/[\\%_]/g, '\\$&')).maybeSingle()
    if (dono.error) throw dono.error
    if (!dono.data || dono.data.user_id === user_id) return [200, { anuncios: [], apelido }]
    const { data, error } = await banco.from('anuncios').select('id, recurso, item, pet, quantidade, preco, criado_em').eq('vendedor', dono.data.user_id).eq('estado', 'aberto').order('criado_em', { ascending: false }).limit(40)
    if (error) throw error
    const nome = dono.data.apelido
    return [200, { anuncios: data.map((a) => ({ ...a, apelido: nome })), apelido }]
  }
  if (pedido.op === 'anuncios') {
    const rec = typeof pedido.r === 'string' && (RECURSOS.includes(pedido.r) || pedido.r === 'item' || pedido.r === 'pet') ? pedido.r : null // 'item' e 'pet': só itens ou só pets
    const { data, error } = await banco.rpc('anuncios_abertos', { eu: user_id, rec })
    if (error) throw error
    const hist = await banco.rpc('historico_mercado')
    if (hist.error) console.error(hist.error) // sem histórico, a lista ainda serve
    return [200, { anuncios: data, meus: meus.data, apelido, historico: hist.data ?? [] }]
  }
  const meu = await banco.from('saves').select(LINHA).eq('user_id', user_id).maybeSingle()
  if (meu.error) throw meu.error
  const linha = lerLinha(meu.data)
  const vendidos = meus.data.filter((a) => a.estado === 'vendido')
  let anuncio = null
  if (pedido.op === 'comprarAnuncio' || pedido.op === 'retirarAnuncio') {
    if (!Number.isSafeInteger(pedido.id)) return [400, { erro: 'anuncio' }]
    const lido = await banco.from('anuncios').select('id, vendedor, recurso, item, pet, quantidade, preco, estado').eq('id', pedido.id).maybeSingle()
    if (lido.error) throw lido.error
    anuncio = lido.data
  }
  const x = { apelido, abertos: meus.data.length - vendidos.length, anuncio, liquido: vendidos.reduce((s, a) => s + a.liquido, 0) }
  const r: any = trocar(pedido, linha, x, user_id) // as regras são JS: o tipo não acompanha o status
  if (r.status !== 200) return [r.status, r.corpo]
  const base = { rev_antes: r.linha.rev - 1, linha: { ...r.linha, marco_em: new Date(r.linha.marco_em).toISOString() } }
  const { data: gravou, error } = pedido.op === 'anunciar'
    ? await banco.rpc('anunciar', { dono: user_id, ...base, rec: pedido.r, qtd: r.corpo.resultado.q, valor: r.corpo.resultado.preco, liq: r.liquido, limite: TROCA_ANUNCIOS })
    : pedido.op === 'anunciarItem'
      ? await banco.rpc('anunciar_item', { dono: user_id, ...base, coisa: r.corpo.resultado.item, valor: r.corpo.resultado.preco, liq: r.liquido, limite: TROCA_ANUNCIOS })
    : pedido.op === 'anunciarPet'
      ? await banco.rpc('anunciar_pet', { dono: user_id, ...base, bicho: r.corpo.resultado.pet, valor: r.corpo.resultado.preco, liq: r.liquido, limite: TROCA_ANUNCIOS })
    : pedido.op === 'receberVendas'
      ? await banco.rpc('receber_vendas', { dono: user_id, ...base, ids: vendidos.map((a) => a.id) })
      : await banco.rpc(pedido.op === 'comprarAnuncio' ? 'comprar_anuncio' : 'retirar_anuncio', { [pedido.op === 'comprarAnuncio' ? 'quem' : 'dono']: user_id, ...base, anuncio: pedido.id })
  if (error?.code === 'P0001') return [409, { erro: 'rev' }]
  if (error) throw error
  if (!gravou) return ['anunciar', 'anunciarItem', 'anunciarPet'].includes(pedido.op) ? [409, { erro: 'cheio' }] : [404, { erro: 'anuncio' }]
  return [200, r.corpo]
}
const OPS_TROCA = new Set(['anuncios', 'anunciar', 'anunciarItem', 'anunciarPet', 'comprarAnuncio', 'retirarAnuncio', 'receberVendas'])

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  try {
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '')
    const { data } = token ? await banco.auth.getUser(token) : { data: { user: null } }
    if (!data.user) return responder(401, { erro: 'login' })

    const texto = await req.text()
    if (texto.length > 400_000) return responder(413, { erro: 'tamanho' })
    let pedido
    try { pedido = JSON.parse(texto) } catch { return responder(400, { erro: 'pedido' }) }

    const user_id = data.user.id
    if (pedido?.op === 'apagarConta') { // apaga a conta; partida, apelido, VIP e passe vão junto (on delete cascade)
      const { error } = await banco.auth.admin.deleteUser(user_id)
      if (error) throw error
      return responder(200, { apagada: true })
    }
    if (pedido?.op === 'perfil' || pedido?.op === 'apelido' || pedido?.op === 'ranking') return responder(...await social(pedido, user_id))
    if (pedido?.op === 'alvos' || pedido?.op === 'saquear') return responder(...await saques(pedido, user_id))
    if (pedido?.op === 'passe' || pedido?.op === 'premio') return responder(...await passe(pedido, user_id))
    if (pedido?.op === 'semanal' || pedido?.op === 'premioSemanal') return responder(...await semanal(pedido, user_id))
    if (OPS_CLA.has(pedido?.op)) return responder(...await clas(pedido, user_id))
    if (OPS_TROCA.has(pedido?.op)) return responder(...await troca(pedido, user_id))
    const lido = await banco.from('saves').select('rev, estado, acoes, passos, marco_em, recorde').eq('user_id', user_id).maybeSingle()
    if (lido.error) throw lido.error
    const antiga = lido.data && { ...lido.data, marco_em: Date.parse(lido.data.marco_em) }

    const vip = pedido?.op === 'abrir' && antiga ? (await vipAte(user_id)) !== null : false
    const { status, corpo, linha, pontos, importada } = atender(pedido, antiga, Date.now(), vip)
    if (linha) {
      const nova: Record<string, unknown> = { ...linha, marco_em: new Date(linha.marco_em).toISOString() }
      if (pontos) Object.assign(nova, pontos, !antiga || pontos.recorde > antiga.recorde ? { recorde_em: new Date().toISOString() } : {})
      if (importada !== undefined) nova.importada = importada
      // Só grava se ninguém gravou desde a leitura.
      const { data: gravou, error } = antiga
        ? await banco.from('saves').update(nova).eq('user_id', user_id).eq('rev', antiga.rev).select('rev')
        : await banco.from('saves').insert({ user_id, ...nova }).select('rev')
      if (error?.code === '23505' || (!error && !gravou.length)) return responder(409, { erro: 'rev' })
      if (error) throw error
    }
    return responder(status, corpo)
  } catch (erro) {
    console.error(erro)
    return responder(500, { erro: 'servidor' })
  }
})
