import type { PageScope } from './page-scope';
import { leadFrom, validateLead } from '../lib/lead';
import { sendLead } from './send-lead';

type Step = number | 'done';

/** The server's rules (lib/lead.ts) the browser can't check itself: which field, and what to tell the visitor. */
const PROBLEMS: Record<string, { field: string; text: string }> = {
  name: { field: '[name="name"], [name="firstName"]', text: 'Houd je naam korter dan 120 tekens.' },
  email: { field: '[name="email"]', text: 'Vul een geldig e-mailadres in, zoals naam@mail.nl.' },
  message: { field: '[name="message"]', text: 'Houd je bericht korter dan 2000 tekens.' },
  phone: { field: '[name="phone"]', text: 'Vul een geldig telefoonnummer in, of laat het leeg.' },
};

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
  let sending = false;

  const panel = (s: Step) => panels.find((p) => p.dataset.step === String(s))!;

  function update() {
    const chose = !!form.querySelector('[name="services"]:checked');
    prev.disabled = sending || step === 0 || step === 'done';
    next.disabled = sending || (step === 1 && !chose);
    nextLabel.textContent = step === 'done' ? doneLabel : step === last ? 'Versturen' : 'Volgende';
  }

  // Forward steps come in from the right, back steps from the left (ContactSteps.astro); the first view and a reset have no side.
  const order = (s: Step) => (s === 'done' ? last + 1 : s);
  function show(s: Step, directed = true, title: string = `${prefix}-title-${s}`) {
    if (directed) form.dataset.dir = order(s) > order(step) ? 'next' : 'prev';
    else delete form.dataset.dir;
    step = s;
    panels.forEach((p) => (p.hidden = p.dataset.step !== String(s)));
    dots.forEach((d, i) => (i === s ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current')));
    onTitle(title);
    update();
    if (!directed) return;
    // Focus the new step's title: screen readers announce it, and the pressed button may be off now
    const heading = document.getElementById(title);
    heading?.setAttribute('tabindex', '-1');
    heading?.focus({ preventScroll: true });
  }

  async function send() {
    sending = true; // one request: both buttons stay off until it is done
    update();
    const outcome = await sendLead(form, form.dataset.email!);
    sending = false;
    panel('done').querySelectorAll<HTMLElement>('[data-done]').forEach((d) => (d.hidden = d.dataset.done !== outcome));
    show('done', true, `${prefix}-title-${outcome === 'sent' ? 'done' : 'mail'}`);
  }

  next.addEventListener(
    'click',
    () => {
      if (step === 'done') return onDone();
      for (const error of validateLead(leadFrom(new FormData(form))).errors) {
        const problem = PROBLEMS[error];
        const field = problem && panel(step).querySelector<HTMLInputElement>(problem.field);
        if (field?.value) field.setCustomValidity(problem.text); // an empty field gets the browser's own "required" message
      }
      const invalid = [...panel(step).querySelectorAll<HTMLInputElement>('input, textarea')].find((f) => !f.checkValidity());
      if (invalid) return invalid.reportValidity();
      if (step === last) return send();
      show(step + 1);
    },
    { signal },
  );
  prev.addEventListener('click', () => typeof step === 'number' && step > 0 && show(step - 1), { signal });
  form.addEventListener('change', update, { signal });
  form.addEventListener('input', () => form.querySelectorAll<HTMLInputElement>('input, textarea').forEach((f) => f.setCustomValidity('')), { signal });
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
