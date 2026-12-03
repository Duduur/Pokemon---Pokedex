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
| [app.py](app.py) | Aplicação Flask, rotas da API e entrada para execução local e deploy. |
| [catalogo.py](catalogo.py), [jogo.py](jogo.py) e [armazenamento.py](armazenamento.py) | Classes, consultas à PokéAPI e persistência em CSV ou PostgreSQL. |
| [templates/](templates/) e [static/](static/) | Página HTML, estilos CSS e interações em JavaScript. |
| [catalogo_pokemons.csv](catalogo_pokemons.csv) | Catálogo usado pela aplicação e na importação inicial para o banco. |
| [main.ipynb](main.ipynb) e [catalogo_demonstracao.csv](catalogo_demonstracao.csv) | Exemplos do catálogo, separados dos dados da aplicação. |
| [tests/](tests/), [scripts/](scripts/) e [docs/](docs/) | Testes, preparação do deploy e documentação. |

Localmente, o Flask lê o catálogo do CSV e salva nele os cadastros, as remoções e os favoritos. Quando `DATABASE_URL` (ou `POSTGRES_URL`) está configurada, usa PostgreSQL. Os sprites são carregados de serviços externos e dependem de conexão com a internet.

Consulte a [documentação da interface](docs/interface.md) para ver como os recursos da tela se ligam aos métodos do catálogo.

## Executar localmente

Na raiz do repositório, onde estão `app.py` e `vercel.json`:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py
```

Abra `http://localhost:5000`. Sem banco configurado, o catálogo continua sendo salvo no CSV local. Para usar os notebooks, instale também `requirements-dev.txt`.

## Arquivos locais e credenciais

O `.gitignore` exclui `.env`, suas variantes (`.env.local`, `.env.production` etc.), ambientes virtuais (`.venv/`, `venv/`), chaves privadas, caches e arquivos gerados. Somente o [.env.example](.env.example), com valores fictícios, deve ser versionado como referência. A pasta `public/` é gerada pelo build e também fica fora do Git.

Arquivos já rastreados pelo Git não passam a ser ignorados automaticamente. Se uma credencial for versionada por engano, remova o arquivo do índice com `git rm --cached -- caminho/do/arquivo` e substitua a credencial no serviço correspondente; adicioná-lo ao `.gitignore` não remove versões anteriores do histórico.

## Publicar na Vercel

1. Envie esta versão ao GitHub e importe o repositório `Duduur/Pokemon---Pokedex` em **Add New > Project** na Vercel.
2. Deixe **Root Directory** como `./`, a raiz do repositório, com `app.py`, `requirements.txt` e `vercel.json`.
3. Use o preset **Flask**. O `vercel.json` já define o build `python scripts/build_vercel.py`. A instalação das dependências é automática; deixe **Output Directory** sem personalização.
4. Para habilitar cadastros, edições, remoções e favoritos persistentes, conecte um PostgreSQL pelo [Marketplace da Vercel](https://vercel.com/marketplace?category=storage), por exemplo Neon. Configure a URL com pool de conexões em **Settings > Environment Variables**, com o nome `DATABASE_URL`. `POSTGRES_URL` também é aceito. Use a URL completa fornecida pelo banco, incluindo `sslmode=require` quando indicado.
5. Clique em **Deploy**. Se adicionar ou alterar a variável depois da publicação, faça **Redeploy**.

O arquivo [.env.example](.env.example) mostra o formato da variável. Configure-a no painel da Vercel; as credenciais não devem ser colocadas no código. Para testes locais com PostgreSQL, defina `$env:DATABASE_URL` no PowerShell antes de iniciar o servidor.

Na primeira consulta ao banco, a aplicação cria a tabela `pokedex_catalogo` e importa o CSV do repositório uma única vez. Depois, o banco passa a ser a fonte dos dados, inclusive após novos deploys ou se todos os Pokémon forem removidos. O usuário do banco precisa de permissão para criar essa tabela. O catálogo e os favoritos continuam compartilhados entre os visitantes. Use um banco separado em **Preview** se quiser testar sem alterar o catálogo de produção.

**Sem banco na Vercel**, a página, as buscas, os filtros, os detalhes e o shiny funcionam em modo de consulta. A interface sinaliza esse modo e desabilita as alterações. Isso evita tentar gravar no sistema de arquivos somente para leitura da plataforma ou perder os dados em arquivos temporários.

O `app.py` da raiz contém a aplicação Flask, e o build copia os arquivos de `static/` para `public/static/`, onde a CDN da Vercel os publica. Os arquivos originais continuam sendo usados na execução local. Veja a [documentação oficial de Flask na Vercel](https://vercel.com/docs/frameworks/backend/flask).

## Verificações

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
.\.venv\Scripts\python.exe scripts/build_vercel.py
```

Os testes usam uma cópia temporária do CSV. Para executar também os testes de persistência e concorrência em PostgreSQL, defina `TEST_DATABASE_URL` com um banco de testes. Eles criam um schema isolado e o removem ao terminar; esse usuário precisa da permissão `CREATE` no banco.
