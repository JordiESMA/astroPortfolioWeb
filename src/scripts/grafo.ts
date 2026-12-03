import { aplicar } from './i18n';

interface Nodo { id: string; tipo: 'tec' | 'proy'; etiqueta: string; cats: string[]; descKey?: string; grupo?: string; url?: string; }
interface Datos { nodos: Nodo[]; aristas: [string, string][]; }
interface Sim extends Nodo {
  x: number; y: number; dx: number; dy: number; r: number; fijo: boolean; grado: number;
  g?: SVGGElement; texto?: SVGTextElement; izq?: boolean;
}
interface Arista { a: Sim; b: Sim; linea: SVGLineElement; }

const NS = 'http://www.w3.org/2000/svg';
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const limitar = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);

function azar(semilla: number) {
  return () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase?: string, texto?: string) {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto) e.textContent = texto;
  return e;
}
function elI<K extends keyof HTMLElementTagNameMap>(tag: K, clase: string, clave: string) {
  const e = el(tag, clase);
  e.dataset.idioma = clave;
  return e;
}
function svgEl<K extends keyof SVGElementTagNameMap>(tag: K, clase?: string) {
  const e = document.createElementNS(NS, tag);
  if (clase) e.setAttribute('class', clase);
  return e;
}

document.querySelectorAll<HTMLElement>('[data-grafo]').forEach(iniciar);

