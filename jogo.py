import difflib
import requests
from functools import lru_cache
from deep_translator import GoogleTranslator, MyMemoryTranslator

# Uma sessão HTTP para todas as consultas à PokéAPI: a conexão fica aberta entre uma consulta e
# outra (sem refazer a conexão segura a cada pedido), o que deixa as abas de detalhes mais rápidas.
SESSAO_HTTP = requests.Session()


def requisitar(url, timeout=10):
    return SESSAO_HTTP.get(url, timeout=timeout)



def normalizar_nome(nome):
    nome = Jogo._validar_string(nome, "nome").lower()
    nome = nome.replace("♀", "f").replace("♂", "m").replace("é", "e")
    nome = nome.replace("-mega-x", "-megax").replace("-mega-y", "-megay")
    regioes = ["alola", "galar", "hisui", "paldea"]

    for regiao in regioes:
        if nome.startswith(regiao + " "):
            return "".join(c for c in nome[len(regiao) + 1:] if c.isalnum()) + "-" + regiao
        if nome.endswith("-" + regiao) or nome.endswith(" " + regiao):
            return "".join(c for c in nome[:-(len(regiao) + 1)] if c.isalnum()) + "-" + regiao

    if nome.startswith("mega "):
        nome = nome[5:]
        if nome.endswith(" x") or nome.endswith(" y"):
            return nome[:-2].replace(" ", "") + "-mega" + nome[-1]
        return nome.replace(" ", "") + "-mega"

    if nome.startswith("gigantamax "):
        return nome[11:].replace(" ", "") + "-gmax"

    for forma in ["megax", "megay", "mega", "gmax"]:
        if nome.endswith("-" + forma):
            return "".join(c for c in nome[:-(len(forma) + 1)] if c.isalnum()) + "-" + forma

    return "".join(c for c in nome if c.isalnum())


def buscar_foto(nome, shiny=False, animado = True):
    nome = normalizar_nome(nome)

    # Prioriza o GIF animado; o PNG estático (gen5) é usado quando não houver GIF.
    if animado:
        pasta = "gen5ani"
        extensao = "gif"
    else:
        pasta = "gen5"
        extensao = "png"

    if shiny:
        pasta += "-shiny"

    return f"https://play.pokemonshowdown.com/sprites/{pasta}/{nome}.{extensao}"


TIPOS_API = {"normal": "Normal", "fire": "Fogo", "water": "Água", "grass": "Planta",
             "electric": "Elétrico", "ice": "Gelo", "fighting": "Lutador",
             "poison": "Veneno", "ground": "Terrestre", "flying": "Voador",
             "psychic": "Psíquico", "bug": "Inseto", "rock": "Pedra",
             "ghost": "Fantasma", "dragon": "Dragão", "dark": "Sombrio",
             "steel": "Aço", "fairy": "Fada"}


def nome_especie_api(nome):
    nome = normalizar_nome(nome)
    especie = nome.split("-")[0]
    nomes_api = {"mrmime": "mr-mime", "mrrime": "mr-rime", "mimejr": "mime-jr",
                 "nidoranf": "nidoran-f", "nidoranm": "nidoran-m", "hooh": "ho-oh",
                 "porygonz": "porygon-z", "typenull": "type-null", "jangmoo": "jangmo-o",
                 "hakamoo": "hakamo-o", "kommoo": "kommo-o", "tapu koko": "tapu-koko",
                 "tapukoko": "tapu-koko", "tapulele": "tapu-lele", "tapubulu": "tapu-bulu",
                 "tapufini": "tapu-fini", "greattusk": "great-tusk",
                 "screamtail": "scream-tail", "brutebonnet": "brute-bonnet",
                 "fluttermane": "flutter-mane", "slitherwing": "slither-wing",
                 "sandyshocks": "sandy-shocks", "irontreads": "iron-treads",
                 "ironbundle": "iron-bundle", "ironhands": "iron-hands",
                 "ironjugulis": "iron-jugulis", "ironmoth": "iron-moth",
                 "ironthorns": "iron-thorns", "roaringmoon": "roaring-moon",
                 "ironvaliant": "iron-valiant", "walkingwake": "walking-wake",
                 "ironleaves": "iron-leaves", "gougingfire": "gouging-fire",
                 "ragingbolt": "raging-bolt", "ironboulder": "iron-boulder",
                 "ironcrown": "iron-crown", "wochien": "wo-chien",
                 "chienpao": "chien-pao", "tinglu": "ting-lu", "chiyu": "chi-yu"}
    return nomes_api.get(especie, especie)


