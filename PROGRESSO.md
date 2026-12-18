# Progresso do Design — Ecos de Aethelgard

**Última atualização:** 17/12/2026
**Etapa atual:** implementação local das etapas 5–14 e documentos 14–15 concluída; homologação manual de publicação pendente.

## Concluído

### Segurança e publicação local — Etapa 14

- `/health` valida o SQLite e expõe somente estado/versão; HTTP e WebSocket usam allowlist por `PUBLIC_ORIGIN` e erros de API não exibem stack traces.
- Login substituto invalida a sessão anterior, `SESSION_SECRET` assina os hashes, banco tem timeout e versão inicial de migração, e o encerramento é gracioso.
- Backup local a cada 6 horas com retenção e restauração validada em teste; diretório configurável por `BACKUP_DIR`.
- Regressão real, 23 testes e build aprovados; auditoria: zero vulnerabilidades no cliente e nenhuma alta/crítica no servidor (16 moderadas e 2 baixas transitivas, sem correção não destrutiva disponível).
- Cliente de teste registra fallback vazio para mensagens não tratadas; avisos do Colyseus eliminados sem ocultar os tratadores reais.
- Phaser passou a ser carregado dinamicamente ao entrar no mundo: entrada de 277,97 kB (84,77 kB gzip) e chunk do motor de 1.194,25 kB; comportamento e apresentação inalterados.

### Economia e balanceamento — Documento 14

- Curva de XP mantida até o nível 59 e suavizada de 60 a 99; total do nível 100 agora é 13.259.000 XP.
- NPCs compram equipamentos, materiais com preço definido, materiais de chefes e gemas; refino +1 a +5 custa `50 × nível do item` por tentativa.
- Decisão: a proposta foi aplicada por ser a pendência desta rodada; dados, servidor, HUD funcional, simulação e documentos ficaram coerentes.
- Validação de dados, simulação, 22 testes e build do cliente aprovados.

### Correção de compras — 17/12/2026

- Lojas validam o espaço necessário antes de debitar Eteritas, incluindo pilhas de consumíveis e compras múltiplas de equipamentos.
- Fluxo real de inventário cheio coberto pelo teste de integração; `npm test` e build do cliente aprovados.

### Multiplayer e chat — Etapa 3 do PLANO.md

- Sala `mundo` no Colyseus sincroniza nome, mapa, posição e direção dos jogadores.
- Cliente renderiza jogadores remotos somente no mesmo mapa e bloqueia o movimento quando o servidor está desconectado.
- Chat global bidirecional limitado a 160 caracteres, sem persistência.
- Build e servidor validados; duas abas se viram, trocaram mensagens e sincronizaram portais de ida e volta.
- Suposição: nomes temporários `Ressonante N` e chat global volátil serão substituídos pela identidade e persistência das etapas seguintes.

### Login e persistência — Etapa 4 do PLANO.md

- Contas locais com senha derivada por `scrypt`, sessões de 7 dias e banco SQLite nativo do Node.
- Login, criação e seleção com 3 personagens por conta, nome único e catálogo cosmético compartilhado.
- Sala usa o personagem autenticado, permite uma sessão ativa por conta e salva mapa/posição a cada 5 segundos e na saída.
- Testados com duas contas: criação, limite de slots, chat, portais e restauração do mapa/posição após reabrir a aba; build aprovado.
- Suposição: usuário tem 3–16 letras minúsculas, números ou underscore; sem e-mail/OAuth, e aparência continua com placeholders até a arte final.

### Corte jogável — Etapas 5–7 do PLANO.md

- `docs/13-design-e-interface.md` define o corte: tiles de 32 px, servidor obrigatório, treino a 10 XP por golpe e combate automático sem deslocamento automático.
- Servidor autoritativo para movimento, portais, monstros, combate básico, derrota/retorno, XP, níveis, atributos e equipamentos; recompensas e inventário persistem no SQLite.
- Monstros comuns e chefes possuem surgimento, agressão, perseguição, retorno, morte e reaparecimento; habilidades especiais dos chefes continuam para a etapa 10.
- Ataque/coleta automáticos, drops privados, inventário de 30 espaços, pilhas, seis espaços de equipamento e geração por raridade implementados.
- Descanso Ressonante aplica 60%, atraso de 60 segundos, limite de 8 horas, referência online, taxa conservadora, drops agregados e relatório confirmável sem duplicar recompensas.
- HUD dinâmico, alvo, dano, XP, atributos, inventário, equipamentos, automações e relatório offline conectados ao Colyseus.
- `npm test` no servidor aprovou 10 testes unitários e o fluxo real de rede com dois clientes, treino, combate, viagem, equipamento, Descanso, chefe e coleta; build do cliente aprovado.

