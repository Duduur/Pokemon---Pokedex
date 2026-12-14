"""PokéQuiz: nomear todos os Pokémon, por geração, por tipo, Megas, Gigantamax e formas regionais.

A lista vem da PokéAPI uma única vez (scripts/gerar_quiz.py) e fica em quiz_pokemons.csv.
Segue as mesmas regras de jogo.py: normalizar_nome, consultar_api, TIPOS_API, REGIOES,
FORMAS_REGIONAIS, GERACOES_ROMANAS e a regra de Hisui de buscar_dados_oficiais.

Na tela, cada quadro é um Pokémon. Um quadro pode ter várias formas, que se alternam:
- no quiz completo e no de tipo, as formas regionais ganham quadro próprio na região delas
  (digitar "Meowth" revela Meowth em Kanto, Meowth-Alola em Alola e Meowth-Galar em Galar);
- no quiz completo e no de tipo, Megas e Gigantamax vão para os cards delas (no de tipo, só as
  daquele tipo: Mega Charizard X é Fogo/Dragão, a Y é Fogo/Voador);
- no quiz de uma geração, o quadro da espécie alterna entre a forma normal e as regionais;
- as outras formas (bonés do Pikachu, Rotom, Deoxys...) sempre alternam no quadro da espécie.
"""

import csv

import requests

from jogo import (FORMAS_REGIONAIS, GERACOES_ROMANAS, REGIOES, TIPOS_API, Jogo,
                  consultar_api, normalizar_nome)


CATEGORIAS = {"especie": "Espécies", "forma": "Outras formas", "regional": "Formas regionais",
              "mega": "Mega Evoluções", "gmax": "Gigantamax"}

# Modos de jogo. "valor" é a geração ou o tipo escolhido.
MODOS = {"todos": "Todos os Pokémon", "geracao": "Por geração", "tipo": "Por tipo",
         "regional": "Formas regionais", "mega": "Mega Evoluções", "gmax": "Gigantamax",
         "completo": "Tudo (com Megas e Gigantamax)", "lendarios": "Lendários e míticos"}

# Raridade da espécie, pelos campos is_legendary e is_mythical da PokéAPI (pokemon-species).
# Vale para a espécie e todas as formas dela. Ultra Beasts e Paradoxos não são marcados.
RARIDADES = {"lendario": "Lendário", "mitico": "Mítico"}

# Megas: um card por jogo de origem (coluna "origem" do CSV). Sem origem, ficam no card geral.
SECOES_MEGA = {"Kalos": "Megas Kalos",
               "Hoenn": "Megas Hoenn",
               "Lumiose": "Megas Lumiose",
               "Hyperspace": "Megas Hyperspace"}

# Ordem das seções na tela: regiões na ordem dos jogos (Hisui junto da 8ª geração)
ORDEM_SECOES = ["Kanto", "Johto", "Hoenn", "Sinnoh", "Unova", "Kalos", "Alola", "Galar",
                "Hisui", "Paldea", *SECOES_MEGA.values(), CATEGORIAS["mega"], CATEGORIAS["gmax"]]

# Colunas da tela (de cima para baixo em cada uma). Seções fora daqui vão numa coluna extra.
COLUNAS_SECOES = [
    ["Kanto", "Johto"],
    ["Hoenn", "Sinnoh"],
    ["Unova", "Kalos", SECOES_MEGA["Kalos"], SECOES_MEGA["Hoenn"]],
    ["Alola", "Galar", CATEGORIAS["gmax"]],
    ["Hisui", "Paldea", SECOES_MEGA["Lumiose"], SECOES_MEGA["Hyperspace"], CATEGORIAS["mega"]],
]


def secao_do_especial(pokemon):
    # Mega: o card do jogo de origem; Gigantamax: o card dele
    if pokemon.categoria == "mega":
        return SECOES_MEGA.get(pokemon.origem, CATEGORIAS["mega"])
    return CATEGORIAS[pokemon.categoria]

# Ícone de cada geração nos botões (um inicial de água, fogo ou planta de cada região)
ICONES_GERACOES = {1: "Squirtle", 2: "Chikorita", 3: "Torchic", 4: "Piplup", 5: "Snivy",
                   6: "Fennekin", 7: "Popplio", 8: "Grookey", 9: "Fuecoco"}