# Número nacional, descrição e formas disponíveis (com seus tipos) na PokéAPI.
def buscar_informacoes(nome, traduzir=True):
    especie = nome_especie_api(nome)
    dados = consultar_api("pokemon-species", especie)

    descricao = "Descrição não disponível."
    for texto in dados["flavor_text_entries"]:
        if texto["language"]["name"] == "en":
            descricao = " ".join(texto["flavor_text"].split())
            break


    formas = []
    tipos_formas = {}
    for variedade in dados["varieties"]:
        forma = variedade["pokemon"]["name"]
        if forma.endswith(("-mega", "-mega-x", "-mega-y", "-gmax")):
            forma_nome = forma.replace("-mega-x", "-megax").replace("-mega-y", "-megay")
            formas.append(forma_nome)

            # Tipos da forma alternativa (ex.: Mega Charizard X é Fogo / Dragão)
            tipos_formas[forma_nome] = []
            try:
                dados_forma = consultar_api("pokemon", forma)
                for tipo in dados_forma["types"]:
                    nome_tipo = tipo["type"]["name"]
                    tipos_formas[forma_nome].append(TIPOS_API.get(nome_tipo, nome_tipo.title()))
            except requests.RequestException:
                pass

    #tRADUÇÃO DA DESCRIÇÃO DO POKEMON PARA PORTUGUÊS
    descricao = descricao.replace("\n", " ").replace("\f", " ")
    if traduzir:
        try:
            descricao = GoogleTranslator(
            source="en", target="pt"
            ).translate(descricao)
        except Exception:
            # Segunda opção do deep-translator; se também falhar, mantém o original
            try:
                descricao = MyMemoryTranslator(
                source="en-GB", target="pt-BR"
                ).translate(descricao)
            except Exception:
                pass


    return {"numero_pokedex": dados["id"], "descricao": descricao, "formas": formas,
            "tipos_formas": tipos_formas}


# Consultas de batalha: dados temporários, sem alterar os objetos ou o CSV.
@lru_cache(maxsize=512)
def consultar_api(recurso, nome):
    url = f"https://pokeapi.co/api/v2/{recurso}/{nome}/"
    resposta = requisitar(url)
    resposta.raise_for_status()
    return resposta.json()


def buscar_dados_forma(nome, forma=None):
    especie = nome_especie_api(nome)
    dados = consultar_api("pokemon-species", especie)
    desejada = normalizar_nome(forma or nome)

    for variedade in dados["varieties"]:
        nome_api = variedade["pokemon"]["name"]
        if normalizar_nome(nome_api.replace("-mega-x", "-megax").replace("-mega-y", "-megay")) == desejada:
            return consultar_api("pokemon", nome_api)

    # Algumas espécies têm um nome de variedade padrão diferente do nome da espécie.
    if desejada == normalizar_nome(especie):
        for variedade in dados["varieties"]:
            if variedade["is_default"]:
                return consultar_api("pokemon", variedade["pokemon"]["name"])

    # Formas regionais cuja variação padrão tem sufixo (darmanitan-galar-standard, tauros-paldea-combat-breed).
    for variedade in dados["varieties"]:
        nome_api = variedade["pokemon"]["name"]
        if nome_api in (desejada + "-standard", desejada + "-combat-breed"):
            return consultar_api("pokemon", nome_api)

    raise ValueError("Forma não encontrada para este Pokémon.")


