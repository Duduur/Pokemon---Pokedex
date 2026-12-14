"""PokéQuiz: geração da lista, desafios, respostas e rotas, com a PokéAPI simulada (sem internet)."""

import gzip
import importlib
import json
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from app import app
from quiz import (COLUNAS_CSV, SECAO_LENDARIOS, PokemonQuiz, Quiz, chave_resposta, formas_da_especie, gerar_quiz,
                  icone_do_json, origem_da_mega, raridade_da_especie)


servidor = importlib.import_module("app")


def variedade(nome, padrao=False):
    return {"is_default": padrao, "pokemon": {"name": nome}}


def especie(nome, numero, geracao, formas, oficial=None, pokedexes=("national",), padrao=None,
            lendario=False):
    variedades = [variedade(padrao or nome, True)] + [variedade(forma) for forma in formas]
    return {"id": numero, "name": nome, "varieties": variedades,
            "is_legendary": lendario, "is_mythical": False,
            "generation": {"name": "generation-" + geracao},
            "names": [{"language": {"name": "ja"}, "name": "?"},
                      {"language": {"name": "en"}, "name": oficial or nome.title()}],
            "pokedex_numbers": [{"pokedex": {"name": dex}} for dex in pokedexes]}


ESPECIES = {
    "charizard": especie("charizard", 6, "i", ["charizard-mega-x", "charizard-mega-y", "charizard-gmax"]),
    "vulpix": especie("vulpix", 37, "i", ["vulpix-alola"]),
    "meowth": especie("meowth", 52, "i", ["meowth-alola", "meowth-galar", "meowth-gmax"]),
    # Formas do Pikachu: bonés (inclusive o de Alola, que não é forma regional) e fantasia
    "pikachu": especie("pikachu", 25, "i", ["pikachu-original-cap", "pikachu-alola-cap",
                                            "pikachu-rock-star", "pikachu-gmax"]),
    "raticate": especie("raticate", 20, "i", ["raticate-alola", "raticate-totem-alola"]),
    "tauros": especie("tauros", 128, "i", ["tauros-paldea-combat-breed", "tauros-paldea-blaze-breed",
                                           "tauros-paldea-aqua-breed"]),
    "mr-mime": especie("mr-mime", 122, "i", ["mr-mime-galar"], oficial="Mr. Mime"),
    "darmanitan": especie("darmanitan", 555, "v", ["darmanitan-zen", "darmanitan-galar-standard",
                                                   "darmanitan-galar-zen"], padrao="darmanitan-standard"),
    "wyrdeer": especie("wyrdeer", 899, "viii", [], pokedexes=("national", "hisui")),
    "urshifu": especie("urshifu", 892, "viii", ["urshifu-rapid-strike", "urshifu-single-strike-gmax",
                                                "urshifu-rapid-strike-gmax"],
                       pokedexes=("national", "isle-of-armor"), padrao="urshifu-single-strike",
                       lendario=True),  # na PokéAPI, Urshifu é is_legendary
    "nidoran-f": especie("nidoran-f", 29, "i", [], oficial="Nidoran♀"),
}

TIPOS = {"charizard": ["fire", "flying"], "charizard-mega-x": ["fire", "dragon"],
         "charizard-mega-y": ["fire", "flying"], "charizard-gmax": ["fire", "flying"],
         "vulpix": ["fire"], "vulpix-alola": ["ice"],
         "meowth": ["normal"], "meowth-alola": ["dark"], "meowth-galar": ["steel"], "meowth-gmax": ["normal"],
         "pikachu": ["electric"], "pikachu-original-cap": ["electric"], "pikachu-alola-cap": ["electric"],
         "pikachu-rock-star": ["electric"], "pikachu-gmax": ["electric"],
         "raticate": ["normal"], "raticate-alola": ["dark", "normal"],
         "tauros": ["normal"], "tauros-paldea-combat-breed": ["fighting"],
         "tauros-paldea-blaze-breed": ["fighting", "fire"], "tauros-paldea-aqua-breed": ["fighting", "water"],
         "mr-mime": ["psychic", "fairy"], "mr-mime-galar": ["ice", "psychic"],
         "darmanitan-standard": ["fire"], "darmanitan-zen": ["fire", "psychic"],
         "darmanitan-galar-standard": ["ice"], "darmanitan-galar-zen": ["ice", "fire"],
         "wyrdeer": ["normal", "psychic"], "urshifu-single-strike": ["fighting", "dark"],
         "urshifu-rapid-strike": ["fighting", "water"], "urshifu-single-strike-gmax": ["fighting", "dark"],
         "urshifu-rapid-strike-gmax": ["fighting", "water"], "nidoran-f": ["poison"]}


RAW = "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon"

