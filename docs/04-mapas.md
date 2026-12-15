# 04 - Mapas da Etapa 2

## Escopo

- Recorte inicial dos seis primeiros mapas de `docs/01-mundo-e-historia.md`.
- Dados equivalentes em `data/mapas.json`; somente conexões entre estes seis mapas entram nesta etapa.
- Chãos e obstáculos usam placeholders gerados pelo cliente, sem sprites.

## Formato dos dados

- `tamanho.largura` e `tamanho.altura` são medidos em tiles.
- `obstaculos` define retângulos com `x`, `y`, `largura`, `altura` em tiles e `tipo` visual; as mesmas dimensões geram as colisões.
- `ponto_chegada` usa coordenadas de tile no mapa de destino, começando em zero; `x` cresce para a direita e `y` para baixo.
- `borda` indica a saída no mapa de origem. Toda ligação tem retorno pela borda oposta: norte/sul e leste/oeste.
- `nivel_recomendado` é o nível inicial da faixa planejada; `tipo` é `cidade` ou `zona_combate`.

## Mapas

| ID | Nome | Nível | Tipo | Tamanho | Chão | Descrição |
| --- | --- | ---: | --- | --- | --- | --- |
| `vilarejo_raiz_serena` | Vilarejo Raiz Serena | 1 | Cidade | 40 × 30 | `#78965A`, grama e terra | Assentamento rural pacífico entre moinhos movidos pelo éter. |
| `bosque_dos_sussurros` | Bosque dos Sussurros | 5 | Zona de combate | 56 × 42 | `#365C46`, folhagem e musgo | Floresta de troncos prateados e folhas luminescentes. |
| `clareira_ancestral` | Clareira Ancestral | 8 | Zona de combate | 48 × 36 | `#597052`, musgo e pedra | Círculo de monólitos antigos cobertos por musgo brilhante. |
| `minas_de_lapis` | Minas de Lápis | 10 | Zona de combate | 52 × 40 | `#414854`, rocha e lápis | Túneis azulados tomados por criaturas e autômatos. |
| `cruzamento_ventania` | Cruzamento Ventania | 16 | Cidade | 44 × 32 | `#8B7357`, terra e cascalho | Entreposto de caravanas em um cânion ventoso. |
| `pantano_das_sombras` | Pântano das Sombras | 20 | Zona de combate | 56 × 42 | `#344B45`, lodo e água | Charco de águas escuras, nevoeiro e fungos tóxicos. |

## Conteúdo por mapa

| Mapa | Monstros | Funções dos NPCs | Pontos de coleta |
| --- | --- | --- | --- |
| Vilarejo Raiz Serena | — | Comércio de suprimentos; cura; orientação inicial | — |
| Bosque dos Sussurros | Raposa de Bruma; Lumo Sussurrante; Guardião dos Sussurros | Orientação de caça | Folha Luminescente; Pedra Ressonante; Cristal de Bruma |
| Clareira Ancestral | Espírito de Seiva | Orientação de coleta; cura | Seiva Ressonante |
| Minas de Lápis | Toupeira Couraçada; Autômato de Escavação; Colosso de Lápis | Treinamento de mineração; reparo de equipamentos | Lápis Bruto |
| Cruzamento Ventania | — | Comércio de caravanas; reparo de equipamentos; cura | — |
| Pântano das Sombras | Salamandra Venenosa; Fungo de Névoa | Orientação de herborismo | Esporo de Névoa |

## Conexões

| Origem | Borda | Destino | Chegada `(x, y)` |
| --- | --- | --- | --- |
| Vilarejo Raiz Serena | Leste | Bosque dos Sussurros | `(2, 21)` |
| Bosque dos Sussurros | Oeste | Vilarejo Raiz Serena | `(37, 15)` |
| Bosque dos Sussurros | Norte | Clareira Ancestral | `(24, 33)` |
| Clareira Ancestral | Sul | Bosque dos Sussurros | `(28, 2)` |
| Bosque dos Sussurros | Leste | Minas de Lápis | `(2, 20)` |
| Minas de Lápis | Oeste | Bosque dos Sussurros | `(53, 21)` |
| Clareira Ancestral | Leste | Pântano das Sombras | `(2, 21)` |
| Pântano das Sombras | Oeste | Clareira Ancestral | `(45, 18)` |
| Minas de Lápis | Sul | Cruzamento Ventania | `(22, 2)` |
| Cruzamento Ventania | Norte | Minas de Lápis | `(26, 37)` |
