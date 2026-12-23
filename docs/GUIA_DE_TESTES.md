# Guia de Teste de Fluxo: Reunião de Validação

Roteiro para uma sessão de ~1h em que cada participante assume um **papel** e percorre os **fluxos reais** do sistema, de ponta a ponta. O objetivo é achar **onde o fluxo quebra** (não avaliar estética): inscrição → confirmação → pontuação → resultado, chamadas, delegação, etc.

**Evento do teste:** *Olimpíadas Estaduais - Edição Porto Alegre/RS - 2025*.

> Dica de condução: projete este guia (ou a versão em página) e conduza por **rodadas**. Alguns passos dependem de outros papéis (ex.: o juiz só pontua depois que o organizador confirma o atleta), então respeite a ordem das rodadas.

---

## 1. Papéis e estações

Distribua os papéis entre os participantes (1 ou mais pessoas por papel). Todos começam também como **atleta** (todos se inscrevem no evento).

| Papel | O que vai testar | Pré-requisito |
|---|---|---|
| **Atleta** | Inscrição no evento, modalidades, pagamento, cronograma, ver resultado | Nenhum (auto-serviço) |
| **Organizador / Admin** | Confirmar pagamentos, gerir atletas, atribuir papéis, configurar, montar as provas, ver a visão geral e a classificação | Papel ADM/ORG já atribuído |
| **Juiz** | Lançar resultados na hora da prova ou passar do papel, e conferir | Papel **atribuído** por ADM/ORG. Vale também para quem só vai digitar as folhas |
| **Rep. de Delegação** | Atletas das sedes da delegação, inscrição em lote, representantes | Papel + delegação configurada |
| **Filósofo Monitor** | Criar chamada, registrar presença, histórico | Ser **representante de modalidade** |

> ⚠️ **Importante:** os papéis **Juiz**, **Rep. de Delegação** e **Filósofo Monitor** **não são auto-serviço**. O participante não consegue "virar juiz" sozinho: um **Organizador/Admin precisa atribuir** o papel antes (ver Setup). Juiz e Monitor entram pelo **Menu**, não pela tela de seleção de perfil.

---

## 2. Setup (Facilitador / Admin: fazer ANTES da reunião)

Checklist do organizador antes de todos começarem:

- [ ] **Reabrir o evento para teste.** *Menu → Configurar o evento → Dados do evento*, tocando na linha de cada resposta:
  - **Situação** = **Em teste** (o evento está "Encerrado" hoje).
  - **Datas de inscrição** abertas (início no passado, fim no futuro).
  - **Página pública** ligada (para aparecer na seleção de eventos e ter o link para compartilhar). Evento **Em teste** não aparece na página principal.
  - Em **O evento usa**, **Pontuação** e **Chamada** **ligadas**: sem eles, **Provas** e **Chamadas** não aparecem no menu.
- [ ] **Conferir as taxas.** *Configurar o evento → Taxas e papéis*: quem compete e quem assiste têm um valor, e o papel **Juiz** aparece em "Papéis da equipe".
- [ ] **Conferir as regras de pontuação.** *Configurar o evento → Regras de pontuação*: toque em cada modalidade do grupo **Falta responder** e responda às perguntas (de 1 a 5, quase todas de um toque). O desenho da prova muda conforme a resposta. Sem as regras, o juiz não consegue dar nota.
- [ ] **Atribuir papéis aos voluntários.** *Usuários → Papéis no evento*: toque no nome da pessoa e marque **Juiz** / **Rep. de Delegação** / **Filósofo Monitor** conforme a estação dele. (Salvar → o papel vale no próximo login/carregamento.)
- [ ] **(Se for testar Delegação/Monitor)**:
  - *Pessoas e inscrições → Delegações*: crie uma delegação, vincule **sedes** e adicione o **Rep. de Delegação**.
  - *Pessoas e inscrições → Representantes*: cadastre o **Filósofo Monitor** como **representante de uma modalidade** (o atleta precisa estar **confirmado** naquela modalidade).

> Sugestão: escolha **uma modalidade de cada jeito de ganhar** para focar o teste: tempo com raias (**Corrida 100 m** ou **Natação**), distância (**Salto** ou **Dardo**), pontos em séries (**Tiro com arco**), nota de jurado (**Poesia** ou **Dança**), jogos (**Vôlei** ou **Tênis de mesa**) e **Xadrez**.

