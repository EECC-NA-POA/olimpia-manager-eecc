# CLAUDE.md — olimpia-manager-eecc

Guia para agentes de IA trabalhando neste repositório. Leia antes de propor mudanças.

## Visão geral

Sistema de gestão de olimpíadas/eventos esportivos da Nova Acrópole Brasil (produção: `olimpia.nova-acropole.org.br`). React 18 + TypeScript + Vite + shadcn/ui + Tailwind. Hospedado na **Lovable.dev**. Dados no **Supabase self-hosted** (`sb.nova-acropole.org.br`). Data fetching com TanStack React Query.

## Fluxo de trabalho (OBRIGATÓRIO)

- **Produção builda automaticamente da branch `main`** — merge em `main` = deploy. **Há também um pipeline de build/deploy gerenciado por um terceiro, separado do build nativo da Lovable** (o usuário não tem acesso a ele neste projeto). Esse pipeline aparentemente roda `npm ci` (editar `package-lock.json` quebra a atualização automática dele — se isso acontecer, é preciso avisar o operador para ajustar manualmente do lado dele). **Suas próprias variáveis de ambiente** (`VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`) precisam estar configuradas nele — não basta configurar só na Lovable. Já aconteceu de um build de produção subir sem essas env vars (ver "Falha alta e visível..." abaixo) — se voltar a acontecer, é sinal de que esse pipeline terceiro está com a configuração incompleta.
- Toda mudança vai por **feature branch → PR → merge em `main`**. Nunca commitar direto na `main`.
- Mensagens de commit/PR: pode usar ASCII simples (o ambiente às vezes quebra acentos no shell).
- Após o deploy, mudanças podem exigir **Ctrl+Shift+R** (cache de bundle na Lovable).

## Banco de dados — LEIA COM ATENÇÃO

