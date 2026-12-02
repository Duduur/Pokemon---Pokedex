"""Persistência do catálogo: CSV local ou PostgreSQL entre instâncias da Vercel."""

import os
from contextlib import contextmanager
from dataclasses import dataclass
from pathlib import Path
from tempfile import NamedTemporaryFile
from threading import RLock

from catalogo import Catalogo
from jogo import Jogo


class ErroArmazenamento(RuntimeError):
    pass


@dataclass
class SessaoCatalogo:
    catalogo: Catalogo
    alterado: bool = False


def carregar_csv(caminho):
    catalogo = Catalogo()
    if caminho.is_file():
        catalogo.importar_csv(caminho)
    return catalogo


def serializar(catalogo):
    return [
        {
            "nome": pokemon.nome,
            "tipo1": pokemon.tipo1,
            "tipo2": pokemon.tipo2,
            "foto": pokemon.foto,
            "numero_pokedex": pokemon.numero_pokedex,
            "estagio_evolucao": pokemon.estagio_evolucao,
            "geracao": pokemon.geracao,
            "regiao": pokemon.regiao,
            "descricao": pokemon.descricao,
            "favorito": pokemon in catalogo.favoritos,
        }
        for pokemon in catalogo.pokemons
    ]


def desserializar(dados):
    catalogo = Catalogo()
    for dados_pokemon in dados:
        campos = dict(dados_pokemon)
        favorito = campos.pop("favorito", False)
        pokemon = Jogo(**campos)
        catalogo.pokemons.append(pokemon)
        if favorito:
            catalogo.favoritos.append(pokemon)
    return catalogo


class ArmazenamentoCSV:
    def __init__(self, caminho, somente_leitura=False):
        self.caminho = Path(caminho)
        self.somente_leitura = somente_leitura
        self._lock = RLock()

    @contextmanager
    def transacao(self, escrita=False):
        if escrita and self.somente_leitura:
            raise ErroArmazenamento(
                "Este catálogo está disponível somente para consulta."
            )

        with self._lock:
            try:
                sessao = SessaoCatalogo(carregar_csv(self.caminho))
            except OSError as erro:
                raise ErroArmazenamento("Não foi possível ler o catálogo.") from erro

            yield sessao

            if escrita and sessao.alterado:
                # A troca atômica mantém o CSV anterior se a gravação falhar.
                temporario = None
                try:
                    with NamedTemporaryFile(
                        dir=self.caminho.parent, suffix=".csv", delete=False
                    ) as arquivo:
                        temporario = Path(arquivo.name)
                    sessao.catalogo.exportar_csv(temporario)
                    temporario.replace(self.caminho)
                except OSError as erro:
                    raise ErroArmazenamento(
                        "Não foi possível salvar as alterações."
                    ) from erro
                finally:
                    if temporario is not None:
                        temporario.unlink(missing_ok=True)


class ArmazenamentoPostgres:
    somente_leitura = False

    def __init__(self, url, caminho_inicial):
        self.url = url
        self.caminho_inicial = Path(caminho_inicial)
        self._inicializado = False
        self._lock = RLock()

    def _conectar(self, psycopg):
        # Uma conexão por transação; use a URL com pool do provedor em produção.
        return psycopg.connect(self.url, connect_timeout=5, prepare_threshold=None)

    def _inicializar(self, psycopg, Jsonb):
        with self._lock:
            if self._inicializado:
                return

            with self._conectar(psycopg) as conexao:
                conexao.execute("SET LOCAL statement_timeout = '15s'")
                # Serializa a primeira inicialização entre diferentes instâncias.
                conexao.execute("SELECT pg_advisory_xact_lock(742186501)")
                conexao.execute("""
                    CREATE TABLE IF NOT EXISTS pokedex_catalogo (
                        id SMALLINT PRIMARY KEY CHECK (id = 1),
                        dados JSONB NOT NULL
                    )
                """)
                existente = conexao.execute(
                    "SELECT 1 FROM pokedex_catalogo WHERE id = 1"
                ).fetchone()
                if existente is None:
                    try:
                        inicial = serializar(carregar_csv(self.caminho_inicial))
                    except OSError as erro:
                        raise ErroArmazenamento(
                            "Não foi possível ler o catálogo inicial."
                        ) from erro
                    conexao.execute(
                        "INSERT INTO pokedex_catalogo (id, dados) VALUES (1, %s)",
                        (Jsonb(inicial),),
                    )

            self._inicializado = True

    @contextmanager
    def transacao(self, escrita=False):
        import psycopg
        from psycopg.types.json import Jsonb

        try:
            self._inicializar(psycopg, Jsonb)
            with self._conectar(psycopg) as conexao:
                conexao.execute("SET LOCAL statement_timeout = '15s'")
                consulta = "SELECT dados FROM pokedex_catalogo WHERE id = 1"
                if escrita:
                    # Mantém leitura + alteração na mesma transação, sem perder
                    # atualizações quando duas instâncias recebem escritas juntas.
                    consulta += " FOR UPDATE"
                linha = conexao.execute(consulta).fetchone()
                if linha is None:
                    raise ErroArmazenamento("Não foi possível carregar o catálogo.")

                sessao = SessaoCatalogo(desserializar(linha[0]))
                yield sessao

                if escrita and sessao.alterado:
                    conexao.execute(
                        "UPDATE pokedex_catalogo SET dados = %s WHERE id = 1",
                        (Jsonb(serializar(sessao.catalogo)),),
                    )
        except psycopg.Error as erro:
            raise ErroArmazenamento(
                "O catálogo está temporariamente indisponível. Tente novamente."
            ) from erro


def criar_armazenamento(caminho):
    url = os.environ.get("DATABASE_URL") or os.environ.get("POSTGRES_URL")
    if url:
        return ArmazenamentoPostgres(url, caminho)
    return ArmazenamentoCSV(caminho, somente_leitura=os.environ.get("VERCEL") == "1")