---

## 3. Roteiro por rodadas

Cada passo traz **onde** acontece e **⚠️ o que observar** (onde é mais provável achar bug). Registre tudo o que divergir (ver seção 5).

### Rodada 0: Todos se inscrevem (atleta)

| # | Ação | Onde | Resultado esperado | ⚠️ Observar |
|---|---|---|---|---|
| 0.0 | Abrir a página principal sem entrar, tocar em **Escolher a minha sede** e abrir um evento ativo | Página principal | Só os eventos da sede escolhida. Na página do evento: quando, onde, para que sede, valor e o botão **Quero me inscrever** | Testar **Enviar no WhatsApp** (a mensagem diz a sede), **Abrir no mapa**, um vídeo do YouTube colado na descrição e o link recebido em outro celular. Com uma sede que não participa, a página diz isso no lugar do botão |
| 0.1 | Criar conta / login | Tela de login/cadastro | Entra no sistema | Nome completo exige 2+ palavras; validação de e-mail |
| 0.2 | Selecionar o evento | Seleção de eventos, ou direto se veio pela página do evento | Só aparecem os eventos da própria sede. **Ver eventos de outras sedes** mostra o resto, sem botão de inscrição. Quem veio pela página do evento volta para ela com a inscrição aberta | Se o evento **não aparece**: status não está "Em Teste" ou visibilidade off |
| 0.3 | Inscrever-se escolhendo o **perfil** | Fluxo de inscrição no evento | Inscrição criada com a **taxa do perfil** (Atleta/Público Geral) | Cada perfil tem taxa diferente; confira o valor mostrado |
| 0.4 | Entrar com mais de um papel | Logo depois do login | Abre a tela de trabalho (ADM, ORG, Juiz, RDD, Monitor, nesta ordem) ou **Início**, e o **Menu** junta as telas de todos os papéis | Falta no menu a tela de algum papel? |

### Rodada 1: Organizador prepara o terreno

| # | Ação | Onde | Resultado esperado | ⚠️ Observar |
|---|---|---|---|---|
| 1.1 | Confirmar pagamento dos atletas de teste | **Menu → Atletas** → abrir atleta → **Confirmar pagamento** | A situação vira **Pago**, na janela e na lista | Só 1 pagamento por atleta; valor = taxa do perfil |
| 1.2 | Confirmar inscrições em modalidades | **Menu → Inscrições** → **Para aprovar** → **Aprovar** (ou na janela do atleta) | Inscrições ficam **confirmadas** | **Crítico:** o juiz só vê atletas com inscrição **confirmado** |
| 1.3 | Atribuir papéis que faltarem | *Usuários → Papéis no evento* | Voluntário recebe Juiz/RDD/FMON | Papel só vale após recarregar a sessão |
| 1.4 | (Opcional) Isentar um atleta | Janela do atleta → **Dar isenção** | Pede o **motivo**; registra quem deu. Para quem está como Pago, antes toque em **Voltar para não confirmado** | Só ADM/ORG/RDD; isento não zera o valor da taxa |
| 1.5 | Montar uma prova com raias (corrida ou natação) | **Menu → Montar provas** → tocar na prova → **Sortear as raias** | A pista ou a piscina aparece com cada pessoa na raia dela | Tocar em uma pessoa e depois em outra troca as duas. **Desfazer** volta um passo. Testar também **Colocar eu mesmo**: tocar na pessoa e depois na raia |
| 1.6 | Montar provas de outros jeitos: arco, salto, vôlei, tênis de mesa, xadrez, dança | **Menu → Montar provas** | O desenho é o do lugar de cada prova: alvos, areia, quadra, mesas, tabuleiros, palco | Quem monta entende o que fazer sem ninguém explicar? |
| 1.7 | Mostrar aos atletas | Na prova montada → **Mostrar aos atletas** | Na lista, a prova sai de **Falta montar** e vai para **Montadas** | Antes disso aparece "Por enquanto, só a organização e os juízes veem." |
| 1.8 | Imprimir as folhas | Na prova montada → **Imprimir as folhas** | Folha com as pessoas no lugar certo e espaço para escrever o resultado | Imprimir de verdade ao menos uma e usar no passo 3.12 |

