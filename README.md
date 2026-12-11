#  Vida do Idoso – Jogo Digital Interativo

> Uma adaptação digital de um jogo de tabuleiro criado por alunos de Administração, com o propósito de conscientizar sobre os desafios do dia a dia enfrentados por pessoas idosas.

##  Sobre o Projeto

Este projeto surgiu a partir de uma ideia de estudantes do curso de Administração que desenvolveram um jogo de tabuleiro com foco na vivência da pessoa idosa. O objetivo era promover empatia e reflexão sobre as dificuldades comuns na terceira idade — desde mobilidade reduzida até obstáculos sociais e financeiros.

Para expandir o impacto da proposta, os idealizadores procuraram um desenvolvedor para transformar a experiência em um **jogo digital interativo**, acessível para mais pessoas e adaptado para o meio virtual.

## 🎲 Como jogar

1. Cada jogador, na sua vez, lança o **dado numérico** e anda com o seu peão.
2. Se parar em uma casa com **local** (supermercado, farmácia, praia…), lança o **dado de cor**:
   - 🟦 **Azul** — situação favorável: o jogador **avança** casas;
   - 🟥 **Vermelho** — situação difícil: o jogador **volta** casas.
3. Depois do efeito da carta, a vez passa para o outro jogador.
4. As **casas livres** não têm efeito.
5. Vence quem chegar primeiro à **Chegada** (casa 26).

Atalho: `Espaço` ou `Enter` lança o dado da vez.

##  Funcionalidades

- Tabuleiro responsivo: deitado no computador, em pé no celular.
- Dois jogadores no mesmo dispositivo, com nomes personalizados.
- Dado numérico com pontos e dado de cor animados.
- Cartas com 20 locais do dia a dia, cada uma com uma situação favorável e uma difícil.
- Painel com posição, progresso e quantas situações boas/difíceis cada jogador viveu.
- Histórico das jogadas e resumo no fim da partida.
- Acessibilidade: textos grandes, alto contraste, navegação por teclado, leitores de tela
  e respeito à opção do sistema de reduzir animações.
- Som com botão liga/desliga (a preferência fica salva).

## 🛠️ Tecnologias Utilizadas

- **HTML5** (diálogos nativos `<dialog>`)
- **CSS3** (Grid, container queries, animações)
- **JavaScript** puro, sem dependências nem etapa de build

##  Estrutura do Projeto

```
📁 jogo-idoso/
├── index.html      # Estrutura da página
├── styles.css      # Visual e responsividade
├── game.js         # Lógica do jogo
├── game-data.js    # Cartas e ordem das casas do tabuleiro
├── images/         # Peões e ilustrações
└── sounds/         # Música e efeitos sonoros
```

##  Como Executar

1. Clone o repositório:
   ```bash
   git clone https://github.com/developmurilo/jogo-idoso.git
   ```
2. Abra o arquivo `index.html` no navegador.

Também está publicado em https://jogo-idoso.vercel.app/.

Para editar as cartas (textos e quantas casas avança/volta), altere `game-data.js`.

##  Contribuição

Quer ajudar a melhorar o projeto?

- Dê sugestões de novos eventos ou melhorias de usabilidade.
- Colabore com melhorias no design ou acessibilidade.
- Crie uma _issue_ ou envie um _pull request_.

## 📌 Objetivo Educacional e Social

Além do entretenimento, este jogo tem uma função social: **sensibilizar** os jogadores sobre as dificuldades enfrentadas pelos idosos, e **estimular a empatia e respeito** pelas pessoas dessa faixa etária.
