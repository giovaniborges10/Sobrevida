// Junta as regras do jogo num arquivo só para a função do Supabase. Leva do jogo.json apenas o que o motor usa.
import { build } from 'vite'
const so = (lista, ...campos) => lista.map((x) => Object.fromEntries(campos.filter((c) => c in x).map((c) => [c, x[c]])))

await build({
  configFile: false,
  publicDir: false, // as imagens do jogo não vão para a função
  logLevel: 'warn',
  plugins: [{
    name: 'jogo-enxuto',
    enforce: 'pre',
    transform(texto, id) {
      if (!id.endsWith('jogo.json')) return
      const j = JSON.parse(texto)
      const enxuto = {
        funcoes: j.funcoes, atributos: j.atributos, base_por_funcao: j.base_por_funcao, faixas_qualidade: so(j.faixas_qualidade, 'name', 'min', 'max', 'chance'),
        raridades: j.raridades.map(({ title, color, colorLight, note, ...r }) => r),
        sobreviventes: so(j.sobreviventes, 'name', 'role', 'rarity', 'weapon', 'skill').map((x) => ({ ...x, skill: x.skill.split(':')[0] })),
        tipos_de_arma: so(j.tipos_de_arma, 'tipo', 'funcoes'),
        pets: so(j.pets, 'nome', 'familia', 'raridade'),
        construcoes: so(j.construcoes, 'name', 'cat', 'unlock', 'res', 'prod', 'cost', 'time', 'worker'),
        itens: so(j.itens.filter((i) => ['arma', 'cabeca', 'peito', 'botas', 'acessorio'].includes(i.categoria)), 'nome', 'categoria', 'raridade', 'tipo'),
      }
      return { code: JSON.stringify(enxuto), map: null }
    },
  }],
  build: {
    ssr: 'src/servidor.js', outDir: 'supabase/functions/jogo', emptyOutDir: false, minify: true, target: 'es2022',
    rollupOptions: { output: { entryFileNames: 'regras.gen.js' } },
  },
})
