# Instruções para execução autônoma (Ecos de Aethelgard)

Você está trabalhando sozinho, sem ninguém para responder perguntas. Objetivo: deixar o jogo **funcional e sem bugs**, em `C:\Projetos\Jogo` (pastas `client`, `server`, `data`).

## Regras gerais
- **Não faça perguntas.** Quando houver dúvida, escolha a opção mais simples e registre a decisão em `PROGRESSO.md`.
- **Economize tokens:** respostas curtas, não explique o que vai fazer, não repita contexto, não releia arquivos grandes sem necessidade (use busca), edite só o necessário.
- **Não faça polimento visual/arte.** Só código, lógica, dados e conteúdo funcional.
- **Nunca rode servidores em primeiro plano** (`npm run dev`, `npm start`, `vite`): isso trava a execução. Para verificar, use apenas os comandos da seção "Verificação".
- Não instale dependências novas sem necessidade real. Não use `git push`, `git reset --hard`, `git clean` nem `--force`. Não apague arquivos que não sejam seus.

## Passo a passo
1. Leia `PROGRESSO.md`, `PLANO.md` e, se existirem, `MAPA_CONTINUAR.md` e `docs/`.
2. Descubra **o que falta**: funcionalidades do plano não feitas, conteúdo em `data/*.json` incompleto, partes do cliente sem ligação com o servidor e bugs conhecidos. Escreva a lista em `PENDENCIAS.md` com `[ ]` (pendente) e `[x]` (feito). Se o arquivo já existir, apenas atualize.
3. Ordem de prioridade:
   1. Bugs que impedem o jogo de abrir, logar ou jogar.
   2. Funcionalidades do núcleo que faltam (conforme `PLANO.md`).
   3. Conteúdo e balanceamento dos dados.
   4. Testes que faltam para o que já existe.
4. Caça a bugs: revise os fluxos principais do jogo (criar personagem, entrar no mundo, mapas, combate, inventário, salvar e carregar) lendo o código e escrevendo testes. Corrija o que encontrar.
5. Faça as pendências **uma por vez**. Ao terminar cada uma, siga o ciclo abaixo.

## Ciclo ao fim de CADA tarefa
1. Verificação:
   - `cd server` e `npm test`
   - `cd client` e `npm run build`
2. Se algo falhar, corrija e rode de novo. Se a mesma tarefa falhar 3 vezes, marque como **bloqueada** em `PENDENCIAS.md` (com o motivo), faça commit e siga para a próxima.
3. Atualize `PROGRESSO.md` (poucas linhas) e `PENDENCIAS.md`.
4. **Commit de tudo:** `git add -A` e `git commit -m "mensagem clara em português"`. Nunca deixe alterações sem commit. Confirme com `git status` que a árvore está limpa.

## Quando parar
- Se todas as pendências estiverem concluídas ou bloqueadas **e** `npm test` e `npm run build` estiverem passando, crie o arquivo `FIM.txt` com um resumo curto (o que foi feito, o que ficou bloqueado e por quê), faça commit e pare.
- Caso contrário, trabalhe o máximo que couber nesta execução, deixe tudo commitado e pare. Você será chamado de novo e continuará de onde parou.

## Prioridades extras desta rodada
- Depois de terminar as pendências do plano, registre tratadores vazios no cliente de teste para silenciar os avisos "onMessage() not registered" do @colyseus.
- Por último, e só se tudo estiver passando, reduza o tamanho do bundle do cliente (code splitting), que hoje passa de 1,4 MB.
- Registre em PENDENCIAS.md qualquer fluxo do jogo que você não conseguiu verificar só com testes, para eu conferir na mão.