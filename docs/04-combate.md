# 04 - Combate

## 1. Escopo

- Combate em tempo real, sem turnos, entre personagens e inimigos controlados pelo servidor.
- O servidor valida alvo, distância, linha de visão, custo, recarga, acerto, dano e recompensas; o cliente apenas envia intenções e exibe resultados confirmados.
- Jogadores não são alvos do ataque automático. PvP não faz parte deste documento.
- Atributos, progressão, automação, derrota do personagem e fórmulas de dano bruto das skills continuam definidos em `02-personagem-e-progressao.md` e `03-skills.md`.

## 2. Tempo e Estado de Combate

| Regra | Valor |
| --- | ---: |
| Atualização do servidor | 1 tick a cada 100 ms |
| Intervalo do ataque básico | 2 segundos |
| Ações de ataque por personagem | no máximo 1 por tick |
| Saída de combate sem atividade | 5 segundos |

- O personagem entra em combate ao executar ou receber um ataque hostil válido, mesmo que o ataque erre.
- O estado termina após 5 segundos sem ataques válidos executados ou recebidos. Derrota e troca de mapa também encerram o combate.
- Recargas usam o relógio do servidor. Uma execução válida consome o custo e inicia a recarga mesmo se errar; uma ação inválida não consome energia nem inicia recarga.
- Pontos de atributo só podem ser distribuídos fora desse estado, conforme o documento de personagem.

## 3. Distância e Linha de Visão

A distância em tiles entre duas posições é:

```text
distancia = maximo(absoluto(x1 - x2); absoluto(y1 - y2))
```

Assim, os oito tiles vizinhos estão a distância 1. O alvo deve estar no alcance da ação e no mesmo mapa. Skills que exigem linha de visão não atravessam obstáculos; deslocamentos respeitam os limites do mapa.

## 4. Ataque Básico e Automação

| ID | Dano | Alcance | Custo | Intervalo | Dano bruto |
| --- | --- | ---: | ---: | ---: | --- |
| `ataque_basico` | físico | 1 tile | 0 | 2 s | `piso(ataque_fisico)` |

- O ataque básico não possui nível mínimo nem recarga de skill; seu intervalo é próprio e não altera as recargas das skills.
- Usar uma skill não reinicia o intervalo do ataque básico.
- A seleção de alvos usa o raio de 6 tiles e as demais regras de `personagem.ataque_automatico`.
- No modo automático, o servidor tenta a skill utilizável de maior nível mínimo, respeitando custo, recarga, alcance e alvo. Sem skill utilizável, usa o ataque básico quando seu intervalo estiver concluído.
- Sem ação utilizável, o personagem permanece em espera e não muda de mapa automaticamente.

## 5. Resolução de um Ataque

A ordem de resolução é:

1. Validar execução, alvo e calcular o dano bruto da ação.
2. Fazer uma única rolagem de acerto, que já inclui a esquiva do alvo.
3. Em caso de acerto, verificar crítico.
4. Aplicar mitigação, escudo e dano à vida.
5. Aplicar efeitos posteriores, como a cura de `golpe_de_vigor`, usando o dano efetivo.

As rolagens são números `r` tais que `0 <= r < 100`, gerados pelo servidor. O ataque acerta quando `r < chance_acerto_percentual`:

```text
chance_acerto_percentual = maximo(5; minimo(100; 95 - esquiva_percentual_do_alvo))
```

Não há uma segunda rolagem de esquiva. Um erro não causa dano, não ativa cura baseada em dano e não concede recompensas.

Em um acerto, o ataque é crítico quando uma nova rolagem for menor que `critico_percentual` do atacante, limitado entre 0% e 100%. O crítico usa multiplicador 1,5:

```text
dano_apos_critico = piso(dano_bruto * 1,5)
```

Sem crítico, `dano_apos_critico = dano_bruto`. O crítico não altera custo, recarga nem a fórmula original de dano bruto.

## 6. Mitigação

Os danos físico e arcano usam a defesa do alvo nesta etapa; não há resistências separadas. A fórmula é:

```text
dano_apos_mitigacao = maximo(1; piso(dano_apos_critico * 100 / (100 + maximo(0; defesa_do_alvo))))
```

- A redução equivalente é `defesa / (100 + defesa)` para defesa positiva.
- Defesa negativa é tratada como zero.
- Todo acerto causa pelo menos 1 de dano após a mitigação.

## 7. Ataques em Área, Escudos e Cura

- Skills em área calculam o dano bruto separadamente para cada alvo, mas consomem energia e iniciam recarga apenas uma vez.
- Acerto e crítico são rolados independentemente por alvo. A ordem de seleção dos alvos válidos é da menor para a maior distância; em empate, vale o menor ID interno atribuído pelo servidor.
- Escudos absorvem dano depois da mitigação e antes da vida. O escudo mais antigo é consumido primeiro; regras de substituição de uma mesma skill continuam valendo.
- O dano à vida é limitado à vida restante. `dano_efetivo` é a soma do dano absorvido pelos escudos e do dano realmente retirado da vida, sem contar excesso.
- A cura de `golpe_de_vigor` usa esse `dano_efetivo` e não pode ultrapassar a vida máxima. Erros e ataques sem dano efetivo não curam.

## 8. Recuperação Natural

| Estado | Vida | Energia |
| --- | --- | --- |
| Em combate | sem regeneração natural | 5 por segundo |
| Fora de combate | 5% da vida máxima por segundo | 5 por segundo |

A recuperação é aplicada pelo servidor uma vez por segundo, sem ultrapassar os máximos. A parcela de vida por segundo é `maximo(1; piso(0,05 * vida_maxima))`. Aumentos de vida ou energia máxima continuam sem restaurar gratuitamente a parcela adicionada.

## 9. Morte e Recompensas

- Um monstro morre ao chegar a 0 de vida. O servidor processa sua morte uma única vez, remove-o como alvo válido e registra experiência e drops devidos.
- Experiência e tabelas de recompensa dos monstros serão definidas em `05-monstros.md`; propriedade e regras de drops serão detalhadas no documento de inventário, equipamentos e drops.
- Recompensas não são geradas pelo cliente nem duplicadas por ataques simultâneos.
- A derrota do personagem segue exclusivamente as regras de `02-personagem-e-progressao.md`, incluindo retorno após 10 segundos e ausência de perda de experiência ou itens.

## 10. Descanso Ressonante

O Descanso Ressonante não executa ticks nem rolagens individuais. O servidor usa a referência online e as regras agregadas já definidas em `personagem.progressao_offline`, com rendimento de 60%, sem simular chefes e sem derrota offline. As fórmulas deste documento orientam a referência online, mas não criam ganho offline adicional.

O equivalente estruturado destas regras está em `data/combate.json`.