### Skills e atributos — Etapa 8 do PLANO.md

- Seis skills do Aventureiro com fórmulas do catálogo, energia, recargas, alcance, linha de visão, área, escudo, cura e investida validados pelo servidor.
- Ataque automático escolhe a skill utilizável de maior nível e usa ataque básico como alternativa; teclas 1–6 e botões mostram disponibilidade e recarga.
- Recargas e escudo persistem no SQLite; distribuição de atributos continua fora de combate.
- Testes de fórmulas e rede aprovados, incluindo Seta Prismática e seleção automática de Coro da Fratura.

### Profissões e coleta — Etapa 9 do PLANO.md

- Mineração, Herborismo e Cristalografia com XP próprio até 50, ferramentas em quatro tiers e seleção persistida.
- Quatorze pontos compartilhados com canal, cancelamento, respawn, recursos comuns/raros, coleta automática com aproximação e aprimoramento transacional.
- Descanso de coleta usa referência/taxa conservadora, 60%, recursos comuns e XP de profissão, sem recursos raros.
- Decisão: combate automático e coleta de recursos automática são alternados entre si para manter uma única atividade principal.
- Testes de fórmulas, coleta online, aprimoramento e regressão completa aprovados.

### Mapas, viagem e chefes — Etapa 10 do PLANO.md

- Quinze mapas com obstáculos funcionais, portais próximos, nível e portões por primeira derrota validados pelo servidor.
- Sintonia persistente, viagem rápida com canal/recarga, proteção de chegada e cancelamento por ações ou dano.
- Chefes com impacto compartilhado, telegráficos e cinco habilidades especiais: enraizamento, empurrão, lentidão, cadeia e atração.
- Decisão: a cadeia de relâmpagos procura cada salto em até 6 tiles do alvo anterior.
- Testes reais de viagem rápida, telegráfico, execução de habilidade, chefe e regressão aprovados.

### Grupo, mercado e correio — Etapa 11 do PLANO.md

- Grupos de até cinco com convites, cargos de líder, saída/remoção e recompensas pessoais para contribuintes elegíveis.
- Eteritas por abate e no Descanso, saldo persistente e limitado.
- Mercado com custódia, tarifas, cinco ofertas por personagem, compra entre contas, cancelamento e expiração por correio.
- Correio com texto, moeda, cinco anexos, retirada parcial, limite de 50 mensagens e preservação de pendências.
- Testes reais de grupo, oferta/compra, retirada de item e moeda aprovados.

### Refino, gemas e recompensas — Etapa 12 do PLANO.md

- Refino até +10 com custos, chances, preservação do item e bônus recalculados sobre valores base sem cumulação.
- Encaixes por raridade, cinco tipos de gemas, remoção com devolução e fusão garantida em três tiers.
- Ciclo diário de sete dias com moeda, gemas, retirada manual e pendências preservadas por falta de espaço.
- Testes de fórmulas e fluxo real de refino, encaixe, remoção, fusão e diária aprovados.

### Clãs e classes — Etapa 13 do PLANO.md

- Clãs de até 50 com criação paga, cargos, convites, administração e auditoria limitada a 50 registros.
- Três classes após o nível 30, primeira escolha gratuita, troca com custo/recarga e preservação de progresso.
- Nove skills de classe integradas ao combate manual/automático, incluindo escudo, áreas, deslocamento e longo alcance.
- Testes de fórmulas, criação de clã, escolha de classe e Tiro de Horizonte aprovados.

### NPCs e missões — Documento 15

- Dezessete NPCs clicáveis com diálogos, cura gratuita fora de combate, lojas e orientação; reparo informa que equipamentos não possuem durabilidade.
- Consumíveis com efeitos e recarga compartilhada de 10 segundos, compra e uso persistidos.
- Tutorial, campanha, facções e diárias com aceite pelo HUD, pré-requisitos, objetivos e recompensas processados pelo servidor.
- Decisão: objetivos de coleta contam itens recebidos e confirmados no inventário, inclusive pelo Descanso; missões podem ser aceitas pelo HUD sem exigir um NPC específico.
- Testes reais de tutorial, diálogo, compra e uso de poção aprovados.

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
- Catálogo de 38 espécies comuns e 5 chefes: 3 comuns em cada uma das dez primeiras zonas e 8 no Abismo, com saltos máximos de 4 níveis até o 98.
- Minas estendida até 19, Pico desde 37 e Fortaleza até 69; acessos e portões de chefes permanecem válidos sem alterar `data/viagem.json`.
- Experiência e propriedade por contribuição de dano efetivo, drops existentes, `impacto_de_chefe` preservado e uma habilidade exclusiva adicional por chefe.
- Todas as 43 espécies têm áreas de surgimento identificadas em `data/mapas.json`; os 19 comuns novos têm descrições em `data/arte-pendente.json`, sem gerar arte.
- Descanso Ressonante limitado a monstros comuns, sem simular chefes ou encontros individuais.
- Documento: `docs/05-monstros.md`.
- Dados equivalentes: `data/monstros.json`.

