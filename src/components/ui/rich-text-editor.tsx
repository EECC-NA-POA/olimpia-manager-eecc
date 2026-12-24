import { useEffect, useRef } from 'react';
import Quill from 'quill';
import 'quill/dist/quill.snow.css';
import '@/styles/rich-text-editor.css';
import { t } from '@/i18n/t';

interface RichTextEditorProps {
  /** Nome do campo para o leitor de tela */
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

const MODULES = { toolbar: [['bold', { list: 'ordered' }, { list: 'bullet' }, 'link']] };
const FORMATS = ['bold', 'list', 'link'];
const BUTTON_NAMES = { bold: t('Negrito'), ordered: t('Lista com números'), bullet: t('Lista com marcadores'), link: t('Link') };

export function RichTextEditor({ label, value, onChange, placeholder }: RichTextEditorProps) {
  // wrapperRef é o elemento que vai conter TUDO que o Quill criar
  // (toolbar + container). Limpando innerHTML dele, eliminamos tudo de uma vez.
  const wrapperRef = useRef<HTMLDivElement>(null);
  const quillRef = useRef<Quill | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper || quillRef.current) return;

    // Cria um div filho limpo para o Quill montar. Assim o Quill insere
    // a toolbar antes desse div, mas ainda dentro de wrapperRef.
    const mountTarget = document.createElement('div');
    wrapper.appendChild(mountTarget);

    const quill = new Quill(mountTarget, { theme: 'snow', placeholder, modules: MODULES, formats: FORMATS });
    quillRef.current = quill;

    Object.entries({ role: 'textbox', 'aria-multiline': 'true', 'aria-label': label })
      .forEach(([name, text]) => quill.root.setAttribute(name, text));
    wrapper.querySelector('.ql-toolbar')?.setAttribute('aria-label', t('Formatar o texto'));
    wrapper.querySelectorAll<HTMLButtonElement>('.ql-toolbar button').forEach(button => {
      const kind = button.value || button.className.replace('ql-', '');
      button.setAttribute('aria-label', BUTTON_NAMES[kind as keyof typeof BUTTON_NAMES]);
    });

    const linkField = wrapper.querySelector('.ql-tooltip input');
    linkField?.setAttribute('aria-label', t('Link'));
    // É daqui que o Quill tira o exemplo que mostra no campo
    linkField?.setAttribute('data-link', t('Cole o link aqui'));

    if (value) {
      const delta = quill.clipboard.convert({ html: value });
      quill.setContents(delta, 'silent');
    }

    quill.on('text-change', () => {
      onChangeRef.current(quill.getSemanticHTML());
    });

    return () => {
      quill.off('text-change');
      quillRef.current = null;
      // Limpa toolbar + container de uma vez
      wrapper.innerHTML = '';
    };
    // O Quill monta uma vez só; o valor que muda depois é tratado abaixo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sincroniza valor externo (ex: reset do form)
  useEffect(() => {
    const quill = quillRef.current;
    if (!quill) return;
    const current = quill.getSemanticHTML();
    if (current !== value) {
      const delta = quill.clipboard.convert({ html: value || '' });
      quill.setContents(delta, 'silent');
    }
  }, [value]);

  return (
    <div className="rich-text-editor notice-editor">
      <div ref={wrapperRef} />
    </div>
  );
}
