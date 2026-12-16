# 08 - Viagem e Chefes

## 1. Rede de Mapas

- Os 15 mapas de `data/mundo.json` formam a rede inicial. Nenhum mapa novo ou conexão divergente é criado neste documento.
- Toda viagem exige nível de personagem maior ou igual a `nivel_min` do destino e validação do servidor.
- A pé, só são permitidos destinos presentes em `conexoes` do mapa atual. A conexão precisa existir nos dois sentidos.
- Ataque automático, coleta de drops e coleta de recursos nunca trocam de mapa automaticamente.

## 2. Ressonadores de Mapa

- Cada mapa possui um ponto de ressonância em sua entrada, sintonizado automaticamente na primeira chegada válida.
- O servidor persiste os mapas sintonizados por personagem; `vilarejo_raiz_serena` já começa sintonizado.
- Sintonizar não concede experiência, itens ou cura e não altera o último mapa seguro registrado.
- A chegada concede 3 segundos de proteção contra dano e seleção por monstros. Atacar, coletar ou usar skill encerra a proteção antecipadamente; ela não permite atravessar requisitos nem participar de chefes.

## 3. Viagem Rápida

| Regra | Valor |
| --- | ---: |
| Desbloqueio | nível 5 |
| Canalização | 5 segundos |
| Recarga | 10 segundos |
| Custo | nenhum |

- A viagem rápida liga dois pontos de ressonância já sintonizados, mesmo que os mapas não sejam adjacentes.
- Origem e destino precisam estar livres de combate e encontros de chefe. O destino continua sujeito a nível e demais requisitos.
- Movimento, dano, derrota, desconexão ou nova ação cancelam a canalização sem custo e sem iniciar recarga.
- Ao concluir, o servidor valida novamente origem, destino e requisitos antes de trocar o mapa e iniciar a recarga.
- A viagem não concede recompensas e não pode ser ativada ou concluída pelo Descanso Ressonante.

## 4. Portões de Progressão

Além do nível mínimo do mapa, os destinos abaixo exigem um registro permanente de primeira derrota:

| Destino | Chefe exigido |
| --- | --- |
| `deserto_do_solsticio` | `colosso_de_lapis` |
| `bastiao_celeste` | `arconte_do_trovao` |
| `abismo_do_silencio` | `arconte_do_trovao` |

O requisito vale para chegada a pé e viagem rápida. Registros pertencem ao personagem, não são transferíveis e não podem ser obtidos offline.

## 5. Acesso aos Chefes

| Chefe | Mapa | Nível mínimo de acesso | Requisito adicional |
| --- | --- | ---: | --- |
| `guardiao_dos_sussurros` | `bosque_dos_sussurros` | 8 | mapa sintonizado |
| `colosso_de_lapis` | `minas_de_lapis` | 15 | mapa sintonizado |
| `rainha_do_solsticio` | `deserto_do_solsticio` | 30 | `colosso_de_lapis` derrotado |
| `arconte_do_trovao` | `fortaleza_do_trovao` | 56 | mapa sintonizado |
| `coracao_do_vazio` | `abismo_do_silencio` | 70 | `arconte_do_trovao` derrotado |

- Os chefes continuam compartilhados no mapa, com um exemplar, reaparecimento de 300 segundos, atributos, `impacto_de_chefe` inalterado e a habilidade exclusiva documentada em `05-monstros.md`.
- As extensões de Minas até 19, Pico desde 37 e Fortaleza até 69 eliminam as lacunas de zona sem alterar os acessos da tabela, que continuam dentro das faixas de seus mapas.
- O acesso permite iniciar o encontro, mas não altera agressão, perseguição ou retorno de 8 tiles. Deixar o mapa encerra a participação do personagem.
- Não há instâncias, entrada consumível ou limite adicional de tentativas. Regras de grupo serão acrescentadas pelo documento seguinte sem alterar os requisitos individuais.

## 6. Primeira Derrota

- Recebe o registro quem estiver online no mapa, tiver causado pelo menos 1 de `dano_efetivo` ao chefe e estiver vivo no momento da morte.
- O registro é processado uma única vez por personagem e chefe, independentemente de quem receber experiência ou drops.
- Experiência, propriedade e drops continuam seguindo `monstros.experiencia_e_propriedade`; participar da primeira derrota não cria recompensa extra.
- Chefes derrotados, progresso de encontro e marcas de acesso não entram no Descanso Ressonante.

## 7. Persistência e Segurança

O servidor persiste mapa atual, mapas sintonizados, último mapa seguro, recarga de viagem e chefes derrotados. Toda intenção de viagem é revalidada com os dados do servidor; o cliente não informa destino desbloqueado, proteção, conclusão de canalização ou registro de chefe.

O equivalente estruturado está em `data/viagem.json`.
