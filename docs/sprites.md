# Sprites dos personagens

O que o jogo precisa para trocar os bonecos desenhados no código por sprites feitos à mão.

## Tamanho e formato

- Quadro de **64×64 px**. O boneco ocupa uns 52 a 56 px de altura, centralizado, com os pés sempre na **linha 60**. Na cena, cada pixel do sprite vira 2 pixels na tela.
- **PNG com fundo transparente**, sem antisserrilhado e sem pixels semitransparentes.
- **Sem sombra no chão**: o jogo desenha a sombra.
- Sobreviventes virados para a **direita**, zumbis para a **esquerda**.
- **Um arquivo por animação**, com os quadros lado a lado na horizontal. Exemplo: `parado.png` com 4 quadros tem 256×64.

## Animações dos sobreviventes

| Animação | Quadros |
|---|---|
| parado (respirando) | 4 |
| ataque corpo a corpo | 3 a 4 |
| ataque com tiro (recuo) | 2 a 3 |
| levando dano | 1 a 2 |
| caído (deitado no chão) | 1 |
| andar (opcional, para o abrigo) | 4 a 6 |

## Como montar os 25 personagens

### A) Por camadas (recomendado)

Um corpo-base e peças separadas, todas no mesmo quadro de 64×64 e alinhadas quadro a quadro com o corpo:

- **Corpo-base**: pele, olhos e mãos.
- **Penteados (10)**: careca, coque, curto, topete, cacheado, rabo, longo, franja, dreads, moicano.
- **Roupas (8)**: colete, avental, moletom, camisa, jaleco, regata, jaqueta, macacão.
- **Calça**: 1.
- **Acessórios (12)**: barba, bigode, tatuagem, óculos, óculos de solda, boné, chapéu, bandana, capuz, cicatriz, gravata, câmera.
- **Armas iniciais**: escudo, taco, faca, pistola.
- **Outras armas**: marreta, espada, haste, motosserra, fuzil, arco, lança-chamas.

Para o jogo recolorir sem você desenhar cada cor, pinte pele, cabelo, roupa e calça com uma **paleta fixa de 3 tons** (claro, médio e escuro) e anote abaixo os hexadecimais. O jogo troca pelas cores de cada personagem, que estão em `src/visual.js`.

| Parte | Claro | Médio | Escuro |
|---|---|---|---|
| Pele | | | |
| Cabelo | | | |
| Roupa | | | |
| Calça | | | |

### B) Um boneco pronto por personagem

Dá mais trabalho (25 personagens × todas as animações), mas cada um fica com desenho próprio. Use o mesmo formato, com o nome do personagem no arquivo.

## Zumbis

Quatro tipos: errante, corredor, inchado, blindado.

| Animação | Quadros |
|---|---|
| andar | 4 |
| ataque | 2 a 3 |
| dano | 1 |
| morte | 3 a 4 |

O inchado e o blindado podem usar quadro maior, até **80×80**, com os pés na mesma linha de baixo.

## Retratos (opcional)

Um busto de 64×64 por personagem. Sem ele, o jogo recorta o retrato do sprite.

## Onde colocar e como nomear

Coloque os arquivos em `public/sprites/`:

```
public/sprites/herois/corpo/parado.png
public/sprites/herois/cabelo/curto/parado.png
public/sprites/herois/roupa/jaleco/parado.png
public/sprites/herois/arma/pistola/parado.png
public/sprites/zumbis/errante/andar.png
public/sprites/retratos/Selene.png
```

Use nomes em minúsculas e sem acento nas pastas e arquivos. A exceção são os retratos, que levam o nome do personagem.

## Por onde começar

Mande primeiro um teste: **um corpo-base, uma roupa, um penteado, uma arma e um zumbi**, só com a animação "parado". Assim confirmamos o tamanho e o estilo na cena antes de desenhar o resto.
