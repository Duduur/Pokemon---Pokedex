import sys
from functools import lru_cache, wraps
from inspect import signature
from pathlib import Path

import requests
from flask import Flask, g, jsonify, make_response, render_template, request
from werkzeug.local import LocalProxy

# Caminhos absolutos a partir deste arquivo, independentemente do terminal.
PASTA_FRONT = Path(__file__).resolve().parent
PASTA_PROJETO = PASTA_FRONT.parent
PASTA_CATALOGO = PASTA_PROJETO / "Catalogo_Pokemon_2.1"
CAMINHO_CSV = PASTA_CATALOGO / "catalogo_pokemons.csv"

for arquivo in ("jogo.py", "catalogo.py"):
    caminho = PASTA_CATALOGO / arquivo
    if not caminho.is_file():
        raise FileNotFoundError(f"Arquivo do catálogo não encontrado: {caminho}")

# Prioriza os módulos locais, mesmo ao executar de outra pasta.
sys.path.insert(0, str(PASTA_CATALOGO))
from jogo import Jogo, buscar_foto, buscar_informacoes, normalizar_nome  # noqa: E402
from armazenamento import criar_armazenamento, ErroArmazenamento  # noqa: E402
from jogo import (buscar_efetividade, buscar_atributos, buscar_golpes,
                  buscar_detalhe_golpe, buscar_evolucoes, buscar_habilidades)

# Descrição usada pela classe Jogo quando nenhuma é informada.
DESCRICAO_PADRAO = signature(Jogo).parameters["descricao"].default


app = Flask(__name__)
app.config["ARMAZENAMENTO"] = criar_armazenamento(CAMINHO_CSV)

# Cada requisição recebe seu próprio catálogo. O estado compartilhado fica no
# armazenamento, pois a Vercel pode executar várias instâncias ao mesmo tempo.
catalogo = LocalProxy(lambda: g.sessao_catalogo.catalogo)


def com_catalogo(funcao):
    @wraps(funcao)
    def executar(*args, **kwargs):
        escrita = request.method in {"POST", "PUT", "DELETE"}
        try:
            with app.config["ARMAZENAMENTO"].transacao(escrita=escrita) as sessao:
                g.sessao_catalogo = sessao
                resposta = make_response(funcao(*args, **kwargs))
                if resposta.status_code >= 400:
                    sessao.alterado = False
            return resposta
        except ErroArmazenamento as erro:
            app.logger.warning("Falha no armazenamento do catálogo: %s", erro)
            return jsonify({"erro": str(erro)}), 503

    return executar


@app.after_request
def evitar_cache_da_api(resposta):
    if request.path.startswith("/api/"):
        resposta.headers["Cache-Control"] = "no-store"
    return resposta


# Funções auxiliares
def pokemon_para_dict(pokemon):
    return {
        "nome": pokemon.nome,
        "tipo1": pokemon.tipo1,
        "tipo2": pokemon.tipo2,
        "foto": pokemon.foto,
        # Shiny é só visual: o sprite é montado na hora, sem ser salvo no CSV.
        "foto_shiny": buscar_foto(pokemon.nome, True),
        # PNG estático (gen5), usado pela página quando o GIF não existir
        "foto_estatica": buscar_foto(pokemon.nome, False, False),
        "foto_shiny_estatica": buscar_foto(pokemon.nome, True, False),
        "numero_pokedex": pokemon.numero_pokedex,
        "estagio_evolucao": pokemon.estagio_evolucao,
        "geracao": pokemon.geracao,
        "regiao": pokemon.regiao,
        "descricao": pokemon.descricao,
        "favorito": pokemon in catalogo.favoritos,
    }


def converter_inteiro(valor, campo):
    try:
        return int(valor)
    except (TypeError, ValueError):
        raise ValueError(f"O campo {campo} deve ser um número inteiro.")


def salvar():
    g.sessao_catalogo.alterado = True


# Cada Pokémon é identificado pelo número + nome (o nome distingue as formas regionais).
def buscar_pokemon(numero):
    nome = request.args.get("nome", "")

    if not nome.strip():
        return None

    return catalogo.buscar_por_numero(numero, nome)


# Formas e tipos da PokéAPI, guardados em memória enquanto o servidor roda.
# Sem tradução: a descrição exibida nos detalhes é a já salva no CSV.
@lru_cache(maxsize=256)
def informacoes_das_formas(nome):
    return buscar_informacoes(nome, traduzir=False)


# Página
@app.route("/")
def index():
    return render_template(
        "index.html",
        somente_leitura=app.config["ARMAZENAMENTO"].somente_leitura,
    )


