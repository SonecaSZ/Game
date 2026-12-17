# 10 - Refino, Gemas e Recompensas Diárias

## 1. Regras Gerais

- Refino, gemas e fusões são operações online, manuais, fora de combate e em mapa seguro, sempre validadas pelo servidor.
- Nível de refino, encaixes e gemas pertencem à `instancia_id` do equipamento e acompanham o item em trocas, mercado e correio.
- Aumentos de vida ou energia máxima não restauram a parcela adicionada. Os limites totais de crítico e esquiva de `data/inventario.json` continuam valendo.

## 2. Refino de Equipamentos

Cada equipamento possui refino de 0 a 10. Para o refino atual `r`, de 0 a 9, a próxima operação exige:

```text
custo_eteritas = 50 * nivel_item, se r + 1 <= 5
custo_eteritas = 100 * nivel_item * (r + 1), se r + 1 >= 6
custo_materiais_comuns = 2 * (r + 1)
```

Materiais comuns de monstros ou profissões podem ser combinados livremente. Materiais raros e exclusivos de chefes não são usados no refino.

| Refino de destino | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Chance de sucesso | 100% | 100% | 100% | 90% | 90% | 80% | 80% | 70% | 60% | 50% |

- O servidor valida item, nível, saldo e materiais antes da rolagem. Sucesso aumenta o refino em 1; falha mantém item e refino atuais.
- Toda tentativa válida consome Eteritas e materiais. Não há destruição, perda de refino, encaixes ou gemas.
- Para cada bônus original `b`, o refino `r` multiplica o bônus por `1 + 0,05 * r`: bônus inteiros usam `piso`; crítico e esquiva percentuais usam arredondamento para duas casas decimais.

## 3. Encaixes e Gemas

| Raridade | Encaixes |
| --- | ---: |
| `comum` | 0 |
| `incomum` | 1 |
| `raro` | 2 |
| `epico` | 3 |

Gemas são materiais empilháveis de até 99 por `item_id`, com tiers de 1 a 3. Cada equipamento aceita no máximo uma gema de cada tipo. Inserir consome a gema; substituir ou remover devolve a gema anterior e exige espaço no inventário.

| Tipo | ID no tier `t` | Bônus por equipamento de nível `n` |
| --- | --- | --- |
| Lâmina | `gema_de_lamina_t<t>` | `ataque_fisico = maximo(1; piso(0,2 * n * t))` |
| Arcano | `gema_de_arcano_t<t>` | `ataque_arcano = maximo(1; piso(0,2 * n * t))` |
| Guarda | `gema_de_guarda_t<t>` | `defesa = maximo(1; piso(0,1 * n * t))` |
| Vida | `gema_de_vida_t<t>` | `vida_maxima = maximo(1; piso(n * t))` |
| Energia | `gema_de_energia_t<t>` | `energia_maxima = maximo(1; piso(0,5 * n * t))` |

Os bônus das gemas são somados depois do refino, sem sofrer seu multiplicador. Gemas não alteram fórmulas de dano bruto, intervalos ou recargas.

## 4. Fusão de Gemas

- Três gemas com o mesmo tipo e tier produzem uma gema do mesmo tipo no tier seguinte, até o tier 3.
- A fusão tem 100% de sucesso e custa `500 * tier_atual` Eteritas.
- O servidor consome as três gemas e o custo somente após validar a operação e a capacidade do inventário.

## 5. Recompensas Diárias

- Desbloqueadas no nível 5, com renovação às 00:00 UTC pelo relógio do servidor e uma retirada por personagem por dia.
- O ciclo possui 7 dias. Dias ausentes não acumulam retiradas nem avançam o ciclo; a próxima retirada concede sempre a recompensa do dia pendente.
- A retirada é manual e online. O Descanso Ressonante não retira nem duplica recompensas diárias.

| Dia do ciclo | Eteritas | Gemas tier 1 |
| ---: | ---: | ---: |
| 1 | 100 | — |
| 2 | 150 | — |
| 3 | 200 | 1 |
| 4 | 250 | — |
| 5 | 300 | 1 |
| 6 | 400 | — |
| 7 | 500 | 2 |

- Cada gema diária tem tipo escolhido pelo servidor com igual probabilidade entre Lâmina, Arcano, Guarda, Vida e Energia.
- Eteritas e gemas ficam registradas como recompensa pendente até a entrega completa. Itens vão ao inventário ou correio do sistema; saldo ou correio cheio não apaga nem duplica a recompensa.
- Após o dia 7, uma nova retirada elegível reinicia o ciclo no dia 1.

## 6. Persistência

O servidor persiste refino e encaixes por `instancia_id`, estoque de gemas, dia do ciclo, última data de retirada e recompensas pendentes. O cliente não informa sucesso, tipo de gema, custo confirmado ou conclusão de qualquer operação.

O equivalente estruturado está em `data/refino.json`.
