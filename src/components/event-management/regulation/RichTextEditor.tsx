
import { useEffect, useRef } from 'react';
import Quill from 'quill';
import 'quill/dist/quill.snow.css';
import './rich-text-editor.css';
import { t } from '@/i18n/t';

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
}

const MODULES = {
  toolbar: [[{ header: 2 }, 'bold', 'italic', { list: 'bullet' }, { list: 'ordered' }, 'link']],
};

/** Na ordem da barra */
const BUTTON_LABELS = [t('Título'), t('Negrito'), t('Itálico'), t('Lista com pontos'), t('Lista numerada'), t('Link')];

/** Texto antigo pode ter formatos que a barra não oferece mais */
const FORMATS = [
  'bold', 'italic', 'underline', 'strike',
  'align', 'list',
  'header',
  'color', 'background',
  'link',
  'blockquote', 'code-block',
];

export function RichTextEditor({ value, onChange, label }: RichTextEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const quillRef = useRef<Quill | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!containerRef.current || quillRef.current) return;

    const quill = new Quill(containerRef.current, {
      theme: 'snow',
      placeholder: t('Escreva ou cole o texto aqui'),
      modules: MODULES,
      formats: FORMATS,
    });

    quillRef.current = quill;
    quill.root.setAttribute('aria-label', label);
    quill.root.setAttribute('role', 'textbox');
    quill.root.setAttribute('aria-multiline', 'true');
    containerRef.current.parentElement?.querySelectorAll<HTMLButtonElement>('.ql-toolbar button').forEach((button, index) => {
      button.title = BUTTON_LABELS[index];
      button.setAttribute('aria-label', BUTTON_LABELS[index]);
    });

    if (value) {
      const delta = quill.clipboard.convert({ html: value });
      quill.setContents(delta, 'silent');
    }

    quill.on('text-change', () => {
      onChangeRef.current(quill.getText().trim() ? quill.getSemanticHTML() : '');
    });

    return () => {
      quill.off('text-change');
      quillRef.current = null;
    };
    // O editor é montado uma vez só
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Valor trocado por fora
  useEffect(() => {
    const quill = quillRef.current;
    if (!quill) return;
    const current = quill.getText().trim() ? quill.getSemanticHTML() : '';
    if (current !== value) {
      const delta = quill.clipboard.convert({ html: value || '' });
      quill.setContents(delta, 'silent');
    }
  }, [value]);

  return (
    <div className="rich-text-editor relative">
      <div ref={containerRef} />
    </div>
  );
}
