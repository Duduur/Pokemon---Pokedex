import requests
from functools import lru_cache
from deep_translator import GoogleTranslator, MyMemoryTranslator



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
    resposta = requests.get(url, timeout=10)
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

    raise ValueError("Forma não encontrada para este Pokémon.")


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
