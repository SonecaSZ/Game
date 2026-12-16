#!/usr/bin/env python3
import argparse
import importlib.util
import json
import re
from collections import Counter, deque
from datetime import datetime, timezone
from io import BytesIO
from pathlib import Path

try:
    from PIL import Image, ImageChops, ImageStat
except ImportError as erro:
    raise SystemExit(
        "Pillow ausente. Crie scripts/arte/.venv e instale Pillow nesse ambiente virtual."
    ) from erro

RAIZ = Path(__file__).resolve().parents[2]
PRESETS = json.loads((Path(__file__).with_name("presets.json")).read_text(encoding="utf-8"))
TIPOS = ("icone", "monstro", "retrato", "fundo", "ui")
RESAMPLING = Image.Resampling


def diferenca_deslocamento(cinza, deslocamento):
    largura, altura = cinza.size
    if largura <= deslocamento or altura <= deslocamento:
        return float("inf")
    horizontal = ImageChops.difference(
        cinza.crop((deslocamento, 0, largura, altura)),
        cinza.crop((0, 0, largura - deslocamento, altura)),
    )
    vertical = ImageChops.difference(
        cinza.crop((0, deslocamento, largura, altura)),
        cinza.crop((0, 0, largura, altura - deslocamento)),
    )
    return (ImageStat.Stat(horizontal).mean[0] + ImageStat.Stat(vertical).mean[0]) / 2


def detectar_tamanho_pixel(imagem):
    cinza = imagem.convert("L")
    base = max(2, round(16 * imagem.width / 1024))
    minimo = max(2, round(base * 0.5))
    maximo = max(minimo, round(base * 1.5))
    referencia = max(1.0, diferenca_deslocamento(cinza, 1))
    candidatos = []
    for tamanho in range(minimo, maximo + 1):
        diferenca = diferenca_deslocamento(cinza, tamanho)
        prioridade = 0.04 * abs(tamanho - base) / base
        candidatos.append((diferenca / referencia + prioridade, tamanho))
    return min(candidatos)[1]


