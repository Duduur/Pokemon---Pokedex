"""Validação na PokéAPI, cache e paginação, com a PokéAPI simulada (sem internet)."""

import csv
import importlib
import shutil
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import requests

from app import app
from armazenamento import ArmazenamentoCSV, desserializar, serializar
from catalogo import Catalogo
from jogo import (buscar_dados_oficiais, consultar_existencia, normalizar_nome,
                  sugerir_pokemon, validar_pokemon_api)


RAIZ = Path(__file__).resolve().parents[1]
CSV_ORIGINAL = RAIZ / "catalogo_pokemons.csv"
servidor = importlib.import_module("app")


def variedade(nome, padrao=False):
    return {"is_default": padrao, "pokemon": {"name": nome}}


def especie(nome, numero, geracao, variedades, oficial=None, cadeia=None, pokedexes=("national",)):
    return {"id": numero, "name": nome, "varieties": variedades,
            "generation": {"name": "generation-" + geracao},
            "names": [{"language": {"name": "ja"}, "name": "?"},
                      {"language": {"name": "en"}, "name": oficial or nome.title()}],
            "pokedex_numbers": [{"pokedex": {"name": dex}} for dex in pokedexes],
            "evolution_chain": {"url": f"https://pokeapi.co/api/v2/evolution-chain/{cadeia}/"} if cadeia else None,
            "flavor_text_entries": [{"language": {"name": "en"}, "flavor_text": f"About {nome}."}]}


ESPECIES = {
    "eevee": especie("eevee", 133, "i", [variedade("eevee", True)], cadeia=67),
    "raichu": especie("raichu", 26, "i", [variedade("raichu", True), variedade("raichu-alola"),
                                          variedade("raichu-mega-x"), variedade("raichu-mega-y")], cadeia=10),
    # pikachu-alola-cap é o boné, não uma forma regional: "Pikachu-Alola" continua inválido
    "pikachu": especie("pikachu", 25, "i", [variedade("pikachu", True), variedade("pikachu-alola-cap"),
                                            variedade("pikachu-gmax")], cadeia=10),
    "darmanitan": especie("darmanitan", 555, "v", [variedade("darmanitan-standard", True),
                                                   variedade("darmanitan-zen"),
                                                   variedade("darmanitan-galar-standard"),
                                                   variedade("darmanitan-galar-zen")], cadeia=279),
    "great-tusk": especie("great-tusk", 984, "ix", [variedade("great-tusk", True)], oficial="Great Tusk"),
    "wyrdeer": especie("wyrdeer", 899, "viii", [variedade("wyrdeer", True)], cadeia=104,
                       pokedexes=("national", "hisui")),
    "mr-mime": especie("mr-mime", 122, "i", [variedade("mr-mime", True), variedade("mr-mime-galar")],
                       oficial="Mr. Mime", cadeia=59),
}

TIPOS = {"eevee": ["normal"], "raichu": ["electric"], "raichu-alola": ["electric", "psychic"],
         "pikachu": ["electric"], "darmanitan-standard": ["fire"],
         "darmanitan-galar-standard": ["ice"], "great-tusk": ["ground", "fighting"],
         "wyrdeer": ["normal", "psychic"], "mr-mime": ["psychic", "fairy"],
         "mr-mime-galar": ["ice", "psychic"]}


def etapa(nome, numero, *evolucoes):
    return {"species": {"name": nome, "url": f"https://pokeapi.co/api/v2/pokemon-species/{numero}/"},
            "evolution_details": [], "evolves_to": list(evolucoes)}


CADEIAS = {"10": etapa("pichu", 172, etapa("pikachu", 25, etapa("raichu", 26))),
           "67": etapa("eevee", 133), "279": etapa("darumaka", 554, etapa("darmanitan", 555)),
           "104": etapa("stantler", 234, etapa("wyrdeer", 899)),
           "59": etapa("mime-jr", 439, etapa("mr-mime", 122, etapa("mr-rime", 866)))}


