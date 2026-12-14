"""Aplicação Flask e entrada WSGI para execução local, Vercel e Gunicorn."""

import gzip
import os
from functools import lru_cache, wraps
from inspect import signature
from pathlib import Path

import requests
from flask import Flask, g, jsonify, make_response, render_template, request
from werkzeug.local import LocalProxy

from jogo import Jogo, buscar_foto, buscar_informacoes, normalizar_nome
from armazenamento import criar_armazenamento, ErroArmazenamento
from jogo import (buscar_efetividade, buscar_atributos, buscar_golpes,
                  buscar_detalhe_golpe, buscar_evolucoes, buscar_habilidades,
                  validar_pokemon_api, sugerir_pokemon, buscar_dados_oficiais)
from jogo import REGIOES, TIPOS_API
from quiz import COLUNAS_SECOES, ICONES_GERACOES, MODOS, Quiz

# Caminho absoluto, independentemente da pasta usada para iniciar o servidor.
CAMINHO_CSV = Path(__file__).resolve().with_name("catalogo_pokemons.csv")
# Lista do PokéQuiz (somente leitura), gerada por scripts/gerar_quiz.py
CAMINHO_QUIZ = Path(__file__).resolve().with_name("quiz_pokemons.csv")

# Paginação da listagem: 24 Pokémon por carregamento.
POR_PAGINA = 24
LIMITE_MAXIMO = 120

ORDENACOES = {
    "numero-asc": (lambda p: p.numero_pokedex, False),
    "numero-desc": (lambda p: p.numero_pokedex, True),
    "nome-asc": (lambda p: p.nome.casefold(), False),
    "nome-desc": (lambda p: p.nome.casefold(), True),
}

MENSAGEM_POKEAPI_INDISPONIVEL = (
    "Não foi possível consultar a PokéAPI para validar o Pokémon. "
    "Verifique a conexão e tente novamente."
)

# Descrição usada pela classe Jogo quando nenhuma é informada.
DESCRICAO_PADRAO = signature(Jogo).parameters["descricao"].default

# Campos do formulário que vêm da PokéAPI (somente leitura na página).
# Na gravação, valem sempre os dados oficiais; valores diferentes enviados são recusados.
CAMPOS_OFICIAIS = {
    "tipo1": "o tipo 1",
    "tipo2": "o tipo 2",
    "geracao": "a geração",
    "regiao": "a região",
    "estagio_evolucao": "o estágio de evolução",
}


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


# Arquivos estáticos: os com versão na URL (?v=, CSS e JS) nunca mudam naquele endereço e ficam
# um ano no cache do navegador; os outros (ícones) ficam um dia. Antes, cada visita perguntava
# de novo ao servidor por cada arquivo.
CACHE_ESTATICO_VERSIONADO = "public, max-age=31536000, immutable"
CACHE_ESTATICO = "public, max-age=86400"


@app.after_request
def ajustar_cache_e_compressao(resposta):
    if request.path.startswith("/api/"):
        resposta.headers["Cache-Control"] = "no-store"
        comprimir(resposta)
    elif request.path.startswith("/static/"):
        if resposta.status_code in (200, 304):
            resposta.headers["Cache-Control"] = (CACHE_ESTATICO_VERSIONADO if request.args.get("v")
                                                 else CACHE_ESTATICO)
    else:
        comprimir(resposta)  # páginas HTML
    return resposta


def aceita_gzip():
    return "gzip" in request.headers.get("Accept-Encoding", "").lower()


# JSON grande (o desafio "Todos os Pokémon" passa de 1 MB, quase tudo URLs repetidas) e as
# páginas vão com gzip quando o navegador aceita: caem para algumas dezenas de KB.
def comprimir(resposta):
    if (resposta.mimetype not in ("application/json", "text/html") or resposta.direct_passthrough
            or "Content-Encoding" in resposta.headers or not aceita_gzip()):
        return
    dados = resposta.get_data()
    if len(dados) < 1024:
        return
    resposta.set_data(gzip.compress(dados, compresslevel=6))
    resposta.headers["Content-Encoding"] = "gzip"
    resposta.headers.add("Vary", "Accept-Encoding")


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


def parametro_inteiro(nome, padrao, minimo, maximo):
    try:
        valor = int(request.args.get(nome, padrao))
    except (TypeError, ValueError):
        valor = padrao
    return max(minimo, min(valor, maximo))


