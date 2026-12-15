# 09 - Grupo, Mercado e Correio

## 1. Regras Gerais

- Grupo, mercado e correio são opcionais e usam apenas dados confirmados pelo servidor.
- A moeda **Eterita** (`eterita`) é um saldo inteiro por personagem, fora do inventário, entre 0 e 999.999.999. Não ocupa espaços, não cai no chão e não é perdida na derrota.
- Transações possuem IDs únicos e são atômicas: qualquer validação falha impede transferência de saldo ou itens.

## 2. Grupos

| Regra | Valor |
| --- | ---: |
| Desbloqueio | nível 5 |
| Máximo de membros | 5 |
| Validade do convite | 60 segundos |
| Distância para compartilhar recompensas | 12 tiles |

- Um personagem pertence a no máximo um grupo. O líder convida, remove membros e transfere a liderança; sair do grupo é sempre permitido.
- Convite exige personagem válido, sem outro grupo e sem convite pendente. Desconexão não remove o membro, mas impede recompensas compartilhadas até seu retorno.
- Ao restar apenas um membro, o grupo é dissolvido. Personagens podem estar em mapas diferentes, mas só compartilham recompensas no mesmo mapa.

## 3. Recompensas em Grupo

Para cada morte, um membro é elegível quando estiver online, vivo, no mesmo mapa, a até 12 tiles do monstro e tiver causado pelo menos 1 de `dano_efetivo`.

- Cada elegível recebe 100% da `experiencia_base`, sem bônus adicional de grupo e sem ultrapassar o nível 100.
- Cada elegível recebe sua própria rolagem de drops, na mesma tabela do monstro, com propriedade individual. Uma morte nunca gera mais de uma rolagem para o mesmo personagem.
- Se não houver membro elegível de um grupo, vale a regra individual de `monstros.experiencia_e_propriedade`.
- Grupos não alteram atributos, vida ou reaparecimento dos monstros. Os registros de primeira derrota continuam seguindo `08-viagem-e-chefes.md`.
- O Descanso Ressonante é individual e não compartilha experiência, drops, recursos ou elegibilidade com outros membros.

## 4. Mercado

| Regra | Valor |
| --- | ---: |
| Desbloqueio e local | nível 10, em mapa seguro |
| Ofertas ativas por personagem | 5 |
| Duração da oferta | 72 horas |
| Tarifa de publicação | `maximo(1; piso(0,01 * preco_total))`, não reembolsável |
| Taxa sobre venda | `piso(0,05 * preco_total)` |
| Preço por unidade | 1 a 1.000.000 Eteritas |

- Materiais e equipamentos não equipados podem ser anunciados; ferramentas permanentes, itens de outro personagem e futuros itens vinculados não podem.
- Cada oferta é indivisível. Equipamentos são anunciados por unidade e materiais em uma única pilha de até 99.
- Ao publicar, o servidor remove os itens do inventário, mantém-nos em custódia e cobra a tarifa. Cancelar devolve os itens por correio, sem devolver a tarifa.
- A compra exige oferta ativa, saldo suficiente, conta diferente da do vendedor e espaço de correio do comprador. Inventário cheio não impede a compra.
- Na venda, o comprador paga o preço total, o vendedor recebe o valor menos a taxa e o item chega ao comprador por correio do sistema. Transações que ultrapassem o limite de saldo são rejeitadas.
- Ofertas expiradas ou canceladas retornam por correio. Publicar, comprar e cancelar exigem personagem online; o servidor mantém a custódia enquanto o retorno não puder ser criado.

## 5. Correio

| Regra | Valor |
| --- | ---: |
| Desbloqueio | nível 5 |
| Capacidade da caixa | 50 mensagens |
| Texto | até 300 caracteres |
| Anexos por mensagem | até 5 pilhas |
| Moeda por mensagem | até 100.000 Eteritas |
| Retenção de mensagens sem pendências | 30 dias |

- Jogadores podem enviar mensagens a personagens online ou offline. O servidor remove imediatamente os anexos do remetente e mantém-nos em custódia até a retirada.
- Ao retirar itens, o servidor adiciona o que couber e mantém o restante na mensagem. Saldo cheio também deixa a moeda pendente.
- Mensagens com itens ou moeda pendentes não expiram nem podem ser apagadas. As demais podem ser apagadas manualmente ou após 30 dias.
- Se a caixa do destinatário estiver cheia, o envio de jogador ou a compra é rejeitado antes de qualquer cobrança. Retornos de custódia aguardam espaço sem apagar itens.
- Mensagens do sistema não aceitam resposta. Não há cobrança na entrega, pagamento na retirada ou troca de anexos após o envio.

## 6. Segurança e Limites

- O servidor valida identidade, propriedade, saldo, quantidade, capacidade, prazos e estado das ofertas em cada operação.
- Limite de 10 envios de correio e 20 operações de mercado por minuto por conta; convites repetidos e mensagens automatizadas podem ser bloqueados.
- Textos são tratados como conteúdo simples, sem HTML. Registros de transação preservam IDs das partes, itens, valores e timestamps para auditoria.
- Nenhuma operação de grupo, mercado ou correio é simulada pelo Descanso Ressonante.

O equivalente estruturado está em `data/social.json`.
