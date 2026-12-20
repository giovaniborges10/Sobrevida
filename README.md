# SOBREVIDA

Jogo idle de navegador: um esquadrão de sobreviventes contra zumbis, saqueadores (NPCs) e outros jogadores.

**Versão do design:** v0.4 · **Código do jogo:** protótipo da Fase 1 (v0.1.0)

## Jogar

Requer [Node.js](https://nodejs.org). Na pasta do projeto:

```bash
npm install   # só na primeira vez
npm start     # abre o jogo no navegador
npm test      # testa as regras de combate
```

O progresso fica salvo no navegador. No protótipo, o ganho offline é calculado no próprio navegador; na Fase 3 ele passa para o servidor.

## Arquivos

- [src/motor.js](src/motor.js): regras de combate, XP, melhorias e save, sem nada de tela. Os números de equilíbrio estão no topo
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

## Próximos passos

1. Jogar o protótipo e ajustar o ritmo do combate
2. Fase 2: equipe de 5 sobreviventes, raridades e equipamentos
3. Desenhar a Oficina (fabricar, consertar e desmontar itens)

## Branches

`main` é a principal. Cada mudança é feita em uma branch própria.