# Listagem com busca e filtros (usa os métodos do Catalogo)
@app.route("/api/pokemons", methods=["GET"])
@com_catalogo
def listar():
    busca = request.args.get("busca", "").strip().lstrip("#")
    tipo = request.args.get("tipo", "")
    geracao = request.args.get("geracao", "")
    regiao = request.args.get("regiao", "")
    somente_favoritos = request.args.get("favoritos") == "1"

    resultado = list(catalogo.pokemons)

    if busca.isdigit():
        # Todas as variações daquele número (formas regionais)
        resultado = catalogo.filtrar_por_numero(int(busca))
    elif busca:
        resultado = catalogo.filtrar_por_nome(busca)

    if tipo:
        encontrados = catalogo.filtrar_por_tipo(tipo)
        resultado = [p for p in resultado if p in encontrados]

    if geracao:
        encontrados = catalogo.filtrar_por_geracao(geracao)
        resultado = [p for p in resultado if p in encontrados]

    if regiao:
        encontrados = catalogo.filtrar_por_regiao(regiao)
        resultado = [p for p in resultado if p in encontrados]

    if somente_favoritos:
        resultado = [p for p in resultado if p in catalogo.favoritos]

    return jsonify([pokemon_para_dict(p) for p in resultado])


# Um Pokémon específico (número + nome), usado para avisar sobre duplicidade
@app.route("/api/pokemons/<int:numero>", methods=["GET"])
@com_catalogo
def obter(numero):
    pokemon = buscar_pokemon(numero)

    if pokemon is None:
        return jsonify({"erro": "Pokémon não encontrado."}), 404

    return jsonify(pokemon_para_dict(pokemon))


# Detalhes: atributos + formas Mega / Gigantamax disponíveis na PokéAPI
@app.route("/api/pokemons/<int:numero>/detalhes", methods=["GET"])
@com_catalogo
def detalhes(numero):
    pokemon = buscar_pokemon(numero)

    if pokemon is None:
        return jsonify({"erro": "Pokémon não encontrado."}), 404

    dados = pokemon_para_dict(pokemon)

    try:
        informacoes = informacoes_das_formas(normalizar_nome(pokemon.nome))
    except (requests.RequestException, KeyError, ValueError):
        informacoes = None

    dados["formas"] = []
    dados["formas_disponiveis"] = informacoes is not None

    if informacoes is not None:
        for forma in informacoes["formas"]:
            if normalizar_nome(forma) == normalizar_nome(pokemon.nome):
                continue
            dados["formas"].append({
                "nome": forma,
                "tipos": informacoes["tipos_formas"].get(forma, []),
                "foto": buscar_foto(forma),
                "foto_shiny": buscar_foto(forma, True),
                "foto_estatica": buscar_foto(forma, False, False),
                "foto_shiny_estatica": buscar_foto(forma, True, False),
            })

    return jsonify(dados)


# Informações de batalha sob demanda. O CSV continua sendo apenas do catálogo.
@app.route("/api/pokemons/<int:numero>/batalha/<aba>")
@com_catalogo
def batalha(numero, aba):
    pokemon = buscar_pokemon(numero)
    if pokemon is None:
        return jsonify({"erro": "Pokémon não encontrado."}), 404

    forma = request.args.get("forma") or None
    try:
        if aba == "efetividade":
            return jsonify(buscar_efetividade(pokemon.nome, forma))
        if aba == "atributos":
            return jsonify(buscar_atributos(pokemon.nome, forma))
        if aba == "golpes":
            return jsonify(buscar_golpes(pokemon.nome, forma, request.args.get("versao") or None))
        if aba == "evolucoes":
            return jsonify(buscar_evolucoes(pokemon.nome))
        if aba == "habilidades":
            return jsonify(buscar_habilidades(pokemon.nome, forma))
        return jsonify({"erro": "Aba não encontrada."}), 404
    except ValueError as erro:
        return jsonify({"erro": str(erro)}), 400
    except (requests.RequestException, KeyError):
        return jsonify({"erro": "Não foi possível consultar os dados de batalha."}), 503


@app.route("/api/golpes/<nome>")
def detalhe_golpe(nome):
    try:
        return jsonify(buscar_detalhe_golpe(nome))
    except requests.HTTPError as erro:
        if erro.response is not None and erro.response.status_code == 404:
            return jsonify({"erro": "Golpe não encontrado."}), 404
        return jsonify({"erro": "Não foi possível consultar o golpe."}), 503
    except (requests.RequestException, KeyError):
        return jsonify({"erro": "Não foi possível consultar o golpe."}), 503


