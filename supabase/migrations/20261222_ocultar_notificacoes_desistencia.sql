-- ============================================================================
-- Oculta as notificacoes antigas de desistencia de modalidade.
--
-- Antes, cada desistencia criava uma notificacao com o NOME do atleta e a
-- JUSTIFICATIVA para filial_id = NULL, que o app interpreta como "todos os
-- participantes do evento". O front deixou de criar essas notificacoes; este
-- script esconde as que ja existem (nao apaga nada).
--
-- A justificativa continua em inscricoes_modalidades.justificativa_status e
-- aparece para a organizacao e a delegacao em Inscricoes > Canceladas.
--
-- EXECUTAR MANUALMENTE no SQL Editor do Studio, DEPOIS do deploy do front.
-- ============================================================================

-- Conferencia: quantas serao ocultadas
SELECT count(*) AS notificacoes_a_ocultar
FROM public.notificacoes
WHERE tipo_autor = 'atleta'
  AND titulo LIKE 'Desistência:%'
  AND visivel = true;

UPDATE public.notificacoes
SET visivel = false
WHERE tipo_autor = 'atleta'
  AND titulo LIKE 'Desistência:%'
  AND visivel = true;
