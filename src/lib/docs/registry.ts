// Registro central da documentação do sistema exibida em Documentações
// (Administração). Para adicionar um novo documento:
//   1. Crie o arquivo .md em docs/
//   2. Importe-o aqui com o sufixo ?raw e adicione uma entrada em DOCS
// O conteúdo é embutido no build (import ?raw do Vite) — sem fetch em runtime.

import papeisPermissoes from '../../../docs/PAPEIS_E_PERMISSOES.md?raw';
import modeloPagamento from '../../../docs/MODELO_DE_PAGAMENTO.md?raw';
import guiaDeTestes from '../../../docs/GUIA_DE_TESTES.md?raw';
import { t } from '@/i18n/t';

type DocCategory = 'Referência' | 'Atualização' | 'Melhoria' | 'Correção';

export interface DocEntry {
  slug: string;
  title: string;
  description: string;
  category: DocCategory;
  updatedAt: string; // 'YYYY-MM-DD'
  content: string;
}

export const DOCS: DocEntry[] = [
  {
    slug: 'guia-de-testes',
    title: t('Guia de Teste de Fluxo'),
    description: t('Roteiro da reunião de validação: papéis, setup, rodadas de teste e como registrar bugs.'),
    category: 'Referência',
    updatedAt: '2026-12-23',
    content: guiaDeTestes,
  },
  {
    slug: 'modelo-de-pagamento',
    title: t('Modelo de Pagamento'),
    description: t('Taxa por perfil, ciclo de vida do valor, isenção e como o Total Pago é calculado.'),
    category: 'Referência',
    updatedAt: '2026-07-02',
    content: modeloPagamento,
  },
  {
    slug: 'papeis-e-permissoes',
    title: t('Papéis e Permissões'),
    description: t('Papéis de usuário (ADM/ORG/RDD/…) e a permissão de isenção.'),
    category: 'Referência',
    updatedAt: '2026-12-23',
    content: papeisPermissoes,
  },
];