def reduzir_por_moda(imagem, tamanho_pixel, tamanho_final):
    original = imagem.convert("RGB")
    largura, altura = original.size
    blocos = Image.new(
        "RGB",
        ((largura + tamanho_pixel - 1) // tamanho_pixel,
         (altura + tamanho_pixel - 1) // tamanho_pixel),
    )
    for y in range(0, altura, tamanho_pixel):
        for x in range(0, largura, tamanho_pixel):
            recorte = original.crop((
                x,
                y,
                min(x + tamanho_pixel, largura),
                min(y + tamanho_pixel, altura),
            ))
            pixels = list(recorte.getdata())
            agrupadas = Counter((r // 16, g // 16, b // 16) for r, g, b in pixels)
            vencedora = max(agrupadas, key=agrupadas.get)
            membros = [
                (r, g, b) for r, g, b in pixels
                if (r // 16, g // 16, b // 16) == vencedora
            ]
            moda = tuple(round(sum(cor[i] for cor in membros) / len(membros)) for i in range(3))
            blocos.putpixel((x // tamanho_pixel, y // tamanho_pixel), moda)
    return blocos.resize(tamanho_final, RESAMPLING.NEAREST)


def erro_reconstrucao(candidato, original):
    expandido = candidato.resize(original.size, RESAMPLING.NEAREST)
    diferenca = ImageChops.difference(expandido.convert("RGB"), original.convert("RGB"))
    return sum(ImageStat.Stat(diferenca).mean) / (3 * 255)


def cor_do_fundo(imagem):
    largura, altura = imagem.size
    pixels = imagem.load()
    borda = []
    for x in range(largura):
        borda.extend((pixels[x, 0], pixels[x, altura - 1]))
    for y in range(1, altura - 1):
        borda.extend((pixels[0, y], pixels[largura - 1, y]))
    grupos = Counter((r // 8, g // 8, b // 8) for r, g, b in borda)
    vencedor = max(grupos, key=grupos.get)
    membros = [
        (r, g, b) for r, g, b in borda
        if (r // 8, g // 8, b // 8) == vencedor
    ]
    return tuple(round(sum(cor[i] for cor in membros) / len(membros)) for i in range(3))


def remover_chroma_key(imagem, tolerancia):
    rgb = imagem.convert("RGB")
    largura, altura = rgb.size
    pixels = list(rgb.getdata())
    fundo = cor_do_fundo(rgb)
    limite = tolerancia * tolerancia

    def pertence(cor):
        return sum((cor[i] - fundo[i]) ** 2 for i in range(3)) <= limite

    fila = deque()
    visitados = set()

    def incluir(x, y):
        indice = y * largura + x
        if indice not in visitados and pertence(pixels[indice]):
            visitados.add(indice)
            fila.append(indice)

    for x in range(largura):
        incluir(x, 0)
        incluir(x, altura - 1)
    for y in range(1, altura - 1):
        incluir(0, y)
        incluir(largura - 1, y)

    alfa = bytearray([255]) * (largura * altura)
    while fila:
        indice = fila.popleft()
        alfa[indice] = 0
        x = indice % largura
        y = indice // largura
        if x > 0:
            incluir(x - 1, y)
        if x + 1 < largura:
            incluir(x + 1, y)
        if y > 0:
            incluir(x, y - 1)
        if y + 1 < altura:
            incluir(x, y + 1)

    resultado = rgb.convert("RGBA")
    resultado.putalpha(Image.frombytes("L", rgb.size, bytes(alfa)))
    return resultado, fundo


def remover_fundo(imagem, tolerancia):
    if importlib.util.find_spec("rembg") is not None:
        try:
            from rembg import remove
            resultado = remove(imagem)
            if isinstance(resultado, bytes):
                resultado = Image.open(BytesIO(resultado))
            return resultado.convert("RGBA"), "rembg", None
        except Exception:
            pass
    resultado, fundo = remover_chroma_key(imagem, tolerancia)
    return resultado, "chroma-key", fundo


def aplicar_paleta(imagem):
    cores = [tuple(int(cor[i:i + 2], 16) for i in (1, 3, 5)) for cor in PRESETS["paleta"]]
    if len(cores) != 32:
        raise ValueError("A paleta precisa conter exatamente 32 cores")
    paleta = Image.new("P", (1, 1))
    valores = [valor for cor in cores for valor in cor]
    paleta.putpalette(valores + [0] * (768 - len(valores)))
    alfa = imagem.convert("RGBA").getchannel("A")
    quantizada = imagem.convert("RGB").quantize(
        palette=paleta,
        dither=Image.Dither.NONE,
    ).convert("RGBA")
    quantizada.putalpha(alfa)
    return quantizada


def caminho_relativo(caminho):
    return caminho.resolve().relative_to(RAIZ).as_posix()


def finalizar(rascunho, tipo_override=None, id_override=None):
    rascunho = rascunho.resolve()
    arquivo_metadados = rascunho.with_suffix(".json")
    metadados = json.loads(arquivo_metadados.read_text(encoding="utf-8"))
    tipo = tipo_override or metadados["tipo"]
    identificador = id_override or metadados["id"]
    if tipo not in TIPOS:
        raise ValueError(f"Tipo inválido: {tipo}")
    if not re.fullmatch(r"[a-z0-9][a-z0-9_-]*", identificador):
        raise ValueError("ID de arte inválido")

    original = Image.open(rascunho).convert("RGB")
    tamanho_final = tuple(PRESETS["tipos"][tipo]["saida"])
    pixel = detectar_tamanho_pixel(original)
    moda = reduzir_por_moda(original, pixel, tamanho_final)
    vizinho = original.resize(tamanho_final, RESAMPLING.NEAREST)
    erros = {
        "moda": erro_reconstrucao(moda, original),
        "vizinho_mais_proximo": erro_reconstrucao(vizinho, original),
    }
    metodo = min(erros, key=erros.get)
    escolhida = moda if metodo == "moda" else vizinho

    configuracao = PRESETS["tipos"][tipo]
    cor_fundo = None
    if configuracao["remover_fundo"]:
        escolhida, metodo_fundo, cor_fundo = remover_fundo(
            escolhida,
            configuracao["tolerancia_fundo"],
        )
    else:
        escolhida = escolhida.convert("RGBA")
        metodo_fundo = "nenhum"
    final = aplicar_paleta(escolhida)

    destino = RAIZ / "client" / "public" / "assets" / tipo / f"{identificador}.png"
    destino.parent.mkdir(parents=True, exist_ok=True)
    final.save(destino, format="PNG", optimize=True)

    processamento = {
        "metodo_reducao": metodo,
        "erros_reconstrucao": erros,
        "pixel_detectado": pixel,
        "metodo_fundo": metodo_fundo,
        "cor_fundo": list(cor_fundo) if cor_fundo else None,
        "paleta": "docs/arte-paleta.md",
        "tamanho_final": list(tamanho_final),
        "arquivo_final": caminho_relativo(destino),
    }
    metadados["finalizacao"] = processamento
    arquivo_metadados.write_text(
        json.dumps(metadados, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    registro_path = RAIZ / "data" / "arte-gerada.json"
    registro = json.loads(registro_path.read_text(encoding="utf-8")) if registro_path.exists() else []
    entrada = {
        "id": identificador,
        "tipo": tipo,
        "prompt": metadados["prompt"],
        "semente": metadados["semente"],
        "modelo": metadados["modelo"],
        "lora": metadados.get("lora", ""),
        "data": datetime.now(timezone.utc).isoformat(),
        "arquivo_final": caminho_relativo(destino),
        "metodo_reducao": metodo,
        "pixel_detectado": pixel,
    }
    registro = [
        item for item in registro
        if not (item["id"] == identificador and item["tipo"] == tipo)
    ]
    registro.append(entrada)
    registro_path.write_text(
        json.dumps(registro, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return destino, processamento


def main():
    parser = argparse.ArgumentParser(description="Finaliza um rascunho gerado pelo Forge Neo")
    parser.add_argument("--rascunho", required=True, type=Path)
    parser.add_argument("--tipo", choices=TIPOS)
    parser.add_argument("--id", dest="identificador")
    args = parser.parse_args()
    destino, processamento = finalizar(args.rascunho, args.tipo, args.identificador)
    print(f"Arquivo final: {caminho_relativo(destino)}")
    print(f"Redução escolhida: {processamento['metodo_reducao']}")
    print(f"Pixel detectado: {processamento['pixel_detectado']} px")
    print(f"Remoção de fundo: {processamento['metodo_fundo']}")


if __name__ == "__main__":
    main()