# Listagem com busca e filtros (usa os métodos do Catalogo).
# Os filtros e a ordenação valem para o catálogo inteiro; só depois a página é recortada.
@app.route("/api/pokemons", methods=["GET"])
@com_catalogo
def listar():
    busca = request.args.get("busca", "").strip().lstrip("#")
    tipo = request.args.get("tipo", "")
    geracao = request.args.get("geracao", "")
    regiao = request.args.get("regiao", "")
    somente_favoritos = request.args.get("favoritos") == "1"
    inicio = parametro_inteiro("inicio", 0, 0, len(catalogo.pokemons))
    limite = parametro_inteiro("limite", POR_PAGINA, 1, LIMITE_MAXIMO)
    chave, decrescente = ORDENACOES.get(request.args.get("ordem"), ORDENACOES["numero-asc"])

    resultado = list(catalogo.pokemons)

    if busca.isdigit():
        # Todas as variações daquele número (formas regionais)
        resultado = catalogo.filtrar_por_numero(int(busca))
    elif busca:
        resultado = catalogo.filtrar_por_nome(busca)

    # Conjuntos: a interseção continua rápida com o catálogo completo (1.025+ Pokémon)
    if tipo:
        encontrados = set(catalogo.filtrar_por_tipo(tipo))
        resultado = [p for p in resultado if p in encontrados]

    if geracao:
        try:
            encontrados = set(catalogo.filtrar_por_geracao(geracao))
        except ValueError:
            return jsonify({"erro": "Geração inválida."}), 400
        resultado = [p for p in resultado if p in encontrados]

    if regiao:
        encontrados = set(catalogo.filtrar_por_regiao(regiao))
        resultado = [p for p in resultado if p in encontrados]

    if somente_favoritos:
        favoritos = set(catalogo.favoritos)
        resultado = [p for p in resultado if p in favoritos]

    resultado.sort(key=chave, reverse=decrescente)
    pagina = resultado[inicio:inicio + limite]

    return jsonify({
        "pokemons": [pokemon_para_dict(p) for p in pagina],
        # Pokémon distintos (número nacional): as formas regionais de um mesmo número
        # contam uma vez só, mas continuam como cards separados na paginação abaixo.
        "total": len({p.numero_pokedex for p in resultado}),
        "inicio": inicio,
        "limite": limite,
        "tem_mais": inicio + len(pagina) < len(resultado),
    })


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


# Preenchimento automático do formulário: todos os atributos oficiais em uma resposta
@app.route("/api/informacoes")
def informacoes():
    nome = request.args.get("nome", "").strip()

    if not nome:
        return jsonify({"erro": "Informe o nome do Pokémon."}), 400

    try:
        # Mesma regra do cadastro: formas regionais inexistentes também são recusadas.
        validar_pokemon_api(nome)
        return jsonify(buscar_dados_oficiais(normalizar_nome(nome)))
    except requests.HTTPError as erro:
        if pokemon_inexistente(erro):
            return jsonify({"erro": "Pokémon não encontrado na PokéAPI. Confira a grafia do nome."}), 404
        return jsonify({"erro": "Não foi possível consultar a PokéAPI."}), 503
    except requests.RequestException:
        return jsonify({"erro": "Não foi possível consultar a PokéAPI."}), 503
    except ValueError as erro:
        return jsonify({"erro": str(erro)}), 404
    except KeyError:
        return jsonify({"erro": "Pokémon não encontrado na PokéAPI. Confira a grafia do nome."}), 404


# Autocomplete do nome no cadastro e na edição. A lista da PokéAPI fica em cache
# (jogo.listar_nomes_api); aqui só marca quais sugestões já estão no catálogo.
@app.route("/api/sugestoes")
@com_catalogo
def sugestoes():
    try:
        encontrados = sugerir_pokemon(request.args.get("nome", ""))
    except (requests.RequestException, KeyError, ValueError):
        return jsonify({"erro": "Não foi possível carregar a lista de Pokémon da PokéAPI."}), 503

    icones = icones_por_nome()
    for sugestao in encontrados:
        sugestao["cadastrado"] = catalogo.buscar_por_numero(
            sugestao["numero_pokedex"], sugestao["nome"]) is not None
        # Ícone pequeno do JSON da PokéAPI (lista do PokéQuiz); None quando não houver
        sugestao["icone"] = icones.get((sugestao["numero_pokedex"], chave_de_nome(sugestao["nome"])))
    return jsonify(encontrados)


