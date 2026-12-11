import importlib
import os
import shutil
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import requests

from app import app
from jogo import buscar_dados_oficiais, consultar_existencia
from armazenamento import (
    ArmazenamentoCSV,
    ArmazenamentoPostgres,
    criar_armazenamento,
    desserializar,
    serializar,
)


RAIZ = Path(__file__).resolve().parents[1]
CSV_ORIGINAL = RAIZ / "catalogo_pokemons.csv"
servidor = importlib.import_module("app")


def pokeapi_falsa(recurso, nome):
    """PokéAPI simulada: os testes não dependem da internet."""
    especies = {"eevee": (133, ["normal"]), "bulbasaur": (1, ["grass", "poison"])}
    if recurso == "pokemon-species" and nome in especies:
        return {"id": especies[nome][0], "name": nome,
                "varieties": [{"is_default": True, "pokemon": {"name": nome}}],
                "generation": {"name": "generation-i"},
                "names": [{"language": {"name": "en"}, "name": nome.title()}],
                "pokedex_numbers": [], "evolution_chain": None,
                "flavor_text_entries": [{"language": {"name": "en"}, "flavor_text": "Official."}]}
    if recurso == "pokemon" and nome in especies:
        return {"name": nome, "types": [{"slot": slot, "type": {"name": tipo}}
                                        for slot, tipo in enumerate(especies[nome][1], 1)]}
    resposta = requests.Response()
    resposta.status_code = 404
    raise requests.HTTPError(response=resposta)


class AplicacaoVercelTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(redirect_stdout(StringIO()))
        self.temporario = self.enterContext(TemporaryDirectory())
        self.csv = Path(self.temporario) / "catalogo.csv"
        shutil.copyfile(CSV_ORIGINAL, self.csv)
        self.armazenamento_anterior = app.config["ARMAZENAMENTO"]
        self.addCleanup(
            app.config.__setitem__, "ARMAZENAMENTO", self.armazenamento_anterior
        )
        app.config["ARMAZENAMENTO"] = ArmazenamentoCSV(self.csv)
        self.cliente = app.test_client()
        for cache in (consultar_existencia, buscar_dados_oficiais):
            cache.cache_clear()
            self.addCleanup(cache.cache_clear)
        self.enterContext(patch("jogo.consultar_api", side_effect=pokeapi_falsa))
        tradutor = self.enterContext(patch("jogo.GoogleTranslator"))
        tradutor.return_value.translate.return_value = "Descrição oficial em português."

    def listar(self):
        # Todas as páginas da listagem paginada
        pokemons = []
        while True:
            resposta = self.cliente.get(f"/api/pokemons?inicio={len(pokemons)}")
            self.assertEqual(resposta.status_code, 200)
            self.assertEqual(resposta.headers["Cache-Control"], "no-store")
            dados = resposta.get_json()
            pokemons += dados["pokemons"]
            if not dados["tem_mais"]:
                # "total" conta números nacionais distintos; as páginas trazem todos os cards
                numeros = {p["numero_pokedex"] for p in pokemons}
                self.assertEqual(len(numeros), dados["total"])
                return pokemons

    def test_pagina_e_assets_pelo_entrypoint_da_raiz(self):
        resposta = self.cliente.get("/")
        self.assertEqual(resposta.status_code, 200)
        self.assertIn(b'data-somente-leitura="false"', resposta.data)
        for arquivo, tipo in [("style.css", "text/css"), ("script.js", "javascript")]:
            resposta = self.cliente.get(f"/static/{arquivo}")
            self.assertEqual(resposta.status_code, 200)
            self.assertIn(tipo, resposta.content_type)
            self.assertGreater(len(resposta.data), 100)
            resposta.close()

    def test_busca_e_detalhes_preservam_o_catalogo(self):
        original = self.csv.read_bytes()
        resposta = self.cliente.get("/api/pokemons?busca=Bulbasaur")
        self.assertEqual(resposta.status_code, 200)
        self.assertEqual([p["nome"] for p in resposta.get_json()["pokemons"]], ["Bulbasaur"])
        with patch.object(servidor, "informacoes_das_formas", return_value=None):
            resposta = self.cliente.get("/api/pokemons/1/detalhes?nome=Bulbasaur")
        self.assertEqual(resposta.status_code, 200)
        self.assertEqual(resposta.get_json()["nome"], "Bulbasaur")
        self.assertFalse(resposta.get_json()["formas_disponiveis"])
        self.assertEqual(self.csv.read_bytes(), original)

    def test_cadastro_edicao_favorito_e_remocao_sobrevivem_a_novas_instancias(self):
        quantidade_inicial = len(self.listar())
        dados = {
            "nome": "Eevee", "numero_pokedex": 133, "tipo1": "Normal",
            "estagio_evolucao": 1, "geracao": 1, "regiao": "Kanto",
        }
        resposta = self.cliente.post("/api/pokemons", json=dados)
        self.assertEqual(resposta.status_code, 201)
        app.config["ARMAZENAMENTO"] = ArmazenamentoCSV(self.csv)
        self.assertEqual(len(self.listar()), quantidade_inicial + 1)

        url = "/api/pokemons/133?nome=Eevee"
        resposta = self.cliente.post("/api/pokemons/133/favorito?nome=Eevee")
        self.assertEqual(resposta.status_code, 200)
        self.assertTrue(resposta.get_json()["favorito"])

        # A descrição é a oficial (traduzida da PokéAPI), não a enviada pela requisição
        dados["descricao"] = "Descrição manipulada."
        resposta = self.cliente.put(url, json=dados)
        self.assertEqual(resposta.status_code, 200)
        app.config["ARMAZENAMENTO"] = ArmazenamentoCSV(self.csv)
        pokemon = self.cliente.get(url).get_json()
        self.assertTrue(pokemon["favorito"])
        self.assertEqual(pokemon["descricao"], "Descrição oficial em português.")

        resposta = self.cliente.delete(url)
        self.assertEqual(resposta.status_code, 200)
        app.config["ARMAZENAMENTO"] = ArmazenamentoCSV(self.csv)
        self.assertEqual(self.cliente.get(url).status_code, 404)
        self.assertEqual(len(self.listar()), quantidade_inicial)

    def test_validacao_e_duplicidade_nao_gravam_alteracoes(self):
        original = self.csv.read_bytes()
        resposta = self.cliente.post("/api/pokemons", json={})
        self.assertEqual(resposta.status_code, 400)
        dados = {
            "nome": "Bulbasaur", "numero_pokedex": 1, "tipo1": "Planta",
            "estagio_evolucao": 1, "geracao": 1, "regiao": "Kanto",
        }
        self.assertEqual(self.cliente.post("/api/pokemons", json=dados).status_code, 409)
        self.assertEqual(self.csv.read_bytes(), original)

    def test_vercel_sem_banco_permite_consulta_e_bloqueia_todas_as_escritas(self):
        original = self.csv.read_bytes()
        with patch.dict(os.environ, {"VERCEL": "1"}, clear=True):
            app.config["ARMAZENAMENTO"] = criar_armazenamento(self.csv)
        self.assertGreater(len(self.listar()), 0)
        resposta = self.cliente.get("/")
        self.assertIn(b'data-somente-leitura="true"', resposta.data)
        self.assertIn(b'role="status"', resposta.data)
        for metodo, url in [
            ("POST", "/api/pokemons"),
            ("PUT", "/api/pokemons/1?nome=Bulbasaur"),
            ("DELETE", "/api/pokemons/1?nome=Bulbasaur"),
            ("POST", "/api/pokemons/1/favorito?nome=Bulbasaur"),
        ]:
            with self.subTest(metodo=metodo, url=url):
                resposta = self.cliente.open(url, method=metodo, json={})
                self.assertEqual(resposta.status_code, 503)
                self.assertIn("somente para consulta", resposta.get_json()["erro"])
        self.assertEqual(self.csv.read_bytes(), original)

    def test_falha_na_gravacao_nao_altera_o_csv_nem_o_proximo_request(self):
        original = self.csv.read_bytes()
        antes = self.cliente.get("/api/pokemons/1?nome=Bulbasaur").get_json()
        with patch("armazenamento.os.replace", side_effect=OSError("Sem permissão")):
            # Path.replace usa os.replace internamente.
            resposta = self.cliente.post("/api/pokemons/1/favorito?nome=Bulbasaur")
        self.assertEqual(resposta.status_code, 503)
        self.assertEqual(self.csv.read_bytes(), original)
        depois = self.cliente.get("/api/pokemons/1?nome=Bulbasaur").get_json()
        self.assertEqual(depois["favorito"], antes["favorito"])

    def test_configuracao_postgres_e_erro_de_conexao_controlado(self):
        with patch.dict(os.environ, {"DATABASE_URL": "postgresql://banco"}, clear=True):
            armazenamento = criar_armazenamento(self.csv)
        self.assertIsInstance(armazenamento, ArmazenamentoPostgres)
        app.config["ARMAZENAMENTO"] = armazenamento
        import psycopg
        with patch("psycopg.connect", side_effect=psycopg.OperationalError("offline")):
            resposta = self.cliente.get("/api/pokemons")
        self.assertEqual(resposta.status_code, 503)
        self.assertIn("temporariamente indisponível", resposta.get_json()["erro"])
        self.assertNotIn("postgresql://", resposta.get_data(as_text=True))

    def test_snapshot_preserva_dados_formas_regionais_e_favoritos(self):
        with ArmazenamentoCSV(self.csv).transacao() as sessao:
            dados = serializar(sessao.catalogo)
        recuperado = desserializar(dados)
        self.assertEqual(serializar(recuperado), dados)
        self.assertTrue(any("Alola" in p.nome for p in recuperado.pokemons))


if __name__ == "__main__":
    unittest.main()
