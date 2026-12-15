# 06 - Inventário, Equipamentos e Drops

## 1. Inventário

- Cada personagem possui 30 espaços de inventário e 6 espaços de equipamento, todos persistidos pelo servidor.
- Materiais ocupam 1 espaço por pilha de até 99 unidades. Cada equipamento ocupa 1 espaço e não empilha.
- Equipamentos possuem `instancia_id` único; materiais empilham por `item_id`. O cliente nunca cria, move, descarta ou confirma itens sem validação do servidor.
- O personagem começa sem equipamentos e sem itens. Derrotas não removem itens, conforme `02-personagem-e-progressao.md`.

## 2. Equipamentos

| Espaço | Item base (`item_id`) | Bônus |
| --- | --- | --- |
| `arma` | Lâmina Ressonante (`lamina_ressonante`) | ataque físico e arcano |
| `elmo` | Visão do Véu (`visao_do_veu`) | defesa e energia máxima |
| `peitoral` | Manto de Sílica (`manto_de_silica`) | defesa e vida máxima |
| `botas` | Passo da Bruma (`passo_da_bruma`) | esquiva percentual |
| `anel` | Anel de Eco (`anel_de_eco`) | crítico percentual |
| `amuleto` | Amuleto Prismático (`amuleto_prismatico`) | vida e energia máximas |

- Todo equipamento exige `nivel >= nivel_item`; `nivel_item` é igual ao nível do monstro que o originou. Não há restrição de classe.
- Equipar ou trocar itens só é permitido fora de combate. O item novo sai do inventário e o antigo, se houver, retorna ao espaço liberado.
- Desequipar exige um espaço livre no inventário. Aumentar vida ou energia máxima por equipamento não restaura a parcela adicionada; remover o item limita os valores atuais aos novos máximos.
- Os bônus não alteram as fórmulas básicas de `personagem.atributos.derivados`: o servidor calcula primeiro a base e depois soma os bônus dos itens equipados.

## 3. Raridade e Bônus

| Raridade | Peso | Multiplicador `m` |
| --- | ---: | ---: |
| `comum` | 70 | 1 |
| `incomum` | 20 | 1,25 |
| `raro` | 8 | 1,6 |
| `epico` | 2 | 2 |

Para um item de nível `n`, os bônus por espaço são:

| Espaço | Fórmulas dos bônus |
| --- | --- |
| `arma` | `ataque_fisico = maximo(1; piso(n * m))`; `ataque_arcano = maximo(1; piso(n * m))` |
| `elmo` | `defesa = maximo(1; piso(0,4 * n * m))`; `energia_maxima = maximo(1; piso(n * m))` |
| `peitoral` | `defesa = maximo(1; piso(0,8 * n * m))`; `vida_maxima = maximo(1; piso(4 * n * m))` |
| `botas` | `esquiva_percentual = minimo(10; 0,05 * n * m)` |
| `anel` | `critico_percentual = minimo(15; 0,08 * n * m)` |
| `amuleto` | `vida_maxima = maximo(1; piso(2 * n * m))`; `energia_maxima = maximo(1; piso(2 * n * m))` |

O crítico total, incluindo base e equipamentos, é limitado a 45%; a esquiva total é limitada a 30%. Os demais bônus não possuem limite adicional nesta etapa. Nenhum item altera intervalo de ataque, recarga ou fórmulas de dano bruto.

## 4. Geração de Equipamento Aleatório

Ao obter `equipamento_aleatorio`, o servidor:

1. Define `nivel_item` como o nível do monstro derrotado.
2. Escolhe um dos 6 itens base com igual probabilidade.
3. Escolhe a raridade pelos pesos da tabela, renormalizando os pesos quando houver raridade mínima.
4. Calcula os bônus, gera `instancia_id` único e entrega o item ao proprietário do drop.

Drops de monstros comuns não possuem raridade mínima. Drops de chefes exigem raridade mínima `raro`, resultando em 80% de raro e 20% de épico após a renormalização.

