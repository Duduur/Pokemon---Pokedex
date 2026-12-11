"""PokéQuiz: geração da lista, desafios, respostas e rotas, com a PokéAPI simulada (sem internet)."""

import importlib
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from app import app
from quiz import PokemonQuiz, Quiz, chave_resposta, gerar_quiz


servidor = importlib.import_module("app")


def variedade(nome, padrao=False):
    return {"is_default": padrao, "pokemon": {"name": nome}}


def especie(nome, numero, geracao, formas, oficial=None, pokedexes=("national",), padrao=None):
    variedades = [variedade(padrao or nome, True)] + [variedade(forma) for forma in formas]
    return {"id": numero, "name": nome, "varieties": variedades,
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
                       pokedexes=("national", "isle-of-armor"), padrao="urshifu-single-strike"),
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


def pokeapi_falsa(recurso, nome):
    if recurso == "pokemon-species":
        return ESPECIES[nome]
    if recurso == "pokemon":
        return {"name": nome, "types": [{"slot": slot, "type": {"name": tipo}}
                                        for slot, tipo in enumerate(TIPOS[nome], start=1)]}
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
        fogo = [nomes(q)[0] for q in self.quiz.montar_desafio("tipo", "Fogo")]
        self.assertEqual(fogo, ["Charizard", "Vulpix", "Darmanitan", "Darmanitan-Galar Zen",
                                "Tauros-Paldea Blaze Breed"])

    def test_especiais(self):
        self.assertEqual(len(self.quiz.montar_desafio("regional")), 10)
        self.assertEqual(len(self.quiz.montar_desafio("mega")), 2)
        self.assertEqual(len(self.quiz.montar_desafio("gmax")), 5)
        completo = self.quiz.montar_desafio("completo")
        self.assertEqual(len(completo), len(ESPECIES) + 10 + 2 + 5)
        self.assertEqual(secoes(completo)[-2:], ["Mega Evoluções", "Gigantamax"])
        # Uma resposta revela a espécie, as formas regionais, as Megas e o Gigantamax
        self.assertEqual(len(self.quiz.verificar_resposta("Mega Charizard X", completo)), 4)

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
        self.cliente = app.test_client()

    def tearDown(self):
        servidor.CAMINHO_QUIZ = self.original
        servidor.carregar_quiz.cache_clear()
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
        self.assertEqual(self.cliente.get("/api/quiz?modo=mega").get_json()["total"], 2)
        self.assertEqual(self.cliente.get("/api/quiz?modo=abc").status_code, 400)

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


if __name__ == "__main__":
    unittest.main()
