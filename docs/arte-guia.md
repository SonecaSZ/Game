# Guia curto de arte

- Estilo: pixel art de fantasia, contorno limpo, formas centradas e cores sóbrias de Aethelgard. Ícones, monstros e retratos usam fundo cinza-claro liso; monstros ficam de lado e com corpo inteiro.
- Paleta: as 32 cores de `docs/arte-paleta.md`, também listadas em `scripts/arte/presets.json`. Sem gradientes ou suavização no arquivo final.
- Geração local: SDXL em 6 passos, CFG 2, DPM++ SDE/Karras, sem hires fix, refiner, LoRA ou chave de API. Use apenas `127.0.0.1:7860`; nunca use `--listen`.

| Tipo | Rascunho | Final |
|---|---|---|
| ícone | 1024×1024 | 64×64 |
| monstro | 1024×1024 | 128×128 |
| retrato | 1024×1024 | 128×128 |
| fundo | 1024×576 | 1024×576 |
| ui | 1024×1024 | 256×256 |

## Pedir novas imagens

Edite checkpoint, LoRA opcional, peso, ativação e prompts em `scripts/arte/presets.json`. Checkpoint vazio usa o modelo já carregado.

```powershell
node scripts/arte/gerar-imagem.mjs --tipo icone --id pocao_de_vida --prompt "health potion, glass bottle with cork, glowing red liquid, small white heart symbol" --quantidade 4
node scripts/arte/gerar-imagem.mjs --tipo monstro --id raposa_de_bruma --prompt "fox, side view, full body, misty gray fur" --seed 12345
```

Os rascunhos e seus parâmetros ficam em `arte-gerada/rascunhos/<id>/`. Para finalizar um rascunho escolhido:

```powershell
python -m venv scripts/arte/.venv
scripts/arte/.venv/Scripts/python.exe -m pip install Pillow
scripts/arte/.venv/Scripts/python.exe scripts/arte/finalizar.py --rascunho "arte-gerada/rascunhos/<id>/<arquivo>.png"
```

A finalização detecta o pixel aproximado, compara moda por bloco com vizinho mais próximo, escolhe o menor erro de reconstrução, remove o fundo por rembg quando disponível ou chroma key, aplica a paleta e registra o resultado em `data/arte-gerada.json`.