## 5. Materiais e Tabelas de Drops

Cada morte comum executa uma rolagem: 70% de nenhum item, 25% de 1 material do mapa e 5% de 1 equipamento aleatório. “Comum” no nome da tabela identifica a origem do monstro, não a raridade do equipamento.

| Tabela (`tabela_drops_id`) | Mapa | Material (`item_id`) |
| --- | --- | --- |
| `drops_comuns_bosque_dos_sussurros` | `bosque_dos_sussurros` | `folha_luminescente` |
| `drops_comuns_clareira_ancestral` | `clareira_ancestral` | `seiva_ressonante` |
| `drops_comuns_minas_de_lapis` | `minas_de_lapis` | `lapis_bruto` |
| `drops_comuns_pantano_das_sombras` | `pantano_das_sombras` | `esporo_de_nevoa` |
| `drops_comuns_catacumbas_esquecidas` | `catacumbas_esquecidas` | `cinza_ancestral` |
| `drops_comuns_deserto_do_solsticio` | `deserto_do_solsticio` | `vidro_solar` |
| `drops_comuns_pico_das_tempestades` | `pico_das_tempestades` | `magnetita_carregada` |
| `drops_comuns_vale_dos_ossos_petrificados` | `vale_dos_ossos_petrificados` | `osso_petrificado` |
| `drops_comuns_cidade_baixa_de_luminor` | `cidade_baixa_de_luminor` | `fragmento_vitreo` |
| `drops_comuns_fortaleza_do_trovao` | `fortaleza_do_trovao` | `bronze_tempestuoso` |
| `drops_comuns_abismo_do_silencio` | `abismo_do_silencio` | `fragmento_do_vazio` |

Cada chefe executa duas rolagens independentes: 100% de 1 material exclusivo e 100% de 1 equipamento aleatório com raridade mínima rara.

| Tabela (`tabela_drops_id`) | Chefe | Material exclusivo (`item_id`) |
| --- | --- | --- |
| `drops_chefe_guardiao_dos_sussurros` | `guardiao_dos_sussurros` | `nucleo_do_guardiao` |
| `drops_chefe_colosso_de_lapis` | `colosso_de_lapis` | `nucleo_de_lapis` |
| `drops_chefe_rainha_do_solsticio` | `rainha_do_solsticio` | `coroa_do_solsticio` |
| `drops_chefe_arconte_do_trovao` | `arconte_do_trovao` | `nucleo_do_trovao` |
| `drops_chefe_coracao_do_vazio` | `coracao_do_vazio` | `essencia_do_vazio` |

Os usos desses materiais em profissões e refino serão definidos nas etapas correspondentes do `PLANO.md`.

## 6. Propriedade e Coleta

- O proprietário é o personagem definido por `monstros.experiencia_e_propriedade`. Drops de outros jogadores não são visíveis nem coletáveis.
- O servidor gera os resultados no momento da morte e cria os drops no chão. Cada drop expira 120 segundos depois, sem transferir propriedade.
- A coleta automática mantém o raio de 4 tiles e todas as validações de `personagem.coleta_automatica`.
- Com inventário cheio, o item permanece no chão até coleta possível ou expiração; o servidor nunca apaga itens do inventário para abrir espaço.
- O treino inicial não gera drops. Drops de chefes e seus materiais exclusivos nunca entram no Descanso Ressonante.

## 7. Descanso Ressonante

O servidor aplica as mesmas tabelas comuns no cálculo agregado, sem criar drops no chão nem rolar cada morte individualmente. Os itens são adicionados até ocupar a capacidade disponível; depois disso, novos drops são omitidos, enquanto experiência e demais ganhos permitidos continuam. O relatório informa os itens recebidos e a quantidade omitida por falta de espaço.

O rendimento continua limitado a 60% da referência online, sem aumentar probabilidades, raridades ou quantidades. O equivalente estruturado está em `data/inventario.json`.
