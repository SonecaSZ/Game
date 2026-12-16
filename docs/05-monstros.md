# 05 - Monstros

## 1. Escopo

- Este catálogo define monstros comuns e chefes de PvE. Atributos, surgimento, combate, experiência e drops são confirmados pelo servidor.
- `vilarejo_raiz_serena`, `cruzamento_ventania`, `oasis_esmeralda` e `bastiao_celeste` não possuem surgimento de monstros hostis.
- Os ecos não letais do Círculo de Ressonância continuam regidos por `personagem.treino_inicial` e não fazem parte deste catálogo.
- A resolução de acerto, crítico, mitigação, escudos e morte usa `04-combate.md` sem alterações.

## 2. Atributos por Nível e Rank

Para o nível `n` do monstro, os valores base são:

| Atributo | Fórmula base |
| --- | --- |
| `vida_base` | `80 + 30 * n` |
| `ataque_base` | `8 + 3 * n` |
| `defesa_base` | `2 + piso(1,2 * n)` |
| `esquiva_base` | `minimo(15; 0,1 * n)` |

| Rank | Vida | Ataque | Defesa | Bônus de esquiva | Crítico | EXP |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `comum` | 1× | 1× | 1× | 0 | 5% | 1× |
| `chefe` | 8× | 1,5× | 1,25× | 5 | 10% | 10× |

Os valores finais são:

```text
vida_maxima = piso(vida_base * multiplicador_vida)
ataque = piso(ataque_base * multiplicador_ataque)
defesa = piso(defesa_base * multiplicador_defesa)
esquiva_percentual = minimo(20; esquiva_base + bonus_esquiva)
experiencia_base = piso((20 + 10 * n) * multiplicador_experiencia)
```

O ataque básico de qualquer monstro tem dano bruto `piso(ataque)`, não consome energia e usa o tipo e o alcance do catálogo. O intervalo é 2,5 segundos para comuns e 2 segundos para chefes.

## 3. Comportamento

| Regra | Comum | Chefe |
| --- | ---: | ---: |
| Raio de agressão | 4 tiles | 6 tiles |
| Distância máxima do ponto de origem | 8 tiles | 8 tiles |
| Velocidade de perseguição | 2 tiles/s | 2,5 tiles/s |

- Monstros `agressivos` escolhem o personagem válido mais próximo dentro do raio de agressão; `defensivos` só reagem após receberem um ataque válido.
- Ataques à distância exigem linha de visão. Perseguição e ataques respeitam obstáculos, limites do mapa e o relógio do servidor.
- Ao ultrapassar a distância máxima de origem ou perder todos os alvos válidos, o monstro retorna ao ponto de origem, limpa as contribuições de dano e recupera toda a vida ao chegar.
- Monstros não trocam de mapa, não atacam outros monstros e não possuem regeneração natural durante o combate.

## 4. Surgimento

- Cada espécie comum mantém no máximo 4 exemplares por mapa, distribuídos em pontos válidos dentro de sua área identificada em `data/mapas.json`; cada chefe também possui sua área de surgimento.
- O reaparecimento comum ocorre 20 segundos após cada morte, até completar o limite da espécie.
- Cada chefe mantém 1 exemplar e reaparece 300 segundos após sua morte.
- O temporizador começa na morte confirmada; reiniciar o cliente não altera população nem reaparecimento.

## 5. Catálogo de Monstros Comuns