def resposta_http(status):
    resposta = requests.Response()
    resposta.status_code = status
    return resposta


def pokeapi_falsa(recurso, nome):
    if recurso == "pokemon-species" and nome in ESPECIES:
        return ESPECIES[nome]
    if recurso == "pokemon":
        for dados in ESPECIES.values():
            if any(v["pokemon"]["name"] == nome for v in dados["varieties"]):
                # Slots fora de ordem de propósito: o tipo 1 é o de slot 1
                tipos = [{"slot": slot, "type": {"name": tipo}}
                         for slot, tipo in enumerate(TIPOS.get(nome, ["normal"]), 1)]
                return {"name": nome, "types": tipos[::-1]}
    if recurso == "evolution-chain" and nome in CADEIAS:
        return {"chain": CADEIAS[nome]}
    raise requests.HTTPError(response=resposta_http(404))


NOMES = [("Bulbasaur", 1), ("Charmander", 4), ("Charmeleon", 5), ("Charizard", 6),
         ("Pikachu", 25), ("Raichu", 26), ("Raichu-Alola", 26), ("Nidoran-F", 29),
         ("Meowth", 52), ("Meowth-Galar", 52), ("Pichu", 172), ("Meganium", 154), ("Eevee", 133)]
LISTA_NOMES = tuple((nome, numero, "".join(c for c in normalizar_nome(nome) if c.isalnum()))
                    for nome, numero in NOMES)


class BaseTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(redirect_stdout(StringIO()))
        for cache in (consultar_existencia, buscar_dados_oficiais):
            cache.cache_clear()
            self.addCleanup(cache.cache_clear)
        self.api = self.enterContext(patch("jogo.consultar_api", side_effect=pokeapi_falsa))
        # Tradução simulada: sem internet, e conta quantas vezes a descrição é traduzida
        self.tradutor = self.enterContext(patch("jogo.GoogleTranslator"))
        self.tradutor.return_value.translate.side_effect = lambda texto: "PT: " + texto
        self.lista = self.enterContext(patch("jogo.listar_nomes_api", return_value=LISTA_NOMES))


class ValidacaoPokeAPITests(BaseTests):
    def test_pokemon_e_formas_regionais_validos(self):
        self.assertEqual(validar_pokemon_api("Eevee", 133), (133, "eevee"))
        self.assertEqual(validar_pokemon_api("Alola Raichu", 26), (26, "raichu-alola"))
        self.assertEqual(validar_pokemon_api("Raichu-Alola", 26), (26, "raichu-alola"))
        self.assertEqual(validar_pokemon_api("Great-Tusk", 984), (984, "great-tusk"))
        self.assertEqual(validar_pokemon_api("Darmanitan-Galar", 555), (555, "darmanitan-galar-standard"))
        self.assertEqual(validar_pokemon_api("Darmanitan", 555), (555, "darmanitan-standard"))

    def test_pokemon_ou_forma_inexistente(self):
        for nome in ["Pokemonzinho", "Pikachu-Alola", "Eevee-Galar", "???"]:
            with self.subTest(nome=nome), self.assertRaises(ValueError):
                validar_pokemon_api(nome, 25)

    def test_numero_diferente_do_nacional(self):
        with self.assertRaisesRegex(ValueError, "133"):
            validar_pokemon_api("Eevee", 1)

    def test_falha_de_conexao_nao_e_confundida_com_inexistente(self):
        self.api.side_effect = requests.ConnectionError("sem internet")
        with self.assertRaises(requests.ConnectionError):
            validar_pokemon_api("Eevee", 133)
        # Erro do servidor da PokéAPI (500) também não significa "não existe"
        self.api.side_effect = requests.HTTPError(response=resposta_http(500))
        with self.assertRaises(requests.HTTPError):
            validar_pokemon_api("Eevee", 133)
        # A falha não fica no cache: com a API de volta, a validação funciona
        self.api.side_effect = pokeapi_falsa
        self.assertEqual(validar_pokemon_api("Eevee", 133)[0], 133)

    def test_cache_evita_consultas_repetidas(self):
        validar_pokemon_api("Eevee", 133)
        chamadas = self.api.call_count
        validar_pokemon_api("eevee", 133)
        validar_pokemon_api(" EEVEE ", 133)
        with self.assertRaises(ValueError):
            validar_pokemon_api("Pokemonzinho")
        chamadas_inexistente = self.api.call_count
        with self.assertRaises(ValueError):
            validar_pokemon_api("Pokemonzinho")
        self.assertEqual(self.api.call_count, chamadas_inexistente)
        self.assertEqual(chamadas_inexistente - chamadas, 1)


