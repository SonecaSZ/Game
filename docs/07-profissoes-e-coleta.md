# 07 - Profissões e Coleta

## 1. Regras Gerais

- As profissões são `mineracao`, `herborismo` e `cristalografia`. Todas ficam disponíveis no nível 5 de personagem, sem limite de escolhas e sem criar classes.
- Cada profissão possui nível e experiência próprios, ferramenta permanente e registros independentes no servidor.
- Somente uma atividade de coleta pode estar ativa por vez. Trocar de profissão ou ferramenta exige estar fora de combate.
- Ferramentas não ocupam inventário, não possuem durabilidade e não podem ser dropadas, vendidas ou perdidas.

## 2. Níveis de Profissão

- Nível mínimo 1 e máximo 50; não há pontos de atributo ou habilidade.
- Para o nível atual `n`, de 1 a 49:

```text
experiencia_para_proximo_nivel(n) = 40 + 20 * n
experiencia_total_minima(L) = 40 * (L - 1) + 10 * (L - 1) * L
```

- Uma coleta concluída concede `20 + 5 * nivel_minimo_profissao` do recurso.
- O servidor aplica todos os níveis conquistados de uma vez. No nível 50, a experiência para, mas recursos comuns continuam disponíveis.

## 3. Ferramentas

| Nível da ferramenta | Profissão mínima | Tempo de coleta | Chance rara adicional | Custo de aprimoramento |
| --- | ---: | ---: | ---: | --- |
| 1 | 1 | 1× | 0 | concedida no desbloqueio |
| 2 | 10 | 0,9× | +1% | 20 recursos comuns da profissão e 1 material de chefe de nível 10+ |
| 3 | 25 | 0,8× | +2% | 40 recursos comuns da profissão, 1 recurso raro e 1 material de chefe de nível 18+ |
| 4 | 40 | 0,7× | +3% | 80 recursos comuns da profissão, 3 recursos raros e 1 material de chefe de nível 36+ |

- Recursos comuns podem ser combinados livremente, desde que pertençam à profissão aprimorada. O material de chefe pode ser qualquer um dos itens exclusivos de `data/inventario.json` cujo monstro de origem atenda ao nível mínimo.
- O aprimoramento é manual, online, fora de combate e em um mapa seguro. O servidor valida nível e materiais antes de consumi-los; uma tentativa inválida não consome nada.
- O tempo final de uma coleta é `maximo(2; 6 * multiplicador_da_ferramenta)` segundos.

## 4. Recursos e Pontos de Coleta

Todo ponto exige distância de 1 tile, ferramenta da profissão correspondente e nível de profissão suficiente. Após uma coleta concluída, o ponto fica indisponível por 45 segundos para todos os personagens.

| Ponto (`ponto_id`) | Profissão | Mapa | Nível mínimo | Recurso comum (`item_id`) |
| --- | --- | --- | ---: | --- |
| `no_folha_bosque` | herborismo | `bosque_dos_sussurros` | 1 | `folha_luminescente` |
| `no_seiva_clareira` | herborismo | `clareira_ancestral` | 5 | `seiva_ressonante` |
| `no_esporo_pantano` | herborismo | `pantano_das_sombras` | 15 | `esporo_de_nevoa` |
| `no_orvalho_oasis` | herborismo | `oasis_esmeralda` | 20 | `orvalho_esmeralda` |
| `no_pedra_bosque` | mineracao | `bosque_dos_sussurros` | 1 | `pedra_ressonante` |
| `no_lapis_minas` | mineracao | `minas_de_lapis` | 5 | `lapis_bruto` |
| `no_magnetita_pico` | mineracao | `pico_das_tempestades` | 25 | `magnetita_carregada` |
| `no_osso_vale` | mineracao | `vale_dos_ossos_petrificados` | 30 | `osso_petrificado` |
| `no_bronze_fortaleza` | mineracao | `fortaleza_do_trovao` | 40 | `bronze_tempestuoso` |
| `no_cristal_bosque` | cristalografia | `bosque_dos_sussurros` | 1 | `cristal_de_bruma` |
| `no_cinza_catacumbas` | cristalografia | `catacumbas_esquecidas` | 15 | `cinza_ancestral` |
| `no_vidro_deserto` | cristalografia | `deserto_do_solsticio` | 20 | `vidro_solar` |
| `no_vitreo_cidade` | cristalografia | `cidade_baixa_de_luminor` | 35 | `fragmento_vitreo` |
| `no_vazio_abismo` | cristalografia | `abismo_do_silencio` | 45 | `fragmento_do_vazio` |

Os novos recursos comuns são **Pedra Ressonante**, **Cristal de Bruma** e **Orvalho Esmeralda**. Eles seguem as mesmas pilhas de 99 unidades de `data/inventario.json`; os demais recursos mantêm nomes e IDs já definidos.

## 5. Coleta e Recursos Raros

- Iniciar uma coleta válida inicia seu tempo no servidor. Movimento, troca de alvo, dano recebido, derrota ou desconexão cancelam a ação sem consumir o ponto nem conceder recursos.
- Ao concluir, o servidor concede 1 recurso comum e a experiência da profissão, registra o consumo do ponto e inicia seu reaparecimento.
- Cada conclusão online também possui 5% de chance de conceder 1 recurso raro adicional da profissão, somado ao bônus da ferramenta e limitado a 8%.

| Profissão | Recurso raro (`item_id`) | Nome |
| --- | --- | --- |
| `mineracao` | `nucleo_mineral_puro` | Núcleo Mineral Puro |
| `herborismo` | `flor_do_veu` | Flor do Véu |
| `cristalografia` | `prisma_de_eco` | Prisma de Eco |

Recursos raros também empilham até 99, não possuem drops offline e só podem ser obtidos em coletas online.

## 6. Coleta Automática de Recursos

- É uma atividade distinta da coleta automática de drops. Pode ser ativada online após o nível 5 e usa a profissão atualmente selecionada.
- O servidor escolhe o ponto disponível mais próximo em um raio de 6 tiles; um ponto escolhido manualmente tem prioridade enquanto válido.
- O personagem aproxima-se pelas regras normais de movimento, sem atravessar obstáculos, mudar de mapa ou trocar de profissão automaticamente.
- Receber dano ou entrar em combate interrompe a atividade. O modo automático pode retomar após 5 segundos fora de combate, se ainda estiver ativado.
- Com inventário cheio, o ponto não é consumido e a coleta não é concluída. A coleta automática de drops continua seguindo suas regras próprias.

## 7. Uso dos Materiais

- Recursos comuns e raros das profissões são consumidos nos aprimoramentos de ferramentas e poderão ser usados em receitas posteriores.
- Materiais comuns de monstros que também aparecem nos pontos podem ser usados da mesma forma, independentemente da origem.
- Materiais exclusivos de chefes funcionam como catalisadores de ferramentas conforme o nível do monstro de origem; usos adicionais de refino permanecem para a etapa 12 do `PLANO.md`.
- Nenhuma receita é executada pelo cliente e nenhum aprimoramento ocorre durante o Descanso Ressonante.

## 8. Descanso Ressonante

- A coleta offline usa a profissão, ferramenta e último ponto comum válido registrados na desconexão, respeitando nível, mapa e referência online.
- O rendimento é de 60% para experiência de profissão e recursos comuns, sem simular cada ponto ou concorrência entre jogadores.
- Recursos raros, aprimoramentos e materiais de chefes não são gerados offline.
- Com inventário cheio, novos recursos são omitidos e informados no relatório; a experiência comum de profissão continua até o nível 50.

O equivalente estruturado está em `data/profissoes.json`.