# Quiz dos lendários: além dos lendários e míticos (raridade da PokéAPI), as Ultra Beasts e os
# Paradoxos, que a PokéAPI não marca. Pelo número da Pokédex Nacional.
ULTRA_BEASTS = {793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806}  # Nihilego a Blacephalon
PARADOXOS = {984, 985, 986, 987, 988, 989, 1005, 1009, 1020, 1021,      # antigos (Great Tusk...)
             990, 991, 992, 993, 994, 995, 1006, 1010, 1022, 1023}      # futuros (Iron Treads...)
# Koraidon e Miraidon também são Paradoxos, mas já entram como lendários
SECAO_LENDARIOS = "Lendários, míticos, Ultra Beasts e Paradoxos"

# Arceus (493) e Silvally (773) mudam de tipo (placas e memórias): valem para qualquer tipo
NUMEROS_TODOS_OS_TIPOS = {493, 773}

# Mesmos sufixos que buscar_informacoes e validar_pokemon_api tratam como formas especiais
SUFIXOS_MEGA = {"-mega-x": " X", "-mega-y": " Y", "-mega-z": " Z", "-mega": ""}
SUFIXO_GMAX = "-gmax"

# Região de origem de cada Mega (etiqueta no card), pelo version_group da forma na PokéAPI
# (pokemon-form/<nome>). A PokéAPI marca todas as Megas de Legends: Z-A como "mega-dimension",
# então as da DLC Mega Dimension (Hyperspace) são separadas pela espécie, na lista abaixo.
ORIGEM_MEGA = {"x-y": "Kalos", "omega-ruby-alpha-sapphire": "Hoenn", "mega-dimension": "Lumiose"}
ESPECIES_MEGA_HYPERSPACE = {"raichu", "chimecho", "absol", "staraptor", "garchomp", "lucario",
                            "heatran", "darkrai", "golurk", "meowstic", "crabominable", "golisopod",
                            "magearna", "zeraora", "scovillain", "glimmora", "tatsugiri", "baxcalibur"}

# Colunas do quiz_pokemons.csv. As três últimas vêm do JSON da PokéAPI e podem ficar vazias.
COLUNAS_CSV = ["nome", "chave", "numero_pokedex", "tipo1", "tipo2", "geracao", "regiao",
               "categoria", "sprite", "icone", "silhueta", "origem", "raridade"]


def somente_letras_e_numeros(texto):
    return "".join(c for c in texto if c.isalnum())


def chave_resposta(nome):
    """Chave usada para conferir o que foi digitado: a espécie, sem a forma.

    "Mega Charizard X" -> "charizard", "Alola Vulpix" -> "vulpix", "Mr. Mime" -> "mrmime".
    Usa normalizar_nome (jogo.py), a mesma regra da Pokédex.
    """
    try:
        return normalizar_nome(nome).split("-")[0]
    except ValueError:
        return ""


# Formas em que o nome montado a partir da PokéAPI não é o do Showdown (todas testadas: as
# URLs gen5 respondem 200). Formas iguais na aparência usam o sprite da forma base.
SPRITES_SHOWDOWN = {
    "greninja-battlebond": "greninja-bond",
    "meowstic-female": "meowstic-f", "meowstic-femalemega": "meowstic-fmega",
    "zygarde-10powerconstruct": "zygarde-10", "zygarde-50powerconstruct": "zygarde",
    "rockruff-owntempo": "rockruff",
    **{f"minior-{cor}meteor": "minior-meteor"
       for cor in ("orange", "yellow", "green", "blue", "indigo", "violet")},
    "minior-red": "minior",
    "necrozma-dusk": "necrozma-duskmane", "necrozma-dawn": "necrozma-dawnwings",
    "toxtricity-ampedgmax": "toxtricity-gmax", "toxtricity-lowkeygmax": "toxtricity-gmax",
    "indeedee-female": "indeedee-f", "urshifu-singlestrikegmax": "urshifu-gmax",
    "basculegion-female": "basculegion-f", "oinkologne-female": "oinkologne-f",
    "maushold-familyofthree": "maushold",
    "squawkabilly-blueplumage": "squawkabilly-blue", "squawkabilly-yellowplumage": "squawkabilly-yellow",
    "squawkabilly-whiteplumage": "squawkabilly-white",
    **{f"koraidon-{forma}build": "koraidon" for forma in ("limited", "sprinting", "swimming", "gliding")},
    **{f"miraidon-{forma}mode": "miraidon" for forma in ("lowpower", "drive", "aquatic", "glide")},
    "ogerpon-wellspringmask": "ogerpon-wellspring", "ogerpon-hearthflamemask": "ogerpon-hearthflame",
    "ogerpon-cornerstonemask": "ogerpon-cornerstone",
}

