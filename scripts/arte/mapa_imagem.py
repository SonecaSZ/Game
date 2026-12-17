import colorsys
import json
import sys
from pathlib import Path

from PIL import Image, ImageDraw

TILE = 32
CORES_TIPOS = {
    "casa": "#79513A",
    "agua": "#285C73",
    "arvore": "#1F3D34",
    "rocha": "#5D6878",
    "cristal": "#6BC0B5",
    "ruina": "#C8BC96",
    "tenda": "#B9873E",
    "fungo": "#76508F",
}


def rgb(hexadecimal):
    valor = hexadecimal.lstrip("#")
    return tuple(int(valor[indice:indice + 2], 16) for indice in (0, 2, 4))


def retangulo(x, y, largura, altura):
    return [round(x), round(y), round(x + largura) - 1, round(y + altura) - 1]


def retangulos_portais(mapa, largura, altura):
    escala_x = largura / (mapa["tamanho"]["largura"] * TILE)
    escala_y = altura / (mapa["tamanho"]["altura"] * TILE)
    tile_x = TILE * escala_x
    tile_y = TILE * escala_y
    centro_x = largura / 2
    centro_y = altura / 2
    retangulos = []

    for conexao in mapa["conexoes"]:
        borda = conexao["borda"]
        horizontal = borda in ("norte", "sul")
        largura_portal = tile_x * 5 if horizontal else TILE * escala_x
        altura_portal = TILE * escala_y if horizontal else tile_y * 5
        if borda == "leste":
            x = largura - largura_portal
        elif horizontal:
            x = centro_x - largura_portal / 2
        else:
            x = 0
        if borda == "sul":
            y = altura - altura_portal
        elif not horizontal:
            y = centro_y - altura_portal / 2
        else:
            y = 0
        retangulos.append(retangulo(x, y, largura_portal, altura_portal))
    return retangulos


def cores_obstaculos(mapa):
    cores = dict(CORES_TIPOS)
    extras = sorted({item["tipo"] for item in mapa["obstaculos"] if item["tipo"] not in cores})
    for indice, tipo in enumerate(extras):
        matiz = (0.08 + indice * 0.61803398875) % 1
        vermelho, verde, azul = colorsys.hls_to_rgb(matiz, 0.52, 0.58)
        cores[tipo] = "#{:02X}{:02X}{:02X}".format(
            round(vermelho * 255), round(verde * 255), round(azul * 255)
        )
    return cores


def criar_guia(dados):
    mapa = dados["mapa"]
    largura = dados["width"]
    altura = dados["height"]
    escala_x = largura / mapa["tamanho"]["largura"]
    escala_y = altura / mapa["tamanho"]["altura"]
    imagem = Image.new("RGB", (largura, altura), rgb(mapa["chao"]["cor"]))
    desenho = ImageDraw.Draw(imagem)
    cores = cores_obstaculos(mapa)

    for obstaculo in mapa["obstaculos"]:
        caixa = retangulo(
            obstaculo["x"] * escala_x,
            obstaculo["y"] * escala_y,
            obstaculo["largura"] * escala_x,
            obstaculo["altura"] * escala_y,
        )
        desenho.rectangle(caixa, fill=rgb(cores[obstaculo["tipo"]]))

    for caixa in retangulos_portais(mapa, largura, altura):
        desenho.rectangle(caixa, fill="#E2E4DF")

    destino = Path(dados["destino"])
    destino.parent.mkdir(parents=True, exist_ok=True)
    imagem.save(destino)
    return {"guia": str(destino)}


def imagem_paleta(paleta):
    cores = [rgb(cor) for cor in paleta]
    valores = [componente for cor in cores for componente in cor]
    valores += valores[:3] * (256 - len(cores))
    imagem = Image.new("P", (1, 1))
    imagem.putpalette(valores)
    return imagem, cores