def pokemon_inexistente(erro):
    return erro.response is not None and erro.response.status_code == 404


def mesmo_valor(enviado, oficial):
    if isinstance(oficial, int):
        try:
            return int(enviado) == oficial
        except (TypeError, ValueError):
            return False
    return str(enviado or "").strip().casefold() == str(oficial or "").casefold()


# Regra de negócio do cadastro e da edição: só Pokémon (e formas regionais) da PokéAPI,
# com os atributos oficiais. Valores diferentes dos oficiais são recusados; os ausentes
# são completados por montar_pokemon (g.dados_oficiais).
# Roda antes de abrir a transação do catálogo, para não segurar o banco durante a consulta.
# Usa o cache de jogo.py, então nomes já validados não consultam a API de novo.
def validar_na_pokeapi(funcao):
    @wraps(funcao)
    def executar(*args, **kwargs):
        dados = request.get_json(silent=True)
        if app.config["ARMAZENAMENTO"].somente_leitura or not isinstance(dados, dict):
            return funcao(*args, **kwargs)

        nome = dados.get("nome")
        try:
            numero_pokedex = converter_inteiro(dados.get("numero_pokedex"), "número da Pokédex")
        except ValueError:
            numero_pokedex = None

        # Campos ausentes ou inválidos continuam com as mensagens de montar_pokemon/Jogo.
        if isinstance(nome, str) and nome.strip() and numero_pokedex is not None:
            try:
                validar_pokemon_api(nome, numero_pokedex)
                oficiais = buscar_dados_oficiais(normalizar_nome(nome))
            except ValueError as erro:
                return jsonify({"erro": str(erro)}), 400
            except (requests.RequestException, KeyError) as erro:
                app.logger.warning("PokéAPI indisponível na validação: %s", erro)
                return jsonify({"erro": MENSAGEM_POKEAPI_INDISPONIVEL}), 503

            for campo, rotulo in CAMPOS_OFICIAIS.items():
                if campo in dados and not mesmo_valor(dados[campo], oficiais[campo]):
                    return jsonify({"erro": f"Pela PokéAPI, {rotulo} de {oficiais['nome']} é "
                                            f"{oficiais[campo] or 'nenhum'}, não {dados[campo] or 'nenhum'}."}), 400
            g.dados_oficiais = oficiais

        return funcao(*args, **kwargs)

    return executar


def montar_pokemon(dados, original=None):
    """Cria um Jogo a partir do JSON do formulário (as validações ficam na classe Jogo).

    Os atributos oficiais validados na PokéAPI (validar_na_pokeapi) substituem os
    enviados: nome oficial, tipos, geração, região, estágio e descrição.
    Na edição (original informado), a foto atual é mantida quando o nome
    não mudou; caso contrário o sprite é buscado de novo, como no cadastro.
    """
    oficiais = g.get("dados_oficiais")
    if oficiais is not None:
        dados = {**dados, "nome": oficiais["nome"], "descricao": oficiais["descricao"],
                 **{campo: oficiais[campo] for campo in CAMPOS_OFICIAIS}}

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
@validar_na_pokeapi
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
@validar_na_pokeapi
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


# ---------- PokéQuiz ----------

# A lista do quiz não muda durante a execução: é lida do CSV uma vez por instância.
# Se o arquivo ainda não existir, nada fica guardado e a próxima requisição tenta de novo.
@lru_cache(maxsize=1)
def carregar_quiz():
    quiz = Quiz()
    quiz.importar_csv(CAMINHO_QUIZ)
    return quiz


def chave_de_nome(nome):
    try:
        return normalizar_nome(nome)
    except ValueError:
        return ""


# Nomes oficiais (espécies e formas regionais) com o número nacional e o ícone, para o
# "Ajudar a escrever". Vêm do quiz_pokemons.csv e ficam em memória enquanto o servidor roda.
@lru_cache(maxsize=1)
def nomes_oficiais():
    return carregar_quiz().nomes_para_ajuda()


def icones_por_nome():
    try:
        return {(item["numero_pokedex"], chave_de_nome(item["nome"])): item["icone"]
                for item in nomes_oficiais() if item["icone"]}
    except FileNotFoundError:
        return {}


