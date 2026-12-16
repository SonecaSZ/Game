# 14 — Economia e balanceamento (proposta)
> Nenhum JSON foi alterado; aplicar somente após aprovação. Valores reproduzíveis com `node scripts/simular-economia.mjs` (ou `--json`).
**Premissas:** 300 abates/h (12 s incluindo combate, deslocamento e respawn), maior comum de nível ≤ personagem, drops atuais (25% material; 5% equipamento), sem grupo/chefe/mercado/diárias; 10% da receita bruta reservada para poções.
**XP 1–100:** o script calcula todos os níveis; 1–4 usa a proposta de 10 XP/golpe e 1.800 golpes/h no treino, 5–99 usa `piso(20+10*n)` por abate, e 100 não exige XP; recorte:
| Nv. | Alvo (nv.) | Abates atuais | Horas atuais | Abates propostos | Horas propostas |
|---:|---|---:|---:|---:|---:|
| 20 | salamandra_venenosa (20) | 96 | 0,32 | 96 | 0,32 |
| 59 | sentinela_de_bronze (56) | 306 | 1,02 | 306 | 1,02 |
| 69 | sentinela_de_bronze (56) | 417 | 1,39 | 363 | 1,21 |
| 74 | devorador_prismatico (74) | 366 | 1,22 | 297 | 0,99 |
| 90 | devorador_prismatico (74) | 539 | 1,80 | 360 | 1,20 |
| 99 | devorador_prismatico (74) | 652 | 2,17 | 395 | 1,32 |
**Diagnóstico e ajuste mínimo:** passa de 1 h/nível no 59 e piora após o 74, quando o maior XP comum fica fixo em 760; manter 1–59 e, só em 60–99, trocar o requisito por `183000 + 3000*(n-60)` (99: 495.000→300.000 XP; 2,17→1,32 h).
**Fontes de Eterita:** crédito direto por abate comum `máx(1,piso((n+5)/10))` e chefe `20×` esse valor (nunca drop no chão); NPC compra materiais e equipamentos, com treino e mercado entre jogadores sem criar moeda.
**Preços propostos:** NPC compra equipamento por `máx(1,piso(nível_item*multiplicador_raridade/3))`, material exclusivo de chefe por `20*nível_chefe` (200/360/720/1280/1600) e gema T1/T2/T3 por 100/200/300; equipamento comum nível 1 vendido por 100.
**Materiais comuns, valor de compra pelo NPC:** folha_luminescente 2; seiva_ressonante 2; lapis_bruto 4; esporo_de_nevoa 7; cinza_ancestral 9; vidro_solar 9; magnetita_carregada 13; osso_petrificado 15; fragmento_vitreo 17; bronze_tempestuoso 18; fragmento_do_vazio 24.
| Meta simulada | Farm | Bruta/h | Líquida/h | Tempo |
|---|---|---:|---:|---:|
| Criar clã: 1.000 no nível 20 | salamandra_venenosa (20) | 1.227,90 | 1.105,11 | **0,90 h (54 min)** |
| Trocar classe: 5.000 no nível 30 | escorpiao_de_vidro (28) | 1.724,70 | 1.552,23 | **3,22 h (3 h 13 min)** |
**Refino +1 a +5:** para esses cinco destinos, propor `50*nível_item` por tentativa, sem `(r+1)`; manter chances, materiais `2*(r+1)` e refinos +6 a +10; tabela para item 20 farmando no 20, incluindo falhas e valor dos materiais reservados:
| Destino | Chance | Materiais esperados | Custo esperado atual→proposto | Tempo atual→proposto |
|---:|---:|---:|---:|---:|
| +1 | 100% | 2 | 2.000→1.000 | 1,82→**0,92 h** |
| +2 | 100% | 4 | 4.000→1.000 | 3,64→**0,93 h** |
| +3 | 100% | 6 | 6.000→1.000 | 5,47→**0,94 h** |
| +4 | 90% | 8,89 | 8.889→1.111 | 8,10→**1,06 h** |
| +5 | 90% | 11,11 | 11.111→1.111 | 10,12→**1,08 h** |
**Offline:** propor **60%** da referência online de XP, drops comuns e Eterita, após 60 s e com teto de 8 h (4,8 h equivalentes); sem chefes/mercado, mantendo o coeficiente atual e explicitando sua aplicação à nova moeda de abate.
**Consumíveis/estoques propostos:** Vida P/M/G restaura 150/500/1.200 e custa 25/100/250; Energia P/M/G restaura 60/150/300 e custa 20/80/200; antídoto custa 60; poções têm recarga comum de 10 s. Vendem: mercador_vilarejo (Vida/Energia P, equipamento comum nv.1); curandeira_vilarejo (Vida/Energia P/M); cacador_bosque (Vida/Energia P); coletora_clareira (Energia P/M); druida_clareira (Vida/Energia M, antídoto); ferreira_minas e ferreiro_cruzamento (equipamento comum nv.1); mercadora_caravana (todas as poções, antídoto, equipamento comum nv.1); curandeira_cruzamento (Vida/Energia M/G); herborista_pantano (Vida/Energia M/G, antídoto). Sem vendas: guia_vilarejo e mestre_mineiro.