def sobrepor_conferencia(imagem, mapa, sprite_lpc=None):
    conferencia = imagem.convert("RGBA")
    largura, altura = conferencia.size
    camada = Image.new("RGBA", conferencia.size, (0, 0, 0, 0))
    desenho = ImageDraw.Draw(camada)

    for obstaculo in mapa["obstaculos"]:
        caixa = retangulo(
            obstaculo["x"] * TILE,
            obstaculo["y"] * TILE,
            obstaculo["largura"] * TILE,
            obstaculo["altura"] * TILE,
        )
        desenho.rectangle(caixa, fill=(224, 75, 95, 90), outline=(255, 225, 225, 220), width=2)

    for caixa in retangulos_portais(mapa, largura, altura):
        desenho.rectangle(caixa, fill=(107, 192, 181, 115), outline=(197, 255, 240, 230), width=2)

    conferencia = Image.alpha_composite(conferencia, camada)
    if sprite_lpc:
        sprite = Image.open(sprite_lpc).convert("RGBA")
        if sprite.width % 64 == 0 and sprite.height % 64 == 0 and (sprite.width > 64 or sprite.height > 64):
            sprite = sprite.crop((0, 0, 64, 64))
        altura_sprite = max(1, round(sprite.height * TILE / sprite.width))
        sprite = sprite.resize((TILE, altura_sprite), Image.Resampling.LANCZOS)
        x = round(largura / 2 - sprite.width / 2)
        y = round(altura / 2 - sprite.height / 2)
        conferencia.alpha_composite(sprite, (x, y))
    return conferencia


def finalizar(dados):
    mapa = dados["mapa"]
    bloco = dados["bloco"]
    largura = mapa["tamanho"]["largura"] * TILE
    altura = mapa["tamanho"]["altura"] * TILE
    if largura % bloco or altura % bloco:
        raise ValueError("O tamanho final deve ser divisível pelo bloco de pixel.")

    origem = Image.open(dados["origem"]).convert("RGB")
    nativo = origem.resize((largura // bloco, altura // bloco), Image.Resampling.LANCZOS)
    paleta, cores = imagem_paleta(dados["paleta"])
    nativo = nativo.quantize(palette=paleta, dither=Image.Dither.NONE).convert("RGB")
    if set(nativo.getdata()).difference(cores):
        raise RuntimeError("A quantização produziu cores fora da paleta.")
    final = nativo.resize((largura, altura), Image.Resampling.NEAREST)

    destino = Path(dados["destino"])
    destino.parent.mkdir(parents=True, exist_ok=True)
    final.save(destino)
    conferencia_path = Path(dados["conferencia"])
    conferencia_path.parent.mkdir(parents=True, exist_ok=True)
    sobrepor_conferencia(final, mapa).save(conferencia_path)

    sprite_path = None
    diretorio_lpc = Path(dados["diretorio_lpc"])
    sprites = sorted(caminho for caminho in diretorio_lpc.rglob("*") if caminho.suffix.lower() == ".png") if diretorio_lpc.is_dir() else []
    if sprites:
        sprite_path = conferencia_path.with_name("conferencia-sprite.png")
        sobrepor_conferencia(final, mapa, sprites[0]).save(sprite_path)

    return {
        "mapa": str(destino),
        "conferencia": str(conferencia_path),
        "conferencia_sprite": str(sprite_path) if sprite_path else None,
        "width": largura,
        "height": altura,
        "nativo_width": largura // bloco,
        "nativo_height": altura // bloco,
        "cores": len(set(nativo.getdata())),
    }


def main():
    dados = json.load(sys.stdin)
    acao = sys.argv[1]
    if acao == "guia":
        resultado = criar_guia(dados)
    elif acao == "finalizar":
        resultado = finalizar(dados)
    else:
        raise ValueError(f"Ação desconhecida: {acao}")
    print(json.dumps(resultado, ensure_ascii=False))


if __name__ == "__main__":
    main()
