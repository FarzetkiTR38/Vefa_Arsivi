"""Vefa Arşivi kaynak toplayıcısı."""

from importlib.metadata import version

__version__ = version("vefa-collector")

# Bot kimliğini açıkça söyler (CLAUDE.md kural 5). Kişisel bilgi veya e-posta içermez.
USER_AGENT = f"VefaArsiviBot/{__version__}"
