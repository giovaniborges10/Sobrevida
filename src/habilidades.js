// Uma habilidade por sobrevivente. Com "recarga", é usada sozinha em combate; usar() devolve false se não valeu a pena.
// m traz as ações do motor (golpear, atacar, curar, atordoar), l é a luta e p é quem usa.
const vivos = (l) => l.herois.filter((p) => !p.caido)
const ferido = (l) => vivos(l).reduce((a, b) => (b.vida / b.a.VID < a.vida / a.a.VID ? b : a))
const passiva = (efeito, dados) => ({ recarga: 0, efeito, ...dados })
const ativa = (recarga, efeito, usar, dados) => ({ recarga, efeito: `A cada ${recarga} s, ${efeito}`, usar, ...dados })
const tresVezes = (m, l, p) => m.atacar(p) && (m.atacar(p), m.atacar(p), true)

export const HABILIDADES = {
  'Chico Tatuado': ativa(12, 'atrai todos os ataques e leva metade do dano por 4 s', (m, l, p) => { p.guarda = 4; l.provocador = p }),
  'Dona Carol': ativa(14, 'dá escudo à equipe e cura 6% da vida', (m, l, p) => {
    for (const q of vivos(l)) { q.escudo = Math.max(q.escudo, p.a.VID * 0.1); m.curar(q, q.a.VID * 0.06) }
  }),
  Treinador: ativa(14, 'a equipe ganha +15% de ataque por 6 s', (m, l) => { l.bAtq = 6 }),
  'Cris Ruivo': ativa(12, 'empurra quem está perto e atordoa por 2 s', (m, l, p) => {
    const perto = l.zumbis.filter((z) => z.x - p.x < 160)
    if (!perto.length) return false
    for (const z of perto) { z.x += 60; m.golpear(p, z) }
    m.atordoar(2, perto)
  }),
  'Sang-ho': ativa(18, 'bloqueia todo o dano da equipe por 3 s', (m, l) => { l.imune = 3 }),

  Selene: ativa(6, 'cura o aliado mais ferido', (m, l, p) => {
    const q = ferido(l)
    if (q.vida > q.a.VID * 0.9) return false
    m.curar(q, p.a.ATQ * 4.5 * p.a.cura)
  }),
  'Seu Ercílio': ativa(12, 'remove infecção e regenera a equipe por 5 s', (m, l, p) => {
    for (const q of vivos(l)) { q.infec = 0; q.regen = 5; q.regenV = p.a.ATQ * 0.5 * p.a.cura }
  }),
  'Dr. Roberto Nevile': ativa(12, 'cura a equipe e dá +15% de defesa por 6 s', (m, l, p) => {
    for (const q of vivos(l)) m.curar(q, p.a.ATQ * 2.2 * p.a.cura)
    l.bDef = 6
  }),
  Elis: ativa(15, 'revive um aliado com 50% da vida, ou cura o mais ferido', (m, l, p) => {
    const q = l.herois.find((x) => x.caido)
    if (q) { q.caido = false; q.vida = q.a.VID * 0.5; q.infec = 0 } else m.curar(ferido(l), p.a.ATQ * 4 * p.a.cura)
  }),

  'Luís do TI': ativa(8, 'dispara 3 tiros seguidos', tresVezes),
  Zoé: passiva('+20% de crítico ao repetir o mesmo alvo', { mira: 20 }),
  'Jéssica Valentim': ativa(6, 'desvia do próximo golpe e revida com crítico', (m, l, p) => { p.esquiva = 1 }),
  Tocantins: passiva('+50% de dano em Corredores', { caca: 'corredor' }),

  Xande: passiva('Com menos de 30% de vida, +30% de ataque', { furia: 1.3 }),
  Micaela: ativa(9, 'dá três cortes seguidos', tresVezes),
  Cinza: ativa(12, 'ganha +40% de velocidade de ataque por 5 s', (m, l, p) => { p.pressa = 5 }),
  Diácono: ativa(13, 'atropela todos os zumbis e causa sangramento', (m, l, p) => {
    for (const z of l.zumbis) { m.golpear(p, z, 1.3); z.sangra = 4; z.sangraV = Math.max(z.sangraV, p.a.ATQ * 0.15) }
  }),
  Erre: passiva('Cada abate cura 5% da vida', { fome: 0.05 }),

  'Nina Gambiarra': ativa(14, 'uma torreta atira por 8 s', (m, l, p) => { l.torreta = 8; l.dono = p }),
  'Elinho Mecânico': ativa(13, 'uma armadilha explode na frente da horda', (m, l, p) => {
    const perto = l.zumbis.filter((z) => z.x < l.frente + 220)
    if (!perto.length) return false
    for (const z of perto) m.golpear(p, z, 1.8)
  }),
  'Dr. Gerson Freire': ativa(13, 'atordoa a horda por 2 s', (m, l) => m.atordoar(2, l.zumbis)),

  Glênio: passiva('+10% de sucata e de chance de item', { loot: 10 }),
  'Franco Oeste': ativa(11, 'o flash atordoa a horda por 1,5 s', (m, l) => m.atordoar(1.5, l.zumbis)),
  'Caio Grua': ativa(6, 'desvia do próximo golpe e revida. +5% de sucata e de itens', (m, l, p) => { p.esquiva = 1 }, { loot: 5 }),
  'Dario Dias': ativa(10, 'os 3 ataques seguintes são críticos', (m, l, p) => { p.certeiro = 3 }),
}