### Rodada 2: Atleta completa o cadastro

| # | Ação | Onde | Resultado esperado | ⚠️ Observar |
|---|---|---|---|---|
| 2.1 | Inscrever-se em modalidades | **Início** | Modalidades adicionadas | Modalidade coletiva (Vôlei) vs individual |
| 2.2 | Enviar comprovante de pagamento | **Início** → **Falta pagar** | Comprovante anexado; status pendente até confirmação | Reenviar comprovante não muda o valor |
| 2.3 | Ver o cronograma | Menu **Cronograma** | Mostra a programação do evento | Datas/horários coerentes |
| 2.4 | Ver onde compete | **Início** → **Onde você compete** | O desenho da prova com o lugar da pessoa em laranja: a raia, o alvo, a mesa ou a vez dela | Só aparece depois do passo 1.7. Quem cadastrou criança vê o lugar de cada uma |

### Rodada 3: Juiz pontua

O juiz escolhe: lança na hora da prova, no celular, ou anota no papel e passa depois. Testem os dois jeitos.

| # | Ação | Onde | Resultado esperado | ⚠️ Observar |
|---|---|---|---|---|
| 3.1 | Entrar como juiz | **Menu → Provas** (não é pela seleção de perfil) | Abre **Provas**, com a lista de modalidades | Se **Provas** não aparece: papel não atribuído **ou** Pontuação desligada no evento |
| 3.2 | Tocar em uma modalidade | Lista de modalidades | Aparecem os botões de lançar e a lista em duas partes: **Sem nota** e **Com nota** | Se disser que ainda não pode receber nota, faltam as regras de pontuação (Setup) |
| 3.3 | Conferir quem está na lista | Página da modalidade | Só quem tem inscrição **confirmada**. Nenhuma colocação aparece para o juiz | Vazia? Quase sempre é inscrição **não confirmada** (Rodada 1.2) |
| 3.4 | Cronometrar uma bateria | Corrida ou natação: "Escolha a bateria" → **Cronometrar** → **LARGOU** → um toque a cada chegada → **Dizer quem chegou** | Cada tempo fica com a pessoa certa. No fim, **Enviar resultados** | Comparar com um cronômetro de mão. Tocou uma vez a mais? **Toque a mais** |
| 3.5 | Recarregar a página com o relógio correndo | No meio do passo 3.4 | O relógio continua do tempo certo | Também vale bloquear a tela do celular e voltar |
| 3.6 | Marcar a chegada de uma corrida de rua | **Marcar a chegada** → **LARGOU** → digitar o número de cada um que chega | Número e tempo de cada pessoa, na ordem | Várias pessoas chegando juntas: dá tempo de tocar e dizer o número depois? |
| 3.7 | Salto, dardo ou peso | **Lançar na hora da prova** → digitar 4, 3, 2 → **Salvar 4,32 m** | A próxima pessoa aparece sozinha. **Queimou** é um toque só | **Desfazer** volta para a pessoa anterior. **Chamar depois** põe a pessoa no fim da rodada |
| 3.8 | Tiro com arco ou boliche | **Lançar na hora da prova** → tocar no alvo → tocar nos pontos de cada flecha | O sistema soma sozinho | Errou? **Desfazer** tira o último toque |
| 3.9 | Poesia ou dança, com dois jurados | Cada jurado no próprio celular: **Dar nota agora** | Um jurado não vê a nota do outro | Depois do envio, a nota é a média dos jurados |
| 3.10 | Um jogo ou uma luta | **Lançar na hora do jogo** → **Começar o jogo**, ou tocar em quem saca → um toque por ponto | O placar soma, fecha o set e avisa a troca de lados | Dá para só digitar o placar no fim |
| 3.11 | Uma rodada de xadrez | **Lançar na hora da prova** → tocar em quem faltou → **Começar a rodada 1** → tocar em quem ganhou cada mesa | A rodada seguinte já vem com os pares | Quem ficou sem par folga e ganha o ponto |
| 3.12 | Passar da folha para o sistema | **Passar do papel**, no celular e no computador | As pessoas vêm na ordem da folha, e o próximo campo abre sozinho | Contar quanto tempo leva uma folha inteira |
| 3.13 | Testar sem internet | Ligar o modo avião e lançar 2 ou 3 resultados | Aparece "Guardado, sem internet" ou **Falta enviar**, e a prova segue | Desligar o modo avião: em até 15 segundos tudo é enviado |
| 3.14 | Corrigir ou lançar quem não teve resultado | Tocar no nome da pessoa na lista | Abre a nota dela. Em "Por que não teve resultado?", escolher o motivo | Muda só a nota deste juiz. Zero não é aceito em tempo e distância |
| 3.15 | Conferir os resultados | **Conferir resultados** → **Todos estão certos** (ou marcar um por um) → **Confirmar** | Aparece "Tudo lançado e conferido" | Corrigir uma nota depois tira o conferido dela |
| 3.16 | Atleta olha o celular antes e depois | **Pontuações** | Antes: "Falta conferir, pode mudar". Depois: "Oficial" | A tela se atualiza sozinha em até 30 segundos. O atleta nunca vê a colocação |

