"""Gera quiz_pokemons.csv (lista do PokéQuiz) a partir da PokéAPI.

Rode uma vez, com internet, na raiz do projeto:
    python scripts/gerar_quiz.py

São cerca de 2.500 consultas à PokéAPI (espécies, tipos e formas), então leva alguns minutos.
Rode de novo quando a PokéAPI ganhar Pokémon ou formas novas.
"""

import sys
from pathlib import Path

import requests

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from quiz import CATEGORIAS, gerar_quiz  # noqa: E402


def main():
    destino = RAIZ / "quiz_pokemons.csv"
    try:
        quiz = gerar_quiz()
    except (requests.RequestException, KeyError) as erro:
        print(f"Não foi possível consultar a PokéAPI: {erro}")
        return 1

    quiz.exportar_csv(destino)
    print(f"{len(quiz.pokemons)} Pokémon salvos em {destino.name}:")
    for categoria, rotulo in CATEGORIAS.items():
        print(f"  {rotulo}: {len(quiz.filtrar_por_categoria(categoria))}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
