"""Conta os Pokémon do catálogo no banco real: números nacionais distintos (numero_pokedex).

Rode na raiz do projeto, com a mesma DATABASE_URL do app:
    python scripts/contar_pokemons.py

Só lê: abre uma transação somente leitura e não cria nem altera tabelas.
É o mesmo cálculo do contador da Pokédex (campo "total" de /api/pokemons sem filtros):
as formas regionais (Meowth, Meowth-Alola, Meowth-Galar) são cards separados, mas contam 1.

Para conferir um CSV local em vez do banco:
    python scripts/contar_pokemons.py --csv catalogo_pokemons.csv
"""

import os
import sys
from collections import Counter
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from armazenamento import carregar_csv, desserializar  # noqa: E402


def resumo(catalogo):
    """Totais do catálogo: cards, números distintos e números com mais de um card."""
    por_numero = Counter(pokemon.numero_pokedex for pokemon in catalogo.pokemons)
    return {
        "cards": len(catalogo.pokemons),
        "numeros_distintos": len(por_numero),
        "numeros_com_formas": sorted(numero for numero, cards in por_numero.items() if cards > 1),
    }


def carregar_do_banco(url):
    import psycopg

    with psycopg.connect(url, connect_timeout=10, prepare_threshold=None) as conexao:
        conexao.execute("SET TRANSACTION READ ONLY")
        linha = conexao.execute("SELECT dados FROM pokedex_catalogo WHERE id = 1").fetchone()
    if linha is None:
        raise LookupError("A tabela pokedex_catalogo não tem o catálogo (id = 1).")
    return desserializar(linha[0])


def main(argumentos=None):
    argumentos = sys.argv[1:] if argumentos is None else argumentos

    if argumentos[:1] == ["--csv"] and len(argumentos) == 2:
        origem = argumentos[1]
        # O Catalogo imprime uma linha por Pokémon adicionado; aqui só interessa o total
        with redirect_stdout(StringIO()):
            catalogo = carregar_csv(Path(origem))
    elif argumentos:
        print("Uso: python scripts/contar_pokemons.py [--csv CAMINHO]")
        return 2
    else:
        url = os.environ.get("DATABASE_URL") or os.environ.get("POSTGRES_URL")
        if not url:
            print("Defina DATABASE_URL (a mesma do app) para contar o banco real.")
            return 2
        origem = "banco (DATABASE_URL)"
        try:
            catalogo = carregar_do_banco(url)
        except Exception as erro:  # psycopg.Error, LookupError, conexão recusada...
            print(f"Não foi possível ler o banco: {erro}")
            return 1

    totais = resumo(catalogo)
    print(f"Origem: {origem}")
    print(f"Cards (linhas do catálogo): {totais['cards']}")
    print(f"Números nacionais distintos: {totais['numeros_distintos']}")
    print(f"Números com mais de um card (formas regionais): {len(totais['numeros_com_formas'])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