# Megas de Legends: Z-A que o Showdown ainda não tem: sprite 96x96 da PokéAPI (id do pokemon/<nome>)
IDS_POKEAPI = {"darkrai-mega": 10312, "zygarde-mega": 10301, "magearna-mega": 10317,
               "magearna-originalmega": 10318, "zeraora-mega": 10319, "meowstic-malemega": 10314}


def foto_pokeapi(sprite, shiny=False):
    numero = IDS_POKEAPI.get(sprite)
    if numero is None:
        return None
    pasta = "shiny/" if shiny else ""
    return f"https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/{pasta}{numero}.png"


def foto_showdown(sprite, animado=True, shiny=False, pasta=None):
    # Mesmas pastas de buscar_foto (jogo.py); aqui o nome do sprite já vem pronto.
    # pasta="ani": GIFs animados dos jogos 3D (cobrem as gerações e Megas que o gen5ani não tem)
    if pasta:
        extensao = "gif"
    else:
        pasta, extensao = ("gen5ani", "gif") if animado else ("gen5", "png")
    if shiny:
        pasta += "-shiny"
    return f"https://play.pokemonshowdown.com/sprites/{pasta}/{sprite}.{extensao}"


class PokemonQuiz:
    def __init__(self, nome, chave, numero_pokedex, tipo1, tipo2, geracao, regiao, categoria, sprite,
                 icone=None, silhueta=None, origem=None, raridade=None):
        # Mesmas validações da classe Jogo
        self._nome = Jogo._validar_string(nome, "nome")
        self._chave = Jogo._validar_string(chave, "chave")
        self._numero_pokedex = Jogo._validar_int(numero_pokedex, "número da Pokédex")
        self._tipo1 = Jogo._validar_string(tipo1, "tipo1")
        self._tipo2 = Jogo._validar_tipo2(tipo2)
        self._geracao = Jogo._validar_int(geracao, "geração")
        self._regiao = Jogo._validar_string(regiao, "regiao")
        if categoria not in CATEGORIAS:
            raise ValueError(f"A categoria deve ser uma destas: {', '.join(CATEGORIAS)}.")
        self._categoria = categoria
        self._sprite = SPRITES_SHOWDOWN.get(Jogo._validar_string(sprite, "sprite"), sprite)
        # URLs do JSON da PokéAPI (ícone pequeno e silhueta da 1ª geração) e a região
        # de origem das Megas. Vazios quando a PokéAPI não tem o campo.
        self._icone = icone or None
        self._silhueta = silhueta or None
        self._origem = origem or None
        if raridade and raridade not in RARIDADES:
            raise ValueError(f"A raridade deve ser uma destas: {', '.join(RARIDADES)}.")
        self._raridade = raridade or None

    # Propriedades de leitura
    @property
    def nome(self):
        return self._nome

    @property
    def chave(self):
        return self._chave

    @property
    def numero_pokedex(self):
        return self._numero_pokedex

    @property
    def tipo1(self):
        return self._tipo1

    @property
    def tipo2(self):
        return self._tipo2

    @property
    def geracao(self):
        return self._geracao

    @property
    def regiao(self):
        return self._regiao

    @property
    def categoria(self):
        return self._categoria

    @property
    def sprite(self):
        return self._sprite

    @property
    def icone(self):
        return self._icone

    @property
    def silhueta(self):
        return self._silhueta

    @property
    def origem(self):
        return self._origem

    @property
    def raridade(self):
        return self._raridade

    @property
    def foto(self):
        return foto_showdown(self.sprite)

    @property
    def foto_estatica(self):
        return foto_showdown(self.sprite, False)

    # Shiny é só visual no quiz ("Shiny: todos"): o sprite é montado na hora, como na Pokédex
    @property
    def foto_shiny(self):
        return foto_showdown(self.sprite, shiny=True)

    @property
    def foto_shiny_estatica(self):
        return foto_showdown(self.sprite, False, True)

    @property
    def foto_ani(self):
        return foto_showdown(self.sprite, pasta="ani")

    @property
    def foto_ani_shiny(self):
        return foto_showdown(self.sprite, shiny=True, pasta="ani")

    @property
    def foto_api(self):
        return foto_pokeapi(self.sprite)

    @property
    def foto_api_shiny(self):
        return foto_pokeapi(self.sprite, True)

    def tem_tipo(self, tipo):
        tipo = tipo.strip().lower()
        return tipo == self.tipo1.lower() or (self.tipo2 is not None and tipo == self.tipo2.lower())

    @property
    def entra_nos_lendarios(self):
        return bool(self.raridade) or self.numero_pokedex in ULTRA_BEASTS | PARADOXOS

    @property
    def todos_os_tipos(self):
        return self.numero_pokedex in NUMEROS_TODOS_OS_TIPOS

    # Para o quiz por tipo: os tipos do Pokémon ou, no Arceus e no Silvally, qualquer um
    def pode_ter_tipo(self, tipo):
        return self.todos_os_tipos or self.tem_tipo(tipo)

    def __str__(self):
        tipos = self.tipo1
        if self.tipo2 is not None:
            tipos += f" / {self.tipo2}"
        return f"#{self.numero_pokedex:04d} - {self.nome} ({tipos}) - {CATEGORIAS[self.categoria]} - {self.regiao}"


