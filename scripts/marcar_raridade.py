"""Preenche a coluna "raridade" do quiz_pokemons.csv (lendário ou mítico) pela PokéAPI.

Usa os campos is_legendary e is_mythical de pokemon-species/<número>, uma consulta por espécie,
sem gerar a lista toda de novo (o scripts/gerar_quiz.py já preenche a coluna sozinho).
Rode na raiz do projeto, com internet:
    python scripts/marcar_raridade.py
"""

import csv
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))

from quiz import COLUNAS_CSV, RARIDADES, raridade_da_especie  # noqa: E402

CAMINHO = RAIZ / "quiz_pokemons.csv"


def consultar_raridade(numero):
    resposta = requests.get(f"https://pokeapi.co/api/v2/pokemon-species/{numero}/", timeout=20)
    resposta.raise_for_status()
    return numero, raridade_da_especie(resposta.json())


def main():
    with open(CAMINHO, "r", encoding="utf-8", newline="") as arquivo:
        linhas = list(csv.DictReader(arquivo))

    numeros = sorted({int(linha["numero_pokedex"]) for linha in linhas})
    print(f"Consultando {len(numeros)} espécies na PokéAPI...")
    try:
        with ThreadPoolExecutor(max_workers=8) as grupo:
            raridades = dict(grupo.map(consultar_raridade, numeros))
    except requests.RequestException as erro:
        print(f"Não foi possível consultar a PokéAPI: {erro}")
        return 1

    for linha in linhas:
        linha["raridade"] = raridades[int(linha["numero_pokedex"])] or ""

    with open(CAMINHO, "w", encoding="utf-8", newline="") as arquivo:
        escrever = csv.DictWriter(arquivo, fieldnames=COLUNAS_CSV)
        escrever.writeheader()
        escrever.writerows(linhas)

    for chave, rotulo in RARIDADES.items():
        especies = [n for n, r in raridades.items() if r == chave]
        print(f"  {rotulo}: {len(especies)} espécies")
    return 0


if __name__ == "__main__":
    sys.exit(main())
