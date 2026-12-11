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
quiz.py                     <- PokéQuiz: classes PokemonQuiz e Quiz + geração da lista
armazenamento.py            <- persistência em CSV ou PostgreSQL
catalogo_pokemons.csv       <- dados da aplicação
quiz_pokemons.csv           <- lista do PokéQuiz (gerada por scripts/gerar_quiz.py)
main.ipynb                 <- exemplos, usando catalogo_demonstracao.csv
templates/index.html       <- página
templates/quiz.html        <- página do PokéQuiz
static/
    ├── style.css
    ├── script.js            <- busca, filtros, ordenação, cadastro, favoritos
    ├── quiz.css
    └── quiz.js              <- partida do PokéQuiz (respostas, placar, tempo)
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

## PokéQuiz (`/quiz`)

Jogo de nomear todos os Pokémon. Digite o nome em inglês: cada acerto revela o sprite.

| Desafio | O que aparece |
|---|---|
| Todos os Pokémon | As 1025 espécies, cada uma na sua região, e as formas regionais com quadro próprio na região delas: "Meowth" revela Meowth em Kanto, Meowth-Alola em Alola e Meowth-Galar em Galar |
| Gen 1 a Gen 9 | Só a região da geração (Gen 8: Galar e Hisui). O quadro da espécie alterna entre a forma normal e as regionais (Meowth → Alola → Galar) |
| Por tipo | Todas as gerações, só os Pokémon do tipo. Entram as formas daquele tipo (no Gelo, o Vulpix-Alola em Alola) |
| Formas regionais, Mega Evoluções, Gigantamax | Só essas formas |
| Tudo (com Megas e Gigantamax) | O desafio "Todos" mais as seções de Megas e Gigantamax |

Outras formas (bonés e fantasias do Pikachu, Rotom, Deoxys, Urshifu...) alternam no quadro da
própria espécie em todos os desafios. A chave "Alternar formas" liga e desliga a troca.
Uma resposta revela todos os quadros da espécie que estão no desafio.

| Recurso | Back-end usado |
|---|---|
| Lista do quiz | `scripts/gerar_quiz.py` → `quiz.gerar_quiz` (usa `consultar_api`, `TIPOS_API`, `REGIOES`, `FORMAS_REGIONAIS`, `GERACOES_ROMANAS` e a regra de Hisui de `buscar_dados_oficiais`) → `quiz_pokemons.csv` |
| Formas | Todas as variedades da PokéAPI, menos a padrão e as Totem. Regionais: as de `FORMAS_REGIONAIS`, com todas as variações (os três Tauros-Paldea, Darmanitan-Galar Zen); o boné de Alola do Pikachu não conta como regional |
| Desafios | `/api/quiz?modo=&valor=` → `Quiz.montar_desafio`, que devolve **quadros** (`Quadro`: seção + formas) |
| Conferência da resposta | `chave_resposta` = `normalizar_nome(...)` sem a forma (ex.: "Mega Charizard X" → `charizard`). O `quiz.js` repete a mesma regra para responder na hora, sem uma requisição por tecla; o servidor manda a chave de cada quadro pronta |
| Sprites | Mesmas pastas de `buscar_foto`. Espécies: `normalizar_nome` do nome oficial. Formas: espécie + "-" + forma só com letras e números, como o Showdown nomeia (`tauros-paldeablaze`, `pikachu-original`, `urshifu-rapidstrikegmax`). PNG estático primeiro, GIF se faltar, iniciais se nenhum existir |

A lista é somente leitura e fica em memória (`carregar_quiz`). Para gerar ou atualizar:

```
python scripts/gerar_quiz.py
```

São cerca de 2.500 consultas à PokéAPI (alguns minutos). Faça o commit do `quiz_pokemons.csv`
gerado: a Vercel usa o arquivo do repositório. Sem ele, `/api/quiz` responde 503 com a instrução.
