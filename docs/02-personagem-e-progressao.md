# 02 - Personagem e Progressão

## 1. Papel do Jogador

O jogador controla um **Ressonante**, um aventureiro capaz de usar um ressonador de bolso para atravessar a Névoa Prismática e absorver pequenos fragmentos de Éter sem perder a própria identidade. Essa capacidade explica o crescimento por experiência, o descanso produtivo e o retorno seguro após uma derrota.

Todos começam com a mesma função de **aventureiro**. Não há classes nem facções jogáveis na criação: as facções descritas em `01-mundo-e-historia.md` são inicialmente forças narrativas do mundo. Classes, caso sejam introduzidas, pertencem à etapa 13 do `PLANO.md` e não alteram as regras desta etapa.

## 2. Criação do Personagem

Cada conta possui inicialmente **3 espaços de personagem**. Na criação, o jogador define:

- **Nome:** de 3 a 16 caracteres, único no servidor, permitindo letras, números, espaços simples, hífen e apóstrofo; o nome não pode começar ou terminar com espaço.
- **Aparência:** silhueta, tons de pele, cabelo, roupa inicial e cor do ressonador.
- **Paleta alternativa:** conjunto de cores desbloqueado desde o início, apenas cosmético.

O catálogo inicial possui 2 silhuetas, 3 tons de pele, 3 cabelos, 3 roupas, 3 cores de ressonador e a paleta alternativa; os IDs estão em `data/personagem.json`.

Aparência, nome e cor do ressonador não concedem bônus. O personagem nasce em `vilarejo_raiz_serena`, com os quatro atributos básicos em 5, nível 1, experiência total 0 e nenhum ponto de atributo pendente.

## 3. Atributos Básicos

| ID | Nome | Função principal |
| --- | --- | --- |
| `forca` | Força | Aumenta o ataque físico. |
| `agilidade` | Agilidade | Contribui para ataque físico, defesa, crítico e esquiva. |
| `intelecto` | Intelecto | Aumenta o ataque arcano e a energia máxima. |
| `vitalidade` | Vitalidade | Aumenta a vida máxima e a defesa. |

- Cada nível concede **3 pontos de atributo**.
- Os pontos podem ser acumulados e distribuídos fora de combate.
- Não há redistribuição gratuita nesta etapa.
- Pontos ainda não distribuídos não impedem subir de nível nem acumular recompensas offline.
- Aumentar Vitalidade ou Intelecto eleva apenas o valor máximo de vida ou energia; não restaura gratuitamente a parcela adicionada.

## 4. Atributos Derivados

As fórmulas abaixo definem os **valores básicos**, sem bônus de equipamentos, habilidades, consumíveis ou efeitos temporários. `piso(x)` significa arredondar para baixo.

| ID | Fórmula básica |
| --- | --- |
| `vida_maxima` | `100 + 10 * nivel + 12 * vitalidade` |
| `energia_maxima` | `50 + 2 * nivel + 5 * intelecto` |
| `ataque_fisico` | `5 + 3 * forca + agilidade` |
| `ataque_arcano` | `5 + 3 * intelecto` |
| `defesa` | `2 + 2 * vitalidade + piso(agilidade / 2)` |
| `critico_percentual` | `minimo(30; 5 + 0,2 * agilidade)` |
| `esquiva_percentual` | `minimo(20; 0,1 * agilidade)` |

O crítico básico é limitado a 30% e a esquiva básica a 20%. Equipamentos e habilidades usarão regras próprias, sem alterar estas fórmulas de referência.

**Exemplo no nível 1:** com Força 5, Agilidade 5, Intelecto 5 e Vitalidade 5, o personagem possui 170 de vida máxima, 77 de energia máxima, 25 de ataque físico, 20 de ataque arcano, 14 de defesa, 6% de crítico e 0,5% de esquiva.

## 5. Níveis e Experiência

- **Nível mínimo:** 1.
- **Nível máximo:** 100.
- A experiência é acumulada em `experiencia_total`; o cliente apenas exibe os valores confirmados pelo servidor.
- Ao alcançar experiência suficiente, o servidor aplica todos os níveis conquistados de uma só vez e concede 3 pontos por nível.
- No nível 100, a experiência deixa de ser acumulada, mas drops e recursos comuns continuam disponíveis.

Para um personagem no nível atual `n`, entre 1 e 99:

```text
experiencia_para_proximo_nivel(n) = 50 * n^2 + 50 * n, se n < 60
experiencia_para_proximo_nivel(n) = 183000 + 3000 * (n - 60), se 60 <= n < 100
```

A experiência total mínima necessária para alcançar o nível `L` é:

```text
experiencia_total_minima(L) = piso(50 * L * (L^2 - 1) / 3), se L <= 60
experiencia_total_minima(L) = 3599000 + 183000 * (L - 60) + 1500 * (L - 60) * (L - 61), se L > 60
```

| Nível alcançado | EXP total mínima | EXP para o nível seguinte |
| ---: | ---: | ---: |
| 1 | 0 | 100 |
| 2 | 100 | 300 |
| 5 | 2.000 | 1.500 |
| 10 | 16.500 | 5.500 |
| 50 | 2.082.500 | 127.500 |
| 99 | 12.959.000 | 300.000 |
| 100 | 13.259.000 | — |

## 6. Treino Inicial em Raiz Serena

