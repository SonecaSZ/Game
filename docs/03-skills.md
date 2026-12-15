# 03 - Skills

## 1. Escopo e Regras Gerais

O documento `02-personagem-e-progressao.md` não estabelece classes formais. Por isso, este catálogo **não cria nenhuma classe nova**: as seis skills pertencem exclusivamente à função inicial já existente **Aventureiro** (`aventureiro`), associada ao Ressonante. As classes previstas para a etapa 13 do `PLANO.md` deverão receber catálogos próprios quando forem efetivamente criadas.

Todas as skills:

- São desbloqueadas automaticamente ao alcançar o nível mínimo, sem pontos de habilidade.
- Usam **energia** como recurso e recarga individual medida em segundos.
- Podem ser usadas no ataque automático online, respeitando alvo, alcance, custo e recarga.
- Têm custo, recarga, alvos e resultado validados pelo servidor.
- Só consomem energia e iniciam a recarga quando a execução é válida.
- Usam os valores dos atributos confirmados pelo servidor. As fórmulas de dano geram **dano bruto**, antes de acerto, crítico, esquiva e mitigação.
- Usam `piso(x)` para arredondar o resultado final da fórmula para baixo.
- Não atingem o próprio personagem nem aliados.

No Descanso Ressonante, o uso das skills já está incorporado à referência de desempenho online. Seus resultados não são calculados novamente nem recebem um bônus separado além da renda offline de 60% definida em `02-personagem-e-progressao.md`.

## 2. Função Inicial: Aventureiro

| ID | Skill | Nível mínimo | Custo de energia | Recarga | Função resumida |
| --- | --- | ---: | ---: | ---: | --- |
| `corte_ressonante` | Corte Ressonante | 1 | 4 | 3 s | Golpe físico corpo a corpo de uso frequente. |
| `seta_prismatica` | Seta Prismática | 5 | 8 | 4 s | Ataque arcano à distância. |
| `investida_do_veu` | Investida do Véu | 10 | 12 | 8 s | Aproximação rápida com dano físico. |
| `pulso_de_guarda` | Pulso de Guarda | 15 | 16 | 12 s | Dano arcano em área e escudo pessoal. |
| `golpe_de_vigor` | Golpe de Vigor | 20 | 20 | 16 s | Dano físico concentrado com cura própria. |
| `coro_da_fratura` | Coro da Fratura | 30 | 32 | 24 s | Grande onda arcana de dano em área. |

### 2.1. Corte Ressonante

O Ressonante conduz Éter pela lâmina ou pela ferramenta de combate, produzindo um corte curto e estável.

- **Nível mínimo:** 1.
- **Custo:** 4 de energia.
- **Tempo de recarga:** 3 segundos.
- **Tipo de dano:** físico.
- **Alcance:** 1 tile.
- **Alvos:** 1 inimigo.
- **Efeito:** causa dano físico ao alvo selecionado.
- **Fórmula de dano bruto:**

```text
piso(1,20 * ataque_fisico + 2 * forca)
```

### 2.2. Seta Prismática

Um fragmento luminoso é comprimido pelo ressonador e lançado em linha reta contra o inimigo.

- **Nível mínimo:** 5.
- **Custo:** 8 de energia.
- **Tempo de recarga:** 4 segundos.
- **Tipo de dano:** arcano.
- **Alcance:** 5 tiles.
- **Alvos:** 1 inimigo.
- **Efeito:** causa dano arcano à distância; exige linha de visão válida.
- **Fórmula de dano bruto:**

```text
piso(1,35 * ataque_arcano + 2 * intelecto)
```

### 2.3. Investida do Véu

O aventureiro segue uma corrente breve do Véu para fechar a distância e descarregar o impulso no golpe.