### Rodada 4: Delegação e Monitor

| # | Ação | Onde | Resultado esperado | ⚠️ Observar |
|---|---|---|---|---|
| 4.1 | Entrar como Rep. de Delegação | Entrar no sistema já abre **Visão geral** | Números só das sedes da delegação | Se abrir a tela do atleta: papel RDD não atribuído |
| 4.2 | Inscrição em lote | **Menu → Inscrição em lote** → tocar na modalidade → marcar atletas (ou buscar a sede e **Marcar as ...**) → Inscrever | Atletas inscritos na modalidade | Aparecem **todas** as modalidades, menos as canceladas; a lista de atletas é só das sedes da delegação. Voltar e escolher outra modalidade não desmarca ninguém |
| 4.3 | Tornar atleta representante de modalidade | **Menu → Representantes** | Cria representante (habilita o monitor) | Atleta precisa estar **confirmado** na modalidade |
| 4.4 | Entrar como Filósofo Monitor | **Menu → Chamadas** | No menu também aparecem Minhas modalidades, Frequência e Avisos aos atletas | "Você ainda não é monitor de nenhuma modalidade"? Falta ser representante (4.3) |
| 4.5 | Fazer uma chamada | **Fazer nova chamada** → tocar em quem veio (e em **Atrasado**, se for o caso) → **Salvar** | Aparece no alto da lista | Quem é da sede do monitor e ficar sem marcar é salvo como ausente. Quem é de outra sede só entra se for marcado |
| 4.6 | Sair sem salvar | No meio da chamada, usar o voltar do celular | A lista mostra "Você começou uma chamada" com **Continuar** | O que foi marcado tem que voltar |
| 4.7 | Salvar sem internet | Ligar o modo avião, tocar em **Salvar**, desligar o modo avião e tocar em **Salvar** de novo | Uma chamada só, com tudo o que foi marcado | Se a chamada já aparecer na lista antes do segundo toque, ela abre com as marcas feitas |
| 4.8 | Editar uma chamada | Tocar na chamada → mudar → **Salvar** | Números da Frequência mudam | Conferir se a hora continua a mesma |
| 4.9 | Ver o histórico | Entrar como organizador → abrir a chamada → **Histórico de alterações** | Quem mudou, o quê e quando | Só a organização vê |
| 4.10 | Enviar aviso | **Menu → Avisos aos atletas** → escolher modalidades → **Enviar aviso** | Chega nas notificações dos atletas | Só para as modalidades marcadas |

### Rodada 5: Fechamento (todos conferem)