# Existência na PokéAPI: devolve (número nacional, nome da forma) ou None se não existir.
# O cache guarda acertos e inexistentes; falhas de conexão não ficam guardadas.
@lru_cache(maxsize=2048)
def consultar_existencia(nome):
    if not nome or not nome_especie_api(nome):
        return None
    try:
        dados = consultar_api("pokemon-species", nome_especie_api(nome))
        forma = buscar_dados_forma(nome)
    except requests.HTTPError as erro:
        if erro.response is not None and erro.response.status_code == 404:
            return None
        raise
    except ValueError:
        return None
    return dados["id"], forma["name"]


# Usada só no cadastro e na edição (não na importação do CSV nem no PostgreSQL).
# ValueError: Pokémon ou forma inexistente. requests.RequestException: falha ao consultar a API.
def validar_pokemon_api(nome, numero_pokedex=None):
    # Mega, Gigantamax e Shiny aparecem nos detalhes da forma base; não são cadastros próprios.
    chave = normalizar_nome(nome)
    if chave.endswith(("-mega", "-megax", "-megay", "-gmax")) or "shiny" in chave:
        raise ValueError("Mega Evolução, Gigantamax e Shiny não são registros independentes. "
                         "Cadastre a forma base: essas versões aparecem nos detalhes dela.")
    resultado = consultar_existencia(chave)
    if resultado is None:
        raise ValueError(f"{nome.strip()} não existe na PokéAPI. Confira a grafia do nome ou da forma regional.")
    if numero_pokedex is not None and resultado[0] != numero_pokedex:
        raise ValueError(f"O número da Pokédex de {nome.strip()} é {resultado[0]}, não {numero_pokedex}.")
    return resultado


# Nomes da PokéAPI para o autocomplete: espécies e formas regionais, com o número nacional.
# Mega, Gigantamax e Shiny ficam de fora. Duas consultas, guardadas enquanto o servidor roda.
@lru_cache(maxsize=1)
def listar_nomes_api():
    especies = requisitar("https://pokeapi.co/api/v2/pokemon-species/?limit=2000")
    especies.raise_for_status()
    variedades = requisitar("https://pokeapi.co/api/v2/pokemon/?limit=2000")
    variedades.raise_for_status()

    numeros = {}
    nomes = []
    for especie in especies.json()["results"]:
        numero = int(especie["url"].rstrip("/").split("/")[-1])
        numeros[especie["name"]] = numero
        nomes.append((especie["name"].title(), numero))

    # Mesmas formas regionais aceitas por buscar_dados_forma (ex.: darmanitan-galar-standard)
    for variedade in variedades.json()["results"]:
        for regiao in ["alola", "galar", "hisui", "paldea"]:
            partes = variedade["name"].split("-" + regiao)
            if len(partes) == 2 and partes[0] in numeros and partes[1] in ("", "-standard", "-combat-breed"):
                nomes.append((f"{partes[0]}-{regiao}".title(), numeros[partes[0]]))

    nomes.sort(key=lambda item: item[1])
    # Chave sem símbolos para comparar com o que foi digitado (ex.: "Raichu-Alola" -> "raichualola")
    return tuple((nome, numero, "".join(c for c in normalizar_nome(nome) if c.isalnum()))
                 for nome, numero in nomes)