# Busca da imagem pelo nome
@app.route("/api/sprite")
def sprite():
    nome = request.args.get("nome", "").strip().lower()

    if not nome:
        return jsonify({"erro": "Informe o nome do Pokémon."}), 400

    return jsonify({"foto": buscar_foto(nome), "foto_estatica": buscar_foto(nome, False, False)})


# Número nacional e descrição pelo nome (PokéAPI)
@app.route("/api/informacoes")
def informacoes():
    nome = request.args.get("nome", "").strip()

    if not nome:
        return jsonify({"erro": "Informe o nome do Pokémon."}), 400

    try:
        return jsonify(buscar_informacoes(nome))
    except requests.HTTPError:
        return jsonify({"erro": "Pokémon não encontrado na PokéAPI. Confira a grafia do nome."}), 404
    except requests.RequestException:
        return jsonify({"erro": "Não foi possível consultar a PokéAPI."}), 503
    except (KeyError, ValueError):
        return jsonify({"erro": "Pokémon não encontrado na PokéAPI. Confira a grafia do nome."}), 404


def montar_pokemon(dados, original=None):
    """Cria um Jogo a partir do JSON do formulário (as validações ficam na classe Jogo).

    Na edição (original informado), a foto atual é mantida quando o nome
    não mudou; caso contrário o sprite é buscado de novo, como no cadastro.
    """
    nome = dados.get("nome", "")

    if not isinstance(nome, str) or not nome.strip():
        raise ValueError("Informe o nome do Pokémon.")

    numero_pokedex = converter_inteiro(
        dados.get("numero_pokedex"), "número da Pokédex"
    )

    estagio_evolucao = converter_inteiro(
        dados.get("estagio_evolucao"), "estágio de evolução"
    )

    geracao = converter_inteiro(
        dados.get("geracao"), "geração"
    )

    if dados.get("usar_numero") is True:
        foto = (
            "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/"
            f"pokemon/other/official-artwork/{numero_pokedex}.png"
        )
    elif (original is not None
          and normalizar_nome(nome) == normalizar_nome(original.nome)):
        foto = original.foto
    else:
        foto = buscar_foto(nome)

    return Jogo(
        nome,
        dados.get("tipo1", ""),
        dados.get("tipo2") or None,
        geracao,
        foto,
        numero_pokedex,
        estagio_evolucao,
        dados.get("regiao", ""),
        dados.get("descricao") or DESCRICAO_PADRAO
    )


# Cadastro (o sprite é buscado pelo nome)
@app.route("/api/pokemons", methods=["POST"])
@com_catalogo
def cadastrar():
    dados = request.get_json() or {}

    try:
        pokemon = montar_pokemon(dados)
    except ValueError as erro:
        return jsonify({"erro": str(erro)}), 400

    if not catalogo.adicionar_pokemon(pokemon):
        return jsonify({"erro": f"{pokemon.nome} (Nº {pokemon.numero_pokedex}) já está cadastrado."}), 409

    salvar()
    return jsonify(pokemon_para_dict(pokemon)), 201


# Edição (o Pokémon original é identificado por número + nome)
@app.route("/api/pokemons/<int:numero>", methods=["PUT"])
@com_catalogo
def editar(numero):
    original = buscar_pokemon(numero)

    if original is None:
        return jsonify({"erro": "Pokémon não encontrado."}), 404

    dados = request.get_json() or {}

    try:
        novo = montar_pokemon(dados, original)
    except ValueError as erro:
        return jsonify({"erro": str(erro)}), 400

    # O Catalogo valida duplicidade e mantém o favorito na nova versão
    if not catalogo.atualizar_pokemon(original, novo):
        return jsonify({"erro": "Já existe outro Pokémon cadastrado com esse número e nome."}), 409

    salvar()
    return jsonify(pokemon_para_dict(novo))


# Remoção
@app.route("/api/pokemons/<int:numero>", methods=["DELETE"])
@com_catalogo
def remover(numero):
    pokemon = buscar_pokemon(numero)

    if pokemon is None or not catalogo.remover_pokemon(pokemon):
        return jsonify({"erro": "Pokémon não encontrado."}), 404

    salvar()
    return jsonify({"removido": pokemon.nome})


# Favoritar / desfavoritar
@app.route("/api/pokemons/<int:numero>/favorito", methods=["POST"])
@com_catalogo
def alternar_favorito(numero):
    pokemon = buscar_pokemon(numero)

    if pokemon is None:
        return jsonify({"erro": "Pokémon não encontrado."}), 404

    if pokemon in catalogo.favoritos:
        catalogo.desfavoritar_pokemon(pokemon)
    else:
        catalogo.favoritar_pokemon(pokemon)

    salvar()
    return jsonify(pokemon_para_dict(pokemon))


if __name__ == "__main__":
    app.run(debug=True)