### 06 — Inventário, Equipamentos e Drops

- Inventário de 30 espaços, pilhas de materiais e seis espaços de equipamento com bônus aplicados após os atributos básicos.
- Quatro raridades, seis itens base e geração de equipamentos pelo nível do monstro, sem alterar fórmulas de ataque ou recargas.
- Tabelas e probabilidades para todos os monstros comuns e chefes, com 16 materiais e propriedade pelo contribuinte definido no documento 05.
- Coleta, expiração, inventário cheio e drops offline agregados, sem drops ou materiais de chefes no Descanso Ressonante.
- Documento: `docs/06-inventario-equipamentos-e-drops.md`.
- Dados equivalentes: `data/inventario.json`.

### 07 — Profissões e Coleta

- Mineração, Herborismo e Cristalografia desbloqueadas no nível 5, com níveis próprios de 1 a 50 e ferramentas permanentes.
- Catálogo de 14 pontos de coleta, recursos comuns e raros, coleta automática e aprimoramentos com materiais de monstros e chefes.
- Regras de cancelamento, reaparecimento, inventário cheio e Descanso Ressonante sem recursos raros ou aprimoramentos offline.
- Documento: `docs/07-profissoes-e-coleta.md`.
- Dados equivalentes: `data/profissoes.json`.

### 08 — Viagem e Chefes

- Rede de 15 mapas com sintonia persistente, viagens a pé por conexões recíprocas e viagem rápida canalizada após o nível 5.
- Portões de progressão por primeira derrota e acesso individual aos cinco chefes compartilhados, sem instâncias ou recompensas extras.
- Proteção de chegada, registros de chefes e validações de viagem exclusivamente pelo servidor, sem progressão de chefes offline.
- Documento: `docs/08-viagem-e-chefes.md`.
- Dados equivalentes: `data/viagem.json`.

### 09 — Grupo, Mercado e Correio

- Grupos de até cinco membros com experiência integral e rolagens pessoais para participantes elegíveis, sem compartilhamento offline.
- Moeda Eterita e mercado com custódia, tarifas, ofertas limitadas e transações atômicas pelo servidor.
- Correio com mensagens, anexos, retirada parcial e preservação de itens pendentes ou devoluções sem espaço.
- Documento: `docs/09-grupo-mercado-e-correio.md`.
- Dados equivalentes: `data/social.json`.

### 10 — Refino, Gemas e Recompensas Diárias

- Refino de equipamentos até +10 com custos por nível, chances decrescentes e nenhuma destruição ou perda de refino.
- Cinco tipos de gemas em três tiers, encaixes por raridade, fusão garantida e bônus aplicados depois do refino.
- Ciclo diário de sete dias com Eteritas e gemas, sem acúmulo de dias ausentes ou retirada automática offline.
- Documento: `docs/10-refino-gemas-e-recompensas.md`.
- Dados equivalentes: `data/refino.json`.

### 11 — Clãs e Classes

- Clãs de até 50 membros com criação paga, cargos, convites, administração e auditoria pelo servidor.
- Três classes desbloqueadas no nível 30, preservando o Aventureiro, seus atributos e as seis skills iniciais.
- Nove novas skills com custos, recargas e fórmulas próprias, além de troca de classe com custo e recarga.
- Documento: `docs/11-clans-e-classes.md`.
- Dados equivalentes: `data/clans.json`.

### 12 — Polimento e Publicação

- Metas de desempenho, compatibilidade, acessibilidade, segurança, persistência e observabilidade para o lançamento.
- Cobertura obrigatória de testes, backups com restauração, builds reais de cliente e servidor e procedimento de homologação e rollback.
- Requisitos planejados, sem declarar implementação, push ou publicação concluídos.
- Documento: `docs/12-polimento-e-publicacao.md`.
- Dados equivalentes: `data/publicacao.json`.

### 15 — NPCs e Missões

