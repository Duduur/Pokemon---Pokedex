"""Testes de integração opcionais; TEST_DATABASE_URL deve apontar a um banco de testes."""

import os
import shutil
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Barrier
from uuid import uuid4

from app import app  # Carrega os módulos locais do catálogo.
from armazenamento import ArmazenamentoPostgres, serializar
from jogo import Jogo


@unittest.skipUnless(os.environ.get("TEST_DATABASE_URL"), "TEST_DATABASE_URL não configurada")
class PersistenciaPostgresTests(unittest.TestCase):
    def setUp(self):
        import psycopg
        from psycopg import sql
        from psycopg.conninfo import make_conninfo

        self.psycopg = psycopg
        self.sql = sql
        self.url_base = os.environ["TEST_DATABASE_URL"]
        self.schema = "pokedex_test_" + uuid4().hex
        with psycopg.connect(self.url_base, autocommit=True) as conexao:
            conexao.execute(sql.SQL("CREATE SCHEMA {}").format(sql.Identifier(self.schema)))
        self.addCleanup(self.limpar_schema)
        self.url = make_conninfo(self.url_base, options=f"-c search_path={self.schema}")
        temporario = self.enterContext(TemporaryDirectory())
        self.csv = Path(temporario) / "catalogo.csv"
        raiz = Path(__file__).resolve().parents[1]
        shutil.copyfile(
            raiz / "Pokedex_v2" / "Catalogo_Pokemon_2.1" / "catalogo_pokemons.csv",
            self.csv,
        )
        self.armazenamento = ArmazenamentoPostgres(self.url, self.csv)

    def limpar_schema(self):
        with self.psycopg.connect(self.url_base, autocommit=True) as conexao:
            conexao.execute(
                self.sql.SQL("DROP SCHEMA {} CASCADE").format(self.sql.Identifier(self.schema))
            )

    def novo_armazenamento(self):
        return ArmazenamentoPostgres(self.url, self.csv)

    @staticmethod
    def pokemon(nome="Eevee", numero=133):
        return Jogo(nome, "Normal", None, 1, "https://example.com/sprite.gif", numero, 1, "Kanto")

    def test_dados_e_favoritos_sobrevivem_a_outra_instancia(self):
        original = self.csv.read_bytes()
        with self.armazenamento.transacao(escrita=True) as sessao:
            pokemon = self.pokemon()
            sessao.catalogo.adicionar_pokemon(pokemon)
            sessao.catalogo.favoritar_pokemon(pokemon)
            sessao.alterado = True
            esperado = serializar(sessao.catalogo)
        with self.novo_armazenamento().transacao() as sessao:
            self.assertEqual(serializar(sessao.catalogo), esperado)
        self.assertEqual(self.csv.read_bytes(), original)

    def test_catalogo_vazio_nao_reimporta_o_csv(self):
        with self.armazenamento.transacao(escrita=True) as sessao:
            sessao.catalogo.pokemons.clear()
            sessao.catalogo.favoritos.clear()
            sessao.alterado = True
        with self.novo_armazenamento().transacao() as sessao:
            self.assertEqual(sessao.catalogo.pokemons, [])

    def test_excecao_cancela_a_alteracao(self):
        with self.armazenamento.transacao() as sessao:
            original = serializar(sessao.catalogo)
        with self.assertRaises(RuntimeError):
            with self.armazenamento.transacao(escrita=True) as sessao:
                sessao.catalogo.adicionar_pokemon(self.pokemon())
                sessao.alterado = True
                raise RuntimeError("Cancela esta transação")
        with self.novo_armazenamento().transacao() as sessao:
            self.assertEqual(serializar(sessao.catalogo), original)

    def test_duas_instancias_nao_perdem_escritas_concorrentes(self):
        with self.armazenamento.transacao() as sessao:
            quantidade_inicial = len(sessao.catalogo.pokemons)
        barreira = Barrier(2)

        def adicionar(nome, numero):
            armazenamento = self.novo_armazenamento()
            barreira.wait(timeout=10)
            with armazenamento.transacao(escrita=True) as sessao:
                self.assertTrue(sessao.catalogo.adicionar_pokemon(self.pokemon(nome, numero)))
                sessao.alterado = True

        with ThreadPoolExecutor(max_workers=2) as executor:
            futuros = [
                executor.submit(adicionar, "Eevee", 133),
                executor.submit(adicionar, "Ditto", 132),
            ]
            for futuro in futuros:
                futuro.result(timeout=30)

        with self.novo_armazenamento().transacao() as sessao:
            self.assertEqual(len(sessao.catalogo.pokemons), quantidade_inicial + 2)
            self.assertIsNotNone(sessao.catalogo.buscar_por_numero(133, "Eevee"))
            self.assertIsNotNone(sessao.catalogo.buscar_por_numero(132, "Ditto"))


if __name__ == "__main__":
    unittest.main()
