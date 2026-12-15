# Progresso do Design — Ecos de Aethelgard

**Última atualização:** 15/12/2026
**Etapa atual:** design 05 — Monstros concluído; documentação 06 — Inventário, Equipamentos e Drops ainda não iniciada.

## Concluído

### 01 — Mundo e História

- Nome do jogo, mundo, origem, conflito, facções, tom e 15 mapas planejados.
- Documento: `docs/01-mundo-e-historia.md`.
- Dados equivalentes: `data/mundo.json`.

### 02 — Personagem e Progressão

- Criação com 3 espaços por conta, personalização cosmética e início em `vilarejo_raiz_serena`.
- Função inicial única de aventureiro, sem classes ou facções jogáveis na criação.
- Quatro atributos básicos, sete atributos derivados e distribuição de 3 pontos por nível.
- Progressão do nível 1 ao 100 com fórmulas de EXP e tabela de referência.
- Círculo de Ressonância para treino seguro até o nível 5.
- Ataque automático, coleta automática e validações pelo servidor.
- Descanso Ressonante com rendimento de 60%, limite de 8 horas e regras explícitas para recompensas permitidas.
- Derrota online sem perda de experiência, níveis, atributos ou itens.
- Documento: `docs/02-personagem-e-progressao.md`.
- Dados equivalentes: `data/personagem.json`.

### 03 — Skills

- Catálogo da função inicial `aventureiro`, sem criar classes formais antes da etapa 13 do `PLANO.md`.
- Seis skills desbloqueadas nos níveis 1, 5, 10, 15, 20 e 30, com custos de energia, recargas, alcances e alvos definidos.
- Fórmulas de dano bruto baseadas nos atributos existentes, além das regras de escudo de `pulso_de_guarda` e cura de `golpe_de_vigor`.
- Uso no ataque automático online, validação pelo servidor e integração ao Descanso Ressonante sem bônus offline adicional.
- Documento: `docs/03-skills.md`.
- Dados equivalentes: `data/skills.json`.

### 04 — Combate

- Combate em tempo real com ticks de 100 ms, ataque básico a cada 2 segundos e saída de combate após 5 segundos sem atividade.
- Acerto e esquiva em uma única rolagem, crítico de 1,5 vez, mitigação pela defesa e dano mínimo de 1 em acertos.
- Regras de área, escudos, dano efetivo, cura, recuperação natural e morte de monstros processada uma única vez pelo servidor.
- Integração com ataque automático e Descanso Ressonante sem rolagens individuais offline.
- Documento: `docs/04-combate.md`.
- Dados equivalentes: `data/combate.json`.

### 05 — Monstros

- Atributos calculados por nível e rank, com regras próprias de ataque, agressão, perseguição, retorno e reaparecimento.
- Catálogo de 19 espécies comuns e 5 chefes distribuídos pelos mapas de risco, sem monstros hostis nos quatro mapas seguros.
- Experiência e propriedade por contribuição de dano efetivo, drops associados e habilidade de área dos chefes.
- Descanso Ressonante limitado a monstros comuns, sem simular chefes ou encontros individuais.
- Documento: `docs/05-monstros.md`.
- Dados equivalentes: `data/monstros.json`.

### Organização

- Índice geral atualizado em `docs/00-indice.md` com os documentos concluídos.
- Documentos e arquivos de dados associados entre si; a numeração do design foi diferenciada das etapas de implementação do `PLANO.md`.
- Nenhuma alteração realizada no cliente ou no servidor nesta etapa.

## Validação de coerência — 15/12/2026

- `data/mundo.json`, `data/personagem.json` e `data/skills.json` validados como UTF-8 e JSON, sem chaves duplicadas.
- Corrigida a duplicidade de `personagem.nome` em `data/personagem.json`: o nome do Ressonante foi preservado e as regras de criação passaram a usar `personagem.regras_nome`.
- Conferidos IDs de jogo, referências entre documentos e dados, sedes das facções, mapas inicial e de treino, e conexões recíprocas dos 15 mapas.
- Conferidas fórmulas e exemplos de atributos e experiência, incluindo todos os valores da tabela de níveis.
- Conferidas as seis skills entre Markdown e JSON: IDs, níveis, custos, recargas, fórmulas de dano e atributos utilizados.
- `docs/03-skills.md` e `data/skills.json` estão completos; a interrupção havia deixado apenas este progresso e o índice desatualizados, além da chave duplicada corrigida acima.
- `data/combate.json` validado e conferido com o documento 04, os atributos de personagem, as skills, o ataque automático e o Descanso Ressonante.
- `data/monstros.json` validado; IDs, mapas, níveis, ranks, catálogo e recompensas conferidos com os documentos 01, 02, 04 e 05.

## Próxima tarefa

Criar **apenas** `docs/06-inventario-equipamentos-e-drops.md` e seu equivalente `data/inventario.json`, definindo capacidade, itens, equipamentos, bônus, raridades e drops a partir dos atributos, monstros e regras de coleta já documentados. Depois, atualizar `docs/00-indice.md` e este arquivo.

Sequência assumida para as três tarefas solicitadas: 04 — Combate, 05 — Monstros e 06 — Inventário, Equipamentos e Drops, cada uma com seu próprio commit.