class MegaGigantamaxShinyTests(BaseTests):
    def test_formas_temporarias_e_shiny_nao_sao_registros(self):
        for nome in ["Mega Charizard X", "Charizard-Mega-Y", "Gigantamax Pikachu", "Pikachu-Gmax",
                     "Shiny Pikachu", "Pikachu-Shiny"]:
            with self.subTest(nome=nome), self.assertRaisesRegex(ValueError, "não são registros"):
                validar_pokemon_api(nome)
        self.api.assert_not_called()


class SugestoesTests(BaseTests):
    def nomes(self, termo):
        return [s["nome"] for s in sugerir_pokemon(termo)]

    def test_a_partir_de_dois_caracteres_e_no_maximo_seis(self):
        self.assertEqual(sugerir_pokemon("c"), [])
        self.assertEqual(sugerir_pokemon(" "), [])
        self.assertEqual(self.nomes("ch"), ["Charmander", "Charmeleon", "Charizard", "Pikachu", "Raichu", "Raichu-Alola"])
        self.assertLessEqual(len(sugerir_pokemon("a")), 6)
        self.assertLessEqual(len(sugerir_pokemon("me")), 6)

    def test_nome_parcial_numero_e_formas_regionais(self):
        self.assertEqual(self.nomes("rai"), ["Raichu", "Raichu-Alola"])
        self.assertEqual(self.nomes("alola rai"), ["Raichu-Alola"])
        self.assertEqual(self.nomes("Raichu Alola"), ["Raichu-Alola"])
        self.assertEqual(self.nomes("galar"), ["Meowth-Galar"])
        self.assertEqual(self.nomes("nidoran♀"), ["Nidoran-F"])
        self.assertEqual(self.nomes("#26"), ["Raichu", "Raichu-Alola"])

    def test_mega_gigantamax_e_shiny_sugerem_a_forma_base(self):
        self.assertEqual(self.nomes("Mega Charizard X"), ["Charizard"])
        self.assertEqual(self.nomes("pikachu-gmax"), ["Pikachu"])
        self.assertEqual(self.nomes("shiny eevee"), ["Eevee"])
        self.assertEqual(self.nomes("mega"), ["Meganium"])

    def test_erros_de_digitacao_usam_difflib(self):
        sugestoes = sugerir_pokemon("pikachuu")
        self.assertEqual(sugestoes[0]["nome"], "Pikachu")
        self.assertTrue(all(s["aproximado"] for s in sugestoes))
        self.assertEqual(self.nomes("charzard")[0], "Charizard")
        self.assertFalse(sugerir_pokemon("char")[0]["aproximado"])

    def test_lista_vem_do_cache_e_nao_consulta_a_api_por_letra(self):
        for termo in ["ch", "cha", "char", "chari"]:
            sugerir_pokemon(termo)
        self.assertEqual(self.lista.call_count, 4)
        self.api.assert_not_called()