# Sprites do JSON da PokéAPI, no formato real: ícones por jogo na 8ª geração, ícone direto na 7ª
# e o cinza de Red/Blue na 1ª. Charizard tem tudo; a Mega X só o ícone da 7ª; os demais, nada.
SPRITES = {
    "charizard": {"versions": {
        "generation-i": {"red-blue": {"front_gray": f"{RAW}/versions/generation-i/red-blue/gray/6.png"}},
        "generation-viii": {"sword-shield": {"icons": {"front_default": f"{RAW}/versions/generation-viii/sword-shield/icons/6.png"}}},
    }},
    "charizard-mega-x": {"versions": {
        "generation-i": {"red-blue": {"front_gray": None}},
        "generation-vii": {"icons": {"front_default": f"{RAW}/versions/generation-vii/icons/10034.png"}},
        "generation-viii": {"sword-shield": {"icons": {"front_default": None}}},
    }},
}


def pokeapi_falsa(recurso, nome):
    if recurso == "pokemon-species":
        return ESPECIES[nome]
    if recurso == "pokemon":
        return {"name": nome, "sprites": SPRITES.get(nome, {"versions": {}}),
                "types": [{"slot": slot, "type": {"name": tipo}}
                          for slot, tipo in enumerate(TIPOS[nome], start=1)]}
    if recurso == "pokemon-form":
        return {"name": nome, "version_group": {"name": "x-y"}}
    raise AssertionError(f"Consulta inesperada: {recurso}/{nome}")


def gerar_falso():
    with patch("quiz.consultar_api", side_effect=pokeapi_falsa):
        return gerar_quiz(list(ESPECIES), mostrar_progresso=None)


def nomes(quadro):
    return [forma.nome for forma in quadro.formas]


def secoes(quadros):
    lista = []
    for quadro in quadros:
        if quadro.secao not in lista:
            lista.append(quadro.secao)
    return lista


class TestChaveResposta(unittest.TestCase):
    def test_usa_a_especie_pela_regra_de_normalizar_nome(self):
        casos = {"Pikachu": "pikachu", "  PIKACHU ": "pikachu", "Mega Charizard X": "charizard",
                 "charizard-mega-y": "charizard", "Gigantamax Pikachu": "pikachu",
                 "Alola Raichu": "raichu", "Raichu-Alola": "raichu", "Mr. Mime": "mrmime",
                 "mr mime": "mrmime", "Nidoran♀": "nidoranf", "nidoran f": "nidoranf",
                 "Farfetch'd": "farfetchd", "Flabébé": "flabebe", "Ho-Oh": "hooh",
                 "Porygon-Z": "porygonz", "Type: Null": "typenull", "": "", "   ": ""}
        for texto, esperado in casos.items():
            self.assertEqual(chave_resposta(texto), esperado, texto)


