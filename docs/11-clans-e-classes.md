# 11 - Clãs e Classes

## 1. Clãs

| Regra | Valor |
| --- | ---: |
| Desbloqueio | nível 20 |
| Custo de criação | 1.000 Eteritas |
| Máximo de membros | 50 |
| Nome | 3 a 24 caracteres, único no servidor |
| Tag | 2 a 5 letras ou números ASCII, única |
| Descrição | até 140 caracteres |
| Validade do convite | 60 segundos |

- A criação é online, em mapa seguro, e debita o custo somente após validar nome, tag e saldo. O servidor gera o `cla_id`.
- Um personagem pertence a no máximo um clã. Os cargos são `lider`, `oficial` e `membro`.
- O líder pode convidar, promover, rebaixar, remover membros, editar a descrição, transferir a liderança e dissolver o clã. Oficiais podem convidar e remover somente membros sem cargo.
- Sair é sempre permitido. O líder precisa transferir a liderança antes de sair ou confirmar a dissolução; o custo de criação não é devolvido.
- Clãs não possuem bônus de atributos, território, armazém ou guerras nesta etapa. Grupos continuam limitados a cinco e seguem `09-grupo-mercado-e-correio.md`.
- Nome, tag e descrição são texto simples, sem HTML. O servidor registra as últimas 50 alterações administrativas para auditoria.

## 2. Escolha de Classe

- Classes não fazem parte da criação. Todo personagem começa como `aventureiro` e conserva as seis skills de `data/skills.json`.
- No nível 30, o personagem pode escolher `guardiao_do_veu`, `caminhante_prismatico` ou `tecelao_de_eter` em mapa seguro e fora de combate. A primeira escolha é gratuita.
- A troca posterior custa 5.000 Eteritas, possui recarga de 168 horas e exige estar fora de grupo e de encontros de chefe.
- Nível, experiência, atributos, pontos pendentes, equipamentos, profissões e clã são preservados. Não há redistribuição gratuita.
- Cada classe acrescenta três skills próprias nos níveis 30, 45 e 60. Ao trocar, as skills e recargas da classe anterior são removidas e a referência offline anterior é invalidada até nova atividade online válida.

## 3. Regras das Skills de Classe

- Usam energia, recarga individual e os atributos finais confirmados pelo servidor.
- Fórmulas de dano geram dano bruto e seguem acerto, crítico e mitigação de `04-combate.md`.
- Custo e recarga só começam após execução válida. Áreas rolam acerto e crítico por alvo.
- Podem ser usadas no ataque automático online, respeitando alvo, alcance, custo e recarga. Offline, integram apenas a referência agregada de 60%.
- Não atingem o próprio personagem nem aliados com dano. IDs e fórmulas não substituem skills do Aventureiro.

## 4. Guardião do Véu

| ID | Nível | Custo | Recarga | Efeito |
| --- | ---: | ---: | ---: | --- |
| `barreira_do_bastiao` | 30 | 20 | 18 s | Escudo pessoal por 10 s: `piso(3 * defesa + 8 * vitalidade)`; substitui o escudo desta skill. |
| `ruptura_sismica` | 45 | 28 | 14 s | Dano físico em raio 2, até 5 inimigos: `piso(1,40 * ataque_fisico + 4 * forca)`. |
| `contragolpe_dourado` | 60 | 35 | 20 s | Dano físico a 1 inimigo adjacente: `piso(2,20 * ataque_fisico + 5 * vitalidade)`. |

## 5. Caminhante Prismático

| ID | Nível | Custo | Recarga | Efeito |
| --- | ---: | ---: | ---: | --- |
| `salto_da_bruma` | 30 | 18 | 10 s | Aproxima até 5 tiles de um inimigo a 6 tiles e causa `piso(1,50 * ataque_fisico + 4 * agilidade)` físico. |
| `chuva_prismatica` | 45 | 30 | 18 s | Área de raio 2 em ponto a até 6 tiles, até 6 inimigos: `piso(1,25 * ataque_arcano + 3 * agilidade)` arcano. |
| `tiro_de_horizonte` | 60 | 38 | 22 s | Dano físico a 1 inimigo a até 8 tiles com linha de visão: `piso(2,50 * ataque_fisico + 5 * agilidade)`. |

O deslocamento de `salto_da_bruma` termina adjacente ao alvo e não atravessa obstáculos ou limites do mapa. `chuva_prismatica` também exige linha de visão até o ponto escolhido.

## 6. Tecelão de Éter

| ID | Nível | Custo | Recarga | Efeito |
| --- | ---: | ---: | ---: | --- |
| `pulso_de_eter` | 30 | 18 | 8 s | Dano arcano a 1 inimigo a até 6 tiles: `piso(1,60 * ataque_arcano + 3 * intelecto)`. |
| `tempestade_de_notas` | 45 | 32 | 20 s | Dano arcano em raio 4 ao redor do personagem, até 8 inimigos: `piso(1,30 * ataque_arcano + 2 * intelecto)`. |
| `colapso_do_coracao` | 60 | 50 | 30 s | Dano arcano a 1 inimigo a até 6 tiles com linha de visão: `piso(3,00 * ataque_arcano + 5 * intelecto)`. |

## 7. Persistência

O servidor persiste clã, cargo, convites, log administrativo, classe, recarga de troca e recargas das skills. O cliente não confirma criação de clã, custos, cargos, classe, dano, escudo ou deslocamento.

O equivalente estruturado está em `data/clans.json`.
