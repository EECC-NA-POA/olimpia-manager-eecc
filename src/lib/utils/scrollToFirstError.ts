const ERROR_SELECTOR = '[aria-invalid="true"], [data-form-error], [id$="-form-item-message"]';
const FOCUSABLE = 'input, button, select, textarea, [tabindex]';

/** Leva a tela até o primeiro campo com erro. No celular ele costuma estar fora da vista. */
export function scrollToFirstError(form: HTMLElement | null) {
  // Espera o React desenhar as mensagens de erro
  setTimeout(() => {
    const target = form?.querySelector<HTMLElement>(ERROR_SELECTOR);
    if (!target) return;
    const focusable = target.matches(FOCUSABLE) ? target : target.querySelector<HTMLElement>(FOCUSABLE);
    focusable?.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'center', behavior: 'smooth' });
  });
}
