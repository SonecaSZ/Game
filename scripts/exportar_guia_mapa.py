import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw

CORES = {
    "caminho": "#C8BC96",
    "agua": "#3B8C94",
    "arvore": "#1F3D34",
    "fungo": "#76508F",
    "rocha": "#5D6878",
    "obstaculo": "#686D6B",
}


def dimensoes_saida(largura_tiles, altura_tiles, lado_maximo=1024):
    if largura_tiles >= altura_tiles:
        largura = lado_maximo
        altura = max(64, round(largura * altura_tiles / largura_tiles / 64) * 64)
    else:
        altura = lado_maximo
        largura = max(64, round(altura * largura_tiles / altura_tiles / 64) * 64)
    return largura, altura


def exportar(mapa_id):
    raiz = Path(__file__).resolve().parent.parent
    dados = json.loads((raiz / "data" / "mapas.json").read_text(encoding="utf-8"))
    mapa = next((item for item in dados["mapas"] if item["id"] == mapa_id), None)
    if mapa is None:
        raise ValueError(f"Mapa desconhecido: {mapa_id}")

    largura_tiles = mapa["tamanho"]["largura"]
    altura_tiles = mapa["tamanho"]["altura"]
    largura, altura = dimensoes_saida(largura_tiles, altura_tiles)
    escala_x = largura / largura_tiles
    escala_y = altura / altura_tiles

    def caixa(x, y, largura_caixa, altura_caixa):
        return (
            round(x * escala_x),
            round(y * escala_y),
            round((x + largura_caixa) * escala_x),
            round((y + altura_caixa) * escala_y),
        )

    imagem = Image.new("RGB", (largura, altura), mapa["chao"]["cor"])
    desenho = ImageDraw.Draw(imagem)
    mascara = Image.new("L", (largura, altura), 255)
    desenho_mascara = ImageDraw.Draw(mascara)

    centro_x = largura_tiles / 2
    centro_y = altura_tiles / 2
    for conexao in mapa.get("conexoes", []):
        borda = conexao["borda"]
        if borda == "norte":
            limites = caixa(centro_x - 2.5, 0, 5, centro_y)
        elif borda == "sul":
            limites = caixa(centro_x - 2.5, centro_y, 5, centro_y)
        elif borda == "oeste":
            limites = caixa(0, centro_y - 2.5, centro_x, 5)
        elif borda == "leste":
            limites = caixa(centro_x, centro_y - 2.5, centro_x, 5)
        else:
            continue
        desenho.rectangle(limites, fill=CORES["caminho"])

    for obstaculo in mapa.get("obstaculos", []):
        tipo = obstaculo["tipo"]
        limites = caixa(
            obstaculo["x"], obstaculo["y"], obstaculo["largura"], obstaculo["altura"]
        )
        esquerda, topo, direita, base = limites
        cor = CORES.get(tipo, CORES["obstaculo"])

        if tipo == "agua":
            desenho.ellipse((esquerda, topo, direita - 1, base - 1), fill=cor)
        elif tipo == "arvore":
            largura_tronco = max(1, (direita - esquerda) // 5)
            centro = (esquerda + direita) // 2
            desenho.rectangle(
                (centro - largura_tronco // 2, topo + (base - topo) // 2,
                 centro + largura_tronco // 2, base - 1),
                fill=cor,
            )
            desenho.ellipse((esquerda, topo, direita - 1, base - 1), fill=cor)
        elif tipo == "fungo":
            largura_haste = max(1, (direita - esquerda) // 5)
            centro = (esquerda + direita) // 2
            desenho.rectangle(
                (centro - largura_haste // 2, topo + (base - topo) // 3,
                 centro + largura_haste // 2, base - 1),
                fill=cor,
            )
            desenho.ellipse(
                (esquerda, topo, direita - 1, topo + (base - topo) * 3 // 4), fill=cor
            )
        elif tipo == "rocha":
            desenho.polygon(
                (
                    (esquerda, base - 1),
                    (esquerda + (direita - esquerda) // 5, topo + (base - topo) // 3),
                    ((esquerda + direita) // 2, topo),
                    (direita - 1, topo + (base - topo) // 2),
                    (direita - 1, base - 1),
                ),
                fill=cor,
            )
        else:
            desenho.rectangle((esquerda, topo, direita - 1, base - 1), fill=cor)

        desenho_mascara.rectangle((esquerda, topo, direita - 1, base - 1), fill=0)

    destino = raiz / "tools" / "guias"
    destino.mkdir(parents=True, exist_ok=True)
    caminho_guia = destino / f"{mapa_id}.png"
    caminho_mascara = destino / f"{mapa_id}_mascara.png"
    imagem.save(caminho_guia, format="PNG")
    mascara.save(caminho_mascara, format="PNG")
    print(caminho_guia)
    print(caminho_mascara)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mapa_id")
    argumentos = parser.parse_args()
    exportar(argumentos.mapa_id)
