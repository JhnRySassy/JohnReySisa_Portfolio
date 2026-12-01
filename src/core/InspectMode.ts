import { Disposable, Observable } from './Observable';

const IGNORE = '.im, [data-inspect-ignore]';
const px = (v: string): number => parseFloat(v) || 0;
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));

/** Computed colors come back as rgb() or color(srgb ...). Return #rrggbb, or null if transparent. */
const toHex = (c: string): string | null => {
  const m = c.match(/^(rgba?|color)\((.*)\)$/);
  if (!m) return null;
  const parts = m[2].replace('srgb', '').split(/[\s,/]+/).filter(Boolean).map(Number);
  if (parts.length < 3 || parts.some(Number.isNaN) || (parts.length > 3 && parts[3] === 0)) return null;
  const k = m[1] === 'color' ? 255 : 1;
  return '#' + parts.slice(0, 3).map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join('');
};
const box = (x: number, y: number, w: number, h: number, cls: string): string =>
  `<div class="${cls}" style="left:${x}px;top:${y}px;width:${Math.max(0, w)}px;height:${Math.max(0, h)}px"></div>`;

/**
 * Figma Dev Mode, for this site. Hover any element to see its box model, size, type, colors and
 * spacing. Click to pin it, then hover another element to see the distance between the two.
 * Click also copies the element's CSS. Toggle with the header button or the I key.
 */
export class InspectMode extends Observable<boolean> implements Disposable {
  private root?: HTMLDivElement;
  private hover: Element | null = null;
  private pinned: Element | null = null;
  private raf = 0;
  private flashTimer = 0;
  constructor() { super(false); }

  get available(): boolean { return matchMedia('(hover: hover) and (pointer: fine)').matches; }
  init(): void { addEventListener('keydown', this.onKey); }
  destroy(): void { this.off(); removeEventListener('keydown', this.onKey); }
  toggle(): void { if (this.value) this.off(); else this.on(); }

  private on(): void {
    if (!this.available || this.root) return;
    const root = document.createElement('div');
    root.className = 'im';
    root.innerHTML = '<div class="im-l"></div><div class="im-bar" data-inspect-ignore><b>Inspect mode</b><span>Hover to measure. Click to pin and copy CSS, then hover another element for distances. Esc to exit.</span><button type="button" data-exit>Exit</button></div>';
    document.body.appendChild(root);
    this.root = root;
    addEventListener('pointermove', this.onMove, { passive: true });
    addEventListener('click', this.onClick, true);
    addEventListener('scroll', this.queue, { passive: true });
    addEventListener('resize', this.queue);
    document.documentElement.classList.add('inspecting');
    this.set(true);
  }
  private off(): void {
    if (!this.root) return;
    removeEventListener('pointermove', this.onMove);
    removeEventListener('click', this.onClick, true);
    removeEventListener('scroll', this.queue);
    removeEventListener('resize', this.queue);
    cancelAnimationFrame(this.raf); this.raf = 0;
    clearTimeout(this.flashTimer);
    this.root.remove(); this.root = undefined;
    this.hover = this.pinned = null;
    document.documentElement.classList.remove('inspecting');
    this.set(false);
  }

  private onKey = (e: KeyboardEvent): void => {
    const t = e.target as HTMLElement;
    if (e.key === 'Escape' && this.value) {
      if (this.pinned) { this.pinned = null; this.queue(); } else this.off();
      return;
    }
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable;
    if ((e.key === 'i' || e.key === 'I') && !e.metaKey && !e.ctrlKey && !e.altKey && !typing) this.toggle();
  };
  private pick(x: number, y: number): Element | null {
    const el = document.elementFromPoint(x, y);
    if (!el || el.closest(IGNORE) || el === document.documentElement || el === document.body) return null;
    return el;
  }
  private onMove = (e: PointerEvent): void => { this.hover = this.pick(e.clientX, e.clientY); this.queue(); };
  private onClick = (e: MouseEvent): void => {
    const t = e.target as Element;
    if (t.closest('[data-exit]')) { e.preventDefault(); this.off(); return; }
    if (t.closest(IGNORE)) return;               // the header toggle keeps working
    e.preventDefault(); e.stopPropagation();
    const el = this.pick(e.clientX, e.clientY);
    if (!el) return;
    if (this.pinned === el) this.pinned = null;
    else { this.pinned = el; this.copy(el); }
    this.queue();
  };
  private queue = (): void => {
    if (this.raf) return;
    this.raf = requestAnimationFrame(() => { this.raf = 0; this.render(); });
  };

