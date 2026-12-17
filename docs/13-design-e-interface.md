# 13 — Design e interface do corte jogável

## 1. Escopo

O primeiro corte jogável usa o Vilarejo Raiz Serena, o Círculo de Ressonância e o Bosque dos Sussurros. O jogador precisa conseguir treinar até o nível 5, viajar, combater monstros comuns, ganhar XP, distribuir atributos, coletar e equipar drops, morrer e retornar, reconectar e receber o Descanso Ressonante.

O jogo exige servidor online. Arte gerada pelo Phaser permanece aceitável neste corte; tiles e mapas usam 32 px por tile.

## 2. Controles

- WASD ou setas: mover.
- Clique/toque em monstro: selecionar alvo.
- Botão `Ataque automático`: alternar seleção e execução automática de ataques.
- Botão `Coleta automática`: alternar coleta de drops próprios.
- Botão `Atacar`: executar um ataque básico no alvo atual.
- Botões `+` nos atributos: distribuir um ponto fora de combate.
- Inventário e equipamento: painéis HTML com ações validadas pelo servidor.

No combate automático deste corte, o personagem **não se desloca automaticamente para perseguir alvos**. O servidor escolhe o alvo válido mais próximo em até 6 tiles, mas só ataca quando ele estiver no alcance. O jogador faz o posicionamento manual; deslocamentos inerentes a skills, como Investida do Véu, continuam permitidos. Nenhuma automação muda de mapa.

## 3. HUD e retorno visual

- Nome, mapa, nível, XP atual/necessário, vida e energia usam somente valores confirmados pelo servidor.
- Monstros exibem nome, nível e barra de vida; o alvo atual recebe destaque.
- Ataques informam dano, erro, crítico, morte, XP e drops sem depender apenas de cor.
- Botões de automação mostram estado ligado/desligado.
- Inventário informa capacidade, pilhas, raridade, nível e bônus; equipamentos mostram os seis espaços.
- A distribuição de pontos informa o saldo pendente e fica indisponível em combate.
- A derrota informa a contagem até o retorno; a reconexão apresenta o relatório offline pendente.
- Falhas de conexão ou ação aparecem em texto, sem stack trace.

## 4. Treino inicial

- O Eco de Treino é não letal, não possui drops e não ataca.
- Cada ataque básico válido concede 10 XP, respeitando o intervalo de 2 segundos.
- O treino e seu Descanso param ao alcançar o nível 5.
- O jogador é orientado a seguir para o Bosque.

## 5. Descanso Ressonante no corte

- A atividade precisa estar registrada e a automação correspondente ativa na desconexão.
- A referência online usa até 300 segundos; é válida com pelo menos 30 segundos e um abate/golpe registrado.
- Sem referência válida, o treino usa 1.800 golpes/h e o combate usa 300 abates/h contra o maior monstro comum do último mapa cujo nível não exceda o do personagem.
- O Descanso começa após 60 segundos, rende 60% da referência e dura no máximo 8 horas.
- XP usa os abates/golpes equivalentes. Materiais e equipamentos usam suas quantidades esperadas agregadas; a parte inteira é garantida e cada fração restante recebe uma única rolagem. Não há rolagem por abate offline.
- Equipamentos efetivamente obtidos têm slot e raridade gerados normalmente. Itens além da capacidade são omitidos e informados.
- Chefes, recursos raros, moedas e progresso de missões não entram neste corte.
- O relatório é aplicado e limpo atomicamente na primeira reconexão válida.

## 6. Persistência e multiplayer

Movimento, viagens, combate, recompensas, inventário, equipamentos, automações e Descanso são confirmados pelo servidor. Drops são enviados somente ao proprietário. Todos os participantes de um mapa veem os mesmos monstros e seus estados.

O corte está concluído quando uma conta nova executa todo o loop, um segundo cliente observa o mesmo combate e uma reconexão não perde nem duplica recompensas.