# Sugestões a partir de 2 caracteres: número, nome parcial, forma regional
# ("alola rai") e, para erros de digitação, nomes semelhantes pelo difflib.
def sugerir_pokemon(termo, limite=6):
    termo = termo.strip().lstrip("#")
    if len(termo) < 2:
        return []

    nomes = listar_nomes_api()
    if termo.isdigit():
        encontrados = [item for item in nomes if str(item[1]).startswith(termo)]
        encontrados.sort(key=lambda item: (len(str(item[1])), item[1]))
        return [{"nome": nome, "numero_pokedex": numero, "aproximado": False}
                for nome, numero, chave in encontrados[:limite]]

    partes = [normalizar_nome(parte) for parte in termo.replace("-", " ").split()]
    partes = [parte for parte in partes if parte]
    # "Mega Charizard", "Charizard Gmax", "Shiny Pikachu": sugere a forma base, que é o que pode ser cadastrado
    especiais = ["mega", "megax", "megay", "gigantamax", "gmax", "shiny"]
    if any(parte not in especiais for parte in partes):
        partes = [parte for parte in partes if parte not in especiais]
        if len(partes) > 1 and partes[-1] in ("x", "y"):
            partes.pop()
    junto = "".join(partes)
    if len(junto) < 2:
        return []

    encontrados = []
    for nome, numero, chave in nomes:
        if all(parte in chave for parte in partes):
            # Começa com o que foi digitado primeiro; depois, o resto na ordem da Pokédex
            encontrados.append((not chave.startswith(partes[0]), numero, nome))
    encontrados.sort()
    sugestoes = [{"nome": nome, "numero_pokedex": numero, "aproximado": False}
                 for _, numero, nome in encontrados[:limite]]

    # Nada encontrado: provável erro de digitação, então sugere os nomes mais parecidos
    if not sugestoes:
        chaves = {chave: (nome, numero) for nome, numero, chave in nomes}
        for chave in difflib.get_close_matches(junto, chaves, n=limite, cutoff=0.6):
            nome, numero = chaves[chave]
            sugestoes.append({"nome": nome, "numero_pokedex": numero, "aproximado": True})

    return sugestoes


def calcular_efetividade(relacoes):
    recebido = {tipo: 1 for tipo in TIPOS_API}
    ofensivo = {}

    for tipo, dados in relacoes.items():
        ataque = {outro: 1 for outro in TIPOS_API}
        for chave, multiplicador in [("double_damage", 2), ("half_damage", 0.5), ("no_damage", 0)]:
            for outro in dados[chave + "_from"]:
                if outro["name"] in recebido:
                    recebido[outro["name"]] *= multiplicador
            for outro in dados[chave + "_to"]:
                if outro["name"] in ataque:
                    ataque[outro["name"]] = multiplicador
        ofensivo[TIPOS_API[tipo]] = {TIPOS_API[outro]: valor for outro, valor in ataque.items()}

    defesa = {"fraquezas": {}, "resistencias": {}, "imunidades": {}, "neutros": {}}
    for tipo, valor in recebido.items():
        if valor == 0:
            grupo = "imunidades"
        elif valor > 1:
            grupo = "fraquezas"
        elif valor < 1:
            grupo = "resistencias"
        else:
            grupo = "neutros"
        defesa[grupo][TIPOS_API[tipo]] = valor

    return {"defesa": defesa, "ataque": ofensivo}


def buscar_efetividade(nome, forma=None):
    dados = buscar_dados_forma(nome, forma)
    relacoes = {}
    for tipo in dados["types"]:
        nome_tipo = tipo["type"]["name"]
        if nome_tipo not in TIPOS_API:
            raise ValueError("Tipo de batalha não suportado.")
        relacoes[nome_tipo] = consultar_api("type", nome_tipo)["damage_relations"]
    return calcular_efetividade(relacoes)


def buscar_atributos(nome, forma=None):
    dados = buscar_dados_forma(nome, forma)
    atributos = {}
    nomes = {"hp": "HP", "attack": "Ataque", "defense": "Defesa",
             "special-attack": "Ataque especial", "special-defense": "Defesa especial",
             "speed": "Velocidade"}
    for stat in dados["stats"]:
        atributos[nomes[stat["stat"]["name"]]] = stat["base_stat"]
    return {"atributos": atributos, "total": sum(atributos.values())}


def buscar_golpes(nome, forma=None, versao=None):
    dados = buscar_dados_forma(nome, forma)
    # Mega e Gigantamax usam os golpes da sua forma base nos jogos.
    if dados["name"].endswith(("-mega", "-mega-x", "-mega-y", "-gmax")):
        dados = buscar_dados_forma(nome_especie_api(nome))
    golpes = []
    versoes = []
    for golpe in dados["moves"]:
        aprendizado = []
        for detalhe in golpe["version_group_details"]:
            grupo = detalhe["version_group"]["name"]
            if grupo not in versoes:
                versoes.append(grupo)
            if versao is None or grupo == versao:
                aprendizado.append({"versao": grupo, "metodo": detalhe["move_learn_method"]["name"],
                                    "nivel": detalhe["level_learned_at"]})
        if aprendizado:
            golpes.append({"nome": golpe["move"]["name"], "aprendizado": aprendizado})
    return {"golpes": golpes, "versoes": sorted(versoes), "forma_aprendizado": dados["name"]}


