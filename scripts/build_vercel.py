"""Copia os arquivos estáticos para a pasta publicada pela CDN da Vercel."""

from pathlib import Path
from shutil import copytree


def main():
    raiz = Path(__file__).resolve().parents[1]
    origem = raiz / "Pokedex_v2" / "Pokedex_Front_v1" / "static"
    destino = raiz / "public" / "static"
    copytree(origem, destino, dirs_exist_ok=True)
    print("CSS e JavaScript preparados em public/static/.")


if __name__ == "__main__":
    main()