class SemConsultasExternasTests(BaseTests):
    def test_importacao_csv_e_postgres_nao_consultam_a_api(self):
        with patch("jogo.requests.get", side_effect=AssertionError("consulta externa")) as get:
            catalogo = Catalogo()
            catalogo.importar_csv(CSV_ORIGINAL)
            recuperado = desserializar(serializar(catalogo))
        self.assertGreater(len(recuperado.pokemons), 0)
        get.assert_not_called()
        self.api.assert_not_called()


class EndpointsBase(BaseTests):
    def setUp(self):
        super().setUp()
        temporario = self.enterContext(TemporaryDirectory())
        self.csv = Path(temporario) / "catalogo.csv"
        shutil.copyfile(CSV_ORIGINAL, self.csv)
        anterior = app.config["ARMAZENAMENTO"]
        self.addCleanup(app.config.__setitem__, "ARMAZENAMENTO", anterior)
        app.config["ARMAZENAMENTO"] = ArmazenamentoCSV(self.csv)
        self.cliente = app.test_client()

    @staticmethod
    def dados(nome, numero, **extras):
        return {"nome": nome, "numero_pokedex": numero, "tipo1": "Normal",
                "estagio_evolucao": 1, "geracao": 1, "regiao": "Kanto", **extras}


class EndpointsTests(EndpointsBase):
    def test_cadastro_direto_no_endpoint_recusa_inexistentes(self):
        original = self.csv.read_bytes()
        for dados in [self.dados("Pokemonzinho", 1), self.dados("Pikachu-Alola", 25),
                      self.dados("Eevee", 1)]:
            with self.subTest(nome=dados["nome"], numero=dados["numero_pokedex"]):
                resposta = self.cliente.post("/api/pokemons", json=dados)
                self.assertEqual(resposta.status_code, 400)
                self.assertIn("erro", resposta.get_json())
        self.assertEqual(self.csv.read_bytes(), original)

    def test_cadastro_de_forma_regional_valida(self):
        dados = self.dados("Alola Raichu", 26, tipo1="Elétrico", tipo2="Psíquico",
                           geracao=7, regiao="Alola", estagio_evolucao=3)
        resposta = self.cliente.post("/api/pokemons", json=dados)
        self.assertEqual(resposta.status_code, 201)
        # Gravado com o nome oficial
        self.assertEqual(resposta.get_json()["nome"], "Raichu-Alola")

    def test_edicao_direta_no_endpoint_recusa_inexistentes(self):
        original = self.csv.read_bytes()
        url = "/api/pokemons/1?nome=Bulbasaur"
        resposta = self.cliente.put(url, json=self.dados("Bulbasauro", 1))
        self.assertEqual(resposta.status_code, 400)
        self.assertEqual(self.csv.read_bytes(), original)

    def test_falha_de_conexao_retorna_503_sem_gravar(self):
        original = self.csv.read_bytes()
        self.api.side_effect = requests.Timeout("tempo esgotado")
        resposta = self.cliente.post("/api/pokemons", json=self.dados("Eevee", 133))
        self.assertEqual(resposta.status_code, 503)
        self.assertIn("PokéAPI", resposta.get_json()["erro"])
        self.assertEqual(self.csv.read_bytes(), original)

    def test_endpoint_de_sugestoes_marca_ja_cadastrados(self):
        resposta = self.cliente.get("/api/sugestoes?nome=char")
        self.assertEqual(resposta.status_code, 200)
        dados = {s["nome"]: s for s in resposta.get_json()}
        self.assertTrue(dados["Charmander"]["cadastrado"])
        self.assertEqual(dados["Charmander"]["numero_pokedex"], 4)
        resposta = self.cliente.get("/api/sugestoes?nome=raichu")
        dados = {s["nome"]: s["cadastrado"] for s in resposta.get_json()}
        self.assertEqual(dados, {"Raichu": True, "Raichu-Alola": False})
        self.assertEqual(self.cliente.get("/api/sugestoes?nome=r").get_json(), [])

    def test_endpoint_de_sugestoes_sem_pokeapi(self):
        self.lista.side_effect = requests.ConnectionError("sem internet")
        resposta = self.cliente.get("/api/sugestoes?nome=char")
        self.assertEqual(resposta.status_code, 503)
        self.assertIn("erro", resposta.get_json())

    def test_cadastro_direto_recusa_mega_gigantamax_e_shiny(self):
        original = self.csv.read_bytes()
        for nome, numero in [("Mega Charizard X", 6), ("Gigantamax Pikachu", 25), ("Shiny Eevee", 133)]:
            with self.subTest(nome=nome):
                resposta = self.cliente.post("/api/pokemons", json=self.dados(nome, numero))
                self.assertEqual(resposta.status_code, 400)
                self.assertIn("não são registros", resposta.get_json()["erro"])
        resposta = self.cliente.put("/api/pokemons/6?nome=Charizard", json=self.dados("Mega Charizard Y", 6))
        self.assertEqual(resposta.status_code, 400)
        self.assertEqual(self.csv.read_bytes(), original)

    def test_informacoes_diferencia_inexistente_de_conexao(self):
        with patch.object(servidor, "buscar_dados_oficiais", return_value={"numero_pokedex": 133}):
            self.assertEqual(self.cliente.get("/api/informacoes?nome=Eevee").status_code, 200)
            self.assertEqual(self.cliente.get("/api/informacoes?nome=Pokemonzinho").status_code, 404)
            self.assertEqual(self.cliente.get("/api/informacoes?nome=Pikachu-Alola").status_code, 404)
            self.api.side_effect = requests.ConnectionError("sem internet")
            self.assertEqual(self.cliente.get("/api/informacoes?nome=Ditto").status_code, 503)