| ID | Nome | Mapa | Nível | Agressão | Dano | Alcance |
| --- | --- | --- | ---: | --- | --- | ---: |
| `raposa_de_bruma` | Raposa de Bruma | `bosque_dos_sussurros` | 5 | defensiva | físico | 1 |
| `lumo_sussurrante` | Lumo Sussurrante | `bosque_dos_sussurros` | 7 | agressiva | arcano | 4 |
| `veado_de_bruma` | Veado de Bruma | `bosque_dos_sussurros` | 9 | defensiva | físico | 1 |
| `espirito_de_seiva` | Espírito de Seiva | `clareira_ancestral` | 8 | defensiva | arcano | 4 |
| `guardiao_de_musgo` | Guardião de Musgo | `clareira_ancestral` | 11 | agressiva | físico | 1 |
| `sylfo_de_seiva` | Sylfo de Seiva | `clareira_ancestral` | 14 | agressiva | arcano | 4 |
| `toupeira_couracada` | Toupeira Couraçada | `minas_de_lapis` | 10 | agressiva | físico | 1 |
| `automato_de_escavacao` | Autômato de Escavação | `minas_de_lapis` | 12 | agressiva | físico | 1 |
| `morcego_de_lapis` | Morcego de Lápis | `minas_de_lapis` | 16 | agressiva | físico | 2 |
| `salamandra_venenosa` | Salamandra Venenosa | `pantano_das_sombras` | 20 | agressiva | físico | 1 |
| `fungo_de_nevoa` | Fungo de Névoa | `pantano_das_sombras` | 22 | defensiva | arcano | 4 |
| `naufrago_do_pantano` | Náufrago do Pântano | `pantano_das_sombras` | 24 | agressiva | arcano | 4 |
| `esqueleto_de_cinza` | Esqueleto de Cinza | `catacumbas_esquecidas` | 26 | agressiva | físico | 1 |
| `espectro_vingativo` | Espectro Vingativo | `catacumbas_esquecidas` | 28 | agressiva | arcano | 4 |
| `gargula_de_cinza` | Gárgula de Cinza | `catacumbas_esquecidas` | 30 | defensiva | físico | 1 |
| `escorpiao_de_vidro` | Escorpião de Vidro | `deserto_do_solsticio` | 28 | agressiva | físico | 1 |
| `derviche_vitreo` | Derviche Vítreo | `deserto_do_solsticio` | 32 | agressiva | físico | 1 |
| `verme_de_vidro` | Verme de Vidro | `deserto_do_solsticio` | 36 | agressiva | físico | 1 |
| `grifo_de_magnetita` | Grifo de Magnetita | `pico_das_tempestades` | 37 | agressiva | físico | 1 |
| `harpia_do_vento` | Harpia do Vento | `pico_das_tempestades` | 38 | agressiva | físico | 4 |
| `elemental_eletrico` | Elemental Elétrico | `pico_das_tempestades` | 40 | agressiva | arcano | 4 |
| `wyvern_da_terra` | Wyvern da Terra | `vale_dos_ossos_petrificados` | 44 | agressiva | físico | 1 |
| `salteador_do_vale` | Salteador do Vale | `vale_dos_ossos_petrificados` | 46 | agressiva | físico | 1 |
| `carnical_osseo` | Carniçal Ósseo | `vale_dos_ossos_petrificados` | 48 | agressiva | físico | 1 |
| `cultista_vitreo` | Cultista Vítreo | `cidade_baixa_de_luminor` | 50 | agressiva | arcano | 4 |
| `golem_descontrolado` | Golem Descontrolado | `cidade_baixa_de_luminor` | 52 | agressiva | físico | 1 |
| `assassino_vitreo` | Assassino Vítreo | `cidade_baixa_de_luminor` | 58 | agressiva | arcano | 4 |
| `sentinela_de_bronze` | Sentinela de Bronze | `fortaleza_do_trovao` | 56 | agressiva | físico | 1 |
| `lanceiro_do_trovao` | Lanceiro do Trovão | `fortaleza_do_trovao` | 62 | agressiva | físico | 1 |
| `golem_de_tempestade` | Golem de Tempestade | `fortaleza_do_trovao` | 66 | agressiva | físico | 1 |
| `eco_do_vazio` | Eco do Vazio | `abismo_do_silencio` | 70 | agressiva | arcano | 4 |
| `devorador_prismatico` | Devorador Prismático | `abismo_do_silencio` | 74 | agressiva | físico | 1 |
| `ceifador_do_vazio` | Ceifador do Vazio | `abismo_do_silencio` | 78 | agressiva | físico | 1 |
| `hidra_prismatica` | Hidra Prismática | `abismo_do_silencio` | 82 | agressiva | físico | 1 |
| `orbe_silencioso` | Orbe Silencioso | `abismo_do_silencio` | 86 | defensiva | arcano | 4 |
| `cavaleiro_do_nada` | Cavaleiro do Nada | `abismo_do_silencio` | 90 | agressiva | físico | 1 |
| `serpente_astral` | Serpente Astral | `abismo_do_silencio` | 94 | agressiva | arcano | 4 |
| `colosso_do_silencio` | Colosso do Silêncio | `abismo_do_silencio` | 98 | agressiva | físico | 1 |

