// Conversa com o Supabase: login e envio da partida. A chave é pública; quem protege os dados é o servidor.
import { createClient } from '@supabase/supabase-js'
import { VERSAO, PASSOS_MAX } from './partida.js'

const URL_BASE = import.meta.env.VITE_SUPABASE_URL ?? 'https://aezjinrckimxhsljztzl.supabase.co'
const CHAVE = import.meta.env.VITE_SUPABASE_KEY ?? 'sb_publishable_0wBjtptQcs4IqthBFjqzqQ_sq_p1HCS'
const cliente = createClient(URL_BASE, CHAVE)
export const { auth } = cliente

let token = null

// Medidor de online: cada navegador com o jogo aberto marca presença num canal em tempo real.
// As abas do mesmo navegador usam a mesma marca, então contam uma vez só.
export function contarOnline(mostrar) {
  let marca = localStorage.getItem('sobrevida-presenca')
  if (!marca) { marca = crypto.randomUUID(); localStorage.setItem('sobrevida-presenca', marca) }
  const canal = cliente.channel('online', { config: { presence: { key: marca } } })
  canal.on('presence', { event: 'sync' }, () => mostrar(Object.keys(canal.presenceState()).length))
  canal.subscribe((estado) => { if (estado === 'SUBSCRIBED') canal.track({ desde: Date.now() }) })
}
auth.onAuthStateChange((_, sessao) => { token = sessao?.access_token ?? null })

// Aviso, manutenção e evento da administração. Não precisa de conta. null: sem conexão.
export async function lerAvisos() {
  try {
    const r = await fetch(`${URL_BASE}/functions/v1/jogo?avisos`, { method: 'POST', headers: { apikey: CHAVE } })
    return r.ok ? await r.json() : null
  } catch {
    return null
  }
}

// status 0: sem conexão.
export async function pedir(corpo, saindo = false) {
  try {
    if (!saindo) token = (await auth.getSession()).data.session?.access_token ?? null // renova se estiver vencido
    const r = await fetch(`${URL_BASE}/functions/v1/jogo`, {
      method: 'POST', keepalive: saindo, headers: { apikey: CHAVE, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ versao: VERSAO, ...corpo }),
    })
    return { status: r.status, ...(await r.json()) }
  } catch {
    return { status: 0 }
  }
}

// Envio contínuo de uma partida aberta. base: passo em que está o começo de fase guardado no servidor.
export function criarEnvio(p, rev) {
  let base = 0
  let feitas = p.acoes.length
  let enviando = false
  let duvida = false // o último pedido caiu: pode ter sido gravado sem a resposta chegar

  // Devolve 'ok', 'depois' (tentar mais tarde), 'outro' (aberta em outro lugar), 'versao', 'login' ou 'reabrir'.
  async function enviar(saindo = false) {
    if (enviando) return 'ok'
    enviando = true
    try {
      for (const total = p.passos; ;) {
        const novas = p.acoes.slice(feitas)
        const ate = Math.min(total, base + PASSOS_MAX, novas[1500]?.[0] ?? Infinity)
        const acoes = novas.filter((a) => a[0] <= ate).map(([n, ...a]) => [n - base, ...a])
        const marcos = new Map(p.marcos) // o jogo continua andando enquanto o pedido vai e volta
        const r = await pedir({ op: 'salvar', rev, acoes, passos: ate - base }, saindo)
        if (r.status === 409) return duvida || r.erro === 'saque' ? 'reabrir' : 'outro'
        if (r.status === 426) return 'versao'
        if (r.status === 401) return 'login'
        if (r.status === 503 && r.erro === 'manutencao') return 'manutencao' // o jogo segue; grava quando acabar
        if (r.status === 403 && r.erro === 'suspenso') return 'suspenso'
        if (r.status === 429) return 'depois' // pedidos demais neste minuto: nada foi gravado, tenta de novo daqui a pouco
        if (r.status === 0 || r.status >= 500) { duvida = true; return 'depois' }
        if (r.status !== 200) return 'reabrir'
        duvida = false
        rev = r.rev
        base += r.marco
        if (marcos.get(base) !== r.resumo) return 'reabrir' // o resultado do servidor é o que vale
        for (const n of p.marcos.keys()) if (n < base) p.marcos.delete(n)
        p.acoes.splice(0, feitas + acoes.length)
        feitas = 0
        if (ate >= total) return 'ok'
      }
    } finally {
      enviando = false
    }
  }
  enviar.rev = () => rev // o saque vai junto da última gravação
  return enviar
}