class TestGeracao(unittest.TestCase):
    def setUp(self):
        self.quiz = gerar_falso()
        self.porNome = {p.nome: p for p in self.quiz.pokemons}

    def categoria(self, categoria):
        return sorted(p.nome for p in self.quiz.filtrar_por_categoria(categoria))

    def test_especies_e_formas(self):
        self.assertEqual(len(self.quiz.filtrar_por_categoria("especie")), len(ESPECIES))
        self.assertEqual(self.categoria("mega"), ["Mega Charizard X", "Mega Charizard Y"])
        self.assertEqual(self.categoria("gmax"),
                         ["Gigantamax Charizard", "Gigantamax Meowth", "Gigantamax Pikachu",
                          "Gigantamax Urshifu Rapid Strike", "Gigantamax Urshifu Single Strike"])
        # Todas as variações regionais: os três Tauros de Paldea e o Darmanitan-Galar Zen
        self.assertEqual(self.categoria("regional"),
                         ["Darmanitan-Galar", "Darmanitan-Galar Zen", "Meowth-Alola", "Meowth-Galar",
                          "Mr. Mime-Galar", "Raticate-Alola", "Tauros-Paldea Aqua Breed",
                          "Tauros-Paldea Blaze Breed", "Tauros-Paldea Combat Breed", "Vulpix-Alola"])
        # Outras formas, inclusive os bonés do Pikachu; a forma Totem fica de fora
        self.assertEqual(self.categoria("forma"),
                         ["Darmanitan (Zen)", "Pikachu (Alola Cap)", "Pikachu (Original Cap)",
                          "Pikachu (Rock Star)", "Urshifu (Rapid Strike)"])
        self.assertFalse(any("Totem" in p.nome for p in self.quiz.pokemons))

    def test_atributos_oficiais(self):
        mega_x = self.porNome["Mega Charizard X"]
        self.assertEqual((mega_x.tipo1, mega_x.tipo2, mega_x.chave, mega_x.numero_pokedex),
                         ("Fogo", "Dragão", "charizard", 6))
        alola = self.porNome["Meowth-Alola"]
        self.assertEqual((alola.geracao, alola.regiao, alola.tipo1, alola.chave), (7, "Alola", "Sombrio", "meowth"))
        bone = self.porNome["Pikachu (Alola Cap)"]
        self.assertEqual((bone.categoria, bone.regiao, bone.geracao), ("forma", "Kanto", 1))
        self.assertEqual(self.porNome["Tauros-Paldea Blaze Breed"].regiao, "Paldea")
        self.assertEqual(self.porNome["Wyrdeer"].regiao, "Hisui")
        self.assertEqual(self.porNome["Urshifu"].regiao, "Galar")
        self.assertEqual(self.porNome["Nidoran♀"].chave, "nidoranf")

    def test_sprites_com_o_nome_do_showdown(self):
        sprites = {"Charizard": "charizard", "Mr. Mime": "mrmime", "Nidoran♀": "nidoranf",
                   "Mega Charizard X": "charizard-megax", "Gigantamax Meowth": "meowth-gmax",
                   "Gigantamax Urshifu Rapid Strike": "urshifu-rapidstrikegmax",
                   "Meowth-Galar": "meowth-galar", "Mr. Mime-Galar": "mrmime-galar",
                   "Darmanitan-Galar": "darmanitan-galar", "Darmanitan-Galar Zen": "darmanitan-galarzen",
                   "Tauros-Paldea Blaze Breed": "tauros-paldeablaze",
                   "Pikachu (Original Cap)": "pikachu-original", "Pikachu (Rock Star)": "pikachu-rockstar",
                   "Urshifu (Rapid Strike)": "urshifu-rapidstrike"}
        for nome, sprite in sprites.items():
            self.assertEqual(self.porNome[nome].sprite, sprite, nome)
        self.assertTrue(self.porNome["Meowth-Galar"].foto.endswith("/gen5ani/meowth-galar.gif"))
        self.assertTrue(self.porNome["Meowth-Galar"].foto_estatica.endswith("/gen5/meowth-galar.png"))
        # Shiny: mesmas pastas de buscar_foto (gen5ani-shiny / gen5-shiny)
        self.assertTrue(self.porNome["Meowth-Galar"].foto_shiny.endswith("/gen5ani-shiny/meowth-galar.gif"))
        self.assertTrue(self.porNome["Meowth-Galar"].foto_shiny_estatica.endswith("/gen5-shiny/meowth-galar.png"))

    def test_icone_silhueta_e_origem_vem_do_json(self):
        charizard = self.porNome["Charizard"]
        self.assertEqual(charizard.icone, f"{RAW}/versions/generation-viii/sword-shield/icons/6.png")
        self.assertEqual(charizard.silhueta, f"{RAW}/versions/generation-i/red-blue/gray/6.png")
        self.assertIsNone(charizard.origem)
        # Sem ícone na 8ª geração: usa o da 7ª; Mega não tem o sprite cinza de Red/Blue
        mega_x = self.porNome["Mega Charizard X"]
        self.assertEqual(mega_x.icone, f"{RAW}/versions/generation-vii/icons/10034.png")
        self.assertIsNone(mega_x.silhueta)
        self.assertEqual(mega_x.origem, "Kalos")
        # Campo ausente no JSON: fica vazio (o navegador usa o sprite do Showdown)
        self.assertIsNone(self.porNome["Vulpix"].icone)
        self.assertIsNone(self.porNome["Gigantamax Charizard"].origem)

    def test_silhueta_so_para_os_151_primeiros(self):
        dados = {"sprites": {"versions": {"generation-i": {"red-blue": {"front_gray": "cinza.png"}}}}}
        with patch("quiz.consultar_api", return_value=dict(dados, types=[{"slot": 1, "type": {"name": "fire"}}])):
            from quiz import dados_da_forma
            self.assertEqual(dados_da_forma("x", 151)[3], "cinza.png")
            self.assertIsNone(dados_da_forma("x", 152)[3])
        self.assertIsNone(icone_do_json({"sprites": None}))

    def test_origem_da_mega_pelo_version_group(self):
        casos = [("charizard-mega-x", "charizard", "x-y", "Kalos"),
                 ("beedrill-mega", "beedrill", "omega-ruby-alpha-sapphire", "Hoenn"),
                 ("clefable-mega", "clefable", "mega-dimension", "Lumiose"),
                 ("raichu-mega-x", "raichu", "mega-dimension", "Hyperspace"),
                 ("absol-mega-z", "absol", "mega-dimension", "Hyperspace"),
                 ("absol-mega", "absol", "x-y", "Kalos"),
                 ("nova-mega", "nova", "jogo-novo", None)]
        for forma, especie_api, grupo, esperado in casos:
            with patch("quiz.consultar_api", return_value={"version_group": {"name": grupo}}):
                self.assertEqual(origem_da_mega(forma, especie_api), esperado, forma)

    def test_cada_mega_no_card_do_jogo_de_origem(self):
        from quiz import secao_do_especial
        casos = {"Kalos": "Megas Kalos", "Hoenn": "Megas Hoenn",
                 "Lumiose": "Megas Lumiose", "Hyperspace": "Megas Hyperspace",
                 None: "Mega Evoluções"}
        for origem, secao in casos.items():
            mega = PokemonQuiz("Mega Teste", "teste", 1, "Fogo", None, 1, "Kanto", "mega", "teste-mega",
                               origem=origem)
            self.assertEqual(secao_do_especial(mega), secao, origem)
        gmax = PokemonQuiz("Gigantamax Teste", "teste", 1, "Fogo", None, 1, "Kanto", "gmax", "teste-gmax")
        self.assertEqual(secao_do_especial(gmax), "Gigantamax")

    def test_mega_z_e_mega(self):
        absol = {"name": "absol", "varieties": [variedade("absol", True), variedade("absol-mega"),
                                                 variedade("absol-mega-z")]}
        formas = formas_da_especie(absol, "Absol", 3, "Hoenn")
        self.assertEqual([(nome, categoria, sprite) for _, nome, categoria, _, _, sprite in formas],
                         [("Mega Absol", "mega", "absol-mega"), ("Mega Absol Z", "mega", "absol-megaz")])


