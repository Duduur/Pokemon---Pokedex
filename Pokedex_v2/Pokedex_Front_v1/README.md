# Pokédex – Front-end v1

Interface web para o `Catalogo_Pokemon_2.1`. O `app.py` importa as classes
`Jogo`, as funções `buscar_foto`, `buscar_informacoes` e `normalizar_nome`, e o
armazenamento que carrega os objetos `Catalogo` para cada requisição.

Use a [Pokédex online no Render](https://pokedex-46tz.onrender.com/) ou veja a [visão geral do projeto](../../README.md).

Para publicar na Vercel, use o `app.py` da **raiz do repositório** e siga o
[passo a passo de publicação](../../README.md#publicar-na-vercel). Configure
`DATABASE_URL` para manter alterações em PostgreSQL. Sem banco, a Vercel usa o
catálogo em modo de consulta; na execução local, as alterações continuam no CSV.

## Estrutura

```
Catalogo_Pokemon_2.1/        <- classes, notebook e dados do catálogo
Pokedex_Front_v1/
├── app.py                   <- servidor Flask (rotas que chamam o Catalogo)
├── requirements.txt
├── templates/index.html     <- página
└── static/
    ├── style.css
    └── script.js            <- busca, filtros, ordenação, cadastro, favoritos
```

As duas pastas devem ficar **lado a lado**. Se estiverem em outro lugar, ajuste
`PASTA_CATALOGO` no início do `app.py`.

## O que a tela faz

| Recurso | Método do back-end usado |
|---|---|
| Busca por nome | `filtrar_por_nome` |
| Busca por número | `filtrar_por_numero` |
| Filtro por tipo / geração / região | `filtrar_por_tipo`, `filtrar_por_geracao`, `filtrar_por_regiao` |
| Somente favoritos | lista `catalogo.favoritos` |
| Cadastrar Pokémon (sprite, número e descrição pelo nome) | `buscar_foto` + `buscar_informacoes` + `Jogo(...)` + `adicionar_pokemon` |
| Editar Pokémon | `buscar_por_numero` + `atualizar_pokemon` |
| Detalhes (clique no card), com formas Mega / Gigantamax | `buscar_por_numero` + `buscar_informacoes` + `buscar_foto` |
| Páginas dos detalhes, trocadas pelas setas (1: informações e formas · 2: evolução e efetividade · 3: golpes · 4: atributos e habilidades), carregadas só ao abrir a página e atualizadas conforme a forma | `/api/pokemons/<numero>/batalha/<aba>` → `buscar_efetividade`, `buscar_atributos`, `buscar_golpes`, `buscar_evolucoes`, `buscar_habilidades`; não alteram o CSV |
| Detalhe de um golpe (potência, precisão, PP, categoria, descrição) | `/api/golpes/<nome>` → `buscar_detalhe_golpe` |
| Botão Shiny (card e detalhes) | `buscar_foto(nome, True)`; só visual, não altera o CSV |
| Favoritar (estrela) | `favoritar_pokemon` / `desfavoritar_pokemon` |
| Remover (lixeira, aparece ao passar o mouse) | `remover_pokemon` |
| Persistência | CSV local; com `DATABASE_URL`, PostgreSQL com uma transação por requisição |

"Surpreenda-me!" e "Organizar por" só reorganizam os cards na tela.

Os sprites animados são carregados do Pokémon Showdown. Use o nome em inglês,
por exemplo `Squirtle` ou `Mr-Mime`. Também há suporte a formas regionais, como
`Alola Raichu` ou `Raichu-Alola`. Cada Pokémon é identificado pelo número + nome.
O shiny é apenas visual: o CSV guarda só o sprite normal.
Quando não existe GIF animado (`gen5ani`), a página troca automaticamente pelo PNG
em pixel art (`gen5`), gerado por `buscar_foto(nome, shiny, animado=False)`.
Nos detalhes, Mega Evoluções e Gigantamax têm animação de transformação e mostram
temporariamente os tipos da forma (da PokéAPI), sem alterar o cadastro.
As descrições são traduzidas para português (`deep-translator`) uma única vez, no cadastro. O carregamento da imagem depende
da disponibilidade do sprite no serviço externo.