- Migrações ficam em `supabase/migrations/` mas são **executadas MANUALMENTE** pelo usuário no SQL Editor do Studio (`studio-sb.nova-acropole.org.br`, acesso via **VPN**). O deploy da Lovable **NÃO** roda migração — só publica o frontend. Sempre avise o usuário quais migrações rodar após o merge, em linguagem clara de "isto ainda não está em produção até você rodar X no Studio".
- Objetos não versionados (views/triggers/RPCs/**RLS policies**) só existem no banco. Antes de alterar uma view como `vw_analytics_inscricoes` ou uma policy de RLS, **peça/obtenha a definição atual** (o usuário pode colar do Studio) e reescreva a partir dela — **nunca assuma** o que uma policy faz.
- O **MCP do Supabase aponta para outro projeto (vazio)** — NÃO use `mcp__supabase__*` para este banco. Para leitura de diagnóstico, use a REST API com a anon key do `.env` (só leitura; RLS bloqueia escrita anônima e muitas tabelas). Endpoint OpenAPI (`/rest/v1/`) lista colunas de tudo.
- **Auth:** a anon key é **não-JWT**; requisições anônimas via client JS mandam Bearer inválido (use `apikey` header em `publicFetch` para chamadas públicas). Requisições **autenticadas** (pós-login) carregam o JWT do usuário, então `auth.uid()` **resolve** em RLS e RPCs `SECURITY DEFINER`.

## Regras invioláveis

- **NUNCA** hardcode `VITE_SUPABASE_ANON_KEY` — só via `import.meta.env.VITE_SUPABASE_ANON_KEY`.
- Entregar soluções **definitivas, sem erros visíveis ao usuário final** (tratar loading/erro, não deixar mensagem genérica).
- **NUNCA confie em RLS sem ver a definição real.** Este projeto já teve policies com `role=public, qual=true` (liberando escrita a usuários não-autenticados) e junções sem correlacionar o chamador ao registro-alvo (ver "Auditoria de segurança" abaixo). Antes de declarar uma tabela "protegida", peça o dump de `pg_policies` — não assuma pelo nome da policy.

## Modelo de autorização (RPCs `SECURITY DEFINER`)

Escritas em tabelas sensíveis (`pagamentos`, `papeis_usuarios`) devem passar por **RPC `SECURITY DEFINER`**, nunca por `.from(tabela).update()/.insert()` direto do front — a RLS de UPDATE/INSERT nessas tabelas é deliberadamente restritiva (self-service limitado) desde a auditoria de 2026-07. Padrão a replicar (ver `conceder_isencao`, `atualizar_status_pagamento`, `atualizar_valor_pagamento` em `supabase/migrations/`):

```sql
CREATE OR REPLACE FUNCTION public.minha_rpc(p_atleta_id uuid, p_evento_id uuid, ...)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE v_uid uuid := auth.uid(); v_is_admin_org boolean; v_is_rdd boolean; v_atleta_filial uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Usuário não autenticado'; END IF;
  SELECT bool_or(pt.codigo IN ('ADM','ORG','ORE')), bool_or(pt.codigo = 'RDD')
    INTO v_is_admin_org, v_is_rdd
    FROM papeis_usuarios pu JOIN perfis p ON p.id=pu.perfil_id JOIN perfis_tipo pt ON pt.id=p.perfil_tipo_id
    WHERE pu.usuario_id = v_uid AND pu.evento_id = p_evento_id;
  IF COALESCE(v_is_admin_org, false) THEN NULL; -- qualquer atleta do evento
  ELSIF COALESCE(v_is_rdd, false) THEN
    SELECT filial_id INTO v_atleta_filial FROM usuarios WHERE id = p_atleta_id;
    IF v_atleta_filial <> ALL (get_user_delegacao_filiais(v_uid, p_evento_id)) THEN
      RAISE EXCEPTION 'Sem permissão: atleta fora da sua delegação'; END IF;
  ELSE RAISE EXCEPTION 'Sem permissão'; END IF;
  -- ... UPDATE/INSERT + trilha em <tabela>_audit_log
END; $$;
```

Auditoria (`pagamentos_audit_log`, `chamadas_audit_log`, `papeis_audit_log`): SELECT restrito a ADM/ORG/ORE(/MST) do **mesmo evento do registro** (nunca `USING(true)` — já corrigimos esse erro duas vezes nesta base).

## Auditoria de segurança (2026-07) — histórico e lições

Auditoria completa (13 eixos: segredos, authz, RLS, deps, LGPD etc.) rodada em 2026-07; achados corrigidos em `supabase/migrations/20260703_*` a `20260705_*` — ver essas migrações para o detalhe de cada fix. Resumo do que mudou e o que **não repetir**:

- **`.env` não é mais versionado** (`.gitignore` cobre `*-adminsdk-*.json`/`*service-account*.json`); nunca commitar segredos de servidor (`service_role`, private keys) — só em variáveis de ambiente do host.
- **RPCs de pagamento/papéis** (`atualizar_status_pagamento`, `atualizar_valor_pagamento`, `assign_user_profiles`, `swap_user_profile`, `process_dependent_registration`) validam papel do chamador — seguir o padrão acima em qualquer RPC nova sobre essas tabelas.
- **RLS mais crítica encontrada:** `papeis_usuarios` tinha policy `role=public` com `qual=true`/`with_check=true` — permitia auto-atribuição de **qualquer papel** (inclusive ADM) **sem login**, contornando toda RPC segura. `pagamentos` tinha uma policy de RDD sem correlacionar `pu.usuario_id`/`pu.evento_id` ao chamador/evento — qualquer autenticado controlava pagamento de qualquer atleta da própria filial. **Lição:** ao escrever/revisar uma policy, sempre correlacione explicitamente `pu.usuario_id = auth.uid()` e `pu.evento_id = <evento do registro-alvo>` — nunca deixe um `EXISTS` sem essa correlação.
- Toda tela sob papel restrito usa `<RequireArea area="...">` (`src/components/auth/RequireArea.tsx`), que só monta o conteúdo depois de confirmar o papel. Papéis por tela e por item de menu ficam **só** em `src/lib/access/roles.ts` (`AREAS`). Rota nova restrita: incluir a área ali e envolver a tela; não confiar só em esconder o item de menu, nem copiar guarda com `useEffect`.
- `vite.config.ts`: `esbuild.drop` remove `console.*` em produção (evita vazar PII); plugin `transformIndexHtml` remove o script `cdn.gpteng.co/gptengineer.js` (edição visual da Lovable) do build de produção, mantendo-o em dev.
- Edge Functions `process-event-registration` e `send-payment-proof` foram **removidas** (usavam `service_role` sem checar JWT/vínculo, e eram órfãs — nada no app as invocava). Antes de criar uma Edge Function nova, confirmar que algo realmente a chama (`supabase.functions.invoke`) e que ela valida o JWT do chamador se não for `SECURITY DEFINER`-equivalente.
- **Follow-up conhecido, não corrigido (baixa prioridade):** `inscricoes_eventos_select_policy` permite SELECT amplo (`qual=true`) a qualquer autenticado — não corrigido para evitar quebrar dashboards que dependem dessa leitura ampla sem auditoria prévia de todos os consumidores. Revisar se for mexer nessa tabela.
- **Bucket `payment-proofs` é privado** (`public=false`, confirmado): `getPublicUrl` gera um link que não abre. Quem for enviar ou mostrar comprovante deve usar `createSignedUrl`.

## Falha alta e visível quando faltam env vars do Supabase (2026-07-06)

Login e busca de `filiais` (campos País/Estado/Sede no cadastro) falhavam intermitentemente com **401 `{"message":"Invalid authentication credentials"}`**. Causa raiz confirmada por teste direto no servidor (comparando `apikey` correta vs. ausente vs. inválida — só a inválida reproduz essa mensagem exata): `src/lib/supabase.ts`, `src/lib/supabase-public.ts` e uma 3ª instância duplicada em `EventsLandingContainer.tsx` tinham, cada um, um **fallback local diferente** para quando `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` não estavam definidas no ambiente de build — o app subia normalmente com uma chave falsa embutida, e só falhava depois, de forma intermitente (dependendo de qual build/deploy estava no ar) e sem relação óbvia com a causa real.

**Corrigido:** `src/lib/requireSupabaseEnv.ts` centraliza a checagem — se as env vars faltarem, renderiza uma tela de erro clara e interrompe o boot, em vez de seguir com uma chave falsa; `vite.config.ts` agora aborta o build de produção (`process.exit(1)`) se essas env vars não estiverem no ambiente do build. **Lição:** nunca usar fallback silencioso para credencial de serviço externo — se cada arquivo inventa seu próprio fallback, uma env var faltando vira um bug "fantasma" difícil de diagnosticar; prefira falhar alto e cedo, no boot ou no build.

## Sessão, papéis e rotas no front (2026-12)

- **Papel se decide por `perfis_tipo.codigo`, nunca pelo nome do perfil** (o nome é editável). Com o usuário logado: `hasRole(user, 'admin', 'organizador')`. Consulta direta ao banco: `fetchRoleCodes` + `codesInclude` (`src/lib/access/eventRoles.ts`), que **lança** em erro: "não consegui verificar" não é "sem permissão".
- **`AuthProvider`**: eventos de autenticação disparam a cada volta para a aba, então nunca substituem o usuário carregado. Falha de rede mantém os papéis atuais; sem papéis ainda, a tela mostra "Tentar novamente" (`profileError`/`reloadProfile`).
- **`signOut()` do `useAuth`** já limpa tudo e navega para o início; vale só para o aparelho atual. Não chamar `navigate` nem apagar `currentEventId` antes.
- **Problema passageiro do servidor de login** (429, 500, 503) não tira ninguém da conta: `src/lib/sessionFetch.ts` faz a tela ver o mesmo que sem internet, e barra pedido sem a identidade de quem está na conta. Testes em `sessionFetch.test.ts`.
- **Inatividade (30 min)** só derruba ADM/ORG/Master, com aviso 2 min antes. Os demais ficam logados.
- **Rota pública nova**: incluir em `src/App.tsx` e em `PUBLIC_ROUTES` (`src/constants/routes.ts`).
- **Tela nova com login**: uma linha em `MENU_PAGES` ou `PLAIN_PAGES` (`src/pages/lazyPages.ts`). `src/App.tsx` monta as rotas dessa lista, dentro de `<RequireAuth>`, que guarda o destino e volta a ele depois do login.
- **Cada tela só baixa quando alguém abre** (`src/lib/lazyPage.ts`), e as outras que a pessoa pode usar baixam em segundo plano. Quem está com a página aberta quando sai versão nova não acha mais os arquivos antigos: a página se recarrega sozinha, uma vez. A página inicial e a do evento ficam no primeiro arquivo, o que todo mundo baixa: não importar nelas formulário (`zod`, `react-hook-form`) nem tela de quem está logado.
- **Recuperação de senha**: `/reset-password` aceita `token_hash` (abre em qualquer navegador) e `code` (só no navegador que pediu). O modelo de e-mail no servidor precisa usar `{{ .SiteURL }}/reset-password?token_hash={{ .TokenHash }}&type=recovery`.

## Celular: um site só, sem app nativo (2026-12)

- O app Android (Capacitor) foi abandonado e removido (`src/mobile/`, `android/`). O celular usa as **mesmas telas** do site: não criar versão paralela de tela para celular, ajustar a que existe.
- Os pacotes `@capacitor/*` e os comandos `cap:*` ainda estão no `package.json`, sem uso, até o PR de dependências. **Não voltar a importar.**
- As tabelas, gatilhos e a função `send-push` de notificação push continuam no banco e em `supabase/`, mas nenhum aparelho novo se registra e o workflow que renovava a chave do Firebase saiu.
- Chaves gravadas no aparelho (`olimpics_auth_token`, `olimpia_last_activity`, `olimpia_first_login`, `olimpia-language`): trocar o nome de qualquer uma desloga ou perde a preferência de quem já usa.
- `src/components/ui/` tem peças sem uso no momento: é a biblioteca, pode ficar. Fora dali, tela ou hook que nada importa deve ser apagado, não guardado.

## Sem internet e instalar no celular (2026-12)

- **Site guardado no aparelho**: `public/sw.js`, ligado e desligado pela constante de `src/lib/siteOffline.ts` (`nobody`, `judges`, `everyone`). Só guarda páginas e arquivos do site, nunca dados. Para desligar, voltar a constante para `nobody` e publicar. **Nunca apagar o `public/sw.js`**: quem já o tem continuaria com o antigo. O build não converte `public/`: ali, só o JavaScript que o iOS 15 entende.
- **Versão nova** entra inteira ou não entra: com sinal ruim abre a que já está no aparelho, e a nova fica para a próxima abertura. Não publicar na véspera nem no dia de um evento.
- **Papéis guardados** (`src/lib/savedProfile.ts`): sem internet, ou depois de 3 s sem resposta, valem os últimos que o servidor deu. Só decidem que tela aparece, e somem ao sair da conta.
- **Dados guardados no aparelho** (mesma constante): `src/hooks/useDeviceCopy.ts` guarda sozinho as leituras da lista `KEPT` e as devolve às telas de `READING_PATHS` quando a internet não responde. As telas não sabem disso: usam `useQuery` como sempre. Consulta nova do juiz ou do monitor: pôr o nome na lista e, se a prova depender dela, também em `useJudgeDownload.ts` ou `useMonitorDownload.ts`, que baixam tudo antes e dizem "Pronto para usar sem internet". Tela com formulário que grava **nunca** entra em `READING_PATHS`: gravaria o velho por cima. Documento, contato e pagamento de ninguém vão para o aparelho. Mudou o formato de uma leitura: aumentar `FORMAT` em `src/lib/deviceCopy.ts`.
- **O que falta enviar sobe de qualquer tela**: a moldura carrega `WaitingSender` só quando há algo esperando neste aparelho (`src/lib/waitingKeys.ts`, que não importa nada, para a tela de entrar também poder perguntar). O alto da tela avisa, "Sair" pergunta antes (`useLogout`), e a saída por tempo parado espera.
- **Instalar no celular**: `public/instalar.json`, `src/lib/install.ts` e `navigation/InstallApp.tsx`. No Android a pergunta é a do navegador; no iPhone, passo a passo.

## Base visual (2026-12)

- **Tamanho de toque**: `src/index.css` define `--tap-min` (44 px), `--tap-field` (48 px), `--tap-box` (24 px) e `--tap`. As peças de `src/components/ui/` usam como tamanho **mínimo** no celular e tablet; no computador com mouse valem `auto` e nada muda. `h-8` ou `size="sm"` numa tela continua com 44 px no celular. Botão sem usar `<Button>`: pôr `min-h-[var(--tap-min)]`, ou a classe `tap-area` (aumenta só a área que responde ao dedo).
- **Letras** ficam no site (`src/assets/letras/`), nunca em servidor de fora: com sinal ruim ele segura a tela em branco.
- **Letra**: campos têm 16 px no celular (menos que isso o iPhone dá zoom sozinho). Texto nunca abaixo de 12 px (`text-xs`).
- **Celular antigo** (iPhone 6s e 7 pararam no iOS 15, Android 6 no Chrome 106, e há quem não atualize): expressão regular sem `(?<=` nem `(?<!`, que não deixam a página abrir (capturar em um grupo o que vem antes). Altura de janela em `%`, e dentro dela `var(--screen)`, nunca `dvh` sozinho: sem ele o botão de baixo sai da tela. Medida de caixa (`cqw`, `cqh`) com o valor comum antes. Comando novo do JavaScript: ver se o iOS 14 tem; os que faltam estão em `src/lib/oldPhones.ts`.
- **Cores**: verde só pelo tema (`primary` ou `olimpics-green-primary`), nunca em código fixo. Laranja da marca é fundo com texto **escuro** (`text-foreground`); laranja como texto é `olimpics-orange-strong`. Todo texto precisa de contraste 4,5:1.
- **Avisos**: um único `<Toaster />`, em `src/App.tsx`. Usar `toast` do `sonner`.
- **Diálogos**: `DialogContent` já limita a altura e rola. Não repetir `max-h`/`overflow` sem motivo.
- **Menu e seções**: cada seção de uma área é uma tarefa em `src/components/navigation/tasks.ts`, de onde saem o menu, a barra do celular, o título, a ajuda e o `?secao=`. Tela nova: uma linha ali e o `case` na tela da área (sem o `case`, aparece o aviso de erro). O papel continua só em `AREAS`. Dentro da área, `useSection()` diz qual mostrar. Partes da mesma seção: `Tabs`.
- **Alto da tela** (`navigation/PageHeader.tsx`): o título é da moldura, a tela não repete. Botão principal: `<PageActions>`. Tela de dentro (uma chamada, uma modalidade): `<DetailHeader title={...} />`, que põe o nome e a volta no alto, com os botões dela em `<DetailActions>` (no celular, só o desenho). Dentro de perguntas, `isStep`: a volta se chama só Voltar. O que gruda no alto usa `top: calc(var(--shell-top) + ...)`.
- **Voltar do celular** (`src/hooks/useBackButton.ts`) fecha só o que está por cima. `Dialog`, `ConfirmDialog` e `QuestionDialog` já cuidam disso. Ficha ou tela de dentro que abre por cima de uma lista: `useUrlPanel('parametro')`, que a guarda no endereço; se ela for um `Dialog`, leva `inHistory`, para não contar duas vezes.
- **Sair de uma tela pelo código**: `goBackScreens()`, nunca `navigate(-1)`. Ele leva junto as janelas abertas e ignora o toque duplo. Trocar o endereço (`replace`) de dentro de uma janela: `goBackScreens(0, () => ...)`.
- **Toque duplo** (`src/hooks/useSingleTap.ts`): quem tem pouca prática toca duas vezes. O segundo toque já é ignorado quando o endereço muda, quando abre ou fecha janela, menu ou caixa de escolha, e em todo botão com `aria-expanded`. Botão que grava usa `useSingleTap`. Pergunta que abre no lugar dos botões: `useClosingTap()`. Linha ou botão que some e deixa outro no lugar: `ignoreSecondTap()`. Botão feito para tocar várias vezes seguidas: `data-repeatable`.
- **Lista de linhas**: `RowBox` é a caixa (`src/components/ui/row-box.tsx`), com `MoreButton` para abrir aos poucos. Dentro dela: `RowList` (colunas no computador), `ListRow`, `ExpandableRow` ou `AnswerRow` (uma resposta que se toca para mudar).
- **Tabelas**: `ResponsiveTable` (`src/components/ui/responsive-table.tsx`). As colunas são descritas uma vez; no celular vira um cartão por linha.
- **Navegação no celular**: abaixo de 1024 px, `TopBar` (título e sino) e `BottomBar` (as três telas que a pessoa mais usa, em `BAR_TASKS`, e o Menu, com todo o resto).
- **Carregando, erro e vazio**: usar os de `src/components/dashboard/components/`. Falha de consulta mostra `ErrorState` com "Tentar novamente", nunca "nenhum registro".
- **Texto rico** (regulamento, avisos, política de privacidade): classe `.rich-text` (`src/styles/rich-text.css`). HTML passa antes por `sanitizeHtml`. Texto sem formatação, para lista e busca: `toPlainText`.
- **Consulta parada sem internet** não é erro para o React Query, e a tela ficaria em "Carregando": usar `hasLoadFailed` (`src/lib/api/queryStatus.ts`) para mostrar o `ErrorState`.
- **Datas sem hora** (`date` no banco): `parseDateOnly` e `formatDateOnly` (`src/lib/dates.ts`). `new Date('2026-12-22')` mostra o dia anterior no Brasil.

## Cronograma e notificações de quem participa (2026-12)

- **Cronograma** (`/cronograma`, `src/pages/Cronograma.tsx`): lê com `useActivities`, a mesma consulta da tela da organização. No celular mostra um dia por vez e abre no dia certo; no computador, um dia ao lado do outro (com mais de quatro dias, um por vez também).
- **Quem recebe uma notificação** é decidido na leitura, em `src/hooks/useNotifications.ts`: aviso com modalidade vale só para quem está inscrito nela (ou cadastrou uma criança que está), e aviso sem modalidade segue a sede do destino.

## Página principal e página de cada evento (2026-12)

- **Página principal** (`/` e `/events`): `EventsHome` (`src/components/public-events/`). O visitante vê todos os eventos ou os da sede que escolheu, guardada no aparelho (`useChosenBranch`) ou no link (`?sede=`). **Quem entrou vê só os da própria sede**, e os outros em `/events?outras=1`. Os blocos são por situação (`getEventBlocks`): "Acontecendo agora" vem primeiro e nunca fica escondido. Quem está logado e abre `/` vai para dentro do sistema.
- **A lista espera** as sedes e a situação da pessoa por 2,5 s (8 s quando nem a sede de quem entrou chegou) e depois mostra o que tem. Assim nada pula e ninguém vê, por um instante, evento de outra sede.
- **Todo evento tem página pública**, sem cadastrar nada: `/event/<nome>-<8 primeiros do id>` (`getEventPath`, `src/lib/publicEvents.ts`). Os endereços antigos (id, `slug_pagina`) continuam abrindo. Só aparece evento com `visibilidade_publica`. Não confundir com `/events/:id`, que entra no evento.
- **Ler dados públicos**: `src/lib/api/publicEvents.ts`, por `publicFetch`. Regra do banco pode esconder os vínculos com sedes, as taxas ou as modalidades de quem não entrou, e a resposta é lista vazia, sem erro. Por isso, para visitante, a tela nunca diz "não há" nem "gratuito": diz que aparece depois de entrar.
- **Situação do evento para o público**: `getPublicSituation`. Depois do prazo (`canStillEnroll`), a página para de falar em se inscrever. **De que sede é**: `describeAudience` (topo da página e WhatsApp) e `describeEventOwner` (lista). **Botão certo para cada pessoa**: `getEventAction` (`src/lib/publicEventAction.ts`). A página abre sem esperar a leitura de quem entrou: só o botão espera.
- **Local, endereço, sede organizadora e contato** não têm coluna: ficam no fim de `eventos.descricao`, no bloco "Informações do evento" (`src/lib/eventInfo.ts`). Mostrar a descrição sempre com `parseEventDescription(...).about` e gravar com `composeEventDescription`. Endereço no texto vira link e vídeo do YouTube aparece embaixo (`src/lib/textLinks.ts`). Telefone no meio do contato: `findPhone`, que na dúvida não devolve nada.
- **Perguntas do evento**: `EVENT_QUESTIONS` (`src/components/events/eventQuestions.tsx`), uma lista só para criar e para editar. Pergunta nova entra ali, com o campo em `EventFormSchema` e a coluna em `eventRow.ts`.
- **Criar evento** (`/criar-evento`, `CreateEventForm`): uma pergunta por tela. A página pública nasce ligada, a sede de quem cria já vem marcada e termina com o link para compartilhar. As respostas ficam guardadas na aba (`eventDraft.ts`), porque o celular fecha a página quando a pessoa sai para copiar algo. Depois que a linha de `eventos` existe, cada passo falha sozinho e a tela diz o que faltou (`missing`): criar de novo daria nome repetido. A taxa vai para o perfil pelo código (ATL e PGR), nunca pelo nome.
- **Editar evento** (`EventBasicInfo`): lista das respostas, cada uma com "Mudar", que grava só as colunas daquela pergunta (`EventAnswerDialog`). Gravação sem `.select()`, porque quem esconde o evento pode perder a leitura dele. A recusa silenciosa do banco é percebida pelo `updated_at`, que não muda. `EventPublicPage` mostra o link e o que falta na página.
- **Inscrever-se pela página do evento**: `?inscrever=1` (`ENROLL_PARAM`) abre a escolha na volta do login. Entrar e inscrever: `useEventEntry`.
- **Prévia do link no WhatsApp** vem de `index.html` e `public/compartilhar.jpg`, igual para todos os eventos: o site não gera página no servidor. Nome, data, cidade e sede vão no texto da mensagem (`getShareMessage`).
- **Imagens da marca**: `src/assets/brand/` (webp). Título grande: `font-display`. Verde escuro de fundo: `olimpics-green-deep`. Creme: `olimpics-cream`.
- **Desenho ou foto de atletas** traz sempre uma mulher e um homem, com o mesmo destaque. Na tocha (`TorchArt`), os dois aparecem inteiros em toda largura: onde o espaço é em pé, `tallWhen` troca o desenho. Mudou a altura de uma faixa, confira as duas cabeças de 320 a 2560 px.
- **Botão com altura mínima, nunca fixa** (`h-auto min-h-12 whitespace-normal`): com a letra do aparelho em 150%, o texto quebra em duas linhas.
- **Não apagar nada de `public/lovable-uploads/`**: a imagem pode estar em um evento ou em um link já compartilhado.

## Cadastro, login e inscrição (2026-12)

- **Entrar, criar conta, esqueci a senha e nova senha** usam a mesma moldura: `AuthLayout` e `AuthTitle` (`src/components/auth/AuthLayout.tsx`). O link que chega por e-mail abre `/login`, que lê com `readConfirmation` (`src/lib/access/recoveryLink.ts`) se deu certo ou venceu e avisa acima dos campos. Todo envio de confirmação leva `emailRedirectTo` com `/login`.
- **Voltar para o evento depois de criar a conta**: o destino fica guardado no aparelho por 24 horas (`src/lib/access/returnTo.ts`), porque o link do e-mail abre outra aba.
- **Escolher a sede** no cadastro: `LocationSelector`, que usa a lista com busca da página inicial (`BranchPicker`) e grava país, estado e sede de uma vez.
- **Erros de login, cadastro e senha**: `getAuthErrorKind` e `getAuthErrorMessage` (`src/lib/auth/authErrors.ts`). Os hooks (`useSignIn`, `useSignUp`) devolvem o erro **original**; só a tela traduz. Erro de envio fica fixo na tela (`FormAlert`), não só em aviso que some.
- **Campos com formato** (data, CPF, telefone): `MaskedInput` (`src/components/ui/masked-input.tsx`) com as funções de `src/lib/masks.ts`. Não usar `react-input-mask`. No banco vão só os números do CPF e do telefone.
- **Prazo de inscrição**: `getEnrollmentStatus` (`src/lib/eventEnrollment.ts`), em toda tela, com o motivo em `getEnrollmentClosedMessage`. Depois do prazo ninguém entra no evento, nem dependente, seja qual for o papel de quem cadastra. Quem já está no evento ainda escolhe modalidades até `data_fim_evento`. Evento `em_teste` ignora as datas.
- **Inscrição no evento**: só aparecem os perfis ATL e PGR que têm linha em `taxas_inscricao`. Evento sem taxa configurada mostra "Inscrições indisponíveis". Evento gratuito precisa da taxa cadastrada como isenta ou com valor zero.
- **Cadastro em passos**: uma pergunta por tela, com `StepForm` e `useFormSteps` (`src/components/auth/`). Usado no cadastro da pessoa (`SignUpForm`, 8 passos) e no da criança (`/cadastrar-dependente`, `DependentForm`, 5 passos com revisão no fim). Cada passo é uma entrada no histórico, então o "voltar" do celular volta uma pergunta. Todos os passos ficam montados. Campo novo entra na lista `steps`, com o nome em `fields` para ser conferido ao continuar. Pergunta de escolher uma opção: `isChoice` com `ChoiceList` (`src/components/ui/choice-list.tsx`), que responde e segue com um toque. Passo que nem sempre se aplica usa `skip`, sem sair da lista, senão o histórico aponta para o passo errado.
- **Interface nova já nasce assim no celular**: uma pergunta por tela e opção em botão grande, em vez de um formulário comprido de rolar. Vale também para as telas da organização.
- **Modalidade de criança**: só as com `faixa_etaria` infantil, abertas e que servem para o gênero dela (`useChildrenModalities`).
- **Formulário longo**: `noValidate`, `shouldFocusError: false` e `scrollToFirstError` no erro.

## Painel do atleta (2026-12)

- **Situação de pagamento e de inscrição**: rótulos e cores vêm de `src/lib/athleteStatus.ts`. O banco tem "confirmado" e "confirmada": comparar com `isConfirmedEnrollment`, `isActiveEnrollment` e `isCancelledEnrollment`, nunca com o texto.
- **Valor a pagar** é o de `pagamentos.valor` (a organização pode ajustar), com a taxa como reserva. Se o código PIX traz outro valor (`getPixCodeAmount`, `src/lib/pix.ts`), o código e o QR não aparecem, só a chave.
- **Modalidade que cada atleta vê**: `src/lib/modalityEligibility.ts` (situação, gênero, idade, vagas). Dado que falta não esconde nada.
- **Reinscrição** reaproveita a inscrição cancelada (`useModalityMutations`), para não duplicar.
- **Link de WhatsApp**: sempre `getWhatsAppUrl` (`src/lib/whatsapp.ts`). 55 também é DDD (Santa Maria/RS). **Copiar texto**: `CopyButton`.
- **Pontuações do atleta** saem de `pontuacoes` + `tentativas_pontuacao`, como na tela do juiz. Não usar `vw_pontuacoes_gerais_atletas`: nos tipos, ela não tem `evento_id`.

## Painéis da organização e da delegação (2026-12)

- **Cada seção carrega e falha sozinha**: `QuerySection` (`src/components/dashboard/components/QuerySection.tsx`). Se só a atualização falhar, a lista continua na tela com aviso. Quem junta duas consultas passa também `fetchStatus`: sem internet, a consulta fica parada sem acusar erro.
- **O banco recusa a consulta inteira** em dois casos que os testes com servidor simulado não pegam (as telas de Notificações, Avisos e Crianças caíram assim em 23/12/2026):
  - filtro com texto que a coluna não conhece, quando ela é uma lista fechada (`tipo_autor` com `atleta`): separar na tela;
  - tabelas ligadas por mais de uma chave (`pagamentos` e `usuarios`, por `atleta_id` e `isento_por`): uma consulta por tabela, ou o nome da chave (`tabela!nome_da_chave`).
- **Parte que só completa a tela** usa `withoutRefused`: se o banco recusar, a tela aparece sem ela. A parte principal continua mostrando o erro, com o código.
- **Listas do evento inteiro**: `fetchAllPages` e `fetchByIds` (`src/lib/api/fetchAllPages.ts`), sempre com `order` por chave única. O servidor corta respostas grandes sem avisar. Erro de consulta sobe, nunca vira lista vazia ou incompleta.
- **Mudar pagamento, isenção ou inscrição**: `src/components/athlete-card/hooks/useAthleteUpdates.ts`. Depois de gravar, `invalidateEnrollments` (`src/lib/api/enrollmentQueries.ts`). Motivo do erro: `getActionErrorDescription`.
- **Aprovar e reprovar inscrição**: `useReviewEnrollments` e `ReviewButtons` (`src/components/dashboard/enrollments/`), em Inscrições e na janela da pessoa. Sem pagamento em dia, a tela pergunta antes.
- **Situação de pagamento e de inscrição**: palavras e cores em `src/lib/athleteStatus.ts`, mostradas por `StatusBadge`. Vagas da modalidade: `VacancyHint`.
- **Janela da pessoa e modalidade do lote** ficam na URL (`useUrlPanel`): o voltar do celular fecha só o que abriu por último.
- **Outras gravações** (grupos, representantes, equipes): `useSaveMutation` (`src/hooks/useSaveMutation.ts`) avisa e relê a tela no sucesso e na falha. Mensagem própria para a pessoa: lançar `ActionError`. Apagar ou alterar sempre com `.select('id')`: sem permissão o banco não acusa erro, só devolve zero linhas.
- **Inscrever em modalidade**, uma pessoa ou várias: `enrollAthletes` (`src/lib/api/modalityEnrollments.ts`). Confere antes e reabre a inscrição cancelada ou reprovada, sem duplicar.
- **Marcar várias pessoas**: `PersonChecklist`, com `ActionBar` para o botão. **Uma sede por vez**: `BranchScope`. Uma delegação pode ter várias sedes: usar todas as `filialIds`, nunca só a primeira nem a sede da própria pessoa.
- **Modalidades do evento**: `useEventModalities`, com o nome por `getModalityLabel`, que junta a categoria. **Evento fechado**: `useReadOnlyEvent` e `ReadOnlyNotice`, em toda seção que grava.
- **Equipes**: `src/lib/api/teams.ts`. `posicao` e `raia` de `atletas_equipes` estão nos tipos, mas não existem no banco.
- **Confirmação antes de agir**: `ConfirmDialog` (`src/components/ui/confirm-dialog.tsx`), com o nome da pessoa e o botão dizendo o que acontece.
- **Busca por nome**: `matchesSearch` (`src/lib/text.ts`), que ignora acento e maiúscula. Nas telas, "sede" e não "filial".

## Notas do juiz (2026-12)

- **Telas** em `src/components/judge/`. Cada jeito de ganhar tem a sua (`launchers.ts`, ver "Provas com desenho"). Sem uma tela própria vale `DefaultScores`: `AthleteScores` ou `TeamScores` (também usada pela organização em Equipes), as duas com a lista `ScoreList`, que separa "Sem nota" e "Com nota". A nota é dada em `ScoreDialog`, uma pessoa ou equipe por vez, aberto por `?nota=`.
- **Ler e gravar**: só por `src/lib/api/scores.ts`. O banco guarda em `pontuacoes` quem recebeu a nota e quem deu, e em `tentativas_pontuacao` cada campo do modelo. `pontuacoes` **não tem** `valor_pontuacao`, `unidade`, `numero_bateria`, `raia` nem `posicao_final`, mesmo que os tipos digam que sim.
- **A bateria é um campo da nota** (`bateria` ou `numero_bateria` em `tentativas_pontuacao`). Final é 999. Registros antigos têm "Final" ou 0: ler com `parseHeat`. A final de quem já tem nota fica na **mesma linha** da pessoa, em campos que começam com `final__` (`FINAL_PREFIX`), porque o banco pode aceitar uma nota só por pessoa e juiz. Ao ler, essa linha vira duas notas (`splitFinal`).
- **Cada juiz tem a sua nota** por pessoa e bateria. Editar e apagar mexem só na dele. Nota de equipe é gravada em cada atleta da equipe, e a equipe também tem baterias (`useHeat`).
- **Provisório e oficial**: o atleta vê o resultado na hora, com aviso de que falta conferir. O juiz confere em `ConfirmScores`, que grava `conferida` = 1 em `tentativas_pontuacao`. Salvar a nota de novo volta para 0, antes de mudar o valor.
- **Sem resultado** (não compareceu, desclassificado) é o campo `sem_resultado`, no lugar do resultado. Tempo e distância zero são recusados.
- **O atleta nunca vê colocação** (`isHiddenFromAthlete`). A tela dele se atualiza a cada 30 segundos e mostra também as crianças que cadastrou (`useDependents`).
- **Regras de cada modalidade**: `src/components/event-management/scoring-rules/`, com a lógica em `src/lib/scoringModelForm.ts` e a gravação em `src/lib/api/scoringModels.ts`. Vale um modelo por modalidade, o mais antigo. Grava os campos novos antes de apagar os que saíram, e não apaga campo com nota lançada. Campo de tipo `config` que não é `baterias` nem `pontuacao` fica intacto.
- **Modelos prontos**: `ScoringSetup` abre em `/administration?secao=regras-de-pontuacao&modalidade=<id>`, com uma pergunta por tela (`SetupForm`, `questions/`). Com a regra pronta, abre o resumo dela: `&mudar=1` volta às perguntas, `&acao=copiar` leva a regra para outras modalidades e `&acao=ajustar` abre a tela campo por campo (`ScoringRulesDialog`). São sete jeitos de ganhar, um arquivo por jeito em `src/lib/templates/` (`race`, `attempts`, `height`, `rounds`, `criteria`, `games`, `chess`), sugeridos pelo nome da modalidade em `src/lib/scoringTemplates.ts`. As respostas não são gravadas à parte: `readAnswers` as tira dos próprios campos.
- **Resultado calculado**: quando o campo do resultado tem `metadados.calculo` (`maior`, `soma` ou `media`), o juiz preenche só os campos com `metadados.parte` e a ficha calcula (`getCalculation`, `calculateResult`). `peso` vale só na média.
- **Uma pessoa por vez** (salto, dardo e o que mais tiver `calculo: 'maior'` em distância): `AttemptLauncher`, aberto por `?lancar=ao-vivo` ou `?lancar=papel`. A ordem de chamada, a final e o desempate estão em `src/lib/attempts.ts`. A altura dos avisos é fixa de propósito: o teclado não pode mudar de lugar.
- **Tentativa sem medida** é gravada com valor 0 e texto `X` (queimou) ou `-` (passou a vez). Vale o texto: comparar sempre com `FOUL` e `PASS`, nunca somar o número. Tentativa que ainda não foi feita não tem registro.
- **Fila de envio**: tudo o que o juiz faz (marcar, ficha de nota, apagar e conferir) vai primeiro para o aparelho e sobe sozinho. Nenhuma tela grava nota direto: use `add`, `remove` ou `confirm` de `useScoreQueue`. As regras estão em `src/lib/scoreQueue.ts` (funções puras), o aparelho em `src/lib/queueStore.ts` (uma chave por pedido, com o número do formato, que nunca muda depois de gravada), a vez de cada aba em `src/lib/tabTurn.ts` e o envio em `src/lib/scoreSender.ts`, um por conta e evento, que continua com a tela fechada: `getSender(...).wake()` o acorda de qualquer lugar. `src/lib/waiting.ts` diz quantas pessoas faltam enviar, lendo só o aparelho.
- **O pedido só sai da fila depois de lido de volta** com a mesma conta antes e depois da leitura. Nunca apagar um pedido por outro motivo: o que o sistema recusa fica, com o motivo, até o juiz resolver em `WaitingList`.
- **`seen` é o que a tela mostrou.** Se o sistema tem outra coisa, a fila pergunta antes de gravar por cima. Os cronômetros e as folhas não precisam dizer (vale a lista que está na tela). A ficha diz o de quando a pessoa começou a digitar (`sheetMarks.ts`) e manda só os campos mexidos. Jogos e xadrez mandam vazio e nunca perguntam.
- **Conferir vale para o que o juiz viu**: se a nota, o lugar ou as regras mudaram até a conferência chegar, ela não vira oficial, e ele confere de novo.
- **Conversão de valores**: `src/lib/scoring.ts`. Tempo vai em milissegundos, distância em metros. As casas do texto do tempo dizem a precisão ("00:12.4" é décimo); na tela sai por `formatSaved` ("12,4 s"). Valor inválido é erro na tela, nunca 0. Distância sem vírgula pergunta antes de gravar e, sem limite configurado, vai até 100 m. Os números antigos de tempo com menos de 3 casas estão errados no banco: comparar pelo texto (`getPlacements`).
- **Classificação** (`/classificacao` e `/classificacao/:modalityId`, área `provas`): só a organização vê, calculada na hora e nunca gravada. A conta é uma função pura, `getRanking` (`src/lib/ranking/`), com um arquivo por jeito de ganhar; quando há final, `withFinal` deixa que ela decida, em todos menos jogo e xadrez. Cada um que compete sai em uma lista só: com colocação, conferir com os juízes (resultados que não batem), falta resultado ou sem colocação. A tela é `src/components/ranking/`: lê de novo a cada 30 segundos e diz a hora da última leitura que deu certo; sem internet, ou se a leitura falha, não diz que está pronta (`listLateSituations`). O atalho para ela fica no `PlanHeader`. As listas do juiz não mostram colocação: só o árbitro do xadrez vê a ordem, ao encerrar.

## Provas com desenho (2026-12)

Cada modalidade tem o desenho do lugar dela (piscina, pista, areia, alvos, palco, quadra, mesa, tabuleiro). A organização responde às perguntas da regra, monta quem vai em cada lugar em **Montar provas** (`/montar-provas`), o juiz lança o resultado em cima do mesmo desenho e o atleta vê onde compete.

- **Uma linha por jeito de ganhar** em cada registro. Jeito novo, ou lugar novo, é uma linha em cada um:
  - regras e valores de partida: `src/lib/templates/`;
  - nome da modalidade → lugar: `src/lib/venues/` (`guessVenue`). Quando o nome não diz, a tela pergunta. Fica gravado em `metadados.local` do campo do resultado;
  - montar: `planners.ts` (`src/components/plan/`), quase todos por cima de `BoardPlanner`, com os textos em `src/lib/planText.ts`;
  - juiz: `launchers.ts` (`src/components/judge/`). Sem uma tela própria vale `DefaultScores`;
  - atleta: `placeCards.ts` (onde compete) e `resultArt.ts` (o resultado), em `src/components/athlete-dashboard/`.
- **Desenhos** em `src/components/venue/`, com as medidas em `src/styles/board.css` e `src/styles/boards/`. As cores ficam em `materials.ts`. Nunca texto dentro do SVG: o nome da pessoa é HTML por cima, para a letra não encolher no celular. Figura de atleta traz mulher e homem, com o mesmo destaque. Prova só feminina ou só masculina mostra só mulheres ou só homens (`isWomenOnly`, em `src/lib/gender.ts`). Miniatura de cada lugar: `VenueMini`; da modalidade: `ModalityMini`.
- **Montagem** é uma linha só em `campos_modelo`, `chave_campo` `sorteio` e `tipo_input` `config`, com ids e nenhum nome (`src/lib/heats.ts`). Ler com `readHeatPlan`, gravar com `saveHeatPlan` (`src/lib/api/heatPlan.ts`), que recusa quando outra pessoa mudou antes. Aí `mergePlans` (`src/lib/planMerge.ts`) junta as duas mudanças se forem de pessoas e lugares diferentes; na dúvida, a pessoa escolhe em `PlanConflict`. O que ainda não foi salvo fica no aparelho, na chave da conta (`src/lib/planDraft.ts`). Salva sozinha como rascunho, e o atleta só vê depois de "Mostrar aos atletas".
- **Quem já tem nota não sai do lugar** na montagem, e a nota vale mais do que a montagem: `getRunners` junta as duas.
- **Arrastar na montagem** usa sempre `detectVisible` e `EDGE_SCROLL` (`src/components/plan/detectVisible.ts`): a pessoa só cai no lugar que está à vista embaixo do dedo, nunca no que ficou atrás do cabeçalho ou da barra. Tocar em um e depois no outro faz o mesmo, sem arrastar.
- **Modalidade cancelada** (`isCancelledModality`) sai das listas do juiz, da montagem e da classificação, a não ser que já tenha nota, e o atleta inscrito lê que foi cancelada.
- **O juiz nunca depende da montagem**: sem ela, a tela pergunta quem está ali.
- **Cronômetro**: `src/hooks/useRace.ts` (raias) e `src/components/judge/finish/` (chegada sem raias). O tempo vem da hora do toque (`InstantButton`), fica no aparelho a cada mudança e continua depois de recarregar. Botão que se toca em sequência, como o CHEGOU, leva `data-instant`: sem ele, o segundo toque rápido é ignorado (`useSingleTap`).
- **Mudança enviada pela fila** leva sempre a bateria e a parte inteira. `getParts` não apaga um tempo quando a mudança só tem vazios sem motivo, e sem a bateria nasceria uma segunda nota.
- **Folhas de papel**: `Paper` e `PaperPage` (`src/components/plan/PlanSheets.tsx`), as mesmas para todas as provas.
- **Jogos** (quadra, mesa, raquete e luta): a tabela, os grupos e o mata-mata estão em `src/lib/games/`, os placares e as palavras de cada esporte (jogo, luta ou disputa; quadra, mesa ou tatame) em `src/lib/sports.ts`, e a nota guarda um jogo por número, em chaves `j7__placar`, `j7__set1` (`src/lib/gameKeys.ts`). Xadrez e dama têm motor próprio em `src/lib/boardGames.ts`.

## Monitor: chamada, frequência e cronograma (2026-12)

- **Chamada**: `RollCallScreen` e `RollCallForm` (`src/components/monitor/`) servem para criar e editar. Um toque na linha marca quem veio; quem não tem registro aparece sem marcar, nunca como presente ou ausente.
- **Falta é só da sede do monitor**: ao salvar, vira ausente quem é da sede da representação e não foi marcado, e o botão diz quantos. Quem é de outra sede fica em "Outras sedes" e só entra se for marcado. As chamadas antigas gravaram falta também para as outras sedes: nem a chamada nem a Frequência mostram.
- **Chamada de outro monitor** abre só para ler. A organização muda as presenças; data, descrição e observação, só quem criou (regra do banco).
- **Ler e gravar**: `src/lib/api/attendance.ts`. O id da chamada nasce no celular, então repetir o envio não duplica. Editar grava só as marcações que mudaram: a regra do banco pode recusar as feitas por outro monitor.
- **Chamada salva** vai primeiro para o aparelho (`src/lib/rollCallQueue.ts`), uma chave por chamada e só códigos, e sobe sozinha. O que outra pessoa mudou depois fica, e o monitor é avisado. O rascunho (`src/lib/rollCallDraft.ts`) é só do que ainda não foi salvo. A atividade do cronograma também tem rascunho, só nesta aba (`activityDraft.ts`).
- **Campo `datetime-local`**: ler com `toDateTimeInput` e gravar com `fromDateTimeInput` (`src/lib/dates.ts`). Sem o fuso a hora pode andar 3 horas.
- **Excluir chamada** tenta primeiro a chamada e só depois as presenças. O botão aparece para a organização e para quem criou.
- **Frequência**: `AttendanceReport` (`src/components/attendance/`), a mesma para monitor e organização. Atrasado conta como quem veio. Quem não foi marcado em uma chamada não entra na conta dela. 100% só se todos vieram. A modalidade escolhida fica no endereço.
- **Atletas confirmados com número**: `useNumberedAthletes`, para juiz e monitor. O número é o de `pagamentos.numero_identificador`, nunca o documento.
- **Cronograma**: `ScheduleSection` (`src/components/event-management/schedule/`), a mesma tela para a organização e para o monitor, que só vê e muda o que é das modalidades dele. No celular a atividade é uma pergunta por tela (`ActivitySteps`); no computador, uma janela (`ActivityWindow`), com os mesmos campos (`ActivityFields`). Fim menor que o início pergunta se termina no dia seguinte. Gravação em `src/lib/api/schedule.ts`: salvar de novo depois de uma queda da internet continua na atividade que ficou gravada.

## Idiomas (2026-12)

- **O texto em português é a chave.** Texto novo na tela: `t('Salvar')`, `` t`Faltam ${n}` `` com valor no meio, `rich` em frase com negrito ou link (`src/i18n/t.ts`). Sem tradução, sai em português, sem erro.
- **Traduzir** é pôr a mesma chave nos dois dicionários, `src/i18n/locales/es-ES.json` e `en-US.json`, com o valor virando `{0}`: `"Faltam {0}": "{0} left"`. Só baixa quem escolheu o idioma. Mudou o texto em português, mude a chave.
- **Nunca se traduz o que vai para o banco nem o que é comparado com ele**: grava em português e traduz só ao mostrar, com `tSaved`. Também ficam como estão nome, endereço, chave de rascunho e o que o organizador escreveu.
- **Nunca comparar nem cortar texto já traduzido** (`startsWith`, `slice`, `=== 'Enviado'`): decidir pelo dado.
- **Frase inteira em um `t` só**, com `bit` no pedaço que muda. A mesma palavra com outro sentido usa `tAs('sentido')`, com a chave `texto (sentido)`, e o artigo de uma palavra que muda usa `masculine`. Data, hora e número na tela: `showDate`, `showHour` e `showNumber` (`src/i18n/format.ts`).
- **Ligar e desligar**: `HAS_LANGUAGES`, em `src/i18n/language.ts`. Desligado, o seletor (`LanguagePicker`) some e tudo sai em português.

## Papéis de usuário

Códigos em `perfis_tipo.codigo`, atribuídos por evento (`papeis_usuarios → perfis → perfis_tipo`). No front chegam em `useAuth().user.papeis` (`{ codigo, nome, descricao }`). Detecção: `hasRole(user, 'admin')` (`src/lib/access/roles.ts`).

- **ADM** Administrador · **ORG** Organizador (variante legada `ORE`) · **RDD** Representante de Delegação (escopo por `get_user_delegacao_filiais`) · **ATL** Atleta · **PGR** Responsável/Guardião · **JUZ** Juiz · **MST/MSTR** Master · **FMON/FMO** Filósofo Monitor.
- Detalhes e permissões em `docs/PAPEIS_E_PERMISSOES.md`.

## Documentação do sistema (tela Documentações)

A tela **Documentações** (menu Configurar o evento, só ADM) mostra o markdown de `docs/`. Para **adicionar um novo documento**:

1. Criar o arquivo em `docs/NOME.md`.
2. Adicionar uma entrada em `src/lib/docs/registry.ts`: `import x from '../../../docs/NOME.md?raw'` + `{ slug, title, description, category, updatedAt, content: x }`. Categorias: `Referência | Atualização | Melhoria | Correção`.

O conteúdo é embutido no build via import **`?raw`** do Vite (sem fetch em runtime). Render por `react-markdown` + `remark-gfm` + classes `prose` (componente `EventDocumentationsSection.tsx`). Use este local para changelog de correções/melhorias.

Docs já registrados (`src/lib/docs/registry.ts`): **Papéis e Permissões**, **Modelo de Pagamento**, **Guia de Teste de Fluxo** (roteiro de validação com usuários, evento "Olimpíadas Estaduais").

## Verificação antes de PR

- Sempre `npx tsc --noEmit -p tsconfig.app.json`. **Sem o `-p` o comando não verifica nada** (o `tsconfig.json` da raiz tem `"files": []`) e sai com sucesso mesmo havendo erro.
- Se mexer em imports `?raw` (ou qualquer coisa que o `tsc` não valida), rode também **`npx vite build`** — o `tsc` sozinho não pega esses imports.
- **Consulta nova ou mudada** (tabela, coluna, filtro com texto fixo, ligação entre tabelas, gravação): conferir em um PostgREST de verdade, com a estrutura dos tipos e das migrações. Servidor simulado aceita qualquer consulta e não acusa a recusa do banco.
