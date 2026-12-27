"""Auditoria offline opcional. Requer FontTools com suporte WOFF2 (Brotli)."""

from pathlib import Path

from fontTools.ttLib import TTFont

PASTA = Path(__file__).resolve().parents[1] / "src/web/public/tipos"
ACENTOS = "áàâãéêíóôõúüç"
AMOSTRA = ACENTOS + ACENTOS.upper() + "0123456789ªº«»“”‘’—–…·"
FONTES = {
    "newsreader-opsz-wght": {"opsz": (12, 60), "wght": (400, 650)},
    "newsreader-italic-opsz": {"opsz": (12, 48)},
    "source-sans-3-latin-wght-normal": {"wght": (200, 900)},
}


def verificar(nome, esperado):
    arquivo = PASTA / (nome + ".woff2")
    with TTFont(arquivo) as fonte:
        eixos = {a.axisTag: (a.minValue, a.maxValue) for a in fonte["fvar"].axes}
        if eixos != esperado:
            raise ValueError(f"{nome} tem eixos diferentes do CSS. Encontrado {eixos}")
        mapa = fonte.getBestCmap()
        ausentes = "".join(c for c in AMOSTRA if ord(c) not in mapa)
        if ausentes:
            raise ValueError(f"{nome} sem {ausentes}")
        recursos = {r.FeatureTag for t in ("GSUB", "GPOS") for r in fonte[t].table.FeatureList.FeatureRecord}
        if not {"kern", "liga", "pnum"}.issubset(recursos):
            raise ValueError(f"{nome} precisa de kerning, ligaturas e números proporcionais")
        if nome.startswith("source-sans"):
            larguras = {fonte["hmtx"][mapa[ord(d)]][0] for d in "0123456789"}
            if len(larguras) != 1:
                raise ValueError("Os algarismos de tabela precisam ter avanço uniforme")
        if "italic" in nome and not (fonte["OS/2"].fsSelection & 1 and fonte["OS/2"].usWeightClass == 460):
            raise ValueError("Confira o estilo e o peso do itálico da assinatura")
    print(f"{arquivo.name} · {arquivo.stat().st_size} bytes · {eixos}")


if __name__ == "__main__":
    for familia, limites in FONTES.items():
        verificar(familia, limites)
