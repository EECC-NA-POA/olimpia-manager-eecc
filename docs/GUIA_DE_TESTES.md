# Guia de Teste de Fluxo — Reunião de Validação

Roteiro para uma sessão de ~1h em que cada participante assume um **papel** e percorre os **fluxos reais** do sistema, de ponta a ponta. O objetivo é achar **onde o fluxo quebra** (não avaliar estética): inscrição → confirmação → pontuação → resultado, chamadas, delegação, etc.

**Evento do teste:** *Olimpíadas Estaduais - Edição Porto Alegre/RS - 2025*.

> Dica de condução: projete este guia (ou a versão em página) e conduza por **rodadas**. Alguns passos dependem de outros papéis (ex.: o juiz só pontua depois que o organizador confirma o atleta), então respeite a ordem das rodadas.

---

## 1. Papéis e estações

Distribua os papéis entre os participantes (1 ou mais pessoas por papel). Todos começam também como **atleta** (todos se inscrevem no evento).

| Papel | O que vai testar | Pré-requisito |
|---|---|---|
| **Atleta** | Inscrição no evento, modalidades, pagamento, cronograma, ver resultado | Nenhum (auto-serviço) |
| **Organizador / Admin** | Confirmar pagamentos, gerir atletas, atribuir papéis, configurar, estatísticas | Papel ADM/ORG já atribuído |
| **Juiz** | Dar nota aos atletas e às equipes, ver a colocação | Papel **atribuído** por ADM/ORG |
| **Rep. de Delegação** | Escopo por filial, inscrição em lote, representantes | Papel + delegação configurada |
| **Filósofo Monitor** | Criar chamada, registrar presença, histórico | Ser **representante de modalidade** |

> ⚠️ **Importante:** os papéis **Juiz**, **Rep. de Delegação** e **Filósofo Monitor** **não são auto-serviço**. O participante não consegue "virar juiz" sozinho — um **Organizador/Admin precisa atribuir** o papel antes (ver Setup). Juiz e Monitor entram pelo **menu lateral**, não pela tela de seleção de perfil.

---

## 2. Setup (Facilitador / Admin — fazer ANTES da reunião)

Checklist do organizador antes de todos começarem:

- [ ] **Reabrir o evento para teste.** *Administração → Informações Básicas*, tocando em **Mudar** ao lado de cada resposta:
  - **Situação** = **Em teste** (o evento está "Encerrado" hoje).
  - **Datas de inscrição** abertas (início no passado, fim no futuro).
  - **Página pública** ligada (para aparecer na seleção de eventos e ter o link para compartilhar).
  - Em **Recursos**, **Pontuação** e **Chamada** **ligadas** — sem eles, os menus **Juiz** e **Filósofo Monitor** não aparecem.
- [ ] **Conferir Perfis e Taxas.** *Administração → Perfis e Taxas*: existem perfis com taxa (ex.: **Atleta**, **Público Geral**) e o perfil **Juiz** cadastrado.
- [ ] **Conferir as regras de pontuação.** *Administração → Regras de Pontuação*: as modalidades que o juiz vai testar não podem estar com "Falta configurar". Toque em **Configurar** e responda às perguntas (de 1 a 5, quase todas de um toque). Sem regras, o juiz não consegue dar nota.
- [ ] **Atribuir papéis aos voluntários.** *Administração → Perfis de usuários*: abra o usuário-voluntário e marque **Juiz** / **Rep. de Delegação** / **Filósofo Monitor** conforme a estação dele. (Salvar → o papel vale no próximo login/carregamento.)
- [ ] **(Se for testar Delegação/Monitor)**:
  - *Administração → Delegações*: crie uma delegação, vincule **sedes** e adicione o **Rep. de Delegação**.
  - *Delegação → Representantes*: cadastre o **Filósofo Monitor** como **representante de uma modalidade** (o atleta precisa estar **confirmado** naquela modalidade).