class Quadro:
    """Um Pokémon na tela do quiz: a seção onde aparece e as formas que se alternam."""

    def __init__(self, secao, formas):
        if not formas:
            raise ValueError("O quadro precisa de pelo menos uma forma.")
        self.secao = secao
        self.formas = formas

    @property
    def chave(self):
        return self.formas[0].chave

    @property
    def numero_pokedex(self):
        return self.formas[0].numero_pokedex


class Quiz:
    def __init__(self):
        self.pokemons = []

    @staticmethod
    def _normalizar(texto):
        return texto.strip().lower()

    # O número e o nome identificam cada forma (como no Catalogo)
    def verificar_duplicidade(self, pokemon):
        if not isinstance(pokemon, PokemonQuiz):
            raise TypeError("É necessário informar um objeto da classe PokemonQuiz.")

        for cadastrado in self.pokemons:
            if (cadastrado.numero_pokedex == pokemon.numero_pokedex and
                    normalizar_nome(cadastrado.nome) == normalizar_nome(pokemon.nome)):
                return True
        return False

    def adicionar_pokemon(self, pokemon):
        if self.verificar_duplicidade(pokemon):
            return False
        self.pokemons.append(pokemon)
        return True

    # Filtros (mesma lógica do Catalogo)
    def filtrar_por_categoria(self, categoria):
        return [pokemon for pokemon in self.pokemons if pokemon.categoria == categoria]

    def filtrar_por_tipo(self, termo):
        return [pokemon for pokemon in self.pokemons if pokemon.tem_tipo(termo)]

    def filtrar_por_regiao(self, termo):
        termo = self._normalizar(termo)
        return [pokemon for pokemon in self.pokemons
                if termo == self._normalizar(pokemon.regiao)]

    def filtrar_por_geracao(self, termo):
        termo = int(termo)
        return [pokemon for pokemon in self.pokemons if termo == pokemon.geracao]

    # Formas de uma espécie, na ordem da PokéAPI
    def formas_da_especie(self, especie, categoria):
        return [pokemon for pokemon in self.pokemons
                if pokemon.categoria == categoria and pokemon.numero_pokedex == especie.numero_pokedex]

    @staticmethod
    def _ordem(quadro):
        secao = ORDEM_SECOES.index(quadro.secao) if quadro.secao in ORDEM_SECOES else len(ORDEM_SECOES)
        # Na região, primeiro as espécies nativas e depois as formas regionais
        regional = quadro.formas[0].categoria == "regional"
        return (secao, regional, quadro.numero_pokedex)

    # Megas e Gigantamax: um quadro por espécie em cada card, com as formas alternando
    # (Mega Charizard X e Y, Mega Raichu X e Y, Toxtricity Amped e Low Key...)
    @staticmethod
    def _quadros_especiais(pokemons):
        grupos = {}
        for pokemon in pokemons:
            grupos.setdefault((secao_do_especial(pokemon), pokemon.numero_pokedex), []).append(pokemon)
        return [Quadro(secao, formas) for (secao, _), formas in grupos.items()]

    # Quadros de uma partida, já na ordem das seções
    def montar_desafio(self, modo, valor=""):
        especies = self.filtrar_por_categoria("especie")
        quadros = []

        if modo in ("todos", "completo", "tipo"):
            if modo == "tipo" and not valor.strip():
                raise ValueError("Escolha um tipo.")

            for especie in especies:
                formas = [especie] + self.formas_da_especie(especie, "forma")
                if modo == "tipo":
                    formas = [forma for forma in formas if forma.pode_ter_tipo(valor)]
                if formas:
                    quadros.append(Quadro(especie.regiao, formas))

            # Formas regionais: quadro próprio na região da forma
            for forma in self.filtrar_por_categoria("regional"):
                if modo != "tipo" or forma.pode_ter_tipo(valor):
                    quadros.append(Quadro(forma.regiao, [forma]))

            # Megas e Gigantamax: todas no completo; no de tipo, só as que têm o tipo
            if modo in ("completo", "tipo"):
                quadros += self._quadros_especiais(
                    p for p in self.pokemons
                    if p.categoria in ("mega", "gmax") and (modo == "completo" or p.pode_ter_tipo(valor)))

        elif modo == "lendarios":
            # Lendários, míticos, Ultra Beasts e Paradoxos num card só, na ordem da Pokédex. Formas
            # regionais e as outras alternam no quadro da espécie (Articuno e Articuno-Galar, como
            # Dialga e Dialga Origem). Megas e Gigantamax ficam de fora, como em "Todos".
            for especie in especies:
                if especie.entra_nos_lendarios:
                    formas = ([especie] + self.formas_da_especie(especie, "regional")
                              + self.formas_da_especie(especie, "forma"))
                    quadros.append(Quadro(SECAO_LENDARIOS, formas))

        elif modo == "geracao":
            try:
                geracao = int(valor)
            except (TypeError, ValueError):
                raise ValueError("Escolha uma geração.")

            # A espécie alterna entre a forma normal, as regionais e as outras formas
            for especie in especies:
                if especie.geracao == geracao:
                    formas = ([especie] + self.formas_da_especie(especie, "regional")
                              + self.formas_da_especie(especie, "forma"))
                    quadros.append(Quadro(especie.regiao, formas))

        elif modo == "regional":
            quadros = [Quadro(p.regiao, [p]) for p in self.filtrar_por_categoria("regional")]

        elif modo in ("mega", "gmax"):
            quadros = self._quadros_especiais(self.filtrar_por_categoria(modo))

        else:
            raise ValueError("Modo de jogo inválido.")

        if not quadros:
            raise ValueError("Nenhum Pokémon encontrado para esse desafio.")
        return sorted(quadros, key=self._ordem)

    # Quadros que correspondem ao texto digitado (todos os da espécie)
    def verificar_resposta(self, texto, quadros):
        chave = chave_resposta(texto)
        if not chave:
            return []
        return [quadro for quadro in quadros if quadro.chave == chave]

    def exportar_csv(self, caminho):
        with open(caminho, "w", encoding="utf-8", newline="") as arquivo:
            escrever = csv.writer(arquivo)
            escrever.writerow(COLUNAS_CSV)
            for pokemon in self.pokemons:
                escrever.writerow([pokemon.nome, pokemon.chave, pokemon.numero_pokedex,
                                   pokemon.tipo1, pokemon.tipo2, pokemon.geracao,
                                   pokemon.regiao, pokemon.categoria, pokemon.sprite,
                                   pokemon.icone, pokemon.silhueta, pokemon.origem,
                                   pokemon.raridade])

    def importar_csv(self, caminho):
        with open(caminho, "r", encoding="utf-8", newline="") as arquivo:
            for linha in csv.DictReader(arquivo):
                self.adicionar_pokemon(PokemonQuiz(
                    linha["nome"], linha["chave"], int(linha["numero_pokedex"]),
                    linha["tipo1"], linha["tipo2"] or None, int(linha["geracao"]),
                    linha["regiao"], linha["categoria"], linha["sprite"],
                    # Colunas novas: um CSV antigo, sem elas, continua sendo lido
                    linha.get("icone"), linha.get("silhueta"), linha.get("origem"),
                    linha.get("raridade")))

    # Nomes que existem de verdade (espécies e formas regionais), para o "Ajudar a escrever"
    def nomes_para_ajuda(self):
        return [{"nome": p.nome, "numero_pokedex": p.numero_pokedex, "icone": p.icone}
                for p in sorted(self.pokemons, key=lambda p: p.numero_pokedex)
                if p.categoria in ("especie", "regional")]


