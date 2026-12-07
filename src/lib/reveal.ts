/**
 * Reveal ao rolar: qualquer elemento com `data-reveal` aparece ao entrar na tela.
 * O CSS só esconde sob `.js-reveal` no <html>, que só `initReveal` adiciona: sem JS,
 * com `prefers-reduced-motion: reduce` ou sem IntersectionObserver, tudo fica visível.
 */

/** Liga o reveal só quando há IntersectionObserver e o usuário não pediu menos movimento. */
export function shouldEnableReveal(env: { reducedMotion: boolean; hasObserver: boolean }): boolean {
  return env.hasObserver && !env.reducedMotion;
}

/** Verdadeiro se o retângulo corta a área visível (0..viewportHeight). */
export function isInViewport(rect: { top: number; bottom: number }, viewportHeight: number): boolean {
  return rect.bottom > 0 && rect.top < viewportHeight;
}

export function initReveal(root: Document): void {
  const win = root.defaultView;
  if (!win) return;

  const reducedMotion = win.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!shouldEnableReveal({ reducedMotion, hasObserver: "IntersectionObserver" in win })) return;

  const elements = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]"));
  const viewportHeight = win.innerHeight;
  const pending: HTMLElement[] = [];

  // Já na tela no carregamento: visível direto, sem transição de entrada.
  for (const el of elements) {
    if (isInViewport(el.getBoundingClientRect(), viewportHeight)) el.classList.add("is-visible");
    else pending.push(el);
  }

  root.documentElement.classList.add("js-reveal");
  if (pending.length === 0) return;

  const observer = new win.IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -10% 0px" },
  );

  for (const el of pending) observer.observe(el);
}
