# Pendências

## Concluído
- [x] Estrutura, mapas, multiplayer, chat, login e persistência das etapas 1–4.
- [x] Corte jogável das etapas 5–7: combate básico, XP, atributos, automações, drops, inventário, equipamentos e Descanso.
- [x] Interface funcional e decisões do documento 13, sem arte final.

## Em execução
- Nenhuma tarefa de código em andamento.

## Concluído nesta sequência
- [x] Phaser é carregado sob demanda ao entrar no mundo; entrada do cliente caiu de 1.470,94 kB para 277,97 kB (84,77 kB gzip).
- [x] Cliente de teste tem tratador vazio de fallback e não emite mais avisos `onMessage() not registered`.
- [x] Regressão real, allowlist HTTP/WebSocket, sessão única, health check, migração inicial, encerramento seguro e backup restaurável com retenção; auditoria sem vulnerabilidades altas ou críticas.
- [x] Economia do documento 14 aplicada: XP 60–99, preços de venda a NPCs e refino +1 a +5, sem alterar XP 1–59; testes e simulação aprovados.
- [x] Loja rejeita compra sem espaço antes de debitar, com regressão real de inventário cheio.
- [x] Etapa 8: seis skills do Aventureiro, energia, recargas, área, escudo, cura, investida, automação, interface e testes.
- [x] Etapa 9: profissões, pontos de coleta, ferramentas, recursos, automação e Descanso de coleta.
- [x] Etapa 10: viagem rápida, sintonia, proteção, chefes com habilidades, portões e conteúdo restante dos mapas.
- [x] Etapa 11: Eteritas, grupos, mercado e correio com transações seguras.
- [x] Etapa 12: refino, gemas, fusão e recompensas diárias.
- [x] Etapa 13: clãs, classes e nove skills de classe.
- [x] NPCs, consumíveis, lojas, tutorial, campanha, facções e missões diárias do documento 15.

## Homologação manual bloqueada nesta execução
- [ ] Conferir criação, login, entrada no mundo e combate no navegador, inclusive o carregamento sob demanda do Phaser — **BLOQUEADA:** esta execução só permite validação por build e testes, sem navegador interativo.
- [ ] Validar navegadores/dispositivos, acessibilidade, FPS, latência, 100 conexões e resistência por 2 horas — **BLOQUEADA:** requer dispositivos e uma sessão de carga prolongada fora desta execução.
- [ ] Validar HTTPS/WSS, cópia externa de backups, monitoramento/alertas, implantação e rollback — **BLOQUEADA:** requer infraestrutura de homologação e operação manual; nenhuma publicação foi tentada.

## Pendentes
- [x] Revisão final, `FIM.txt` e commit final; todas as pendências de código concluídas e homologações manuais registradas como bloqueadas.
