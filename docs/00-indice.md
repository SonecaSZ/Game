# Índice do Design — Ecos de Aethelgard

Documentação oficial do jogo, escrita em português do Brasil. Cada etapa de design possui um documento principal em `docs/` e um equivalente estruturado em `data/`; os IDs dos arquivos de dados usam apenas caracteres ASCII, sem acentos. A numeração dos documentos de design é independente das etapas de implementação do [`PLANO.md`](../PLANO.md).

## Documentos concluídos

| Ordem | Documento | Dados equivalentes | Conteúdo |
| ---: | --- | --- | --- |
| 01 | [Mundo e História](01-mundo-e-historia.md) | [`mundo.json`](../data/mundo.json) | Aethelgard, Grande Fratura, facções, atmosfera e 15 mapas planejados. |
| 02 | [Personagem e Progressão](02-personagem-e-progressao.md) | [`personagem.json`](../data/personagem.json) | Criação, atributos, níveis 1–100, treino inicial, automação, progressão offline e derrota. |
| 03 | [Skills](03-skills.md) | [`skills.json`](../data/skills.json) | Função inicial Aventureiro, seis skills, custos, recargas, fórmulas de dano bruto, escudo e cura. |

## Próximo documento

**04 — Combate**: definição de turnos e tempo, alcance, acerto, dano, mitigação, crítico, esquiva, morte de monstros e recompensas de combate. O documento deverá respeitar os atributos, as fórmulas básicas e as fórmulas de dano bruto das skills já estabelecidos, sem recriar essas regras.

## Ordem de trabalho

1. Produzir somente um documento principal de design por vez.
2. Criar ou atualizar seu JSON equivalente em `data/`.
3. Atualizar este índice e o `PROGRESSO.md` na raiz.
4. Conferir nomes, IDs, fórmulas, referências de mapas e compatibilidade com o `PLANO.md`.
