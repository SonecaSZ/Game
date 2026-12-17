# Ecos de Aethelgard

MMORPG 2D idle de navegador, inspirado no estilo de jogos como o Alvorada. Explore o mundo de Aethelgard, enfrente monstros, evolua seu personagem e colete equipamentos, mesmo enquanto estiver longe do jogo.

> 🚧 Projeto em desenvolvimento. A parte de código e sistemas vem primeiro; o visual será refinado depois.

## Recursos

- Mundo compartilhado com movimento, monstros e combate validados pelo servidor
- Experiência, níveis e pontos de atributo
- Ataque e coleta automáticos (estilo idle)
- Drops, inventário e equipamentos
- Descanso e relatório de ganhos offline
- Progresso salvo em SQLite
- Catálogos do jogo em JSON (níveis, drops, monstros, itens), fáceis de editar sem mexer no código

## Tecnologias

- **Servidor:** Node.js + SQLite
- **Cliente:** HTML, CSS e JavaScript no navegador
- **Dados do jogo:** arquivos `data/*.json`
- **Desenvolvimento assistido por IA:** OpenCode com modelos via NVIDIA NIM

## Estrutura do projeto

```
data/      catálogos do jogo em JSON
maps/      mapas do mundo e das regiões
scripts/   scripts auxiliares
server/    servidor e regras do jogo (server/src)
```

## Como rodar

Requisitos: [Node.js](https://nodejs.org) (versão LTS).

```bash
# 1. Clone o repositório
git clone https://github.com/SonecaSZ/Ecos-de-Aethelgard.git
cd Ecos-de-Aethelgard

# 2. Instale as dependências (na pasta que contém o package.json)
npm install

# 3. Inicie o jogo
npm run dev
```

Depois abra no navegador o endereço que aparecer no terminal (normalmente `http://localhost:3000`).

No Windows, também é possível iniciar com o arquivo `Abrir.bat`.

## Progresso

O andamento do desenvolvimento fica registrado em `PROGRESSO.md`.

## Roadmap

- [x] Catálogos de dados e regras base
- [ ] Movimento, monstros, combate, XP e atributos
- [ ] Ataque e coleta automáticos
- [ ] Drops, inventário e equipamentos
- [ ] Descanso e relatório offline
- [ ] Conexão do HUD e do cliente
- [ ] Testes e validação do fluxo jogável
- [ ] Visual final, responsivo (celular, tablet e computador)

## Licença

Projeto pessoal, sem licença definida por enquanto.