class DadosOficiaisTests(BaseTests):
    def test_preenchimento_completo_de_especie(self):
        dados = buscar_dados_oficiais("eevee")
        self.assertEqual(dados, {
            "nome": "Eevee", "numero_pokedex": 133,
            "foto": "https://play.pokemonshowdown.com/sprites/gen5ani/eevee.gif",
            "foto_estatica": "https://play.pokemonshowdown.com/sprites/gen5/eevee.png",
            "tipo1": "Normal", "tipo2": None, "geracao": 1, "regiao": "Kanto",
            "estagio_evolucao": 1, "descricao": "PT: About eevee."})

    def test_nome_oficial_tipos_e_estagio(self):
        dados = buscar_dados_oficiais(normalizar_nome("Great-Tusk"))
        self.assertEqual((dados["nome"], dados["tipo1"], dados["tipo2"]), ("Great Tusk", "Terrestre", "Lutador"))
        self.assertEqual((dados["geracao"], dados["regiao"], dados["estagio_evolucao"]), (9, "Paldea", 1))
        self.assertEqual(buscar_dados_oficiais("raichu")["estagio_evolucao"], 3)
        self.assertEqual(buscar_dados_oficiais("darmanitan")["estagio_evolucao"], 2)

    def test_formas_regionais_usam_a_geracao_da_variante(self):
        raichu = buscar_dados_oficiais("raichu")
        alola = buscar_dados_oficiais(normalizar_nome("Alola Raichu"))
        self.assertEqual((raichu["geracao"], raichu["regiao"]), (1, "Kanto"))
        self.assertEqual((alola["nome"], alola["numero_pokedex"]), ("Raichu-Alola", 26))
        self.assertEqual((alola["geracao"], alola["regiao"]), (7, "Alola"))
        self.assertEqual((alola["tipo1"], alola["tipo2"], alola["estagio_evolucao"]), ("Elétrico", "Psíquico", 3))
        self.assertEqual(alola["foto"], "https://play.pokemonshowdown.com/sprites/gen5ani/raichu-alola.gif")
        galar = buscar_dados_oficiais(normalizar_nome("Darmanitan-Galar"))
        self.assertEqual((galar["nome"], galar["geracao"], galar["regiao"], galar["tipo1"]),
                         ("Darmanitan-Galar", 8, "Galar", "Gelo"))
        mime = buscar_dados_oficiais(normalizar_nome("Mr-Mime-Galar"))
        self.assertEqual((mime["nome"], mime["geracao"], mime["estagio_evolucao"]), ("Mr. Mime-Galar", 8, 2))
        self.assertEqual(mime["foto"], "https://play.pokemonshowdown.com/sprites/gen5ani/mrmime-galar.gif")

    def test_especie_de_hisui(self):
        dados = buscar_dados_oficiais("wyrdeer")
        self.assertEqual((dados["geracao"], dados["regiao"], dados["estagio_evolucao"]), (8, "Hisui", 2))

    def test_cache_evita_consultas_e_traducoes_repetidas(self):
        buscar_dados_oficiais("raichu-alola")
        chamadas, traducoes = self.api.call_count, self.tradutor.return_value.translate.call_count
        buscar_dados_oficiais("raichu-alola")
        self.assertEqual(self.api.call_count, chamadas)
        self.assertEqual(self.tradutor.return_value.translate.call_count, traducoes)