> Sugestão: escolha **2–3 modalidades** para focar o teste — uma individual com modelo (ex.: **Corrida 100m** ou **Natação - Crawl 50m**), uma subjetiva (ex.: **Poesia Declamada**) e uma coletiva (ex.: **Vôlei**, testa a aba Equipes).

---

## 3. Roteiro por rodadas

Cada passo traz **onde** acontece e **⚠️ o que observar** (onde é mais provável achar bug). Registre tudo o que divergir (ver seção 5).

### Rodada 0 — Todos se inscrevem (atleta)

| # | Ação | Onde | Resultado esperado | ⚠️ Observar |
|---|---|---|---|---|
| 0.0 | Abrir a página principal sem entrar, escolher a sede e tocar em **Ver evento** | Página principal | Página do evento com data, local, valor e o botão **Quero me inscrever** | Testar **Enviar no WhatsApp**, **Abrir no mapa** e abrir o link recebido em outro celular |
| 0.1 | Criar conta / login | Tela de login/cadastro | Entra no sistema | Nome completo exige 2+ palavras; validação de e-mail |
| 0.2 | Selecionar o evento | Seleção de eventos, ou direto se veio pela página do evento | Só aparecem os eventos da própria sede. Quem veio pela página do evento volta para ela com a inscrição aberta | Se o evento **não aparece**: status não está "Em Teste" ou visibilidade off |
| 0.3 | Inscrever-se escolhendo o **perfil** | Fluxo de inscrição no evento | Inscrição criada com a **taxa do perfil** (Atleta/Público Geral) | Cada perfil tem taxa diferente; confira o valor mostrado |
| 0.4 | (Se tiver múltiplos perfis) Escolher "entrar como atleta" | Tela "Selecione como deseja entrar" | Vai para o painel do atleta | Juiz/Monitor **não** aparecem aqui — é pelo menu |

### Rodada 1 — Organizador prepara o terreno

| # | Ação | Onde | Resultado esperado | ⚠️ Observar |
|---|---|---|---|---|
| 1.1 | Confirmar pagamento dos atletas de teste | Dashboard → **Atletas** → abrir atleta → **Confirmado** | Status vira Confirmado; entra no "Total Pago" | Só 1 pagamento por atleta; valor = taxa do perfil |
| 1.2 | Confirmar inscrições em modalidades | Dashboard → **Inscrições** | Inscrições ficam **confirmadas** | **Crítico:** o juiz só vê atletas com inscrição **confirmado** |
| 1.3 | Atribuir papéis que faltarem | *Administração → Perfis de usuários* | Voluntário recebe Juiz/RDD/FMON | Papel só vale após recarregar a sessão |
| 1.4 | (Opcional) Isentar um atleta | Card do atleta → **Marcar como isento** | Pede **justificativa**; registra quem concedeu | Só ADM/ORG/RDD; isento não zera o valor da taxa |

### Rodada 2 — Atleta completa o cadastro

| # | Ação | Onde | Resultado esperado | ⚠️ Observar |
|---|---|---|---|---|
| 2.1 | Inscrever-se em modalidades | Painel do atleta | Modalidades adicionadas | Modalidade coletiva (Vôlei) vs individual |
| 2.2 | Enviar comprovante de pagamento | Painel do atleta / Pagamento | Comprovante anexado; status pendente até confirmação | Reenviar comprovante não muda o valor |
| 2.3 | Ver o cronograma | Menu **Cronograma** | Mostra a programação do evento | Datas/horários coerentes |

### Rodada 3 — Juiz pontua

