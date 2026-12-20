// Regras do servidor, sem banco nem rede. A função supabase/functions/jogo chama isto com a hora do servidor.
import * as M from './motor.js'
import * as P from './partida.js'

const MS = M.PASSO * 1000
const FOLGA = 5000 // diferença tolerada entre os relógios
const erro = (status, motivo) => ({ status, corpo: { erro: motivo } })
const abrir = (linha, agora) => ({
  status: 200, linha,
  corpo: { rev: linha.rev, estado: linha.estado, acoes: linha.acoes, passos: linha.passos, fora: Math.max(0, (agora - linha.marco_em - linha.passos * MS) / 1000) },
})
const nova = (e, antiga, agora) => abrir({ rev: (antiga?.rev ?? 0) + 1, estado: M.serializar(e), acoes: [], passos: 0, marco_em: agora }, agora)

// linha: o que está no banco, ou null. Devolve { status, corpo } e, quando algo muda, a nova linha.
export function atender(p, linha, agora) {
  if (p?.versao !== P.VERSAO) return erro(426, 'versao')

  if (p.op === 'novo' || p.op === 'importar') {
    if (linha && p.substituir !== true) return erro(409, 'existe')
    if (p.op === 'novo') return M.INICIAIS.some((s) => s.name === p.inicial) ? nova(M.novoJogo(p.inicial), linha, agora) : erro(400, 'inicial')
    const e = M.restaurar(p.estado)
    if (!e) return erro(400, 'save')
    e.sementes = M.novasSementes()
    return nova(e, linha, agora)
  }

  if (!linha) return p.op === 'abrir' ? { status: 200, corpo: { vazio: true } } : erro(404, 'vazio')
  // Quem fica fora mais que o limite só recebe o limite, mesmo trocando a hora do computador.
  linha = { ...linha, marco_em: Math.max(linha.marco_em, agora - linha.passos * MS - M.LIMITE_FORA * 1000) }
  if (p.op === 'abrir') return abrir({ ...linha, rev: linha.rev + 1 }, agora)
  if (p.op !== 'salvar') return erro(400, 'op')

  const { acoes, passos } = p
  if (p.rev !== linha.rev) return erro(409, 'rev')
  if (!Array.isArray(acoes) || acoes.length > P.ACOES_MAX || !Number.isInteger(passos) || passos < linha.passos || passos - linha.passos > P.PASSOS_MAX) return erro(400, 'pedido')
  if (acoes.length && !(acoes[0]?.[0] >= linha.passos)) return erro(400, 'acoes')
  if (passos * MS > agora - linha.marco_em + FOLGA) return erro(400, 'tempo')

  const s = P.refazer(M.restaurar(JSON.parse(linha.estado)), [...linha.acoes, ...acoes], passos)
  if (!s) return erro(400, 'acoes')
  const rev = linha.rev + 1
  return {
    status: 200,
    corpo: { rev, marco: s.marco.passos, resumo: P.resumo(s.marco.estado) },
    linha: { rev, estado: s.marco.estado, acoes: P.pendentes(s), passos: passos - s.marco.passos, marco_em: linha.marco_em + s.marco.passos * MS },
  }
}
