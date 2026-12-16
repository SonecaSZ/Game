# 15 — NPCs e Missões

## 1. Escopo e suposições

- `data/npcs.json` define 17 NPCs, sete consumíveis e todas as lojas; `data/missoes.json` define tutorial, 11 capítulos, 12 missões de facção e três diárias, totalizando 27 missões.
- Nenhum JSON anterior foi alterado. O servidor deve validar oferta, objetivos, conclusão e entrega de recompensas; nenhuma missão concede bônus de atributo.
- **Suposição:** `mapas.json` possui rótulos, não IDs de NPC. Foram preservados os 12 IDs citados em `docs/14-economia-e-balanceamento.md`; os novos seguem `<funcao>_<mapa_id>` e mantêm o rótulo correspondente em `origem_em_mapas`.
- **Suposição:** os IDs dos consumíveis foram normalizados a partir do documento 14, sem mudar efeitos ou preços; o antídoto remove veneno. Aurea Véu foi criada na sede da Ordem porque o Bastião não possui rótulo de NPC.

## 2. NPCs, funções e falas

Cada NPC tem nome próprio, mapa, facção opcional, uma função entre loja, cura, orientação, reparo e treino, além de saudação, duas dicas e despedida curtas em `data/npcs.json`.

| ID | Nome | Mapa | Facção | Função | Itens à venda |
| --- | --- | --- | --- | --- | --- |
| `mercador_vilarejo` | Téo Raiz | Vilarejo | — | loja | Vida P, Energia P e equipamentos comuns |
| `curandeira_vilarejo` | Alma Serena | Vilarejo | — | cura | Vida e Energia P/M |
| `guia_vilarejo` | Elio Ressonante | Vilarejo | — | orientação | — |
| `cacador_bosque` | Breno Sussurro | Bosque | Filhos de Kael-Vandar | treino | Vida e Energia P |
| `coletora_clareira` | Mira Ancestral | Clareira | Filhos de Kael-Vandar | treino | Energia P/M |
| `druida_clareira` | Elowen das Raízes | Clareira | Filhos de Kael-Vandar | cura | Vida M, Energia M e antídoto |
| `mestre_mineiro` | Dário Lápis | Minas | Consórcio dos Ferreiros de Sílica | treino | — |
| `ferreira_minas` | Bruna Sílica | Minas | Consórcio dos Ferreiros de Sílica | reparo | Equipamentos comuns |
| `mercadora_caravana` | Zaina Ventania | Cruzamento | Consórcio dos Ferreiros de Sílica | loja | Todos os consumíveis e equipamentos comuns |
| `ferreiro_cruzamento` | Otto Ventania | Cruzamento | Consórcio dos Ferreiros de Sílica | reparo | Equipamentos comuns |
| `curandeira_cruzamento` | Lina Ventosa | Cruzamento | — | cura | Vida e Energia M/G |
| `herborista_pantano` | Iara Névoa | Pântano | Filhos de Kael-Vandar | treino | Vida e Energia M/G e antídoto |
| `mercador_oasis_esmeralda` | Rami Esmeralda | Oásis | — | loja | Vida e Energia M/G e antídoto |
| `curandeira_oasis_esmeralda` | Safa Miragem | Oásis | — | cura | Vida e Energia M/G |
| `bazar_oasis_esmeralda` | Nadir do Bazar | Oásis | — | loja | Todos os consumíveis e equipamentos comuns |
| `mercador_cidade_baixa_de_luminor` | Cassius Vítreo | Cidade Baixa | Culto do Crepúsculo Vítreo | loja | Vida G, Energia G e antídoto |
| `orientacao_bastiao_celeste` | Aurea Véu | Bastião | Ordem do Véu Dourado | orientação | — |

## 3. Preços das lojas

Os preços são por unidade e repetem a proposta do documento 14. Cura e reparo identificam funções; nenhum preço adicional de serviço foi criado neste documento.

| Item | Efeito | Preço |
| --- | --- | ---: |
| Poção de Vida Pequena | Restaura 150 de vida | 25 Eteritas |
| Poção de Vida Média | Restaura 500 de vida | 100 Eteritas |
| Poção de Vida Grande | Restaura 1.200 de vida | 250 Eteritas |
| Poção de Energia Pequena | Restaura 60 de energia | 20 Eteritas |
| Poção de Energia Média | Restaura 150 de energia | 80 Eteritas |
| Poção de Energia Grande | Restaura 300 de energia | 200 Eteritas |
| Antídoto | Remove veneno | 60 Eteritas |

Todas as poções e o antídoto têm recarga comum de 10 segundos. `lamina_ressonante`, `visao_do_veu`, `manto_de_silica`, `passo_da_bruma`, `anel_de_eco` e `amuleto_prismatico`, sempre comuns e de nível 1, custam 100 Eteritas cada onde oferecidos.

## 4. Tutorial e campanha principal