class PreenchimentoEndpointsTests(EndpointsBase):
    def test_informacoes_devolve_todos_os_atributos(self):
        resposta = self.cliente.get("/api/informacoes?nome=Alola Raichu")
        self.assertEqual(resposta.status_code, 200)
        dados = resposta.get_json()
        self.assertEqual({chave: dados[chave] for chave in
                          ["nome", "numero_pokedex", "tipo1", "tipo2", "geracao", "regiao", "estagio_evolucao"]},
                         {"nome": "Raichu-Alola", "numero_pokedex": 26, "tipo1": "Elétrico", "tipo2": "Psíquico",
                          "geracao": 7, "regiao": "Alola", "estagio_evolucao": 3})
        self.assertTrue(dados["descricao"].startswith("PT: "))
        self.assertIsNone(self.cliente.get("/api/informacoes?nome=Eevee").get_json()["tipo2"])

    def test_salvar_apos_preencher_nao_consulta_de_novo(self):
        self.cliente.get("/api/informacoes?nome=Eevee")
        chamadas, traducoes = self.api.call_count, self.tradutor.return_value.translate.call_count
        resposta = self.cliente.post("/api/pokemons", json=self.dados("Eevee", 133))
        self.assertEqual(resposta.status_code, 201)
        self.assertEqual(self.api.call_count, chamadas)
        self.assertEqual(self.tradutor.return_value.translate.call_count, traducoes)

    def test_atributos_manipulados_sao_recusados(self):
        original = self.csv.read_bytes()
        for campo, valor in [("tipo1", "Fogo"), ("tipo2", "Voador"), ("geracao", 2),
                             ("regiao", "Johto"), ("estagio_evolucao", 2), ("geracao", "abc")]:
            with self.subTest(campo=campo, valor=valor):
                resposta = self.cliente.post("/api/pokemons", json=self.dados("Eevee", 133, **{campo: valor}))
                self.assertEqual(resposta.status_code, 400)
                self.assertIn("PokéAPI", resposta.get_json()["erro"])
        # Forma regional com os dados da espécie original (1ª geração, Kanto)
        resposta = self.cliente.post("/api/pokemons", json=self.dados(
            "Raichu-Alola", 26, tipo1="Elétrico", tipo2="Psíquico", estagio_evolucao=3))
        self.assertEqual(resposta.status_code, 400)
        self.assertIn("geração", resposta.get_json()["erro"])
        # Tipo secundário inexistente não pode ser apagado nem inventado
        resposta = self.cliente.post("/api/pokemons", json=self.dados(
            "Raichu-Alola", 26, tipo1="Elétrico", tipo2="", geracao=7, regiao="Alola", estagio_evolucao=3))
        self.assertEqual(resposta.status_code, 400)
        resposta = self.cliente.put("/api/pokemons/1?nome=Bulbasaur", json=self.dados("Eevee", 133, tipo1="Fogo"))
        self.assertEqual(resposta.status_code, 400)
        self.assertEqual(self.csv.read_bytes(), original)

    def test_campos_ausentes_e_descricao_vem_dos_dados_oficiais(self):
        resposta = self.cliente.post("/api/pokemons", json={
            "nome": "alola raichu", "numero_pokedex": 26, "descricao": "Inventada."})
        self.assertEqual(resposta.status_code, 201)
        dados = resposta.get_json()
        self.assertEqual((dados["nome"], dados["tipo1"], dados["tipo2"], dados["geracao"],
                          dados["regiao"], dados["estagio_evolucao"]),
                         ("Raichu-Alola", "Elétrico", "Psíquico", 7, "Alola", 3))
        self.assertEqual(dados["descricao"], "PT: About raichu.")
        self.assertEqual(dados["foto"], "https://play.pokemonshowdown.com/sprites/gen5ani/raichu-alola.gif")
        # A duplicidade continua sendo do Catalogo, mesmo com outra grafia
        self.assertEqual(self.cliente.post("/api/pokemons", json={
            "nome": "Raichu Alola", "numero_pokedex": 26}).status_code, 409)

    def test_edicao_atualiza_para_os_dados_oficiais(self):
        resposta = self.cliente.put("/api/pokemons/38?nome=Ninetales-Alola", json={
            "nome": "Raichu-Alola", "numero_pokedex": 26})
        self.assertEqual(resposta.status_code, 200)
        self.assertEqual(resposta.get_json()["geracao"], 7)
        self.assertEqual(self.cliente.get("/api/pokemons/26?nome=Raichu-Alola").status_code, 200)