def buscar_detalhe_golpe(nome):
    dados = consultar_api("move", nome)
    descricao = "Descrição não disponível."
    for texto in dados["flavor_text_entries"]:
        if texto["language"]["name"] == "en":
            descricao = " ".join(texto["flavor_text"].split())
            break
    categorias = {"physical": "Físico", "special": "Especial", "status": "Status"}
    return {"nome": dados["name"], "tipo": TIPOS_API.get(dados["type"]["name"], dados["type"]["name"]),
            "poder": dados["power"], "precisao": dados["accuracy"], "pp": dados["pp"],
            "categoria": categorias.get(dados["damage_class"]["name"], dados["damage_class"]["name"]),
            "descricao": descricao}


def organizar_evolucao(etapa):
    nome = etapa["species"]["name"]
    numero = int(etapa["species"]["url"].rstrip("/").split("/")[-1])
    evolucoes = []
    for evolucao in etapa["evolves_to"]:
        evolucoes.append(organizar_evolucao(evolucao))
    return {"nome": nome, "numero_pokedex": numero, "foto": buscar_foto(nome),
            "foto_estatica": buscar_foto(nome, False, False),
            "condicoes": etapa["evolution_details"], "evolucoes": evolucoes}


def buscar_evolucoes(nome):
    dados = consultar_api("pokemon-species", nome_especie_api(nome))
    if dados["evolution_chain"] is None:
        return None
    numero = dados["evolution_chain"]["url"].rstrip("/").split("/")[-1]
    cadeia = consultar_api("evolution-chain", numero)
    return organizar_evolucao(cadeia["chain"])


def buscar_habilidades(nome, forma=None):
    dados = buscar_dados_forma(nome, forma)
    return [{"nome": habilidade["ability"]["name"], "oculta": habilidade["is_hidden"]}
            for habilidade in dados["abilities"]]


REGIOES = {1: "Kanto", 2: "Johto", 3: "Hoenn", 4: "Sinnoh", 5: "Unova",
           6: "Kalos", 7: "Alola", 8: "Galar", 9: "Paldea"}

# Formas regionais: geração em que a variante apareceu e sua região
# (ex.: Raichu é da 1ª geração, mas Raichu-Alola só surgiu na 7ª).
FORMAS_REGIONAIS = {"alola": (7, "Alola"), "galar": (8, "Galar"),
                    "hisui": (8, "Hisui"), "paldea": (9, "Paldea")}

GERACOES_ROMANAS = {"i": 1, "ii": 2, "iii": 3, "iv": 4, "v": 5,
                    "vi": 6, "vii": 7, "viii": 8, "ix": 9, "x": 10}


# Posição da espécie na cadeia evolutiva (1 = forma inicial).
def calcular_estagio(etapa, especie, estagio=1):
    if etapa["nome"] == especie:
        return estagio
    for evolucao in etapa["evolucoes"]:
        encontrado = calcular_estagio(evolucao, especie, estagio + 1)
        if encontrado:
            return encontrado
    return None