  private cssOf(el: Element): string {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    const lines = [`width: ${Math.round(r.width)}px;`, `height: ${Math.round(r.height)}px;`];
    if (s.padding !== '0px') lines.push(`padding: ${s.padding};`);
    if (s.margin !== '0px') lines.push(`margin: ${s.margin};`);
    if (this.hasText(el)) lines.push(`font: ${s.fontWeight} ${s.fontSize}/${s.lineHeight} ${s.fontFamily};`, `color: ${toHex(s.color) ?? s.color};`);
    const bg = toHex(s.backgroundColor);
    if (bg) lines.push(`background: ${bg};`);
    if (s.borderTopLeftRadius !== '0px') lines.push(`border-radius: ${s.borderTopLeftRadius};`);
    return lines.join('\n');
  }
  private copy(el: Element): void {
    navigator.clipboard?.writeText(this.cssOf(el)).then(() => this.flash('CSS copied')).catch(() => this.flash('Pinned'));
  }
  private flash(msg: string): void {
    const bar = this.root?.querySelector('.im-bar b');
    if (!bar) return;
    bar.textContent = msg;
    clearTimeout(this.flashTimer);
    this.flashTimer = window.setTimeout(() => { bar.textContent = 'Inspect mode'; }, 1400);
  }
  private hasText(el: Element): boolean {
    return Array.from(el.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '');
  }
  private nameOf(el: Element): string {
    const c = typeof el.className === 'string' ? el.className.trim().split(/\s+/)[0] : '';
    return esc(el.tagName.toLowerCase() + (c ? '.' + c : ''));
  }

  private render(): void {
    const layer = this.root?.querySelector('.im-l');
    if (!layer) return;
    let html = '';
    const pin = this.pinned && document.contains(this.pinned) ? this.pinned : null;
    if (pin) { const r = pin.getBoundingClientRect(); html += box(r.left, r.top, r.width, r.height, 'im-pin'); }
    const h = this.hover;
    if (h) {
      if (h !== pin) html += this.boxModel(h);
      if (pin && h !== pin) html += this.distances(pin.getBoundingClientRect(), h.getBoundingClientRect());
      html += this.tip(h);
    }
    layer.innerHTML = html;
  }

  private boxModel(el: Element): string {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    const m = { t: px(s.marginTop), r: px(s.marginRight), b: px(s.marginBottom), l: px(s.marginLeft) };
    const bw = { t: px(s.borderTopWidth), r: px(s.borderRightWidth), b: px(s.borderBottomWidth), l: px(s.borderLeftWidth) };
    const p = { t: px(s.paddingTop), r: px(s.paddingRight), b: px(s.paddingBottom), l: px(s.paddingLeft) };
    const ix = r.left + bw.l, iy = r.top + bw.t, iw = r.width - bw.l - bw.r, ih = r.height - bw.t - bw.b;
    return box(r.left - m.l, r.top - m.t, r.width + m.l + m.r, r.height + m.t + m.b, 'im-mg')
      + box(ix, iy, iw, ih, 'im-pd')
      + box(ix + p.l, iy + p.t, iw - p.l - p.r, ih - p.t - p.b, 'im-ct')
      + `<div class="im-sz" style="left:${Math.min(Math.max(r.left + r.width / 2, 40), innerWidth - 40)}px;top:${Math.min(r.bottom + 8, innerHeight - 28)}px">${Math.round(r.width)} &times; ${Math.round(r.height)}</div>`;
  }