| # | Ação | Onde | Resultado esperado | ⚠️ Observar |
|---|---|---|---|---|
| 5.1 | Atleta vê a própria pontuação | **Pontuações** | Resultado de cada modalidade, com "Oficial" no que foi conferido | A colocação não aparece para o atleta. Quem cadastrou criança vê o resultado dela também |
| 5.2 | Organizador confere a visão geral | **Visão geral** | Pessoas no evento, quanto falta receber e de quais sedes, modalidades lotadas e sem ninguém confirmado, sedes sem ninguém | Os números batem com a lista de atletas |
| 5.3 | Abrir a lista a partir do número | Visão geral → tocar em **Ainda não confirmado** ou em uma sede | Vai para Atletas já filtrado, do alto da página | A lista abre com a mesma quantidade que estava no cartão |
| 5.4 | Delegação confere a própria sede | **Visão geral** → tocar em "pessoas ainda não escolheram modalidade" | Os nomes abrem ali mesmo; tocar em um nome abre a ficha da pessoa, e fechar a ficha volta para os nomes | Quem é Público Geral ou cancelou não entra nessa conta |
| 5.5 | Ver quem está faltando | **Frequência** (organização ou monitor) | Quem faltou nas 2 últimas chamadas da mesma modalidade aparece no alto, com as últimas 5 | Falta só conta na chamada da sede da pessoa. Uma chamada feita por monitor de outra sede não gera falta |
| 5.6 | Ver quem ganhou | Organizador: **Menu → Classificação** → tocar na modalidade | O pódio, a lista e, em cima, "Pronta para a premiação" ou o que ainda falta | Só a organização abre esta tela: entrar como atleta e como juiz e conferir que não aparece em lugar nenhum. Sem internet, ela continua aberta e diz "Sem atualizar desde" e a hora |
| 5.7 | Conferir empates e pendências | Mesma tela | Quem tem notas diferentes de dois juízes aparece separado, em **Conferir com os juízes** | A lista diz quando ainda falta resultado de alguém |

---

## 4. Pontos de atenção (onde costuma quebrar)

- **Tela do papel some do menu sem aviso:** Provas depende do toggle **Pontuação**; Chamadas depende de **Chamada**. Se o módulo estiver desligado no evento, a tela não aparece mesmo com o papel certo.
- **Atleta não confirmado não aparece pro juiz nem vira representante.** O filtro `confirmado` é silencioso: a tela só mostra "nenhum atleta".
- **A nota é por juiz.** Se dois juízes lançam resultados diferentes para a mesma pessoa, ela sai da ordem e aparece na Classificação em "Conferir com os juízes". No salto e no dardo, dois juízes podem dividir as tentativas. Nas provas de jurado (poesia, dança), cada um dá a própria nota e o sistema faz a média.
- **Acesso direto por URL** (`/delegacao`, `/monitor`) abre a tela mesmo sem escopo (dados vêm vazios): vale testar.
- **Papel só vale após recarregar** a sessão do usuário após ser atribuído.

---

### Em celular de verdade

O que só dá para saber com o aparelho na mão. Testar em um iPhone e em um Android:

- [ ] Cronômetro com a tela bloqueando no meio da prova, e com uma ligação entrando.
- [ ] Sol forte na pista: dá para ler o relógio e o nome?
- [ ] Letra aumentada nas configurações do celular: algum botão some ou corta?
- [ ] Arrastar uma pessoa de uma raia para outra com o dedo, além de tocar.
- [ ] Voltar do celular em cada janela: fecha só o que estava aberto.
- [ ] Imprimir uma folha pelo computador da secretaria.

---

## 5. Como registrar bugs, dúvidas e sugestões

Durante o teste, **todo mundo registra**: não basta falar em voz alta.

1. **Planilha oficial** (registro estruturado, para o que ficar de acompanhamento): [Planilha de Testes](https://docs.google.com/spreadsheets/d/1lmrVRody8M9XqbQxAm_2GzXfndDOK3pRqOrrmHVxISU/edit). Use para bugs maiores, ideias de tela e sugestões de melhoria.
2. **Grupo de bugs rápidos** (facilitador + 2): coisas que quebram na hora → mandar no grupo para correção imediata.
3. **Gravar o áudio** da reunião: captura bruta de tudo que for falado, para não se perder relato nenhum.

### Modelo de registro (caso precise de um rápido)

| Papel | Fluxo / Tela | O que fez | O que esperava | O que aconteceu | Tipo | Severidade | Print |
|---|---|---|---|---|---|---|---|
| Juiz | Pontuações → Corrida 100m | Salvei a nota | Ver a nota no cartão | O cartão continuou "Sem nota" | Bug | Média | link |

*Tipo:* bug · melhoria · dúvida. *Severidade:* baixa · média · alta · bloqueia.
