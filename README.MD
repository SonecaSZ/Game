# Ecos de Aethelgard

**Ecos de Aethelgard** é um MMORPG 2D idle de navegador. Como um Ressonante, você explora o mundo de Aethelgard, enfrenta monstros e chefes, completa missões, reúne recursos e evolui seu personagem em um mundo compartilhado com outros jogadores.

O servidor é autoritativo: movimento, combate, recompensas, inventário, economia e progressão são validados no backend. O progresso dos personagens fica salvo em SQLite.

> **Status do projeto:** a base jogável local está implementada. A interface ainda mistura arte gerada, placeholders e elementos procedurais. Homologação em diferentes navegadores/dispositivos, testes de carga e publicação com HTTPS/WSS continuam pendentes.

## Recursos implementados

- **Contas e personagens:** cadastro e login locais, sessões de sete dias, até três personagens por conta e personalização de aparência.
- **Mundo compartilhado:** 15 mapas conectados, jogadores em tempo real, portais, viagem rápida e chat global.
- **Combate e progressão:** monstros comuns, cinco chefes com habilidades especiais, experiência até o nível 100, atributos e derrota sem perda de itens ou XP.
- **Skills e classes:** seis habilidades iniciais do Aventureiro e três classes desbloqueadas após o nível 30: Guardião do Véu, Caminhante Prismático e Tecelão de Éter.
- **Estilo idle:** ataque e coleta automáticos, além do Descanso Ressonante com rendimento conservador, limite de oito horas e relatório de ganhos offline.
- **Itens e economia:** drops, inventário de 30 espaços, seis espaços de equipamento, raridades, refino, gemas, consumíveis, lojas e moeda Eterita.
- **Profissões:** Mineração, Herborismo e Cristalografia, com ferramentas, recursos comuns e raros e progressão própria.
- **Recursos sociais:** grupos de até cinco jogadores, mercado entre contas, correio com anexos e clãs de até 50 membros.
- **NPCs e missões:** diálogos, cura, comércio, tutorial, campanha, missões de facção, missões diárias e recompensas diárias.
- **Persistência e segurança:** banco SQLite, sessões autenticadas, senhas derivadas com `scrypt`, allowlist de origem e backups locais automáticos.

## Tecnologias

- **Cliente:** JavaScript, HTML, CSS, Phaser 3 e Vite.
- **Servidor:** Node.js, Express e Colyseus.
- **Banco de dados:** SQLite por meio do módulo nativo `node:sqlite`.
- **Conteúdo:** catálogos de mapas, monstros, itens, skills, missões e demais sistemas em `data/*.json`.
- **Iniciador para Windows:** executável em C# que sobe os dois processos e abre o navegador.

## Requisitos

- [Node.js 22 LTS atualizado](https://nodejs.org) ou superior, incluindo o npm.
- Um navegador moderno com suporte a WebSocket.
- No Windows, `Abrir Jogo.exe` pode automatizar a inicialização.

## Como executar

### Instalação

```bash
git clone https://github.com/SonecaSZ/Ecos-de-Aethelgard.git
cd Ecos-de-Aethelgard
npm ci --prefix server
npm ci --prefix client
```

Os dois comandos `npm ci` precisam ser executados na primeira utilização e sempre que as dependências forem atualizadas.

### Inicialização automática no Windows

Dê dois cliques em **`Abrir Jogo.exe`**, mantendo-o na pasta principal do projeto.

O iniciador verifica se os serviços já estão ativos, inicia o servidor e o cliente quando necessário e abre automaticamente:

```text
http://127.0.0.1:5173
```

Os registros de inicialização ficam em `logs/servidor.log` e `logs/cliente.log`. O Node.js continua sendo necessário; o executável é um iniciador, não uma versão independente do jogo.

### Inicialização manual

Na pasta principal do projeto, abra dois terminais.

**Terminal 1 — servidor:**

```bash
npm start --prefix server
```

**Terminal 2 — cliente:**

```bash
npm run dev --prefix client
```

Acesse `http://localhost:5173`. O servidor usa a porta `2567` e disponibiliza uma verificação de saúde em `http://localhost:2567/health`.

Durante o desenvolvimento do backend, `npm run dev --prefix server` reinicia o servidor automaticamente quando os arquivos são alterados.

## Controles básicos

- **WASD ou setas:** mover o personagem.
- **Clique em monstros, recursos e NPCs:** selecionar ou interagir.
- **1–6 ou botões do HUD:** usar as skills disponíveis.
- **E próximo ao Círculo de Ressonância:** iniciar o treino automático até o nível 5.
- **Portais nas bordas dos mapas:** viajar entre regiões.
- **HUD:** administrar atributos, inventário, equipamentos, automações, missões, grupos, mercado, correio e demais sistemas.

## Estrutura do projeto

```text
client/             Interface Phaser, HUD e configuração do Vite
server/             API, WebSocket, regras autoritativas e testes
server/data/        Banco SQLite e backups locais gerados em execução
data/               Catálogos e regras do jogo em JSON
maps/               Mapa-múndi, regiões, referências e documentação visual
docs/               Documentos de design e especificações dos sistemas
scripts/            Validação de dados, simulação econômica e utilitários
scripts/AbrirJogo.cs Código-fonte do iniciador para Windows
Abrir Jogo.exe      Iniciador automático para Windows
```

## Dados e backups

Por padrão, o banco é criado em `server/data/jogo.sqlite`. Enquanto o servidor estiver em execução, backups são criados a cada seis horas em `server/data/backups/`, com retenção diária e semanal. Os caminhos podem ser alterados pelas variáveis `DATABASE_PATH` e `BACKUP_DIR`.

O chat global não é persistente. Para uso em produção, também são necessários `PUBLIC_ORIGIN` e um `SESSION_SECRET` com pelo menos 32 caracteres.

## Testes e validação

Execute os comandos abaixo na pasta principal do projeto:

```bash
npm test --prefix server
npm run build --prefix client
node scripts/validar-dados.mjs
node scripts/simular-economia.mjs
```

Eles cobrem, respectivamente, as regras e os fluxos de rede do servidor, o build de produção do cliente, a coerência dos catálogos JSON e as principais relações da economia.

## Documentação e andamento

- `PROGRESSO.md`: histórico detalhado das funcionalidades implementadas e validações realizadas.
- `PENDENCIAS.md`: homologações e etapas de publicação ainda pendentes.
- `PLANO.md`: planejamento das etapas do projeto.
- `docs/00-indice.md`: índice dos documentos de design.

## Licença

Projeto pessoal, sem licença definida no momento.