| # | Ação | Onde | Resultado esperado | ⚠️ Observar |
|---|---|---|---|---|
| 3.1 | Entrar como juiz | **Menu → Juiz** (não é pela seleção de perfil) | Abre "Painel do Juiz" com a lista de modalidades | Se o menu **Juiz não aparece**: papel não atribuído **ou** Pontuação desligada no evento |
| 3.2 | Tocar em uma modalidade **com modelo** | Lista de modalidades | Mostra os atletas, ou as equipes se for coletiva | Se disser que ainda não pode receber nota, falta configurar o modelo |
| 3.3 | Ver a lista de atletas | Cartões da modalidade | Lista atletas **confirmados** | Vazio? Quase sempre é inscrição **não confirmada** (Rodada 1.2) |
| 3.4 | (Se usar baterias) Escolher ou criar a bateria | "Escolha a bateria" | Bateria selecionada | A bateria só passa a existir com a 1ª nota salva nela |
| 3.5 | Tocar em "Dar nota" e preencher | Cartão do atleta | Abre a ficha com os campos do modelo | Aceita vírgula ou ponto. Valor inválido mostra o erro e não salva |
| 3.6 | Salvar | "Salvar nota" | Aviso "Nota de ... salva" | A nota é **por juiz** (2 juízes = 2 notas) |
| 3.7 | Editar e apagar | "Editar nota" | Muda só a nota deste juiz, nesta bateria | Conferir que a nota das outras baterias continua igual |
| 3.8 | Conferir os resultados | "Conferir resultados" → marcar quem está certo → "Confirmar" | O cartão mostra "Conferido" | Editar a nota depois tira o "Conferido" |
| 3.9 | Atleta olha o celular antes e depois | Menu → **Minhas pontuações** | Antes: aviso "Ainda não é o resultado final". Depois: "Oficial" | A tela se atualiza sozinha em até 30 segundos |
| 3.10 | Lançar quem não teve resultado | "Não teve resultado? Escolha o motivo" | O cartão mostra a situação, sem tempo nem colocação | Zero não é aceito em tempo e distância |
| 3.11 | Conferir a colocação | Cartões | "1º lugar" e seguintes aparecem sozinhos | Não aparece se dois juízes deram nota para a mesma pessoa |
| 3.12 | Salto ou dardo: lançar na hora da prova | "Lançar na hora da prova" → digitar 4, 3, 2 → "Salvar 4,32 m" | A próxima pessoa aparece sozinha. "Queimou" é um toque só | Precisa do modelo "Quem vai mais longe ou mais alto". "Desfazer" volta para a pessoa anterior |
| 3.13 | Testar sem internet | Ligar o modo avião e lançar 2 ou 3 marcas | Aparece "Guardado, sem internet" e a prova segue | Desligar o modo avião: em até 15 segundos tudo é enviado |
| 3.14 | Pessoa que não está na hora | "Chamar depois" | Ela volta no fim da rodada | "Mais opções" tem: passou a vez, não compareceu, desclassificar |
| 3.15 | Passar da folha para o sistema | "Passar do papel" | Mostra todas as tentativas de uma pessoa antes de ir para a próxima | |

### Rodada 4 — Delegação e Monitor

| # | Ação | Onde | Resultado esperado | ⚠️ Observar |
|---|---|---|---|---|
| 4.1 | Entrar como Rep. de Delegação | **Menu → Delegação** | Dashboard da Delegação (dados só das filiais do escopo) | Se "Delegação" não aparece: papel RDD não atribuído |
| 4.2 | Inscrição em lote | Aba **Inscrição em Lote** → escolher modalidade → marcar atletas → Inscrever | Atletas inscritos na modalidade | O seletor lista **todas** as modalidades; a lista de atletas é só do escopo |
| 4.3 | Tornar atleta representante de modalidade | Aba **Representantes** | Cria representante (habilita o monitor) | Atleta precisa estar **confirmado** na modalidade |
| 4.4 | Entrar como Filósofo Monitor | **Menu → Filósofo Monitor** | Seções Chamadas, Modalidades, Cronograma, Avisos aos atletas e Frequência | "Nenhuma chamada por aqui" sem o botão de nova chamada? Falta ser representante (4.3) |
| 4.5 | Fazer uma chamada | **Fazer nova chamada** → tocar em Presente, Atrasado ou Ausente → **Salvar chamada** | Aparece no alto da lista | Quem ficar sem marcar é salvo como ausente |
| 4.6 | Sair sem salvar | No meio da chamada, usar o voltar do celular | A lista mostra "Você começou uma chamada" com **Continuar** | O que foi marcado tem que voltar |
| 4.7 | Editar uma chamada | Tocar na chamada → mudar → **Salvar chamada** | Números da Frequência mudam | Conferir se a hora continua a mesma |
| 4.8 | Ver o histórico | Entrar como organizador → abrir a chamada → **Histórico de alterações** | Quem mudou, o quê e quando | Só a organização vê |
| 4.9 | Enviar aviso | **Avisos aos atletas** → escolher modalidades → **Enviar aviso** | Chega nas notificações dos atletas | Só para as modalidades marcadas |

