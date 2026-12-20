# SOBREVIDA

Jogo idle de navegador: um esquadrão de sobreviventes contra zumbis, saqueadores (NPCs) e outros jogadores.

**Versão do design:** v0.4 · **Código do jogo:** Fase 2, equipe e equipamentos (v0.2.0)

## Jogar

Requer [Node.js](https://nodejs.org). Na pasta do projeto:

```bash
npm install   # só na primeira vez
npm start     # abre o jogo no navegador
npm test      # testa as regras de combate
```

O progresso fica salvo no navegador. No protótipo, o ganho offline é calculado no próprio navegador; na Fase 3 ele passa para o servidor.

## Arquivos

- [src/motor.js](src/motor.js): combate, grupo, equipe, XP e save, sem nada de tela. Os números de equilíbrio estão no topo
- [src/itens.js](src/itens.js): tipos de arma, sorteio de itens, afixos e quem pode usar o quê
- [src/habilidades.js](src/habilidades.js): a habilidade de cada sobrevivente
- [src/cena.js](src/cena.js): desenho da batalha
- [src/main.js](src/main.js): menus e ciclo do jogo
- [docs/conversa.md](docs/conversa.md): conversa original em que o jogo foi criado
- [docs/wiki-v0.4.html](docs/wiki-v0.4.html): cópia da Wiki v0.4
- [dados/jogo.json](dados/jogo.json): sobreviventes, pets, armas, itens, raridades e construções, extraídos da Wiki v0.4

Zonas, inimigos, NPCs, afixos, eventos do abrigo e roadmap ainda estão só na Wiki.

## Já definido

- 7 raridades e Qualidade de 0 a 100, com mínimo por raridade
- 6 funções, 25 sobreviventes e 22 pets
- 23 tipos de arma com restrição por função e 133 itens
- Abrigo com 6 recursos e 18 construções

## Ainda não está no jogo

- Slots de munição, bomba e arremesso, que dependem da Oficina
- Desgaste e conserto de armas e armaduras
- Efeito próprio de cada item do catálogo e efeito único de Lendários e Relíquias. Hoje contam o tipo, a raridade, a Qualidade, o nível e os afixos
- Afixo Silencioso, Soro de Potencial e pets

## Próximos passos

1. Jogar a Fase 2 e ajustar o ritmo
2. Fase 3: login, save na nuvem e progresso offline calculado no servidor
3. Fase 4: Abrigo, Oficina e pets

## Branches

`main` é a principal. Cada mudança é feita em uma branch própria.