class TestSprites(unittest.TestCase):
    def test_nomes_do_showdown_corrigidos(self):
        casos = {"necrozma-dusk": "necrozma-duskmane", "ogerpon-wellspringmask": "ogerpon-wellspring",
                 "meowstic-female": "meowstic-f", "minior-bluemeteor": "minior-meteor",
                 "koraidon-glidingbuild": "koraidon", "charizard-megax": "charizard-megax"}
        for sprite, esperado in casos.items():
            pokemon = PokemonQuiz("Teste", "teste", 1, "Fogo", None, 1, "Kanto", "forma", sprite)
            self.assertEqual(pokemon.sprite, esperado, sprite)
            self.assertTrue(pokemon.foto_estatica.endswith(f"/gen5/{esperado}.png"))

    def test_fontes_extras(self):
        raichu = PokemonQuiz("Mega Raichu X", "raichu", 26, "Elétrico", None, 1, "Kanto", "mega", "raichu-megax")
        self.assertEqual(raichu.foto_ani, "https://play.pokemonshowdown.com/sprites/ani/raichu-megax.gif")
        self.assertEqual(raichu.foto_ani_shiny, "https://play.pokemonshowdown.com/sprites/ani-shiny/raichu-megax.gif")
        self.assertIsNone(raichu.foto_api)
        darkrai = PokemonQuiz("Mega Darkrai", "darkrai", 491, "Sombrio", None, 4, "Sinnoh", "mega", "darkrai-mega")
        self.assertTrue(darkrai.foto_api.endswith("/sprites/pokemon/10312.png"))
        self.assertTrue(darkrai.foto_api_shiny.endswith("/sprites/pokemon/shiny/10312.png"))


class TestLendarios(unittest.TestCase):
    def test_raridade_pela_pokeapi(self):
        self.assertEqual(raridade_da_especie({"is_legendary": True, "is_mythical": False}), "lendario")
        self.assertEqual(raridade_da_especie({"is_legendary": False, "is_mythical": True}), "mitico")
        self.assertIsNone(raridade_da_especie({"is_legendary": False, "is_mythical": False}))
        self.assertIsNone(raridade_da_especie({}))
        with self.assertRaises(ValueError):
            PokemonQuiz("Mew", "mew", 151, "Psíquico", None, 1, "Kanto", "especie", "mew", raridade="raro")

    def test_especie_e_formas_herdam_a_raridade(self):
        quiz = gerar_falso()
        raridades = {p.nome: p.raridade for p in quiz.pokemons}
        self.assertEqual(raridades["Urshifu"], "lendario")
        self.assertEqual(raridades["Urshifu (Rapid Strike)"], "lendario")
        self.assertIsNone(raridades["Charizard"])
        self.assertIsNone(raridades["Mega Charizard X"])

    def test_modo_lendarios(self):
        quadros = gerar_falso().montar_desafio("lendarios")
        # Só o Urshifu, com as formas alternando; Gigantamax fica de fora, como em "Todos"
        self.assertEqual([(q.secao, nomes(q)) for q in quadros],
                         [(SECAO_LENDARIOS, ["Urshifu", "Urshifu (Rapid Strike)"])])

    def test_modo_lendarios_com_regionais_ultra_beasts_e_paradoxos(self):
        quiz = Quiz()
        for dados in [("Articuno", "articuno", 144, "Gelo", "Voador", 1, "Kanto", "especie", "articuno",
                       None, None, None, "lendario"),
                      ("Articuno-Galar", "articuno", 144, "Psíquico", "Voador", 8, "Galar", "regional",
                       "articuno-galar", None, None, None, "lendario"),
                      ("Mew", "mew", 151, "Psíquico", None, 1, "Kanto", "especie", "mew",
                       None, None, None, "mitico"),
                      ("Pidgey", "pidgey", 16, "Normal", "Voador", 1, "Kanto", "especie", "pidgey"),
                      ("Nihilego", "nihilego", 793, "Pedra", "Veneno", 7, "Alola", "especie", "nihilego"),
                      ("Great Tusk", "greattusk", 984, "Terrestre", "Lutador", 9, "Paldea", "especie",
                       "greattusk"),
                      ("Iron Crown", "ironcrown", 1023, "Aço", "Psíquico", 9, "Paldea", "especie",
                       "ironcrown")]:
            quiz.adicionar_pokemon(PokemonQuiz(*dados))
        quadros = quiz.montar_desafio("lendarios")
        # Tudo num card só, na ordem da Pokédex; Articuno-Galar alterna no quadro do Articuno
        self.assertEqual({q.secao for q in quadros}, {SECAO_LENDARIOS})
        self.assertEqual([nomes(q) for q in quadros],
                         [["Articuno", "Articuno-Galar"], ["Mew"], ["Nihilego"], ["Great Tusk"], ["Iron Crown"]])

    def test_sem_lendarios(self):
        quiz = Quiz()
        quiz.adicionar_pokemon(PokemonQuiz("Pidgey", "pidgey", 16, "Normal", "Voador", 1, "Kanto",
                                           "especie", "pidgey"))
        with self.assertRaises(ValueError):
            quiz.montar_desafio("lendarios")