# ---------- Geração da lista a partir da PokéAPI (scripts/gerar_quiz.py) ----------

def listar_especies_api():
    # Mesma consulta de listar_nomes_api (jogo.py)
    resposta = requests.get("https://pokeapi.co/api/v2/pokemon-species/?limit=2000", timeout=10)
    resposta.raise_for_status()
    return [especie["name"] for especie in resposta.json()["results"]]


def caminho_json(dados, *chaves):
    # dados["a"]["b"]["c"] sem quebrar quando um nível falta ou vem null
    for chave in chaves:
        if not isinstance(dados, dict):
            return None
        dados = dados.get(chave)
    return dados


def icone_do_json(dados):
    """Ícone pequeno (PNG estático) do JSON da PokéAPI.

    Os ícones só existem nas gerações 7 e 8. Na 8ª eles ficam por jogo
    (versions.generation-viii.sword-shield.icons...); na 7ª, em versions.generation-vii.icons.
    """
    versoes = caminho_json(dados, "sprites", "versions")
    for caminho in (("generation-viii", "sword-shield", "icons", "front_default"),
                    ("generation-viii", "brilliant-diamond-shining-pearl", "icons", "front_default"),
                    ("generation-vii", "icons", "front_default")):
        url = caminho_json(versoes, *caminho)
        if url:
            return url
    return None


