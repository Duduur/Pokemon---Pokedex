# Pokédex

Uma Pokédex web feita com Python e Flask. Explore o catálogo, encontre Pokémon por nome ou número e monte sua lista de favoritos.

**[Abrir a Pokédex](https://pokemon-pokedex-weld.vercel.app)**

![Interface da Pokédex com busca, filtros e cards dos Pokémon](docs/images/pokedex.png)

## O que você pode fazer

- Buscar por nome ou número da Pokédex. Experimente `Pikachu` ou `25`.
- Filtrar por tipo, geração ou região e exibir apenas os favoritos.
- Clicar na estrela de um card para marcar ou desmarcar um favorito.
- Cadastrar e remover Pokémon do catálogo.
- Visualizar sprites animados, versões shiny e formas regionais quando disponíveis.

## Como o projeto está organizado

| Local | O que contém |
| --- | --- |
| [Pokedex_Front_v1](Pokedex_v2/Pokedex_Front_v1/) | Servidor Flask, página HTML, estilos CSS e interações em JavaScript. |
| [Catalogo_Pokemon_2.1](Pokedex_v2/Catalogo_Pokemon_2.1/) | Classes do catálogo, arquivo CSV e notebook Jupyter com exemplos. |

Localmente, o Flask lê o catálogo do CSV e salva nele os cadastros, as remoções e os favoritos. Quando `DATABASE_URL` (ou `POSTGRES_URL`) está configurada, usa PostgreSQL. Mantenha as duas pastas lado a lado dentro de `Pokedex_v2` para que o servidor encontre os arquivos. Os sprites são carregados de serviços externos e dependem de conexão com a internet.

Consulte o [README da interface](Pokedex_v2/Pokedex_Front_v1/README.md) para ver como os recursos da tela se ligam aos métodos do catálogo.
