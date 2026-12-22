// Batalha entre equipes de jogadores (saque contra outro abrigo). Regras puras e determinísticas:
// com os mesmos lutadores e o mesmo sorteador, o servidor e o navegador chegam no mesmo resultado.

export const RODADAS = 30 // se ninguém cair até aqui, a defesa segura
export const FORTE_MAX = 3
export const ALVOS_MAX = 2

// Lutador a partir dos atributos do motor. Vida e ataque em décimos, inteiros, para o registro ser pequeno sem perder precisão.
const DEZ = 10
export function lutador(nome, raridade, a, mult = 1, atqMult = 1) {
  return {
    nome, raridade,
    vid: Math.max(1, Math.round(a.VID * mult * DEZ)),
    atq: Math.max(1, Math.round(a.ATQ * a.dano * atqMult * DEZ)),
    def: Math.round(a.DEF), vel: Math.round(a.VEL), crt: Math.round(a.CRT),
    alvos: Math.min(ALVOS_MAX, Math.max(1, a.alvos | 0)),
  }
}

const inteiro = (n, max) => Number.isInteger(n) && n >= 0 && n <= max
export const lutadorValido = (l) => l && typeof l === 'object' && typeof l.nome === 'string' && l.nome.length <= 40 && typeof l.raridade === 'string' && l.raridade.length <= 12 &&
  inteiro(l.vid, 1e15) && l.vid >= 1 && inteiro(l.atq, 1e15) && l.atq >= 1 && inteiro(l.def, 1e6) && inteiro(l.vel, 1000) && inteiro(l.crt, 100) && inteiro(l.alvos, ALVOS_MAX) && l.alvos >= 1 &&
  Object.keys(l).length === 8

// O portão do abrigo: aguenta conforme as defesas (forte) e o tamanho das equipes.
export function portao(atacantes, defensores, forte) {
  const media = (xs, k) => xs.reduce((s, l) => s + l[k], 0) / Math.max(1, xs.length)
  const base = defensores.length ? defensores : atacantes
  return { nome: 'Portão', raridade: 'portao', vid: Math.max(1, Math.round(media(base, 'vid') * (1 + forte))), atq: Math.max(1, Math.round(media(base, 'atq') * (0.5 + 0.5 * forte))), def: Math.round(media(base, 'def')), vel: 60, crt: 0, alvos: 1 }
}

// a, d: lutadores de cada lado (o portão já entra em d). rnd: sorteador de 0 a 1.
// Devolve { vitoria, sobra (fração da vida do atacante que sobrou), restam (vida de cada atacante no fim), golpes: [[lado, de, para, dano, critico]] }.
export function batalhar(a, d, rnd) {
  const lados = [a.map((l) => ({ ...l, resta: l.vid, energia: 0 })), d.map((l) => ({ ...l, resta: l.vid, energia: 0 }))]
  const golpes = []
  const vivos = (k) => lados[k].filter((l) => l.resta > 0)
  for (let rodada = 0; rodada < RODADAS && vivos(0).length && vivos(1).length; rodada++) {
    const ordem = [...lados[0].map((l, i) => [0, i, l]), ...lados[1].map((l, i) => [1, i, l])].sort((x, y) => y[2].vel - x[2].vel || x[0] - y[0] || x[1] - y[1])
    for (const [k, i, l] of ordem) {
      l.energia += l.vel / 100
      while (l.energia >= 1 && l.resta > 0) {
        l.energia--
        const outros = lados[1 - k].map((o, j) => [o, j]).filter(([o]) => o.resta > 0).slice(0, l.alvos)
        if (!outros.length) break
        for (const [o, j] of outros) {
          const critico = rnd() * 100 < l.crt
          const dano = Math.max(1, Math.round(l.atq * (100 / (100 + o.def)) * (critico ? 1.5 : 1) * (0.9 + 0.2 * rnd())))
          o.resta = Math.max(0, o.resta - dano)
          golpes.push([k, i, j, dano, critico ? 1 : 0])
        }
      }
    }
  }
  const vitoria = vivos(0).length > 0 && vivos(1).length === 0
  const total = lados[0].reduce((s, l) => s + l.vid, 0)
  const sobra = lados[0].reduce((s, l) => s + l.resta, 0) / Math.max(1, total)
  return { vitoria, sobra, restam: lados[0].map((l) => l.resta), golpes }
}