# Todos os atributos do cadastro a partir da PokéAPI, para o preenchimento automático
# do formulário e para a validação do back-end. Reaproveita o cache de consultar_api;
# o resultado (com a descrição traduzida) também fica guardado para o momento de salvar.
# Recebe o nome já normalizado e validado por validar_pokemon_api.
@lru_cache(maxsize=256)
def buscar_dados_oficiais(nome):
    especie = consultar_api("pokemon-species", nome_especie_api(nome))
    forma = buscar_dados_forma(nome)

    nome_oficial = especie["name"].title()
    for traducao in especie["names"]:
        if traducao["language"]["name"] == "en":
            nome_oficial = traducao["name"]
            break

    tipos = [TIPOS_API.get(tipo["type"]["name"], tipo["type"]["name"].title())
             for tipo in sorted(forma["types"], key=lambda tipo: tipo["slot"])]

    geracao = GERACOES_ROMANAS[especie["generation"]["name"].split("-")[-1]]
    regiao = REGIOES.get(geracao, "Desconhecida")
    pokedexes = {item["pokedex"]["name"] for item in especie["pokedex_numbers"]}
    # Espécies novas de Legends: Arceus são da 8ª geração, mas da região de Hisui
    if geracao == 8 and "hisui" in pokedexes and not pokedexes & {"galar", "isle-of-armor", "crown-tundra"}:
        regiao = "Hisui"

    for sufixo, (geracao_forma, regiao_forma) in FORMAS_REGIONAIS.items():
        if nome.endswith("-" + sufixo):
            nome_oficial += "-" + regiao_forma
            geracao, regiao = geracao_forma, regiao_forma

    cadeia = buscar_evolucoes(nome)
    estagio = (calcular_estagio(cadeia, especie["name"]) if cadeia else None) or 1

    return {"nome": nome_oficial, "numero_pokedex": especie["id"],
            "foto": buscar_foto(nome_oficial), "foto_estatica": buscar_foto(nome_oficial, False, False),
            "tipo1": tipos[0], "tipo2": tipos[1] if len(tipos) > 1 else None,
            "geracao": geracao, "regiao": regiao, "estagio_evolucao": estagio,
            "descricao": buscar_informacoes(nome)["descricao"]}


class Jogo:
    def __init__(self, nome, tipo1, tipo2, geracao, foto, numero_pokedex, estagio_evolucao, regiao, descricao="Descrição não disponível."):
        self._nome = self._validar_string(nome, "nome").title()
        self._tipo1 = self._validar_string(tipo1, "tipo1")
        self._tipo2 = self._validar_tipo2(tipo2)
        self._foto = self._validar_string(foto, "foto")
        self._numero_pokedex = self._validar_int(numero_pokedex, "número da Pokédex")
        self._estagio_evolucao = self._validar_int(estagio_evolucao, "estágio de evolução")
        self._geracao = self._validar_int(geracao, "geração")
        self._regiao = self._validar_string(regiao, "regiao")
        self._descricao = self._validar_string(descricao, "descricao")

    # Validação
    @staticmethod
    def _validar_string(valor, atributo):
        if not isinstance(valor, str) or not valor.strip():
            raise ValueError(f"O atributo {atributo} deve ser um texto não vazio!")
        return valor.strip()

    @staticmethod
    def _validar_int(valor, atributo):
        if type(valor) is not int or valor <= 0:
            raise ValueError(f"O atributo {atributo} deve ser um número inteiro positivo.")
        return valor

    @staticmethod
    def _validar_tipo2(valor):
        if valor is None:
            return None
        if isinstance(valor, str) and not valor.strip():
            return None
        return Jogo._validar_string(valor, "tipo2")

    # Propriedades de leitura
    @property
    def nome(self):
        return self._nome

    @property
    def tipo1(self):
        return self._tipo1

    @property
    def tipo2(self):
        return self._tipo2


    @property
    def foto(self):
        return self._foto

    @property
    def numero_pokedex(self):
        return self._numero_pokedex

    @property
    def estagio_evolucao(self):
        return self._estagio_evolucao

    @property
    def geracao(self):
        return self._geracao
    
    @property
    def regiao(self):
        return self._regiao

    @property
    def descricao(self):
        return self._descricao

    # Representação textual
    def __str__(self):
        tipos = self.tipo1

        if self.tipo2 is not None:
            tipos += f" / {self.tipo2}"

        return (f"#{self.numero_pokedex:03d} - {self.nome} ({tipos}) - "
                f"Geração: {self.geracao} - Estágio: {self.estagio_evolucao} - "
                f"Região: {self.regiao}")

    def mostrar_detalhe(self):
        print(self)
        print(f"Foto: {self.foto}")
        print(f"Descrição: {self.descricao}")
