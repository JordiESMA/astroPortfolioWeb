import es from '../data/es.json';
import en from '../data/en.json';
import ca from '../data/ca.json';

const idiomas: Record<string, Record<string, string>> = { es, en, ca };
const selector = document.querySelector<HTMLSelectElement>('#idioma')!;

function traducir(idioma: string) {
  if (!Object.hasOwn(idiomas, idioma)) return;
  const textos = idiomas[idioma];
  document.documentElement.lang = idioma;
  selector.value = idioma;
  selector.setAttribute('aria-label', textos.idioma_label);
  document.querySelectorAll<HTMLElement>('[data-idioma]').forEach(el => {
    el.textContent = textos[el.dataset.idioma!];
  });
}

try { traducir(localStorage.getItem('idioma') || 'es'); } catch { /* El español ya se sirve en el HTML. */ }
// La página se oculta en <head> mientras se traduce; aquí se muestra de nuevo.
document.documentElement.classList.remove('traduciendo');

selector.addEventListener('change', () => {
  traducir(selector.value);
  try { localStorage.setItem('idioma', selector.value); } catch { /* El idioma se aplica también sin almacenamiento. */ }
});

const filtro = document.querySelector<HTMLSelectElement>('#filtro');
filtro?.addEventListener('change', () => {
  document.querySelectorAll<HTMLElement>('.grupo-proyectos').forEach(grupo => {
    let visibles = 0;
    grupo.querySelectorAll<HTMLElement>('[data-tecnologias]').forEach(fila => {
      const tecnologias: string[] = JSON.parse(fila.dataset.tecnologias!);
      fila.hidden = Boolean(filtro.value && !tecnologias.includes(filtro.value));
      if (!fila.hidden) visibles++;
    });
    grupo.hidden = visibles === 0;
  });
});

const portada = document.querySelector<HTMLElement>('.portada');
const piedra = portada?.querySelector<HTMLElement>('.arte');
if (portada && piedra) {
  const movimiento = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  const centrar = () => {
    piedra.style.removeProperty('--piedra-x');
    piedra.style.removeProperty('--piedra-y');
    piedra.style.removeProperty('--piedra-giro');
  };
  // El texto de la portada se superpone a parte de la piedra.
  portada.addEventListener('pointermove', e => {
    if (!movimiento.matches || e.pointerType === 'touch') return;
    const rect = piedra.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * 2 - 1;
    const y = (e.clientY - rect.top) / rect.height * 2 - 1;
    if (Math.abs(x) > 1 || Math.abs(y) > 1) {
      centrar();
      return;
    }
    piedra.style.setProperty('--piedra-x', `${x * 12}px`);
    piedra.style.setProperty('--piedra-y', `${y * 9}px`);
    piedra.style.setProperty('--piedra-giro', `${x * 1.5}deg`);
  });
  portada.addEventListener('pointerleave', centrar);
  portada.addEventListener('pointercancel', centrar);
  movimiento.addEventListener('change', centrar);
}

// Brillo especular de las tarjetas: sigue al puntero (solo con ratón).
if (matchMedia('(hover: hover)').matches) {
  document.querySelectorAll<HTMLElement>('.muestra').forEach(tarjeta => {
    tarjeta.addEventListener('pointermove', e => {
      const r = tarjeta.getBoundingClientRect();
      tarjeta.style.setProperty('--mx', `${e.clientX - r.left}px`);
      tarjeta.style.setProperty('--my', `${e.clientY - r.top}px`);
    });
    tarjeta.addEventListener('pointerleave', () => {
      tarjeta.style.removeProperty('--mx');
      tarjeta.style.removeProperty('--my');
    });
  });
}
