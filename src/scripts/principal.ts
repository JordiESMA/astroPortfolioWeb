import './i18n';

/* Inicio: el índice de proyectos cambia la vista previa al pasar o enfocar una fila. */
document.querySelectorAll<HTMLElement>('.indice').forEach(indice => {
  const filas = indice.querySelectorAll<HTMLElement>('.indice-lista > li');
  const vistas = indice.querySelectorAll<HTMLElement>('.vista figure');
  const activar = (i: string) => {
    filas.forEach(f => f.classList.toggle('activo', f.dataset.i === i));
    vistas.forEach(v => v.classList.toggle('activo', v.dataset.i === i));
  };
  filas.forEach(fila => {
    fila.addEventListener('pointerenter', () => activar(fila.dataset.i!));
    fila.addEventListener('focusin', () => activar(fila.dataset.i!));
  });
});

/* Proyectos: filtro por tecnología (chips de la barra y etiquetas de cada fila). */
const barra = document.querySelector<HTMLElement>('.filtros');
if (barra) {
  let actual = '';
  const botones = document.querySelectorAll<HTMLButtonElement>('button[data-tec]');
  const filtrar = (tec: string) => {
    actual = tec;
    botones.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tec === tec)));
    document.querySelectorAll<HTMLElement>('.grupo-proyectos').forEach(grupo => {
      let visibles = 0;
      grupo.querySelectorAll<HTMLElement>('[data-tecnologias]').forEach(fila => {
        const tecnologias: string[] = JSON.parse(fila.dataset.tecnologias!);
        fila.hidden = Boolean(tec && !tecnologias.includes(tec));
        if (!fila.hidden) visibles++;
      });
      grupo.hidden = visibles === 0;
    });
  };
  botones.forEach(b => b.addEventListener('click', () => {
    const tec = b.dataset.tec!;
    filtrar(tec && tec === actual ? '' : tec);
  }));
}
