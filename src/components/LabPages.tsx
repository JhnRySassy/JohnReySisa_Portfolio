import { useEffect, useState } from 'react';
import { services } from '../core/services';
import { useObservable } from '../hooks';
import { DS_DEFAULT } from '../core/DesignSystem';
import type { Density } from '../core/DesignSystem';
import { contrast } from '../core/color';
import { ACCENT, ON_ACCENT, a11yChecks, auditResults, palettes } from '../domain/data';
import { Head } from './Shared';

const ACCENTS: ReadonlyArray<readonly [string, string]> = [['Cyan', '#00abf1'], ['Violet', '#6b5cff'], ['Emerald', '#12b886'], ['Amber', '#f5a524'], ['Coral', '#ff5a6e'], ['Magenta', '#e5389a']];
const DENSITIES: Density[] = ['compact', 'comfortable', 'spacious'];
const level = (r: number): [string, boolean] => (r >= 7 ? ['AAA', true] : r >= 4.5 ? ['AA', true] : r >= 3 ? ['Large text only', false] : ['Fail', false]);

function LabTabs({ active }: { active: 'system' | 'a11y' }) {
  return (
    <div className="ctab" role="tablist" aria-label="Lab pages">
      <a role="tab" aria-selected={active === 'system'} href="#system">Design system</a>
      <a role="tab" aria-selected={active === 'a11y'} href="#a11y">Accessibility report</a>
    </div>
  );
}

/** A design system you can play with. Every control rewrites tokens that the whole site is built from. */
export function SystemPage() {
  const ds = services.ds;
  const s = useObservable(ds);
  const theme = useObservable(services.theme);
  const [vals, setVals] = useState<Array<[string, string]>>([]);
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const cs = getComputedStyle(document.documentElement);
    setVals(['--bg', '--fg', '--mut', '--card', '--line', '--ac', '--ink'].map((k) => [k, cs.getPropertyValue(k).trim()] as [string, string]));
  }, [s, theme]);
  const d = ds.derived();
  const pageBg = theme === 'dark' ? palettes.dark.bg : palettes.light.bg;
  const rText = contrast(d.ink, pageBg), rBtn = contrast(d.onAccent, s.accent);
  const copy = async () => {
    try { await navigator.clipboard.writeText(ds.tokens()); setMsg('Copied'); } catch { setMsg('Copy failed'); }
    setTimeout(() => setMsg(''), 1500);
  };
  return (
    <>
      <section style={{ paddingTop: 116 }}><div className="wrap">
        <Head h1 k="Lab" title="A design system you can play with." />
        <p className="csp" data-rv>Everything on this site is built from a handful of tokens. Change them here and the whole site follows, live. Try the header too: switch theme, then press I to inspect any element.</p>
        <LabTabs active="system" />
        <div className="card ds-c" data-rv>
          <h2 className="sr">Controls</h2>
          <div className="ds-g"><h3>Accent</h3>
            <div className="ds-sw">
              {ACCENTS.map(([n, c]) => <button key={c} aria-label={n} aria-pressed={s.accent === c} style={{ background: c }} onClick={() => ds.setAccent(c)} />)}
              <label className="ds-pick">Custom<input type="color" value={s.accent} onChange={(e) => ds.setAccent(e.target.value)} aria-label="Custom accent color" /></label>
            </div>
          </div>
          <div className="ds-g"><h3>Corner radius <span>{s.radius}px</span></h3>
            <input type="range" min={0} max={28} value={s.radius} onChange={(e) => ds.setRadius(Number(e.target.value))} aria-label="Corner radius" />
          </div>
          <div className="ds-g"><h3>Density</h3>
            <div className="ctab" style={{ margin: 0 }}>{DENSITIES.map((x) => <button key={x} aria-pressed={s.density === x} onClick={() => ds.setDensity(x)}>{x}</button>)}</div>
          </div>
          <div className="ds-g"><h3>Built-in guardrails</h3>
            <p className="csp" style={{ margin: 0, fontSize: '.95rem' }}>Accent text is adjusted to keep readable contrast
              (<span className={`bdg ${rText >= 4.5 ? 'ok' : 'no'}`}>{rText.toFixed(1)}:1 on the page</span>), and the label on accent buttons flips between dark and light
              (<span className={`bdg ${rBtn >= 4.5 ? 'ok' : 'no'}`}>{rBtn.toFixed(1)}:1</span>), so no choice here can break legibility.</p>
          </div>
          <div className="cta"><button className="btn g" onClick={() => ds.reset()} disabled={!s.touched}>Reset to default ({DS_DEFAULT.accent})</button><button className="btn" onClick={copy}>{msg || 'Copy tokens'}</button></div>
        </div>
      </div></section>

      <section><div className="wrap">
        <Head k="Tokens" title="What the system is made of." />
        <div className="tl3">
          <div className="card" data-rv><h3>Your choices</h3><pre className="ds-pre">{ds.tokens()}</pre></div>
          <div className="card" data-rv style={{ gridColumn: 'span 2' }}><h3>Live color tokens ({theme})</h3>
            <div className="ds-t">{vals.map(([k, v]) => <div key={k}><i style={{ background: v }} /><b>{k}</b><code>{v}</code></div>)}</div></div>
        </div>
      </div></section>

      <section><div className="wrap">
        <Head k="Components" title="The same parts, used everywhere." />
        <div className="ds-s">
          <div className="card" data-rv><h3>Buttons</h3><div className="ds-row"><button className="btn">Primary</button><button className="btn g">Ghost</button><button className="btn a">Accent</button></div></div>
          <div className="card" data-rv><h3>Tags and tabs</h3><div className="pl"><span className="m">Figma</span><span>User research</span><span>Prototyping</span></div>
            <div className="ctab" style={{ margin: 0 }}><button aria-pressed="true">Selected</button><button>Option</button><button>Option</button></div></div>
          <div className="card" data-rv><h3>Input</h3><input className="ds-in" placeholder="Your first name" aria-label="Sample input" /></div>
          <div className="card" data-rv><h3>Card</h3><p className="csp" style={{ margin: 0 }}>Radius, padding, and border all come from tokens, so this card changes with the sliders above.</p></div>
        </div>
      </div></section>

      <section><div className="wrap">
        <Head k="Type" title="Two typefaces, a short scale." />
        <div className="card" style={{ padding: '8px 24px' }} data-rv>
          {[['Display', 'Bricolage Grotesque 800, 64px, -0.04em', 64, 800], ['Heading', 'Bricolage Grotesque 800, 40px', 40, 800], ['Subheading', 'Bricolage Grotesque 800, 24px', 24, 800]].map(([n, spec, size, w]) => (
            <div key={n as string} className="ts"><span style={{ fontFamily: "'Bricolage Grotesque',sans-serif", fontSize: `min(${size}px,11vw)`, fontWeight: w as number, letterSpacing: '-.04em', lineHeight: 1.05 }}>{n}</span><small>{spec}</small></div>
          ))}
          <div className="ts"><span style={{ fontSize: 17 }}>Body text is Instrument Sans at 17px with a 1.6 line height for comfortable reading.</span><small>Instrument Sans 400, 17px / 1.6</small></div>
        </div>
      </div></section>
    </>
  );
}