def silhueta_do_json(dados, numero_pokedex):
    # Pokémon 1 a 151: o sprite cinza de Red/Blue, do próprio JSON. Os demais ficam sem.
    if not 1 <= numero_pokedex <= 151:
        return None
    return caminho_json(dados, "sprites", "versions", "generation-i", "red-blue", "front_gray")


def origem_da_mega(nome_api, especie_api):
    forma = consultar_api("pokemon-form", nome_api)
    grupo = caminho_json(forma, "version_group", "name")
    if grupo == "mega-dimension" and especie_api in ESPECIES_MEGA_HYPERSPACE:
        return "Hyperspace"
    return ORIGEM_MEGA.get(grupo)


def dados_da_forma(nome_api, numero_pokedex):
    """Tipos, ícone e silhueta de uma forma: uma consulta a pokemon/<nome>."""
    dados = consultar_api("pokemon", nome_api)
    tipos = [TIPOS_API.get(tipo["type"]["name"], tipo["type"]["name"].title())
             for tipo in sorted(dados["types"], key=lambda tipo: tipo["slot"])]
    return (tipos[0], tipos[1] if len(tipos) > 1 else None,
            icone_do_json(dados), silhueta_do_json(dados, numero_pokedex))


def tipos_da_forma(nome_api):
    return dados_da_forma(nome_api, 0)[:2]


def nome_oficial_da_especie(especie):
    for traducao in especie["names"]:
        if traducao["language"]["name"] == "en":
            return traducao["name"]
    return especie["name"].title()


# Mesma regra de buscar_dados_oficiais (jogo.py): geração pelo número romano e
# espécies novas de Legends: Arceus na região de Hisui.
def geracao_e_regiao(especie):
    geracao = GERACOES_ROMANAS[especie["generation"]["name"].split("-")[-1]]
    regiao = REGIOES.get(geracao, "Desconhecida")
    pokedexes = {item["pokedex"]["name"] for item in especie["pokedex_numbers"]}
    if geracao == 8 and "hisui" in pokedexes and not pokedexes & {"galar", "isle-of-armor", "crown-tundra"}:
        regiao = "Hisui"
    return geracao, regiao


def resto_do_nome(forma, especie_api):
    # Parte do nome da forma depois da espécie (ex.: tauros-paldea-blaze-breed -> paldea-blaze-breed)
    if forma.startswith(especie_api + "-"):
        return forma[len(especie_api) + 1:]
    return forma


def sprite_da_forma(forma, especie_api):
    """Nome do sprite no Showdown: espécie + "-" + forma, só com letras e números.

    charizard-mega-x -> charizard-megax, urshifu-rapid-strike-gmax -> urshifu-rapidstrikegmax,
    tauros-paldea-blaze-breed -> tauros-paldeablaze, pikachu-original-cap -> pikachu-original,
    darmanitan-galar-standard -> darmanitan-galar.
    """
    resto = resto_do_nome(forma, especie_api)
    for sufixo in ("-standard", "-breed", "-cap"):
        if resto.endswith(sufixo):
            resto = resto[:-len(sufixo)]
    return somente_letras_e_numeros(especie_api) + "-" + somente_letras_e_numeros(resto)