As dez primeiras zonas de combate têm 3 comuns cada; o Abismo tem 8 para manter saltos máximos de 4 níveis até o 98. Os 19 monstros acrescentados usam as tabelas comuns já existentes e têm apenas descrições pendentes em `data/arte-pendente.json`, sem arte produzida. As áreas retangulares de cada espécie estão em `data/mapas.json`.

## 6. Chefes

| ID | Nome | Mapa | Nível | Dano | Alcance |
| --- | --- | --- | ---: | --- | ---: |
| `guardiao_dos_sussurros` | Guardião dos Sussurros | `bosque_dos_sussurros` | 10 | arcano | 4 |
| `colosso_de_lapis` | Colosso de Lápis | `minas_de_lapis` | 18 | físico | 1 |
| `rainha_do_solsticio` | Rainha do Solstício | `deserto_do_solsticio` | 36 | físico | 1 |
| `arconte_do_trovao` | Arconte do Trovão | `fortaleza_do_trovao` | 64 | arcano | 4 |
| `coracao_do_vazio` | Coração do Vazio | `abismo_do_silencio` | 80 | arcano | 4 |

Todos os chefes são agressivos e possuem `impacto_de_chefe`: ataque em raio de 3 tiles ao redor de si, com aviso visual de 1,5 segundo e recarga de 12 segundos. Cada alvo válido recebe uma resolução independente com dano bruto `piso(1,25 * ataque)` do tipo básico do chefe. O aviso permite afastar-se; a execução valida posição e linha de visão no momento do impacto.

Cada chefe também possui a habilidade exclusiva abaixo, referenciada por `habilidade_adicional_id`; nenhuma altera o impacto comum:

| Chefe | ID e nome | Efeito | Aviso | Recarga | Fórmula por alvo |
| --- | --- | --- | ---: | ---: | --- |
| Guardião dos Sussurros | `sussurros_enraizadores` — Sussurros Enraizadores | Dano arcano em raio 4 e enraizamento por 2 s | 2 s | 16 s | `piso(1,10 * ataque)` |
| Colosso de Lápis | `terremoto_de_lapis` — Terremoto de Lápis | Dano físico em raio 4 e empurrão de 2 tiles | 2,5 s | 18 s | `piso(1,35 * ataque)` |
| Rainha do Solstício | `tempestade_de_vidro_solar` — Tempestade de Vidro Solar | Dano físico em raio 5 e lentidão de 30% por 3 s | 2,2 s | 17 s | `piso(1,30 * ataque)` |
| Arconte do Trovão | `cadeia_de_relampagos` — Cadeia de Relâmpagos | Dano arcano em cadeia para até 4 alvos | 1,8 s | 14 s | `piso(1,20 * ataque)` |
| Coração do Vazio | `colapso_do_silencio` — Colapso do Silêncio | Atração de 2 tiles e dano arcano em raio 5 | 3 s | 20 s | `piso(1,50 * ataque)` |

## 7. Experiência e Propriedade

- Cada personagem acumula o `dano_efetivo` causado ao monstro até sua morte ou reinício.
- O personagem com maior contribuição recebe toda a `experiencia_base`; em empate, vence quem causou o primeiro dano válido. Grupos terão regras próprias na etapa 11 do `PLANO.md`.
- A experiência é creditada uma única vez pelo servidor e aplicada conforme `personagem.experiencia`, inclusive o limite de nível 100.
- Cada espécie comum usa a tabela `drops_comuns_<mapa_id>`; cada chefe usa `drops_chefe_<monstro_id>`. Os itens e as probabilidades serão definidos em `06-inventario-equipamentos-e-drops.md`.
- Drops pertencem ao personagem que recebeu a experiência da morte e seguem a coleta automática e a propriedade já documentadas.

## 8. Descanso Ressonante

Somente monstros comuns do último mapa comum válido podem compor a referência offline. Chefes, seus impactos e suas recompensas exclusivas ficam de fora. Não há simulação individual de surgimento, perseguição ou morte offline; valem o cálculo agregado, o rendimento de 60% e os demais limites de `personagem.progressao_offline`.

O equivalente estruturado está em `data/monstros.json`.
