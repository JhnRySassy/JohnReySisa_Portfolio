import { Disposable, Observable } from './Observable';
import type { ThemeService } from './ThemeService';
import { bestOn, ensureContrast } from './color';

export type Density = 'compact' | 'comfortable' | 'spacious';
export interface DsState { touched: boolean; accent: string; radius: number; density: Density; }

export const DENSITY_FACTOR: Record<Density, number> = { compact: 0.78, comfortable: 1, spacious: 1.25 };
export const DS_DEFAULT = { accent: '#00abf1', radius: 17, density: 'comfortable' as Density };
const PAGE_BG = { light: '#f4f6fa', dark: '#070b14' } as const;
const VARS = ['--ac', '--ink', '--on-ac', '--ds-r', '--ds-d'] as const;

/**
 * The site's design tokens as a live object. Changing a token rewrites CSS custom properties
 * on <html>, so every component on every page follows immediately.
 */
export class DesignSystem extends Observable<DsState> implements Disposable {
  private off?: () => void;
  constructor(private readonly theme: ThemeService) { super({ touched: false, ...DS_DEFAULT }); }

  init(): void { this.off = this.theme.subscribe(() => this.apply()); this.apply(); }
  destroy(): void { this.off?.(); this.off = undefined; this.clear(); }

  setAccent(hex: string): void { this.update({ accent: hex }); }
  setRadius(n: number): void { this.update({ radius: n }); }
  setDensity(d: Density): void { this.update({ density: d }); }
  reset(): void { this.set({ touched: false, ...DS_DEFAULT }); this.apply(); }

  /** Accent text color that keeps 4.5:1 on the current page background. */
  derived(): { ink: string; onAccent: string } {
    const a = this.value.accent;
    return { ink: ensureContrast(a, PAGE_BG[this.theme.value], 4.5), onAccent: bestOn(a) };
  }
  tokens(): string {
    const s = this.value, d = this.derived();
    return `:root {\n  --accent: ${s.accent};\n  --accent-text: ${d.ink};\n  --on-accent: ${d.onAccent};\n  --radius: ${s.radius}px;\n  --density: ${DENSITY_FACTOR[s.density]};\n}`;
  }

  private update(p: Partial<DsState>): void { this.set({ ...this.value, ...p, touched: true }); this.apply(); }
  private apply(): void {
    if (!this.value.touched) { this.clear(); return; }
    const el = document.documentElement, s = this.value, d = this.derived();
    el.dataset.ds = '1';
    el.style.setProperty('--ac', s.accent);
    el.style.setProperty('--ink', d.ink);
    el.style.setProperty('--on-ac', d.onAccent);
    el.style.setProperty('--ds-r', `${s.radius}px`);
    el.style.setProperty('--ds-d', String(DENSITY_FACTOR[s.density]));
  }
  private clear(): void {
    const el = document.documentElement;
    delete el.dataset.ds;
    VARS.forEach((v) => el.style.removeProperty(v));
  }
}
