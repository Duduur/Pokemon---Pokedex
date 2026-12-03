# Interface da Pokédex

Interface web para o catálogo Pokémon. O `app.py` importa as classes
`Jogo`, as funções `buscar_foto`, `buscar_informacoes` e `normalizar_nome`, e o
armazenamento que carrega os objetos `Catalogo` para cada requisição.

Veja a [visão geral do projeto](../README.md) para acessar a Pokédex online.

Para publicar na Vercel, use o `app.py` da **raiz do repositório** e siga o
[passo a passo de publicação](../README.md#publicar-na-vercel). Configure
`DATABASE_URL` para manter alterações em PostgreSQL. Sem banco, a Vercel usa o
catálogo em modo de consulta; na execução local, as alterações continuam no CSV.

## Estrutura

```
app.py                      <- servidor Flask e entrada WSGI
catalogo.py                 <- operações do catálogo
jogo.py                     <- Pokémon e consultas à PokéAPI
armazenamento.py            <- persistência em CSV ou PostgreSQL
catalogo_pokemons.csv       <- dados da aplicação
main.ipynb                 <- exemplos, usando catalogo_demonstracao.csv
templates/index.html       <- página
static/
    ├── style.css
    └── script.js            <- busca, filtros, ordenação, cadastro, favoritos
```

Os módulos Python ficam na raiz do repositório. O Flask usa `templates/` e
`static/` ao lado de `app.py`, e o caminho do CSV é resolvido a partir desse arquivo.

## O que a tela faz

| Recurso | Método do back-end usado |
|---|---|
| Listagem paginada (24 por vez, botão "Carregar mais Pokémon") | `/api/pokemons?inicio=&limite=&ordem=`: filtros e ordenação no catálogo inteiro, antes do recorte da página |
| Busca por nome | `filtrar_por_nome` |
| Busca por número | `filtrar_por_numero` |
| Filtro por tipo / geração / região | `filtrar_por_tipo`, `filtrar_por_geracao`, `filtrar_por_regiao` |
| Somente favoritos | lista `catalogo.favoritos` |
| Cadastrar Pokémon (todos os atributos preenchidos pelo nome, somente leitura; o servidor confere e grava os dados oficiais) | `/api/informacoes` → `buscar_dados_oficiais` (reaproveita `consultar_api`, `buscar_dados_forma`, `buscar_evolucoes`, `buscar_informacoes` e `buscar_foto`) + `Jogo(...)` + `adicionar_pokemon` |
| Validação na PokéAPI (cadastro e edição, inclusive formas regionais) | `validar_pokemon_api` (com cache): inexistente → 400; falha de conexão → 503. Não roda na importação do CSV nem no carregamento do PostgreSQL |
| Editar Pokémon | `buscar_por_numero` + `atualizar_pokemon` |
| Autocomplete do nome (cadastro e edição): até 6 sugestões a partir de 2 letras, com nome parcial, número, forma regional, erros de digitação (`difflib`) e selo "Já cadastrado" | `/api/sugestoes` → `sugerir_pokemon` (lista da PokéAPI em cache por `listar_nomes_api`) + `buscar_por_numero`; ao escolher: uma única consulta a `/api/informacoes` (`buscar_dados_oficiais`) |
| Mega Evolução, Gigantamax e Shiny não são cadastros independentes | `validar_pokemon_api` recusa com 400; aparecem só nos detalhes da forma base |
| Detalhes (clique no card), com formas Mega / Gigantamax | `buscar_por_numero` + `buscar_informacoes` + `buscar_foto` |
| Páginas dos detalhes, trocadas pelas setas (1: informações e formas · 2: evolução e efetividade · 3: golpes · 4: atributos e habilidades), carregadas só ao abrir a página e atualizadas conforme a forma | `/api/pokemons/<numero>/batalha/<aba>` → `buscar_efetividade`, `buscar_atributos`, `buscar_golpes`, `buscar_evolucoes`, `buscar_habilidades`; não alteram o CSV |
| Detalhe de um golpe (potência, precisão, PP, categoria, descrição) | `/api/golpes/<nome>` → `buscar_detalhe_golpe` |
| Botão Shiny (card e detalhes) | `buscar_foto(nome, True)`; só visual, não altera o CSV |
| Favoritar (estrela) | `favoritar_pokemon` / `desfavoritar_pokemon` |
| Remover (lixeira, aparece ao passar o mouse) | `remover_pokemon` |
| Persistência | CSV local; com `DATABASE_URL`, PostgreSQL com uma transação por requisição |

"Organizar por" é aplicado no servidor, sobre o catálogo inteiro. A busca espera uma
pausa na digitação (debounce) e os sprites usam carregamento tardio (`loading="lazy"`).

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
