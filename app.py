"""Entrada WSGI usada pela Vercel e por servidores como o Gunicorn."""

import os

from Pokedex_v2.Pokedex_Front_v1.app import app


if __name__ == "__main__":
    app.run(port=int(os.environ.get("PORT", "5000")))
