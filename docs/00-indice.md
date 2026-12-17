# Índice do Design — Ecos de Aethelgard

Documentação oficial do jogo, escrita em português do Brasil. Cada etapa de design possui um documento principal em `docs/` e um equivalente estruturado em `data/`; os IDs dos arquivos de dados usam apenas caracteres ASCII, sem acentos. A numeração dos documentos de design é independente das etapas de implementação do [`PLANO.md`](../PLANO.md).

## Documentos concluídos

| Ordem | Documento | Dados equivalentes | Conteúdo |
| ---: | --- | --- | --- |
| 01 | [Mundo e História](01-mundo-e-historia.md) | [`mundo.json`](../data/mundo.json) | Aethelgard, Grande Fratura, facções, atmosfera e 15 mapas planejados. |
| 02 | [Personagem e Progressão](02-personagem-e-progressao.md) | [`personagem.json`](../data/personagem.json) | Criação, atributos, níveis 1–100, treino inicial, automação, progressão offline e derrota. |
| 03 | [Skills](03-skills.md) | [`skills.json`](../data/skills.json) | Função inicial Aventureiro, seis skills, custos, recargas, fórmulas de dano bruto, escudo e cura. |
| 04 | [Combate](04-combate.md) | [`combate.json`](../data/combate.json) | Tempo real, ataque básico, acerto, crítico, mitigação, escudos, recuperação e morte. |
| 05 | [Monstros](05-monstros.md) | [`monstros.json`](../data/monstros.json) | Atributos por rank, 38 espécies comuns, 5 chefes, surgimento, comportamento e recompensas. |
| 06 | [Inventário, Equipamentos e Drops](06-inventario-equipamentos-e-drops.md) | [`inventario.json`](../data/inventario.json) | Capacidade, seis espaços de equipamento, bônus, raridades, materiais e tabelas de drops. |
| 07 | [Profissões e Coleta](07-profissoes-e-coleta.md) | [`profissoes.json`](../data/profissoes.json) | Três profissões, 14 pontos de coleta, ferramentas, recursos raros e progressão offline. |
| 08 | [Viagem e Chefes](08-viagem-e-chefes.md) | [`viagem.json`](../data/viagem.json) | Sintonia de mapas, viagem rápida, portões de progressão e primeira derrota de chefes. |
| 09 | [Grupo, Mercado e Correio](09-grupo-mercado-e-correio.md) | [`social.json`](../data/social.json) | Grupos de cinco, loot pessoal, Eteritas, mercado com custódia e correio. |
| 10 | [Refino, Gemas e Recompensas Diárias](10-refino-gemas-e-recompensas.md) | [`refino.json`](../data/refino.json) | Refino até +10, cinco tipos de gemas, encaixes e ciclo diário de sete dias. |
| 11 | [Clãs e Classes](11-clans-e-classes.md) | [`clans.json`](../data/clans.json) | Clãs de 50 membros, três classes e nove skills adicionais após o nível 30. |
| 12 | [Polimento e Publicação](12-polimento-e-publicacao.md) | [`publicacao.json`](../data/publicacao.json) | Desempenho, acessibilidade, segurança, testes, backups e implantação. |
| 13 | [Design e interface do corte jogável](13-design-e-interface.md) | [`personagem.json`](../data/personagem.json) | Controles, HUD, treino, automação e Descanso do primeiro corte. |
| 14 | [Economia e balanceamento — proposta](14-economia-e-balanceamento.md) | [`simular-economia.mjs`](../scripts/simular-economia.mjs) | Proposta ainda não aplicada de XP, Eteritas, preços e refino. |
| 15 | [NPCs e Missões](15-npcs-e-missoes.md) | [`npcs.json`](../data/npcs.json), [`missoes.json`](../data/missoes.json) | Diálogos, lojas, consumíveis, tutorial, campanha e diárias implementados. |

## Dados da implementação

| Etapa | Documento | Dados equivalentes | Conteúdo |
| ---: | --- | --- | --- |
| 2 | [Mapas e portais](04-mapas.md) | [`mapas.json`](../data/mapas.json) | Dados de 15 mapas, obstáculos, portais recíprocos, HUD e avisos de nível. |
| 3 | [Multiplayer e chat](../PLANO.md) | — | Sala Colyseus, movimento sincronizado, jogadores por mapa e chat global. |
| 4 | [Login e personagem](02-personagem-e-progressao.md) | [`personagem.json`](../data/personagem.json) | Contas, sessões, três personagens por conta, aparência e SQLite. |
| 5 | [Combate](04-combate.md) e [Monstros](05-monstros.md) | [`combate.json`](../data/combate.json), [`monstros.json`](../data/monstros.json) | Treino, monstros, combate básico, derrota, XP, níveis e atributos. |
| 6 | [Personagem e Progressão](02-personagem-e-progressao.md) | [`personagem.json`](../data/personagem.json) | Ataque/coleta automáticos e Descanso Ressonante com relatório. |
| 7 | [Inventário, Equipamentos e Drops](06-inventario-equipamentos-e-drops.md) | [`inventario.json`](../data/inventario.json) | Drops privados, inventário, pilhas, equipamentos e bônus persistentes. |
| 8 | [Skills](03-skills.md) | [`skills.json`](../data/skills.json) | Seis skills, energia, recargas, escudo, cura, investida e atributos. |
| 9 | [Profissões e Coleta](07-profissoes-e-coleta.md) | [`profissoes.json`](../data/profissoes.json) | Três profissões, ferramentas, pontos, recursos e coleta offline. |
| 10 | [Viagem e Chefes](08-viagem-e-chefes.md) | [`viagem.json`](../data/viagem.json) | Sintonia, viagem rápida, portões e habilidades dos cinco chefes. |
| 11 | [Grupo, Mercado e Correio](09-grupo-mercado-e-correio.md) | [`social.json`](../data/social.json) | Grupos, Eteritas, mercado com custódia e correio com anexos. |
| 12 | [Refino, Gemas e Recompensas Diárias](10-refino-gemas-e-recompensas.md) | [`refino.json`](../data/refino.json) | Refino, encaixes, fusão de gemas e ciclo diário. |
| 13 | [Clãs e Classes](11-clans-e-classes.md) | [`clans.json`](../data/clans.json) | Clãs, cargos, três classes e nove skills adicionais. |

## Ferramentas de arte

- [Guia de geração](arte-guia.md) e [paleta de 32 cores](arte-paleta.md); registro em [`arte-gerada.json`](../data/arte-gerada.json).

## Próxima etapa

As etapas 2–13 e o documento 15 estão implementados e cobertos por testes. A próxima revisão é **economia, balanceamento, segurança e publicação**.

## Ordem de trabalho

1. Produzir somente um documento principal de design por vez.
2. Criar ou atualizar seu JSON equivalente em `data/`.
3. Atualizar este índice e o `PROGRESSO.md` na raiz.
4. Conferir nomes, IDs, fórmulas, referências de mapas e compatibilidade com o `PLANO.md`.
