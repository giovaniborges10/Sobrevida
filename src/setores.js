// Fundos pintados dos 20 setores (cada setor tem 10 fases). Depois do setor 20 a lista recomeça.
// As imagens (1010x390) ficam em public/fundos e só carregam quando o setor aparece.
export const SETORES = ['Bairro residencial', 'Avenida comercial', 'Posto desativado', 'Estação de metrô', 'Hospital evacuado',
  'Zona industrial', 'Porto de contêineres', 'Pátio ferroviário', 'Estrada florestal', 'Fazenda abandonada',
  'Barragem', 'Cidade inundada', 'Campus isolado', 'Parque urbano', 'Aeroporto',
  'Abrigo civil', 'Cidade congelada', 'Zona de poeira', 'Túnel rodoviário', 'Metrópole apagada']

export const setorDaFase = (f) => Math.floor((f - 1) / 10) % SETORES.length
export const nomeDoSetor = (f) => SETORES[setorDaFase(f)]
export const arquivoDoSetor = (i) => `/fundos/${String(i + 1).padStart(2, '0')}.webp`

// Imagem do setor já carregada, ou null enquanto carrega (quem desenha usa o cenário antigo nesse meio tempo).
const imagens = new Map()
function pedir(i) {
  let img = imagens.get(i)
  if (!img) {
    img = new Image()
    img.decoding = 'async'
    img.src = arquivoDoSetor(i)
    imagens.set(i, img)
  }
  return img
}
export function fundoDoSetor(i) {
  const img = pedir(i)
  if (img.complete && img.naturalWidth) pedir((i + 1) % SETORES.length) // com este pronto, o próximo setor já vai carregando (só ele)
  return img.complete && img.naturalWidth ? img : null
}