class TestDesafios(unittest.TestCase):
    def setUp(self):
        self.quiz = gerar_falso()

    def test_completo_coloca_cada_forma_regional_na_sua_regiao(self):
        quadros = self.quiz.montar_desafio("todos")
        self.assertEqual(len(quadros), len(ESPECIES) + 10)
        meowth = self.quiz.verificar_resposta("meowth", quadros)
        self.assertEqual([(q.secao, nomes(q)) for q in meowth],
                         [("Kanto", ["Meowth"]), ("Alola", ["Meowth-Alola"]), ("Galar", ["Meowth-Galar"])])
        self.assertEqual(secoes(quadros), ["Kanto", "Unova", "Alola", "Galar", "Hisui", "Paldea"])
        # Outras formas alternam no quadro da espécie
        pikachu = self.quiz.verificar_resposta("pikachu", quadros)[0]
        self.assertEqual(nomes(pikachu), ["Pikachu", "Pikachu (Original Cap)", "Pikachu (Alola Cap)",
                                          "Pikachu (Rock Star)"])
        # Na região: primeiro as espécies nativas, depois as formas regionais
        galar = [nomes(q)[0] for q in quadros if q.secao == "Galar"]
        self.assertEqual(galar, ["Urshifu", "Meowth-Galar", "Mr. Mime-Galar",
                                 "Darmanitan-Galar", "Darmanitan-Galar Zen"])

    def test_geracao_mostra_so_a_regiao_e_alterna_as_formas(self):
        quadros = self.quiz.montar_desafio("geracao", "1")
        self.assertEqual(len(quadros), 8)
        self.assertEqual(secoes(quadros), ["Kanto"])
        meowth = self.quiz.verificar_resposta("Meowth", quadros)
        self.assertEqual(len(meowth), 1)
        self.assertEqual(nomes(meowth[0]), ["Meowth", "Meowth-Alola", "Meowth-Galar"])
        tauros = self.quiz.verificar_resposta("tauros", quadros)[0]
        self.assertEqual(len(tauros.formas), 4)
        self.assertEqual(secoes(self.quiz.montar_desafio("geracao", 8)), ["Galar", "Hisui"])

    def test_tipo_em_todas_as_geracoes(self):
        gelo = self.quiz.montar_desafio("tipo", "Gelo")
        self.assertEqual([(q.secao, nomes(q)) for q in gelo],
                         [("Alola", ["Vulpix-Alola"]), ("Galar", ["Mr. Mime-Galar"]),
                          ("Galar", ["Darmanitan-Galar"]), ("Galar", ["Darmanitan-Galar Zen"])])
        # Só as formas do tipo: o Darmanitan Zen é Psíquico, o normal não
        psiquico = self.quiz.montar_desafio("tipo", "psíquico")
        self.assertIn(["Darmanitan (Zen)"], [nomes(q) for q in psiquico])
        fogo = self.quiz.montar_desafio("tipo", "Fogo")
        self.assertEqual([nomes(q)[0] for q in fogo],
                         ["Charizard", "Vulpix", "Darmanitan", "Darmanitan-Galar Zen",
                          "Tauros-Paldea Blaze Breed", "Mega Charizard X", "Gigantamax Charizard"])
        # Megas e Gigantamax entram com os tipos delas, nos cards delas
        self.assertEqual(nomes(fogo[-2]), ["Mega Charizard X", "Mega Charizard Y"])
        self.assertEqual(secoes(fogo)[-2:], ["Megas Kalos", "Gigantamax"])
        dragao = self.quiz.montar_desafio("tipo", "Dragão")
        self.assertEqual([nomes(q) for q in dragao], [["Mega Charizard X"]])
        sombrio = [nomes(q) for q in self.quiz.montar_desafio("tipo", "Sombrio")]
        self.assertIn(["Gigantamax Urshifu Single Strike"], sombrio)
        self.assertNotIn(["Gigantamax Urshifu Rapid Strike"], sombrio)

    def test_arceus_e_silvally_em_todos_os_tipos(self):
        quiz = Quiz()
        for dados in [("Pikachu", "pikachu", 25, "Elétrico", None, 1, "Kanto"),
                      ("Arceus", "arceus", 493, "Normal", None, 4, "Sinnoh"),
                      ("Silvally", "silvally", 773, "Normal", None, 7, "Alola")]:
            quiz.adicionar_pokemon(PokemonQuiz(*dados, "especie", dados[1]))
        for tipo in ("Fogo", "Dragão", "fada"):
            self.assertEqual([nomes(q)[0] for q in quiz.montar_desafio("tipo", tipo)], ["Arceus", "Silvally"])
        self.assertEqual([nomes(q)[0] for q in quiz.montar_desafio("tipo", "Elétrico")],
                         ["Pikachu", "Arceus", "Silvally"])
        self.assertTrue(quiz.pokemons[1].todos_os_tipos)
        self.assertFalse(quiz.pokemons[0].pode_ter_tipo("Fogo"))

    def test_especiais(self):
        self.assertEqual(len(self.quiz.montar_desafio("regional")), 10)
        # Mega Charizard X e Y num quadro só, alternando (como as formas do Darmanitan)
        megas = self.quiz.montar_desafio("mega")
        self.assertEqual([nomes(q) for q in megas], [["Mega Charizard X", "Mega Charizard Y"]])
        # Gigantamax: os dois Urshifu também dividem o quadro
        gmax = self.quiz.montar_desafio("gmax")
        self.assertEqual(len(gmax), 4)
        self.assertIn(["Gigantamax Urshifu Single Strike", "Gigantamax Urshifu Rapid Strike"],
                      [nomes(q) for q in gmax])
        completo = self.quiz.montar_desafio("completo")
        self.assertEqual(len(completo), len(ESPECIES) + 10 + 1 + 4)
        # Megas no card do jogo de origem (aqui, X e Y), depois o Gigantamax
        self.assertEqual(secoes(completo)[-2:], ["Megas Kalos", "Gigantamax"])
        # Uma resposta revela a espécie, as formas regionais, as Megas e o Gigantamax
        self.assertEqual(len(self.quiz.verificar_resposta("Mega Charizard X", completo)), 3)

    def test_desafios_invalidos(self):
        for modo, valor in [("xyz", ""), ("tipo", ""), ("tipo", "  "), ("geracao", ""),
                            ("geracao", "abc"), ("geracao", "12")]:
            with self.assertRaises(ValueError, msg=(modo, valor)):
                self.quiz.montar_desafio(modo, valor)
        self.assertEqual(self.quiz.verificar_resposta("", self.quiz.montar_desafio("todos")), [])

    def test_csv_ida_e_volta(self):
        with TemporaryDirectory() as pasta:
            caminho = Path(pasta) / "quiz.csv"
            self.quiz.exportar_csv(caminho)
            copia = Quiz()
            copia.importar_csv(caminho)
        self.assertEqual([(str(p), p.sprite) for p in copia.pokemons],
                         [(str(p), p.sprite) for p in self.quiz.pokemons])
        self.assertFalse(copia.adicionar_pokemon(copia.pokemons[0]))
        self.assertEqual([(p.icone, p.silhueta, p.origem, p.raridade) for p in copia.pokemons],
                         [(p.icone, p.silhueta, p.origem, p.raridade) for p in self.quiz.pokemons])

    def test_csv_antigo_sem_as_colunas_novas(self):
        with TemporaryDirectory() as pasta:
            caminho = Path(pasta) / "quiz.csv"
            caminho.write_text("nome,chave,numero_pokedex,tipo1,tipo2,geracao,regiao,categoria,sprite\n"
                               "Pikachu,pikachu,25,Elétrico,,1,Kanto,especie,pikachu\n", encoding="utf-8")
            quiz = Quiz()
            quiz.importar_csv(caminho)
        self.assertEqual((quiz.pokemons[0].nome, quiz.pokemons[0].icone), ("Pikachu", None))
        self.assertIsNone(quiz.pokemons[0].raridade)
        self.assertEqual(COLUNAS_CSV[-4:], ["icone", "silhueta", "origem", "raridade"])

    def test_nomes_para_ajuda(self):
        nomes_ajuda = self.quiz.nomes_para_ajuda()
        lista = [item["nome"] for item in nomes_ajuda]
        # Espécies e formas regionais, na ordem da Pokédex; sem Megas, Gigantamax e outras formas
        self.assertIn("Meowth-Galar", lista)
        self.assertIn("Mr. Mime", lista)
        self.assertFalse(any(nome.startswith(("Mega ", "Gigantamax ")) or "(" in nome for nome in lista))
        numeros = [item["numero_pokedex"] for item in nomes_ajuda]
        self.assertEqual(numeros, sorted(numeros))
        self.assertEqual(len(lista), len(ESPECIES) + 10)

    def test_validacoes_da_classe(self):
        with self.assertRaises(ValueError):
            PokemonQuiz("Pikachu", "pikachu", 25, "Elétrico", None, 1, "Kanto", "shiny", "pikachu")
        with self.assertRaises(ValueError):
            PokemonQuiz("", "pikachu", 25, "Elétrico", None, 1, "Kanto", "especie", "pikachu")
        with self.assertRaises(TypeError):
            Quiz().adicionar_pokemon("Pikachu")