function iniciar(raiz: HTMLElement) {
  const datos: Datos = JSON.parse(raiz.dataset.grafo!);
  const completo = raiz.dataset.modo === 'completo';
  const caja = raiz.querySelector<HTMLElement>('.caja')!;
  const svg = raiz.querySelector<SVGSVGElement>('.lienzo')!;
  const gAristas = svg.querySelector<SVGGElement>('.aristas')!;
  const gNodos = svg.querySelector<SVGGElement>('.nodos')!;
  const panelDetalle = raiz.querySelector<HTMLElement>('.detalle');

  let W = caja.clientWidth || 640;
  let H = caja.clientHeight || 420;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);

  /* ---------- Modelo ---------- */
  const por = new Map<string, Sim>();
  const vecinos = new Map<string, Set<string>>();
  datos.nodos.forEach(n => {
    por.set(n.id, { ...n, x: 0, y: 0, dx: 0, dy: 0, r: 0, fijo: false, grado: 0 });
    vecinos.set(n.id, new Set());
  });
  datos.aristas.forEach(([a, b]) => { vecinos.get(a)!.add(b); vecinos.get(b)!.add(a); });
  const nodos = [...por.values()];
  nodos.forEach(n => {
    n.grado = vecinos.get(n.id)!.size;
    n.r = n.tipo === 'proy' ? 7 : 3.4 + Math.min(n.grado, 5) * 0.8;
  });
  const rng = azar(11);
  nodos.forEach((n, i) => {
    const ang = (i / nodos.length) * Math.PI * 2 + rng();
    const rad = 10 + rng() * 26;
    n.x = W / 2 + Math.cos(ang) * rad;
    n.y = H / 2 + Math.sin(ang) * rad;
  });

  /* ---------- Dibujo ---------- */
  const aristas: Arista[] = datos.aristas.map(([ia, ib]) => {
    const linea = svgEl('line', 'arista');
    gAristas.append(linea);
    return { a: por.get(ia)!, b: por.get(ib)!, linea };
  });
  nodos.forEach(n => {
    const g = svgEl('g', `nodo ${n.tipo}${n.grado === 0 ? ' huerfano' : ''}`);
    g.dataset.id = n.id;
    const area = svgEl('circle', 'area');
    area.setAttribute('r', String(n.r + 9));
    const punto = svgEl('circle', 'punto');
    punto.setAttribute('r', String(n.r));
    const texto = svgEl('text');
    texto.textContent = n.etiqueta;
    texto.setAttribute('dy', '.35em');
    g.append(area, punto, texto);
    gNodos.append(g);
    n.g = g;
    n.texto = texto;
    enganchar(g, n);
  });

  function pintar() {
    aristas.forEach(({ a, b, linea }) => {
      linea.setAttribute('x1', a.x.toFixed(1)); linea.setAttribute('y1', a.y.toFixed(1));
      linea.setAttribute('x2', b.x.toFixed(1)); linea.setAttribute('y2', b.y.toFixed(1));
    });
    nodos.forEach(n => {
      n.g!.setAttribute('transform', `translate(${n.x.toFixed(1)} ${n.y.toFixed(1)})`);
      const izq = n.x > W * 0.62;
      if (izq !== n.izq) {
        n.izq = izq;
        n.texto!.setAttribute('x', String(izq ? -(n.r + 7) : n.r + 7));
        n.texto!.setAttribute('text-anchor', izq ? 'end' : 'start');
      }
    });
  }

  /* ---------- Simulación (Fruchterman-Reingold con gravedad) ---------- */
  const K = () => Math.sqrt((W * H) / nodos.length) * 0.5;
  let temp = K() * 1.5;
  let raf = 0;
  let arrastre: Sim | null = null;

  function paso() {
    const k = K();
    nodos.forEach(n => { n.dx = 0; n.dy = 0; });
    for (let i = 0; i < nodos.length; i++) {
      for (let j = i + 1; j < nodos.length; j++) {
        const a = nodos[i], b = nodos[j];
        let dx = a.x - b.x, dy = a.y - b.y;
        const d = Math.hypot(dx, dy) || 0.01;
        const minimo = a.r + b.r + 18;
        const f = (k * k) / d + (d < minimo ? (minimo - d) * 6 : 0);
        dx /= d; dy /= d;
        a.dx += dx * f; a.dy += dy * f; b.dx -= dx * f; b.dy -= dy * f;
      }
    }
    aristas.forEach(({ a, b }) => {
      let dx = a.x - b.x, dy = a.y - b.y;
      const d = Math.hypot(dx, dy) || 0.01;
      const f = (d * d) / k;
      dx /= d; dy /= d;
      a.dx -= dx * f; a.dy -= dy * f; b.dx += dx * f; b.dy += dy * f;
    });
    nodos.forEach(n => {
      const peso = n.grado === 0 ? 2.4 : 1;
      n.dx -= (n.x - W / 2) * 0.16 * peso;
      n.dy -= (n.y - H / 2) * 0.24 * peso;
      if (n.fijo) return;
      const len = Math.hypot(n.dx, n.dy) || 0.01;
      const m = Math.min(len, temp);
      n.x = limitar(n.x + (n.dx / len) * m, 16, W - 16);
      n.y = limitar(n.y + (n.dy / len) * m, 16, H - 16);
    });
    temp *= 0.982;
  }
  function ciclo() {
    raf = 0;
    paso();
    pintar();
    if (temp > 0.35 || arrastre) raf = requestAnimationFrame(ciclo);
  }
  function despertar() { if (!raf) raf = requestAnimationFrame(ciclo); }

  if (reducido) {
    for (let i = 0; i < 450; i++) paso();
    pintar();
  } else {
    pintar();
    despertar();
  }

  new ResizeObserver(() => {
    const w = caja.clientWidth, h = caja.clientHeight;
    if (!w || !h || (w === W && h === H)) return;
    nodos.forEach(n => { n.x *= w / W; n.y *= h / H; });
    W = w; H = h;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    pintar();
  }).observe(caja);

  /* ---------- Estado: foco, selección y categoría ---------- */
  let hov: string | null = null;
  let sel: string | null = null;
  let cat = '';

  const enCat = (n: Sim) =>
    !cat || n.cats.includes(cat) ||
    (n.tipo === 'proy' && [...vecinos.get(n.id)!].some(v => por.get(v)!.cats.includes(cat)));

  function estado() {
    const foco = hov ?? sel;
    const activos = foco ? new Set([foco, ...vecinos.get(foco)!]) : null;
    nodos.forEach(n => {
      const atenuado = !enCat(n) || (activos !== null && !activos.has(n.id));
      n.g!.classList.toggle('atenuado', atenuado);
      n.g!.classList.toggle('activo', n.id === foco);
      n.g!.classList.toggle('seleccionado', n.id === sel);
    });
    aristas.forEach(({ a, b, linea }) => {
      const resalta = foco !== null && (a.id === foco || b.id === foco);
      linea.classList.toggle('resalta', resalta);
      linea.classList.toggle('atenuado', (activos !== null && !resalta) || !enCat(a) || !enCat(b));
    });
  }

  /* ---------- Interacción con los nodos ---------- */
  let movido = false, ox = 0, oy = 0;
  function enganchar(g: SVGGElement, n: Sim) {
    g.addEventListener('pointerenter', () => { hov = n.id; estado(); });
    g.addEventListener('pointerleave', () => { if (!arrastre) { hov = null; estado(); } });
    g.addEventListener('pointerdown', e => {
      arrastre = n; movido = false; ox = e.clientX; oy = e.clientY;
      g.setPointerCapture(e.pointerId);
    });
    g.addEventListener('pointermove', e => {
      if (arrastre !== n) return;
      if (!movido && Math.hypot(e.clientX - ox, e.clientY - oy) < 4) return;
      movido = true;
      n.fijo = true;
      const r = svg.getBoundingClientRect();
      n.x = limitar(e.clientX - r.left, 16, W - 16);
      n.y = limitar(e.clientY - r.top, 16, H - 16);
      temp = Math.max(temp, K() * 0.3);
      despertar();
    });
    const soltar = (e: PointerEvent) => {
      if (arrastre !== n) return;
      n.fijo = false;
      arrastre = null;
      if (!movido && completo && e.type === 'pointerup') seleccionar(n.id);
      if (!g.matches(':hover')) { hov = null; estado(); }
      despertar();
    };
    g.addEventListener('pointerup', soltar);
    g.addEventListener('pointercancel', soltar);
  }

  if (!completo) { estado(); return; }

  /* ---------- Panel (solo en modo completo) ---------- */
  function seleccionar(id: string | null) {
    sel = id === sel ? null : id;
    raiz.querySelectorAll<HTMLElement>('.chip[data-nodo]').forEach(b =>
      b.setAttribute('aria-pressed', String(b.dataset.nodo === sel)));
    estado();
    detalle();
  }

  function chipNodo(n: Sim) {
    const li = el('li');
    const b = el('button', 'chip', n.etiqueta);
    b.type = 'button';
    b.dataset.nodo = n.id;
    b.setAttribute('aria-pressed', String(n.id === sel));
    engancharChip(b);
    li.append(b);
    return li;
  }

  function detalle() {
    if (!panelDetalle) return;
    panelDetalle.replaceChildren();
    if (!sel) { panelDetalle.hidden = true; return; }
    const n = por.get(sel)!;
    const rel = [...vecinos.get(sel)!].map(id => por.get(id)!);
    panelDetalle.hidden = false;
    panelDetalle.append(el('h3', 'detalle-titulo', n.etiqueta));

    if (n.tipo === 'tec') {
      const proyectos = rel.filter(r => r.tipo === 'proy');
      if (!proyectos.length) {
        panelDetalle.append(elI('p', 'detalle-vacio', 'proyectos_vacio'));
      } else {
        const ul = el('ul', 'detalle-lista');
        proyectos.forEach(p => {
          const li = el('li');
          const a = el('a', 'detalle-proy');
          a.href = p.url!; a.target = '_blank'; a.rel = 'noopener noreferrer';
          a.append(el('strong', '', p.etiqueta), elI('span', 'detalle-grupo', p.grupo!), elI('span', 'detalle-desc', p.descKey!), elI('span', 'ver', 'proyecto_btn_github'));
          li.append(a);
          ul.append(li);
        });
        panelDetalle.append(ul);
      }
    } else {
      panelDetalle.append(elI('p', 'detalle-desc', n.descKey!));
      const ul = el('ul', 'chips');
      rel.filter(r => r.tipo === 'tec').forEach(r => ul.append(chipNodo(r)));
      panelDetalle.append(ul);
      const a = elI('a', 'ver', 'proyecto_btn_github');
      a.href = n.url!; a.target = '_blank'; a.rel = 'noopener noreferrer';
      panelDetalle.append(a);
    }
    aplicar(panelDetalle);
  }

  function engancharChip(b: HTMLElement) {
    const id = b.dataset.nodo!;
    b.addEventListener('click', () => seleccionar(id));
    b.addEventListener('pointerenter', () => { hov = id; estado(); });
    b.addEventListener('pointerleave', () => { hov = null; estado(); });
    b.addEventListener('focus', () => { hov = id; estado(); });
    b.addEventListener('blur', () => { hov = null; estado(); });
  }
  raiz.querySelectorAll<HTMLElement>('.chip[data-nodo]').forEach(engancharChip);

  const tabs = raiz.querySelectorAll<HTMLElement>('.chip[data-cat]');
  tabs.forEach(b => b.addEventListener('click', () => {
    cat = b.dataset.cat!;
    if (sel) seleccionar(sel);
    tabs.forEach(o => o.setAttribute('aria-pressed', String(o === b)));
    estado();
  }));

  svg.addEventListener('click', e => { if (e.target === svg && sel) seleccionar(sel); });
  raiz.addEventListener('keydown', e => { if (e.key === 'Escape' && sel) seleccionar(sel); });
  estado();
}