O tutorial `tutorial_ressonancia` começa com Elio no Vilarejo. O jogador deve treinar no Círculo de Ressonância até o nível 5; o objetivo de visitar o Bosque conduz à saída correta sem criar um objetivo letal para o eco de treino.

Os capítulos aceitam os requisitos de acesso de `viagem.json`: em particular, Guardião exige nível 8 e Colosso, 15, ainda que seus capítulos comecem nos níveis iniciais das respectivas zonas.

| Capítulo | Nome | Nível | Conclusão principal | XP / Eteritas |
| --- | --- | ---: | --- | ---: |
| 1 | Sussurros na Bruma | 5 | Derrotar o Guardião dos Sussurros | 500 / 50 |
| 2 | A Seiva Enfraquecida | 8 | Restaurar a seiva com Elowen | 650 / 60 |
| 3 | O Coração da Escavação | 10 | Derrotar o Colosso de Lápis | 1.000 / 100 |
| 4 | Veneno sob a Névoa | 20 | Conter a toxina com Iara | 1.500 / 140 |
| 5 | Ecos dos Sepultados | 26 | Investigar a cinza ancestral | 2.000 / 180 |
| 6 | A Rainha do Solstício | 30 | Derrotar a Rainha | 3.000 / 250 |
| 7 | A Tempestade Desperta | 37 | Encontrar a origem da sobrecarga | 4.000 / 320 |
| 8 | Ossos que Recordam | 44 | Recuperar a visão da Fratura | 5.000 / 400 |
| 9 | Luminor em Ruínas | 50 | Investigar os fragmentos do ritual | 6.500 / 500 |
| 10 | O Juramento do Trovão | 56 | Derrotar o Arconte | 8.000 / 700 |
| 11 | Aurora após o Silêncio | 70 | Derrotar o Coração do Vazio e falar com Aurea | 10.000 / 1.000 |

- A vitória sobre o Colosso no capítulo 3 atende ao portão do Deserto; a vitória sobre o Arconte no capítulo 10 atende aos portões do Bastião e do Abismo.
- **Final:** após destruir o Coração do Vazio, o jogador retorna a Aurea. A aurora sobre Aethelgard encerra formalmente a campanha e deixa o mundo em um novo começo.
- Tutorial e campanha concedem, uma única vez, 42.250 XP e 3.700 Eteritas no total, além de consumíveis; não concedem atributos ou equipamentos.

## 5. Missões de facção

Cada facção possui três missões únicas e encadeadas, com objetivos de combate, coleta, conversa e visita. As recompensas são apenas XP, Eteritas e consumíveis simples.

| Facção | Missões e níveis | XP total | Eteritas totais |
| --- | --- | ---: | ---: |
| Filhos de Kael-Vandar | `filhos_01_bosque_saudavel` (5), `filhos_02_seiva_viva` (8), `filhos_03_aguas_limpas` (20) | 1.150 | 125 |
| Consórcio dos Ferreiros de Sílica | `consorcio_01_engrenagens` (10), `consorcio_02_rota_segura` (16), `consorcio_03_vidro_util` (28) | 1.550 | 180 |
| Ordem do Véu Dourado | `ordem_01_juramento` (62), `ordem_02_tempestade_contida` (62), `ordem_03_luz_no_abismo` (70) | 4.100 | 410 |
| Culto do Crepúsculo Vítreo | `culto_01_oferta_vitrea` (50), `culto_02_forma_perfeita` (58), `culto_03_essencia_eterna` (80) | 4.600 | 460 |

## 6. Missões diárias e economia

Cada diária pode ser concluída uma vez por personagem a cada reinício às 00:00 UTC. Elas não entregam itens, materiais, equipamentos ou atributos.

| Diária | Nível | Objetivos | XP | Eteritas |
| --- | ---: | --- | ---: | ---: |
| `diaria_folhas_do_bosque` | 5 | Matar 8 raposas e coletar 2 folhas | 100 | 15 |
| `diaria_esporos_do_pantano` | 20 | Matar 10 salamandras e coletar 3 esporos | 300 | 25 |
| `diaria_fragmentos_de_luminor` | 50 | Matar 12 cultistas e coletar 4 fragmentos | 800 | 50 |

As três somam apenas **1.200 XP e 90 Eteritas por dia**. Esse valor é pequeno diante da meta de 5.000 para troca de classe e não altera as taxas de abate, venda, refino ou progressão offline do documento 14.

## 7. Validação

- A validação pontual em memória confirmou IDs únicos, mapas, facções, monstros, itens, NPCs, preços, níveis, pré-requisitos sem ciclos, cinco chefes na campanha, 11 zonas, três missões por facção e o limite diário.
- `node scripts/validar-dados.mjs` foi executado, mas o arquivo não existe (`MODULE_NOT_FOUND`). Nenhum script foi criado porque a tarefa proíbe código novo; a verificação pontual acima foi usada sem modificar os dados existentes.