- Criados `data/npcs.json`, `data/missoes.json` e `docs/15-npcs-e-missoes.md`, sem alterar os JSON anteriores e sem código ou arte.
- Dezessete NPCs com nome próprio, função, facção opcional, quatro falas e lojas com os preços e consumíveis do documento 14.
- Tutorial no Círculo de Ressonância e campanha com 11 capítulos, cinco chefes, portões de viagem e desfecho após o Coração do Vazio.
- Três missões para cada uma das quatro facções e três diárias repetíveis, sem bônus de atributo; as diárias somam apenas 1.200 XP e 90 Eteritas por dia.
- Suposições registradas: IDs derivados dos rótulos de `mapas.json` e do documento 14, IDs normalizados para consumíveis e criação de Aurea Véu na sede da Ordem.

### Organização

- Índice geral atualizado em `docs/00-indice.md` com os documentos concluídos.
- Documentos e arquivos de dados associados entre si; a numeração do design foi diferenciada das etapas de implementação do `PLANO.md`.
- Cliente das etapas 2–7, servidor das etapas 3–7 e SQLite das etapas 4–7 implementados.

## Validação de coerência — 15/12/2026

- `data/mundo.json`, `data/personagem.json` e `data/skills.json` validados como UTF-8 e JSON, sem chaves duplicadas.
- Corrigida a duplicidade de `personagem.nome` em `data/personagem.json`: o nome do Ressonante foi preservado e as regras de criação passaram a usar `personagem.regras_nome`.
- Conferidos IDs de jogo, referências entre documentos e dados, sedes das facções, mapas inicial e de treino, e conexões recíprocas dos 15 mapas.
- Conferidas fórmulas e exemplos de atributos e experiência, incluindo todos os valores da tabela de níveis.
- Conferidas as seis skills entre Markdown e JSON: IDs, níveis, custos, recargas, fórmulas de dano e atributos utilizados.
- `docs/03-skills.md` e `data/skills.json` estão completos; a interrupção havia deixado apenas este progresso e o índice desatualizados, além da chave duplicada corrigida acima.
- `data/combate.json` validado e conferido com o documento 04, os atributos de personagem, as skills, o ataque automático e o Descanso Ressonante.
- `data/monstros.json` validado; IDs, mapas, níveis, ranks, catálogo e recompensas conferidos com os documentos 01, 02, 04 e 05.
- `data/inventario.json` validado; espaços, bônus, raridades, materiais, probabilidades e todas as tabelas de drops conferidos com os documentos 02, 04, 05 e 06.
- `data/profissoes.json` validado; profissões, pontos, recursos, ferramentas, mapas e materiais conferidos com os documentos 01, 02, 05, 06 e 07.
- `data/viagem.json` validado; mapas, conexões, portões, chefes e requisitos conferidos com os documentos 01, 02, 05 e 08.
- `data/social.json` validado; elegibilidade de grupos, propriedade, tarifas, custódia, correio e limites conferidos com os documentos 02, 05, 06, 08 e 09.
- `data/refino.json` validado; níveis, custos, chances, gemas, encaixes, fusões e ciclo diário conferidos com os documentos 02, 06, 07, 09 e 10.
- `data/clans.json` validado; permissões, classes, skills, IDs, atributos e fórmulas conferidos com os documentos 02, 03, 04, 09 e 11.
- `data/publicacao.json` validado; metas, testes, comandos de build, segurança e implantação conferidos com os arquivos atuais de cliente e servidor.

## Revisão de cobertura de monstros — 16/12/2026

- Suposição resolvida pelos requisitos: a estimativa de 12–14 novos era insuficiente; foram necessários 19 para manter 3 comuns nas dez primeiras zonas e 8 no Abismo, ligando os níveis 70–74–78–82–86–90–94–98 sem salto maior que 4.
- Nenhum ID, nível de monstro antigo ou parâmetro de `impacto_de_chefe` foi alterado; as cinco habilidades exclusivas foram adicionadas por `habilidade_adicional_id`.
- Validação pontual em memória aprovada para JSON, cobertura de zonas 5–100, faixas, drops, acessos, 43 áreas dentro dos limites e fora de obstáculos, e 19 descrições pendentes.
- Atualização de 17/12: `node scripts/validar-dados.mjs` existe e foi executado com aprovação.

## NPCs e missões — 16/12/2026

- Validação pontual em memória aprovada para 17 NPCs e 27 missões: IDs únicos, referências, níveis, pré-requisitos sem ciclos, preços, chefes, portões, 11 capítulos, 12 missões de facção e três diárias.
- Recompensas conferidas contra a economia proposta: nenhum atributo, diárias sem itens e total de 90 Eteritas/dia; campanha e facções são únicas.
- Atualização de 17/12: `node scripts/validar-dados.mjs` existe e foi executado com aprovação.

## Próxima tarefa

Nenhuma tarefa de código pendente. Executar a homologação manual registrada em `PENDENCIAS.md` antes de publicar; resumo final em `FIM.txt`.