# Lista completa de nomes: o navegador baixa uma vez e compara com Levenshtein.
# Se está no catálogo é perguntado depois, só para o nome sugerido (o catálogo muda).
@app.route("/api/nomes")
def nomes():
    try:
        return jsonify(nomes_oficiais())
    except FileNotFoundError:
        return jsonify({"erro": "A lista de nomes ainda não foi gerada. "
                                "Rode: python scripts/gerar_quiz.py"}), 503


def pokemon_quiz_para_dict(pokemon):
    return {
        "nome": pokemon.nome,
        "tipo1": pokemon.tipo1,
        "tipo2": pokemon.tipo2,
        "todos_os_tipos": pokemon.todos_os_tipos,  # Arceus e Silvally: valem para qualquer tipo
        "geracao": pokemon.geracao,
        "regiao": pokemon.regiao,
        "categoria": pokemon.categoria,
        "foto": pokemon.foto,
        "foto_estatica": pokemon.foto_estatica,
        "foto_shiny": pokemon.foto_shiny,
        "foto_shiny_estatica": pokemon.foto_shiny_estatica,
        # GIF animado da pasta "ani" (quando o gen5ani não tem) e o PNG da PokéAPI (Megas novas)
        "foto_ani": pokemon.foto_ani,
        "foto_ani_shiny": pokemon.foto_ani_shiny,
        "foto_api": pokemon.foto_api,
        "foto_api_shiny": pokemon.foto_api_shiny,
        # Do JSON da PokéAPI: ícone pequeno, silhueta cinza (1ª geração) e região de origem da Mega
        "icone": pokemon.icone,
        "silhueta": pokemon.silhueta,
        "origem": pokemon.origem,
        "raridade": pokemon.raridade,  # "lendario", "mitico" ou None (is_legendary/is_mythical)
    }


def quadro_para_dict(quadro):
    return {
        "chave": quadro.chave,
        "numero_pokedex": quadro.numero_pokedex,
        "secao": quadro.secao,
        "formas": [pokemon_quiz_para_dict(p) for p in quadro.formas],
    }


@app.route("/quiz")
def pagina_quiz():
    # Botões das gerações: número, região e o sprite de um inicial (regra de buscar_foto)
    geracoes = [{"numero": numero,
                 "regiao": "Galar · Hisui" if numero == 8 else REGIOES[numero],
                 "icone": buscar_foto(inicial, False, False)}
                for numero, inicial in ICONES_GERACOES.items()]
    return render_template("quiz.html", modos=MODOS, geracoes=geracoes, tipos=list(TIPOS_API.values()))


# Quadros de uma partida: ?modo=todos|geracao|tipo|regional|mega|gmax|completo|lendarios&valor=
@app.route("/api/quiz")
def desafio_quiz():
    modo = request.args.get("modo", "todos")
    valor = request.args.get("valor", "")

    try:
        quiz = carregar_quiz()
    except FileNotFoundError:
        return jsonify({"erro": "A lista do PokéQuiz ainda não foi gerada. "
                                "Rode: python scripts/gerar_quiz.py"}), 503

    try:
        json_puro, json_gzip = desafio_pronto(modo, valor)
    except ValueError as erro:
        return jsonify({"erro": str(erro)}), 400

    resposta = app.response_class(json_gzip if aceita_gzip() else json_puro, mimetype="application/json")
    if aceita_gzip():
        resposta.headers["Content-Encoding"] = "gzip"
    resposta.headers.add("Vary", "Accept-Encoding")
    return resposta


# A lista do quiz não muda enquanto o servidor roda: cada desafio é montado, convertido em JSON e
# comprimido uma vez só (antes, ~80 ms a cada pedido do "Todos os Pokémon"). Erros não ficam no
# cache (lru_cache não guarda exceções).
@lru_cache(maxsize=64)
def desafio_pronto(modo, valor):
    quadros = carregar_quiz().montar_desafio(modo, valor)
    dados = app.json.dumps({
        "modo": modo,
        "valor": valor,
        "total": len(quadros),
        "quadros": [quadro_para_dict(q) for q in quadros],
        # Em que coluna cada seção fica na tela (de cima para baixo)
        "colunas": COLUNAS_SECOES,
    }).encode("utf-8")
    return dados, gzip.compress(dados, compresslevel=6)


if __name__ == "__main__":
    app.config["TEMPLATES_AUTO_RELOAD"] = True
    app.run(port=int(os.environ.get("PORT", "5000")), use_reloader=True)