- **Nível mínimo:** 10.
- **Custo:** 12 de energia.
- **Tempo de recarga:** 8 segundos.
- **Tipo de dano:** físico.
- **Alcance do alvo:** 5 tiles.
- **Deslocamento máximo:** 4 tiles.
- **Alvos:** 1 inimigo.
- **Efeito:** aproxima o personagem até um tile adjacente ao alvo e causa dano físico. Se já estiver adjacente, apenas ataca. O deslocamento não atravessa obstáculos nem limites do mapa.
- **Fórmula de dano bruto:**

```text
piso(1,60 * ataque_fisico + 3 * agilidade)
```

### 2.4. Pulso de Guarda

Uma onda circular repele fragmentos corruptos enquanto o ressonador envolve o corpo em uma película protetora.

- **Nível mínimo:** 15.
- **Custo:** 16 de energia.
- **Tempo de recarga:** 12 segundos.
- **Tipo de dano:** arcano.
- **Área:** raio de 2 tiles ao redor do personagem.
- **Alvos:** até 4 inimigos válidos na área.
- **Efeito:** causa dano arcano a cada alvo e concede um escudo pessoal por 8 segundos. Usos sucessivos substituem o escudo anterior, sem somar seus valores.
- **Fórmula de dano bruto por alvo:**

```text
piso(1,10 * ataque_arcano + 3 * vitalidade)
```

- **Fórmula do escudo:**

```text
piso(2 * defesa + 5 * vitalidade)
```

### 2.5. Golpe de Vigor

O aventureiro sincroniza respiração e pulsação do Éter, convertendo parte do impacto em recuperação vital.

- **Nível mínimo:** 20.
- **Custo:** 20 de energia.
- **Tempo de recarga:** 16 segundos.
- **Tipo de dano:** físico.
- **Alcance:** 1 tile.
- **Alvos:** 1 inimigo.
- **Efeito:** causa dano físico e, ao acertar, recupera vida com base no dano efetivamente causado. A cura não ultrapassa a vida máxima.
- **Fórmula de dano bruto:**

```text
piso(1,90 * ataque_fisico + 4 * vitalidade)
```

- **Fórmula da cura:**

```text
minimo(vida_maxima - vida_atual; piso(0,25 * dano_efetivo + 2 * vitalidade))
```

`dano_efetivo` é o dano realmente aplicado à vida ou ao escudo do alvo depois das validações e reduções de combate. Não representa um novo atributo.

### 2.6. Coro da Fratura

O ressonador reproduz seis notas dissonantes que convergem em uma onda de Éter, atingindo os inimigos próximos sem alterar o tempo ao redor.

- **Nível mínimo:** 30.
- **Custo:** 32 de energia.
- **Tempo de recarga:** 24 segundos.
- **Tipo de dano:** arcano.
- **Área:** raio de 3 tiles ao redor do personagem.
- **Alvos:** até 6 inimigos válidos na área e com linha de visão.
- **Efeito:** aplica a fórmula separadamente a cada alvo. A skill não causa dano se não houver inimigo válido e, nesse caso, não consome energia nem entra em recarga.
- **Fórmula de dano bruto por alvo:**

```text
piso(1,50 * ataque_arcano + 0,75 * ataque_fisico + 3 * intelecto + 2 * agilidade)
```

## 3. Atributos Utilizados

As fórmulas usam somente atributos e valores já apresentados em `02-personagem-e-progressao.md`:

- **Básicos:** `forca`, `agilidade`, `intelecto` e `vitalidade`.
- **Derivados:** `ataque_fisico`, `ataque_arcano`, `defesa` e `vida_maxima`.
- **Recurso e estado de combate:** energia para os custos, `vida_atual` e `dano_efetivo`; os dois últimos são usados apenas para limitar ou calcular a cura.

Acerto, multiplicador de crítico, mitigação de dano físico e arcano e velocidade de ataque serão definidos no documento de combate, sem modificar as fórmulas de dano bruto deste catálogo. O equivalente estruturado está em `data/skills.json`.
