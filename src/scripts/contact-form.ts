import type { PageScope } from './page-scope';
import { sendLead } from './send-lead';

type Step = number | 'done';

/**
 * The "Start een project" steps (ContactSteps.astro), in the modal and in the page form: Start → 01
 * services → 02 the project → 03 phone (optional). VOLGENDE stays off on 01 until a service is chosen,
 * and each step's required fields are checked before moving on. Versturen posts to /api/contact
 * (send-lead.ts); only when that fails does the mail app open.
 * The form carries data-email and data-title-prefix ("cm" → titles #cm-title-0 … #cm-title-done).
 */
export function initContactSteps(
  form: HTMLFormElement,
  { doneLabel, onDone, onTitle, signal }: { doneLabel: string; onDone: () => void; onTitle: (id: string) => void; signal?: AbortSignal },
) {
  const panels = [...form.querySelectorAll<HTMLElement>('[data-step]')];
  const dots = [...form.querySelectorAll('[data-step-indicator] li')];
  const prev = form.querySelector<HTMLButtonElement>('[data-contact-prev]')!;
  const next = form.querySelector<HTMLButtonElement>('[data-contact-next]')!;
  const nextLabel = next.querySelector('.btn__label')!;
  const prefix = form.dataset.titlePrefix!;
  const last = 3;
  let step: Step = 0;

  const panel = (s: Step) => panels.find((p) => p.dataset.step === String(s))!;

  function update() {
    const chose = !!form.querySelector('[name="services"]:checked');
    prev.disabled = step === 0 || step === 'done';
    next.disabled = step === 1 && !chose;
    nextLabel.textContent = step === 'done' ? doneLabel : step === last ? 'Versturen' : 'Volgende';
  }

  // Forward steps come in from the right, back steps from the left (ContactSteps.astro); the first view and a reset have no side.
  const order = (s: Step) => (s === 'done' ? last + 1 : s);
  function show(s: Step, directed = true) {
    if (directed) form.dataset.dir = order(s) > order(step) ? 'next' : 'prev';
    else delete form.dataset.dir;
    step = s;
    panels.forEach((p) => (p.hidden = p.dataset.step !== String(s)));
    dots.forEach((d, i) => (i === s ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current')));
    onTitle(`${prefix}-title-${s}`);
    update();
  }

  async function send() {
    next.disabled = true; // one request per click
    const outcome = await sendLead(form, form.dataset.email!);
    panel('done').querySelectorAll<HTMLElement>('[data-done]').forEach((d) => (d.hidden = d.dataset.done !== outcome));
    show('done');
    if (outcome === 'mail-app') onTitle(`${prefix}-title-mail`);
  }

  next.addEventListener(
    'click',
    () => {
      if (step === 'done') return onDone();
      const invalid = [...panel(step).querySelectorAll<HTMLInputElement>('input, textarea')].find((f) => !f.checkValidity());
      if (invalid) return invalid.reportValidity();
      if (step === last) return send();
      show(step + 1);
    },
    { signal },
  );
  prev.addEventListener('click', () => typeof step === 'number' && step > 0 && show(step - 1), { signal });
  form.addEventListener('change', update, { signal });
  form.addEventListener('submit', (e) => e.preventDefault(), { signal }); // Enter in a field: the buttons drive the steps

  show(0, false);
  return {
    sent: () => step === 'done',
    reset() {
      form.reset();
      show(0, false);
    },
  };
}

/** Page forms (ContactForm.astro) sit inside #swup, so this runs on every page view. Sent → "Opnieuw" starts over. */
export function initContactForms({ signal }: PageScope) {
  document.querySelectorAll<HTMLFormElement>('[data-contact-form]').forEach((form) => {
    const steps = initContactSteps(form, {
      doneLabel: 'Opnieuw',
      onDone: () => steps.reset(),
      onTitle: (id) => form.setAttribute('aria-labelledby', id),
      signal,
    });
  });
}