class TestRotasQuiz(unittest.TestCase):
    def setUp(self):
        self.pasta = TemporaryDirectory()
        self.caminho = Path(self.pasta.name) / "quiz_pokemons.csv"
        gerar_falso().exportar_csv(self.caminho)
        self.original = servidor.CAMINHO_QUIZ
        servidor.CAMINHO_QUIZ = self.caminho
        servidor.carregar_quiz.cache_clear()
        servidor.nomes_oficiais.cache_clear()
        self.cliente = app.test_client()

    def tearDown(self):
        servidor.CAMINHO_QUIZ = self.original
        servidor.carregar_quiz.cache_clear()
        servidor.nomes_oficiais.cache_clear()
        self.pasta.cleanup()

    def test_pagina(self):
        resposta = self.cliente.get("/quiz")
        self.assertEqual(resposta.status_code, 200)
        self.assertIn(b"quiz.js", resposta.data)
        self.assertIn("Geração 9: Paldea".encode(), resposta.data)
        self.assertIn(b"/gen5/squirtle.png", resposta.data)

    def test_desafio(self):
        dados = self.cliente.get("/api/quiz?modo=geracao&valor=1").get_json()
        self.assertEqual(dados["total"], 8)
        meowth = next(q for q in dados["quadros"] if q["chave"] == "meowth")
        self.assertEqual(meowth["secao"], "Kanto")
        self.assertEqual([f["nome"] for f in meowth["formas"]], ["Meowth", "Meowth-Alola", "Meowth-Galar"])
        self.assertIn("foto_estatica", meowth["formas"][0])
        self.assertTrue(meowth["formas"][0]["foto_shiny_estatica"].endswith(".png"))
        self.assertIn("-shiny/", meowth["formas"][0]["foto_shiny"])
        self.assertEqual(self.cliente.get("/api/quiz?modo=mega").get_json()["total"], 1)
        self.assertEqual(self.cliente.get("/api/quiz?modo=abc").status_code, 400)
        lendarios = self.cliente.get("/api/quiz?modo=lendarios").get_json()
        self.assertEqual(lendarios["total"], 1)
        self.assertEqual({f["raridade"] for f in lendarios["quadros"][0]["formas"]}, {"lendario"})
        self.assertIn("Lendários e míticos".encode(), self.cliente.get("/quiz").data)

    def test_json_grande_vai_com_gzip(self):
        normal = self.cliente.get("/api/quiz?modo=completo")
        self.assertNotIn("Content-Encoding", normal.headers)
        comprimido = self.cliente.get("/api/quiz?modo=completo", headers={"Accept-Encoding": "gzip, br"})
        self.assertEqual(comprimido.headers["Content-Encoding"], "gzip")
        self.assertIn("Accept-Encoding", comprimido.headers["Vary"])
        self.assertLess(len(comprimido.data), len(normal.data))
        self.assertEqual(json.loads(gzip.decompress(comprimido.data)), normal.get_json())
        # Resposta pequena (erro) segue sem compressão
        erro = self.cliente.get("/api/quiz?modo=abc", headers={"Accept-Encoding": "gzip"})
        self.assertNotIn("Content-Encoding", erro.headers)

    def test_desafio_traz_icone_silhueta_e_origem(self):
        dados = self.cliente.get("/api/quiz?modo=completo").get_json()
        formas = {f["nome"]: f for q in dados["quadros"] for f in q["formas"]}
        self.assertTrue(formas["Charizard"]["icone"].endswith("/sword-shield/icons/6.png"))
        self.assertTrue(formas["Charizard"]["silhueta"].endswith("/red-blue/gray/6.png"))
        self.assertEqual(formas["Mega Charizard X"]["origem"], "Kalos")
        self.assertIsNone(formas["Vulpix"]["icone"])
        # Megas: um quadro por espécie, na ordem do número nacional
        megas = [q for q in dados["quadros"] if q["secao"] == "Megas Kalos"]
        self.assertEqual(len(megas), 1)
        self.assertEqual([f["nome"] for f in megas[0]["formas"]], ["Mega Charizard X", "Mega Charizard Y"])
        # Colunas da tela: Megas de Kalos debaixo de Kalos; Lumiose e Hyperspace debaixo de Paldea
        self.assertEqual(dados["colunas"][2][1:3], ["Kalos", "Megas Kalos"])
        self.assertEqual(dados["colunas"][4][:4], ["Hisui", "Paldea", "Megas Lumiose",
                                                   "Megas Hyperspace"])
        self.assertEqual([q["numero_pokedex"] for q in megas], sorted(q["numero_pokedex"] for q in megas))

    def test_nomes(self):
        resposta = self.cliente.get("/api/nomes")
        self.assertEqual(resposta.status_code, 200)
        dados = resposta.get_json()
        self.assertIn({"nome": "Meowth-Galar", "numero_pokedex": 52, "icone": None}, dados)
        charizard = next(item for item in dados if item["nome"] == "Charizard")
        self.assertEqual(charizard["numero_pokedex"], 6)
        self.assertTrue(charizard["icone"].endswith("/icons/6.png"))
        self.assertFalse(any(item["nome"].startswith("Mega ") for item in dados))
        # Cache em memória: a segunda chamada não lê o CSV de novo
        with patch.object(Quiz, "importar_csv", side_effect=AssertionError("leu de novo")):
            self.assertEqual(self.cliente.get("/api/nomes").get_json(), dados)

    def test_nomes_sem_a_lista(self):
        servidor.CAMINHO_QUIZ = Path(self.pasta.name) / "nao_existe.csv"
        servidor.carregar_quiz.cache_clear()
        servidor.nomes_oficiais.cache_clear()
        self.assertEqual(self.cliente.get("/api/nomes").status_code, 503)

    def test_lista_ainda_nao_gerada(self):
        servidor.CAMINHO_QUIZ = Path(self.pasta.name) / "nao_existe.csv"
        servidor.carregar_quiz.cache_clear()
        resposta = self.cliente.get("/api/quiz")
        self.assertEqual(resposta.status_code, 503)
        self.assertIn("gerar_quiz.py", resposta.get_json()["erro"])