  private tip(el: Element): string {
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    const row = (k: string, v: string): string => `<div><span>${k}</span>${v}</div>`;
    const sw = (c: string | null): string => (c ? `<i style="background:${c}"></i>${c}` : '');
    const spacing = (a: string, b: string, c: string, d: string): string => [a, b, c, d].map((v) => Math.round(px(v))).join(' ');
    let rows = '';
    if (this.hasText(el)) {
      rows += row('Font', `${esc(s.fontFamily.split(',')[0].replace(/["']/g, ''))} ${s.fontWeight} ${Math.round(px(s.fontSize))}/${s.lineHeight === 'normal' ? 'normal' : Math.round(px(s.lineHeight))}`);
      rows += row('Text', sw(toHex(s.color)));
    }
    const bg = toHex(s.backgroundColor);
    if (bg) rows += row('Fill', sw(bg));
    const pad = spacing(s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft);
    if (pad !== '0 0 0 0') rows += row('Padding', pad);
    const mar = spacing(s.marginTop, s.marginRight, s.marginBottom, s.marginLeft);
    if (mar !== '0 0 0 0') rows += row('Margin', mar);
    if (s.borderTopLeftRadius !== '0px') rows += row('Radius', esc(s.borderTopLeftRadius));
    const up = r.top > 190;
    const left = Math.min(Math.max(r.left, 10), innerWidth - 270);
    const top = up ? r.top - 12 : Math.min(r.bottom + 38, innerHeight - 20);
    return `<div class="im-tip ${up ? 'up' : ''}" style="left:${left}px;top:${top}px"><b>${this.nameOf(el)}</b><em>${Math.round(r.width)} &times; ${Math.round(r.height)}</em>${rows}</div>`;
  }

  /** Redlines between the pinned element (a) and the hovered one (b). */
  private distances(a: DOMRect, b: DOMRect): string {
    const line = (x1: number, y1: number, x2: number, y2: number, v: number): string => {
      const horiz = y1 === y2;
      return `<div class="im-r ${horiz ? 'h' : 'v'}" style="left:${Math.min(x1, x2)}px;top:${Math.min(y1, y2)}px;${horiz ? `width:${Math.abs(x2 - x1)}px` : `height:${Math.abs(y2 - y1)}px`}"><b>${Math.round(v)}</b></div>`;
    };
    const midY = Math.max(a.top, b.top) < Math.min(a.bottom, b.bottom) ? (Math.max(a.top, b.top) + Math.min(a.bottom, b.bottom)) / 2 : (a.top + a.bottom) / 2;
    const midX = Math.max(a.left, b.left) < Math.min(a.right, b.right) ? (Math.max(a.left, b.left) + Math.min(a.right, b.right)) / 2 : (a.left + a.right) / 2;
    let out = '';
    if (a.right <= b.left) out += line(a.right, midY, b.left, midY, b.left - a.right);
    else if (b.right <= a.left) out += line(b.right, midY, a.left, midY, a.left - b.right);
    if (a.bottom <= b.top) out += line(midX, a.bottom, midX, b.top, b.top - a.bottom);
    else if (b.bottom <= a.top) out += line(midX, b.bottom, midX, a.top, a.top - b.bottom);
    if (out) return out;
    const cy = (Math.max(a.top, b.top) + Math.min(a.bottom, b.bottom)) / 2, cx = (Math.max(a.left, b.left) + Math.min(a.right, b.right)) / 2;
    const d = { l: Math.abs(b.left - a.left), r: Math.abs(b.right - a.right), t: Math.abs(b.top - a.top), b: Math.abs(b.bottom - a.bottom) };
    if (d.l > 0.5) out += line(Math.min(a.left, b.left), cy, Math.max(a.left, b.left), cy, d.l);
    if (d.r > 0.5) out += line(Math.min(a.right, b.right), cy, Math.max(a.right, b.right), cy, d.r);
    if (d.t > 0.5) out += line(cx, Math.min(a.top, b.top), cx, Math.max(a.top, b.top), d.t);
    if (d.b > 0.5) out += line(cx, Math.min(a.bottom, b.bottom), cx, Math.max(a.bottom, b.bottom), d.b);
    return out;
  }
}