### Rodada 5 — Fechamento (todos conferem)

| # | Ação | Onde | Resultado esperado | ⚠️ Observar |
|---|---|---|---|---|
| 5.1 | Atleta vê a própria pontuação | Menu → **Minhas pontuações** | Resultado de cada modalidade, com "Oficial" no que foi conferido | A colocação não aparece para o atleta. Quem cadastrou criança vê o resultado dela também |
| 5.2 | Organizador confere estatísticas | Dashboard → **Estatísticas** | Pessoas no evento, quanto falta receber e de quais sedes, modalidades lotadas e vazias, sedes sem ninguém | Os números batem com a lista de atletas |
| 5.3 | Abrir a lista a partir do número | Estatísticas → tocar em **Ainda não confirmado** ou em uma sede | Vai para Atletas já filtrado, do alto da página | A lista abre com a mesma quantidade que estava no cartão |
| 5.4 | Delegação confere a própria sede | Menu → **Delegação** → **Estatísticas** → tocar em "pessoas ainda não escolheram modalidade" | Os nomes abrem ali mesmo; tocar em um nome abre a pessoa em Atletas | Quem é Público Geral ou cancelou não entra nessa conta |
| 5.5 | Ver quem está faltando | **Frequência** (organização ou monitor) | Quem faltou nas 2 últimas chamadas da mesma modalidade aparece no alto, com as últimas 5 | Falta só conta na chamada da sede da pessoa. Uma chamada feita por monitor de outra sede não gera falta |

---

## 4. Pontos de atenção (onde costuma quebrar)

- **Menu do papel some sem aviso:** Juiz depende do toggle **Pontuação**; Filósofo Monitor depende de **Chamadas**. Se o módulo estiver off no evento, o menu não aparece mesmo com o papel certo.
- **Atleta não confirmado não aparece pro juiz nem vira representante.** O filtro `confirmado` é silencioso — a tela só mostra "nenhum atleta".
- **A nota é por juiz.** Com duas notas para a mesma pessoa, a colocação não aparece. No salto e no dardo, dois juízes podem dividir as tentativas: só some se lançarem valores diferentes para a mesma.
- **Acesso direto por URL** (`/delegacao`, `/monitor`) abre a tela mesmo sem escopo (dados vêm vazios) — vale testar.
- **Papel só vale após recarregar** a sessão do usuário após ser atribuído.

---

## 5. Como registrar bugs, dúvidas e sugestões

Durante o teste, **todo mundo registra** — não basta falar em voz alta.

1. **Planilha oficial** (registro estruturado, para o que ficar de acompanhamento): [Planilha de Testes](https://docs.google.com/spreadsheets/d/1lmrVRody8M9XqbQxAm_2GzXfndDOK3pRqOrrmHVxISU/edit). Use para bugs maiores, ideias de tela e sugestões de melhoria.
2. **Grupo de bugs rápidos** (facilitador + 2): coisas que quebram na hora → mandar no grupo para correção imediata.
3. **Gravar o áudio** da reunião: captura bruta de tudo que for falado, para não se perder relato nenhum.

### Modelo de registro (caso precise de um rápido)

| Papel | Fluxo / Tela | O que fez | O que esperava | O que aconteceu | Tipo | Severidade | Print |
|---|---|---|---|---|---|---|---|
| Juiz | Pontuações → Corrida 100m | Salvei a nota | Ver no ranking | Ranking sem posição | Bug | Média | link |

*Tipo:* bug · melhoria · dúvida. *Severidade:* baixa · média · alta · bloqueia.