/** An honest accessibility report: measured results, live contrast math, and what is still open. */
export function AccessibilityPage() {
  const cursor = useObservable(services.cursor);
  const pairs: ReadonlyArray<readonly [string, 'fg' | 'mut' | 'ink', 'bg' | 'card']> = [
    ['Body text on page', 'fg', 'bg'], ['Muted text on page', 'mut', 'bg'], ['Muted text on cards', 'mut', 'card'],
    ['Accent text on page', 'ink', 'bg'], ['Accent text on cards', 'ink', 'card'],
  ];
  const rows = (['light', 'dark'] as const).flatMap((t) => [
    ...pairs.map(([label, fg, bg]) => ({ theme: palettes[t].name, label, fg: palettes[t][fg], bg: palettes[t][bg] })),
    { theme: palettes[t].name, label: 'Label on accent buttons', fg: ON_ACCENT, bg: ACCENT },
  ]).map((r) => ({ ...r, ratio: contrast(r.fg, r.bg) }));
  const passing = rows.filter((r) => r.ratio >= 4.5).length;
  return (
    <>
      <section style={{ paddingTop: 116 }}><div className="wrap">
        <Head h1 k="Lab" title="Accessibility report." />
        <p className="csp" data-rv>I audited this site the way I would audit a client&rsquo;s: measure first, fix what fails, and write down what is still open.</p>
        <LabTabs active="a11y" />
        <div className="ad" data-rv>
          <div className="card"><b>{auditResults.lighthouse.accessibility}</b><span>Lighthouse accessibility score, mobile and desktop</span></div>
          <div className="card"><b>{auditResults.axe.violations}</b><span>axe-core violations across {auditResults.axe.scans} scans (pages &times; light and dark)</span></div>
          <div className="card"><b>{passing}/{rows.length}</b><span>text color pairs at WCAG AA (4.5:1) or better, computed below</span></div>
        </div>
        <p className="cap" style={{ color: 'var(--mut)', marginTop: 12 }}>Measured on {auditResults.date} against the production build. {auditResults.note}</p>
      </div></section>

      <section><div className="wrap">
        <Head k="Contrast" title="Every text pair, calculated." />
        <div className="card" style={{ padding: '10px 18px', overflowX: 'auto' }} data-rv>
          <table className="ct">
            <thead><tr><th>Theme</th><th>Pair</th><th>Sample</th><th>Ratio</th><th>Level</th></tr></thead>
            <tbody>{rows.map((r) => { const [lv, ok] = level(r.ratio); return (
              <tr key={r.theme + r.label}><td>{r.theme}</td><td>{r.label}</td><td><span className="smp" style={{ background: r.bg, color: r.fg }}>Aa</span></td><td>{r.ratio.toFixed(2)}:1</td><td><span className={`bdg ${ok ? 'ok' : 'no'}`}>{lv}</span></td></tr>
            ); })}</tbody>
          </table>
        </div>
      </div></section>

      <section><div className="wrap">
        <Head k="Checks" title="What works, and what is still open." />
        <ul className="chk">{a11yChecks.map((c) => (
          <li key={c.title} data-rv><span className={`bdg ${c.ok ? 'ok' : 'no'}`}>{c.ok ? 'Pass' : 'Open'}</span><div><b>{c.title}</b><span>{c.detail}</span></div></li>
        ))}</ul>
      </div></section>

      <section><div className="wrap">
        <Head k="Preferences" title="You are in control." />
        <div className="card" style={{ padding: 24, maxWidth: 760 }} data-rv>
          <h3 style={{ fontSize: '1.3rem', marginBottom: 8 }}>Designer cursor</h3>
          {services.cursor.supported ? (
            <>
              <p className="csp" style={{ margin: '0 0 14px' }}>The Figma-style cursor replaces the system arrow on desktop. If you prefer the normal one, switch it off. Your choice is remembered.</p>
              <button className="btn g" role="switch" aria-checked={cursor} onClick={() => services.cursor.setOn(!cursor)}>{cursor ? 'On. Switch off' : 'Off. Switch on'}</button>
            </>
          ) : (
            <p className="csp" style={{ margin: 0 }}>Not in use on this device. The custom cursor only appears with a mouse and when your system allows motion.</p>
          )}
        </div>
      </div></section>
    </>
  );
}