def titulo(texto):
    return texto.replace("-", " ").title()


# Parte do nome entre a espécie e o sufixo (ex.: urshifu-rapid-strike-gmax -> " Rapid Strike")
def variante(forma, especie_api, sufixo):
    meio = forma[len(especie_api):-len(sufixo)].strip("-")
    return " " + titulo(meio) if meio else ""


# Formas de uma espécie (todas as variedades da PokéAPI, menos a padrão e as Totem).
# Regionais: mesma ideia de listar_nomes_api, agora com todas as variações da região
# (Tauros-Paldea Blaze/Aqua Breed, Darmanitan-Galar Zen). O boné de Alola do Pikachu não é regional.
def formas_da_especie(especie, nome_oficial, geracao, regiao):
    formas = []
    for variedade in especie["varieties"]:
        forma = variedade["pokemon"]["name"]
        if variedade["is_default"] or "-totem" in forma:
            continue

        sprite = sprite_da_forma(forma, especie["name"])
        resto = resto_do_nome(forma, especie["name"])

        for sufixo, letra in SUFIXOS_MEGA.items():
            if forma.endswith(sufixo):
                nome = f"Mega {nome_oficial}{variante(forma, especie['name'], sufixo)}{letra}"
                formas.append((forma, nome, "mega", geracao, regiao, sprite))
                break
        else:
            if forma.endswith(SUFIXO_GMAX):
                nome = f"Gigantamax {nome_oficial}{variante(forma, especie['name'], SUFIXO_GMAX)}"
                formas.append((forma, nome, "gmax", geracao, regiao, sprite))
                continue

            for sufixo, (geracao_forma, regiao_forma) in FORMAS_REGIONAIS.items():
                partes = forma.split("-" + sufixo)
                if len(partes) == 2 and partes[0] == especie["name"] and not partes[1].endswith("-cap"):
                    extra = "" if partes[1] in ("", "-standard") else " " + titulo(partes[1]).strip()
                    formas.append((forma, f"{nome_oficial}-{regiao_forma}{extra}", "regional",
                                   geracao_forma, regiao_forma, sprite))
                    break
            else:
                formas.append((forma, f"{nome_oficial} ({titulo(resto)})", "forma",
                               geracao, regiao, sprite))
    return formas


def raridade_da_especie(especie):
    if especie.get("is_mythical"):
        return "mitico"
    if especie.get("is_legendary"):
        return "lendario"
    return None


def gerar_quiz(especies=None, mostrar_progresso=print):
    """Monta o Quiz consultando a PokéAPI (com o cache de consultar_api)."""
    if especies is None:
        especies = listar_especies_api()

    quiz = Quiz()
    for posicao, nome_especie in enumerate(especies, start=1):
        especie = consultar_api("pokemon-species", nome_especie)
        nome_oficial = nome_oficial_da_especie(especie)
        chave = chave_resposta(nome_oficial)
        geracao, regiao = geracao_e_regiao(especie)
        raridade = raridade_da_especie(especie)

        padrao = next((v["pokemon"]["name"] for v in especie["varieties"] if v["is_default"]),
                      especie["name"])
        tipo1, tipo2, icone, silhueta = dados_da_forma(padrao, especie["id"])
        # Sprite da espécie pela regra de buscar_foto (normalizar_nome do nome oficial)
        quiz.adicionar_pokemon(PokemonQuiz(nome_oficial, chave, especie["id"], tipo1, tipo2,
                                           geracao, regiao, "especie", normalizar_nome(nome_oficial),
                                           icone, silhueta, None, raridade))

        for forma, nome, categoria, geracao_forma, regiao_forma, sprite in formas_da_especie(
                especie, nome_oficial, geracao, regiao):
            tipo1, tipo2, icone, silhueta = dados_da_forma(forma, especie["id"])
            origem = origem_da_mega(forma, especie["name"]) if categoria == "mega" else None
            quiz.adicionar_pokemon(PokemonQuiz(nome, chave, especie["id"], tipo1, tipo2,
                                               geracao_forma, regiao_forma, categoria, sprite,
                                               icone, silhueta, origem, raridade))

        if mostrar_progresso and (posicao % 50 == 0 or posicao == len(especies)):
            mostrar_progresso(f"{posicao}/{len(especies)} espécies consultadas...")

    return quiz
