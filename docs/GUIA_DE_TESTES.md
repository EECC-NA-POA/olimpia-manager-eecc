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
| **Organizador / Admin** | Confirmar pagamentos, gerir atletas, atribuir papéis, configurar, visão geral | Papel ADM/ORG já atribuído |
| **Juiz** | Dar nota aos atletas e às equipes, ver a colocação | Papel **atribuído** por ADM/ORG |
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
- [ ] **Conferir as regras de pontuação.** *Configurar o evento → Regras de pontuação*: as modalidades que o juiz vai testar não podem estar com "Falta configurar". Toque em **Configurar** e responda às perguntas (de 1 a 5, quase todas de um toque). Sem regras, o juiz não consegue dar nota.
- [ ] **Atribuir papéis aos voluntários.** *Usuários → Papéis no evento*: toque no nome da pessoa e marque **Juiz** / **Rep. de Delegação** / **Filósofo Monitor** conforme a estação dele. (Salvar → o papel vale no próximo login/carregamento.)
- [ ] **(Se for testar Delegação/Monitor)**:
  - *Pessoas e inscrições → Delegações*: crie uma delegação, vincule **sedes** e adicione o **Rep. de Delegação**.
  - *Pessoas e inscrições → Representantes*: cadastre o **Filósofo Monitor** como **representante de uma modalidade** (o atleta precisa estar **confirmado** naquela modalidade).

> Sugestão: escolha **2 ou 3 modalidades** para focar o teste: uma individual com modelo (ex.: **Corrida 100m** ou **Natação - Crawl 50m**), uma subjetiva (ex.: **Poesia Declamada**) e uma coletiva (ex.: **Vôlei**, testa a tela Equipes).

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

### Rodada 2: Atleta completa o cadastro

| # | Ação | Onde | Resultado esperado | ⚠️ Observar |
|---|---|---|---|---|
| 2.1 | Inscrever-se em modalidades | **Início** | Modalidades adicionadas | Modalidade coletiva (Vôlei) vs individual |
| 2.2 | Enviar comprovante de pagamento | **Início** → **Falta pagar** | Comprovante anexado; status pendente até confirmação | Reenviar comprovante não muda o valor |
| 2.3 | Ver o cronograma | Menu **Cronograma** | Mostra a programação do evento | Datas/horários coerentes |

### Rodada 3: Juiz pontua

| # | Ação | Onde | Resultado esperado | ⚠️ Observar |
|---|---|---|---|---|
| 3.1 | Entrar como juiz | **Menu → Provas** (não é pela seleção de perfil) | Abre **Provas**, com a lista de modalidades | Se **Provas** não aparece: papel não atribuído **ou** Pontuação desligada no evento |
| 3.2 | Tocar em uma modalidade **com modelo** | Lista de modalidades | Mostra os atletas, ou as equipes se for coletiva | Se disser que ainda não pode receber nota, falta configurar o modelo |
| 3.3 | Ver a lista de atletas | Cartões da modalidade | Lista atletas **confirmados** | Vazio? Quase sempre é inscrição **não confirmada** (Rodada 1.2) |
| 3.4 | (Se usar baterias) Escolher ou criar a bateria | "Escolha a bateria" | Bateria selecionada | A bateria só passa a existir com a 1ª nota salva nela |
| 3.5 | Tocar em "Dar nota" e preencher | Cartão do atleta | Abre a ficha com os campos do modelo | Aceita vírgula ou ponto. Valor inválido mostra o erro e não salva |
| 3.6 | Salvar | "Salvar nota" | Aviso "Nota de ... salva" | A nota é **por juiz** (2 juízes = 2 notas) |
| 3.7 | Editar e apagar | "Editar nota" | Muda só a nota deste juiz, nesta bateria | Conferir que a nota das outras baterias continua igual |
| 3.8 | Conferir os resultados | "Conferir resultados" → marcar quem está certo → "Confirmar" | O cartão mostra "Conferido" | Editar a nota depois tira o "Conferido" |
| 3.9 | Atleta olha o celular antes e depois | **Pontuações** | Antes: aviso "Ainda pode mudar: falta o juiz conferir". Depois: "Oficial" | A tela se atualiza sozinha em até 30 segundos |
| 3.10 | Lançar quem não teve resultado | "Não teve resultado? Escolha o motivo" | O cartão mostra a situação, sem tempo nem colocação | Zero não é aceito em tempo e distância |
| 3.11 | Conferir a colocação | Cartões | "1º lugar" e seguintes aparecem sozinhos | Não aparece se dois juízes deram nota para a mesma pessoa |
| 3.12 | Salto ou dardo: lançar na hora da prova | "Lançar na hora da prova" → digitar 4, 3, 2 → "Salvar 4,32 m" | A próxima pessoa aparece sozinha. "Queimou" é um toque só | Precisa do modelo "Quem vai mais longe ou mais alto". "Desfazer" volta para a pessoa anterior |
| 3.13 | Testar sem internet | Ligar o modo avião e lançar 2 ou 3 marcas | Aparece "Guardado, sem internet" e a prova segue | Desligar o modo avião: em até 15 segundos tudo é enviado |
| 3.14 | Pessoa que não está na hora | "Chamar depois" | Ela volta no fim da rodada | "Mais opções" tem: passou a vez, não compareceu, desclassificar |
| 3.15 | Passar da folha para o sistema | "Passar do papel" | Mostra todas as tentativas de uma pessoa antes de ir para a próxima | |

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
| 5.6 | Organizador vê quem ganhou | **Classificação** → tocar na prova | O pódio, a lista e, em cima, "Pronta para a premiação" ou o que ainda falta | Só a organização abre esta tela. Sem internet, ela continua aberta e diz "Sem atualizar desde" e a hora |

---

## 4. Pontos de atenção (onde costuma quebrar)

- **Tela do papel some do menu sem aviso:** Provas depende do toggle **Pontuação**; Chamadas depende de **Chamada**. Se o módulo estiver desligado no evento, a tela não aparece mesmo com o papel certo.
- **Atleta não confirmado não aparece pro juiz nem vira representante.** O filtro `confirmado` é silencioso: a tela só mostra "nenhum atleta".
- **A nota é por juiz.** Com duas notas para a mesma pessoa, a colocação não aparece. No salto e no dardo, dois juízes podem dividir as tentativas: só some se lançarem valores diferentes para a mesma.
- **Acesso direto por URL** (`/delegacao`, `/monitor`) abre a tela mesmo sem escopo (dados vêm vazios): vale testar.
- **Papel só vale após recarregar** a sessão do usuário após ser atribuído.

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