class PaginacaoTests(EndpointsBase):
    def listar(self, parametros=""):
        resposta = self.cliente.get("/api/pokemons?" + parametros)
        self.assertEqual(resposta.status_code, 200)
        return resposta.get_json()

    def test_paginas_de_24_e_carregar_mais(self):
        catalogo = Catalogo()
        for numero in range(1, 131):
            catalogo.pokemons.append(servidor.Jogo(f"Teste{numero}", "Normal", None, 1,
                                                   "https://example.com/x.gif", numero, 1, "Kanto"))
        catalogo.exportar_csv(self.csv)

        primeira = self.listar()
        self.assertEqual(len(primeira["pokemons"]), 24)
        self.assertEqual(primeira["total"], 130)
        self.assertTrue(primeira["tem_mais"])
        segunda = self.listar("inicio=24")
        ultima = self.listar("inicio=120")
        self.assertEqual(len(ultima["pokemons"]), 10)
        self.assertFalse(ultima["tem_mais"])
        numeros = [p["numero_pokedex"] for p in primeira["pokemons"] + segunda["pokemons"]]
        self.assertEqual(numeros, list(range(1, 49)))
        self.assertEqual(len(self.listar("limite=9999")["pokemons"]), servidor.LIMITE_MAXIMO)
        self.assertEqual(len(self.listar("inicio=abc&limite=-5")["pokemons"]), 1)

    def test_filtros_e_ordem_consideram_o_catalogo_inteiro(self):
        # O esperado vem do próprio CSV, que cresce conforme novos cadastros
        linhas = list(csv.DictReader(open(self.csv, encoding="utf-8")))
        ultimo = max(linhas, key=lambda l: int(l["numero_pokedex"]))
        dados = self.listar("limite=1&busca=" + ultimo["nome"])
        self.assertIn(ultimo["nome"], [p["nome"] for p in dados["pokemons"]])
        dragoes = [l for l in linhas if "Dragão" in (l["tipo1"], l["tipo2"])]
        dados = self.listar("limite=1&tipo=Dragão")
        # O total conta números nacionais distintos; tem_mais continua contando cards
        self.assertEqual(dados["total"], len({l["numero_pokedex"] for l in dragoes}))
        self.assertEqual(dados["tem_mais"], len(dragoes) > 1)
        self.assertEqual(self.listar("limite=1&ordem=numero-desc")["pokemons"][0]["numero_pokedex"],
                         int(ultimo["numero_pokedex"]))
        self.assertEqual(self.listar("limite=1&ordem=nome-asc")["pokemons"][0]["nome"],
                         min((l["nome"] for l in linhas), key=str.casefold))
        favoritos = self.listar("favoritos=1&limite=1")
        self.assertEqual(favoritos["total"],
                         len({l["numero_pokedex"] for l in linhas if l["favorito"] == "1"}))
        self.assertEqual(self.cliente.get("/api/pokemons?geracao=abc").status_code, 400)

    def test_total_conta_numeros_distintos_e_paginacao_conta_cards(self):
        # Catálogo completo: 1025 espécies + 58 formas regionais = 1083 cards
        catalogo = Catalogo()
        for numero in range(1, 1026):
            nome = "Meowth" if numero == 52 else f"Especie{numero}"
            catalogo.pokemons.append(servidor.Jogo(nome, "Normal", None, 1,
                                                   "https://example.com/x.gif", numero, 1, "Kanto"))
        formas = [("Meowth-Alola", 52, 7, "Alola"), ("Meowth-Galar", 52, 8, "Galar")]
        formas += [(f"Especie{n}-Galar", n, 8, "Galar") for n in range(100, 156)]
        for nome, numero, geracao, regiao in formas:
            catalogo.pokemons.append(servidor.Jogo(nome, "Normal", None, geracao,
                                                   "https://example.com/x.gif", numero, 1, regiao))
        catalogo.exportar_csv(self.csv)

        tudo = self.listar("limite=120")
        self.assertEqual(tudo["total"], 1025)
        self.assertTrue(tudo["tem_mais"])
        # Carregar mais percorre os 1083 cards, sem repetir nem pular
        cards, inicio = [], 0
        while True:
            pagina = self.listar(f"limite=120&inicio={inicio}")
            cards += pagina["pokemons"]
            inicio += len(pagina["pokemons"])
            if not pagina["tem_mais"]:
                break
        self.assertEqual(len(cards), 1083)
        self.assertEqual(len({(p["numero_pokedex"], p["nome"]) for p in cards}), 1083)

        # "meowth": Kanto, Alola e Galar em 3 cards, mas 1 Pokémon encontrado
        meowth = self.listar("busca=meowth")
        self.assertEqual(sorted(p["nome"] for p in meowth["pokemons"]),
                         ["Meowth", "Meowth-Alola", "Meowth-Galar"])
        self.assertEqual(meowth["total"], 1)
        self.assertEqual(self.listar("busca=52")["total"], 1)

        # Região Galar: 57 cards (Meowth-Galar + 56 formas), 57 números distintos;
        # com o tipo e a região, o total segue contando números, não cards
        galar = self.listar("regiao=Galar&limite=120")
        self.assertEqual(len(galar["pokemons"]), 57)
        self.assertEqual(galar["total"], 57)
        self.assertEqual(self.listar("regiao=Galar&busca=meowth")["total"], 1)
        # Duas formas do mesmo número na mesma região contam uma vez
        catalogo.pokemons.append(servidor.Jogo("Especie100-Galar-Zen", "Normal", None, 8,
                                               "https://example.com/x.gif", 100, 1, "Galar"))
        catalogo.exportar_csv(self.csv)
        galar = self.listar("regiao=Galar&limite=120")
        self.assertEqual((len(galar["pokemons"]), galar["total"]), (58, 57))


if __name__ == "__main__":
    unittest.main()