O **Círculo de Ressonância** de `vilarejo_raiz_serena` permite criar ecos de treino não letais. Eles ensinam ataque automático e coleta de recompensas sem introduzir monstros hostis na área segura.

- Disponível do nível 1 até o início do nível 5.
- Concede **10 XP por ataque básico válido**, respeitando o intervalo de 2 segundos, sem drops, moedas ou recursos.
- Não causa morte e não pode ser usado para ganhar experiência após alcançar o nível 5.
- Ao alcançar o nível 5, o jogador é orientado a seguir para `bosque_dos_sussurros`.
- O treino pode funcionar offline pela mesma regra geral de descanso, até o limite do nível 5.

Os níveis indicados nos mapas continuam sendo faixas de progressão recomendada. O treino inicial garante que o personagem chegue à faixa do primeiro mapa de combate sem precisar enfrentar criaturas de nível 5 ainda no nível 1.

## 7. Ataque e Coleta Automáticos

### Ataque automático

- Pode ser ativado ou desativado pelo jogador durante o jogo online.
- O servidor procura o alvo hostil válido mais próximo em um raio de **6 tiles**.
- Um alvo escolhido manualmente tem prioridade enquanto estiver válido e ao alcance.
- Sem alvo válido, o personagem permanece em espera; ele não atravessa a Névoa nem muda de mapa sozinho.
- No corte jogável, o personagem não se aproxima automaticamente: o jogador o posiciona e o ataque começa quando o alvo está no alcance.
- Jogadores nunca são escolhidos automaticamente.
- Em áreas seguras, apenas ecos de treino podem ser selecionados.
- Chefes podem ser enfrentados com ataque automático online, mas não entram na simulação offline.

### Coleta automática

- Recolhe somente drops pertencentes ao personagem em um raio de **4 tiles**.
- O servidor valida propriedade, distância e existência do item antes da coleta.
- Drops de outros jogadores nunca são recolhidos.
- Regras de grupo, capacidade de inventário e categorias detalhadas de itens serão definidas em seus próprios documentos.

## 8. Descanso Ressonante e Progressão Offline

O ressonador registra o ritmo de combate ou coleta do personagem. Após a desconexão, o servidor calcula um resumo agregado chamado **Descanso Ressonante**, sem simular cada ataque individualmente.

### Condições

- A progressão offline completa é desbloqueada no nível 5; antes disso, somente o treino inicial pode ser acumulado.
- O descanso começa **60 segundos após** a última conexão válida.
- O limite máximo acumulável é de **8 horas por desconexão**.
- O servidor usa os atributos, equipamentos e o último mapa comum válido registrados na desconexão.
- A referência de desempenho considera até **300 segundos** da atividade online válida mais recente e exige ao menos 30 segundos e um resultado; sem referência suficiente, usa 1.800 golpes/h no treino ou 300 abates/h no combate comum.
- O rendimento offline equivale a **60%** da referência online de combate ou coleta. Drops usam quantidade esperada agregada, com uma única rolagem para cada fração restante, sem rolar cada abate.
- Trocar de personagem não duplica descanso: cada personagem possui seu próprio registro, mas uma mesma conta conectada interrompe novas escritas concorrentes por meio de uma única sessão ativa.

### O que pode ser acumulado

- Experiência de monstros comuns do mapa registrado.
- Drops comuns permitidos nesse mapa.
- Experiência e recursos comuns de coleta, quando o sistema de profissões estiver disponível.
- Experiência de treino até o nível 5, quando o treino for a atividade registrada.

### O que não pode ser acumulado

- Progresso de chefes, eventos ou encontros exclusivos.
- Drops exclusivos de chefes ou eventos.
- Recursos raros de coleta.
- Recompensas de outros jogadores ou qualquer resultado originado pelo cliente.

O personagem **não morre offline**. Ao reconectar, recebe um relatório com duração, experiência, níveis, pontos pendentes, itens e recursos obtidos. A simulação é interrompida no nível 100 para experiência, mas os demais ganhos comuns podem continuar até o limite de 8 horas.

## 9. Derrota e Retorno

Uma derrota online interrompe o ataque e a coleta automáticos. Após **10 segundos**, o personagem retorna ao último mapa seguro visitado com vida e energia cheias.

- Não há perda de nível, experiência total, atributos ou itens.
- Não há derrota durante o Descanso Ressonante.
- Ataque e coleta precisam ser reativados após o retorno.
- O último mapa seguro válido é registrado pelo servidor; o ponto inicial é `vilarejo_raiz_serena`.

## 10. Autoridade do Servidor e Persistência

O servidor é a única fonte válida para nome, aparência confirmada, nível, experiência, atributos, pontos pendentes, posição, vida, energia, recompensas e duração do descanso. O cliente envia intenções, como distribuir pontos ou alternar o modo automático, e nunca informa resultados de combate ou recompensas.

Devem ser persistidos, no mínimo:

- Identidade e aparência do personagem.
- Nível, experiência total e atributos distribuídos.
- Pontos pendentes e valores atuais de vida e energia.
- Mapa atual, último mapa seguro e último mapa comum válido.
- Configurações de ataque e coleta automáticos.
- Momento da desconexão, atividade de referência e relatório de descanso pendente.

Os detalhes de dano, acerto, velocidade de ataque, habilidades, monstros, equipamentos e profissões serão definidos nos documentos seguintes. O equivalente estruturado destas regras está em `data/personagem.json`.
