import es from '../data/es.json';
import en from '../data/en.json';
import ca from '../data/ca.json';

const idiomas: Record<string, Record<string, string>> = { es, en, ca };
let actual = 'es';

export const idioma = () => actual;
export const t = (clave: string) => idiomas[actual]?.[clave] ?? clave;

/** Rellena con el idioma actual todo elemento con data-idioma dentro de `raiz`. */
export function aplicar(raiz: ParentNode = document) {
  raiz.querySelectorAll<HTMLElement>('[data-idioma]').forEach(el => {
    el.textContent = t(el.dataset.idioma!);
  });
}

function fijar(i: string) {
  if (!Object.hasOwn(idiomas, i)) return;
  actual = i;
  document.documentElement.lang = i;
  const selector = document.querySelector<HTMLSelectElement>('#idioma');
  if (selector) {
    selector.value = i;
    selector.setAttribute('aria-label', t('idioma_label'));
  }
  aplicar();
  document.dispatchEvent(new CustomEvent('idioma', { detail: i }));
}

let guardado = 'es';
try { guardado = localStorage.getItem('idioma') || 'es'; } catch { /* El español ya viene en el HTML. */ }
fijar(guardado);
document.documentElement.classList.remove('traduciendo');

document.querySelector<HTMLSelectElement>('#idioma')?.addEventListener('change', e => {
  const valor = (e.target as HTMLSelectElement).value;
  fijar(valor);
  try { localStorage.setItem('idioma', valor); } catch { /* Se aplica igualmente sin almacenamiento. */ }
});