class TestScript(unittest.TestCase):
    def test_script_gera_o_csv(self):
        import scripts.gerar_quiz as script
        with TemporaryDirectory() as pasta, \
                patch.object(script, "RAIZ", Path(pasta)), \
                patch.object(script, "gerar_quiz", side_effect=lambda: gerar_falso()), \
                redirect_stdout(StringIO()) as saida:
            self.assertEqual(script.main(), 0)
            self.assertTrue((Path(pasta) / "quiz_pokemons.csv").is_file())
        self.assertIn("Mega Evoluções: 2", saida.getvalue())
        self.assertIn("Outras formas: 5", saida.getvalue())


class TestContarPokemons(unittest.TestCase):
    """scripts/contar_pokemons.py: total de números nacionais distintos."""

    def catalogo_com_meowth(self):
        from catalogo import Catalogo
        from jogo import Jogo
        catalogo = Catalogo()
        for nome, numero, geracao, regiao in [("Meowth", 52, 1, "Kanto"), ("Meowth-Alola", 52, 7, "Alola"),
                                              ("Meowth-Galar", 52, 8, "Galar"), ("Pikachu", 25, 1, "Kanto")]:
            catalogo.pokemons.append(Jogo(nome, "Normal", None, geracao, "https://example.com/x.gif",
                                          numero, 1, regiao))
        return catalogo

    def test_resumo_conta_numeros_distintos(self):
        import scripts.contar_pokemons as script
        totais = script.resumo(self.catalogo_com_meowth())
        self.assertEqual(totais, {"cards": 4, "numeros_distintos": 2, "numeros_com_formas": [52]})

    def test_sem_database_url(self):
        import scripts.contar_pokemons as script
        with patch.dict("os.environ", {}, clear=True), redirect_stdout(StringIO()) as saida:
            self.assertEqual(script.main([]), 2)
        self.assertIn("DATABASE_URL", saida.getvalue())

    def test_le_o_banco(self):
        import scripts.contar_pokemons as script
        with patch.dict("os.environ", {"DATABASE_URL": "postgresql://teste"}, clear=True), \
                patch.object(script, "carregar_do_banco", return_value=self.catalogo_com_meowth()) as banco, \
                redirect_stdout(StringIO()) as saida:
            self.assertEqual(script.main([]), 0)
        banco.assert_called_once_with("postgresql://teste")
        self.assertIn("Números nacionais distintos: 2", saida.getvalue())
        self.assertIn("Cards (linhas do catálogo): 4", saida.getvalue())

    def test_csv_local(self):
        import scripts.contar_pokemons as script
        with TemporaryDirectory() as pasta:
            caminho = Path(pasta) / "catalogo.csv"
            with redirect_stdout(StringIO()):
                self.catalogo_com_meowth().exportar_csv(caminho)
            with redirect_stdout(StringIO()) as saida:
                self.assertEqual(script.main(["--csv", str(caminho)]), 0)
        self.assertIn("Números nacionais distintos: 2", saida.getvalue())


if __name__ == "__main__":
    unittest.main()
