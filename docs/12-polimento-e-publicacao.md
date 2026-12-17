# 12 - Polimento e Publicação

## 1. Estado e Critério de Prontidão

Este documento define requisitos de lançamento; não declara que a implementação ou a publicação já ocorreu. A versão só pode ser publicada com todos os testes obrigatórios aprovados, backup e restauração verificados, monitoramento ativo e nenhuma vulnerabilidade alta ou crítica conhecida.

## 2. Desempenho e Compatibilidade

| Indicador | Meta |
| --- | ---: |
| Navegadores | duas versões estáveis mais recentes de Chrome, Edge, Firefox e Safari |
| Quadros no cliente | 60 FPS como meta; mínimo de 30 FPS em dispositivo de referência modesto |
| Latência de confirmação de ações | p95 até 250 ms na mesma região |
| Tick do servidor | p95 até 100 ms, sem ticks longos consecutivos |
| Carga inicial de referência | até 100 personagens conectados por instância |
| Teste de resistência | 2 horas, sem crescimento de memória superior a 10% após estabilização |
| Pacote inicial comprimido do cliente | até 2 MiB, com carregamento progressivo de mapas e artes |

- Imagens usam atlases e tamanhos adequados; mapas e áudio não essenciais são carregados sob demanda e possuem estado de erro visível.
- Menus funcionam a partir de 360 × 640; o combate possui layout mínimo de 1024 × 576 sem impedir acesso às configurações.
- O cliente informa conexão, reconexão, salvamento e falhas sem exibir stack traces.

## 3. Acessibilidade e Apresentação

- Interface e textos em português do Brasil, com foco visível, navegação por teclado nos menus e alvos interativos de pelo menos 44 × 44 px.
- Contraste mínimo de 4,5:1 para texto comum; raridade, dano e estados nunca dependem apenas de cor.
- Controles independentes de música, efeitos e volume geral, opção de reduzir movimento e escalonamento de interface entre 100% e 200%.
- Canvas possui descrição acessível e menus utilizam elementos HTML semânticos quando possível.
- Arte, nomes, sons e textos permanecem originais; ativos de terceiros exigem licença registrada antes do lançamento.

## 4. Segurança e Persistência

- HTTPS e WSS obrigatórios, origem pública restrita por allowlist e segredos apenas em variáveis de ambiente. Tokens e senhas nunca aparecem em logs ou no cliente.
- Sessões expiram e são invalidadas no login substituto, mantendo uma única sessão ativa por conta. Toda autoridade de combate, economia e recompensas permanece no servidor.
- SQLite usa `foreign_keys=ON`, modo WAL, `busy_timeout=5000` e transações para operações com múltiplas escritas. Consultas usam parâmetros, nunca concatenação de entrada do usuário.
- Migrações são versionadas, compatíveis com a versão anterior durante a implantação e testadas sobre cópia do banco.
- Implementação local: `PUBLIC_ORIGIN` restringe HTTP e WebSocket, `SESSION_SECRET` assina os hashes das sessões, um novo login invalida a sessão anterior e `busy_timeout=5000` é aplicado na abertura do banco.
- Dependências passam por auditoria; falhas altas ou críticas bloqueiam a publicação.

## 5. Testes Obrigatórios

| Camada | Cobertura mínima |
| --- | --- |
| JSON e unidade | 12 JSONs válidos, chaves únicas, IDs e referências; fórmulas de EXP, combate, drops, profissões, refino, gemas e classes |
| Integração | login, criação, reconexão, persistência, descanso de 60% e limite de 8 horas, inventário cheio e morte |
| Economia | custódia, idempotência, saldo, mercado, correio, fusões, recompensas diárias e impossibilidade de duplicar itens |
| Multiplayer | dois navegadores se vendo, chat, grupos de cinco, loot pessoal, chefes e primeira derrota |
| Interface | criação, movimento, ataque/coleta automáticos, configurações, acessibilidade e relatórios offline |
| Carga e falhas | 100 conexões, teste de 2 horas, reinício do servidor, perda de conexão e restauração do backup |

Testes de fórmulas incluem limites, múltiplos níveis, valores máximos, probabilidades que somam 100% e ausência de recompensas proibidas offline.

## 6. Backups e Observabilidade

- Backup automático do SQLite a cada 6 horas, retenção diária de 7 dias e semanal de 4 semanas, com cópia fora do servidor e teste de restauração mensal.
- Implementação local: `BACKUP_DIR` define o destino, `VACUUM INTO` gera o arquivo consistente e o teste automatizado abre o backup e valida dados e integridade. Cópia externa, alertas e restauração mensal continuam sendo procedimentos de operação.
- Logs estruturados contêm timestamp, ambiente, versão e ID de correlação, sem senhas, tokens ou conteúdo privado de mensagens.
- Métricas mínimas: conexões, duração de ticks, latência de ações, erros, memória, disco, escritas SQLite, falhas de transação e duração dos Descansos.
- Alertas: p95 do tick acima de 150 ms por 5 minutos, erros acima de 2% por 5 minutos, disco acima de 80% ou falha de backup.
- `/health` informa apenas estado e versão, sem dados sensíveis; disponibilidade e integridade do banco são verificadas após implantação.

## 7. Build e Implantação

Ambiente de referência: Node.js 22 LTS, dependências instaladas pelos lockfiles e bancos separados para desenvolvimento, homologação e produção.

1. Em `client/`, executar `npm ci` e `npm run build`; publicar `client/dist/` em hospedagem estática com HTTPS e cache versionado.
2. Em `server/`, executar `npm ci`; validar a inicialização com `npm start` em homologação antes da produção.
3. Configurar `DATABASE_PATH`, `PUBLIC_ORIGIN` e `SESSION_SECRET` pelo ambiente, sem gravar valores reais no repositório. `BACKUP_DIR` e `APP_VERSION` são opcionais; produção exige segredo de sessão com pelo menos 32 caracteres.
4. Executar testes, validação de JSON, migrações e smoke tests em homologação; liberar produção somente com todos os critérios aprovados.
5. Fazer backup, implantar o servidor compatível, verificar `/health`, publicar o cliente e repetir os smoke tests com duas sessões.
6. Em falha, interromper o rollout e restaurar o artefato anterior e o backup compatível, preservando registros e evitando migrações destrutivas.

## 8. Registro de Lançamento

Cada versão registra commit, data UTC, versão dos dados, migrações, resultado dos testes, backup utilizado e responsável pelo rollback. Nenhuma etapa deste documento autoriza push ou publicação automática sem uma solicitação explícita.

O equivalente estruturado está em `data/publicacao.json`.
