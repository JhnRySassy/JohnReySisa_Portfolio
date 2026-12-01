import { useEffect } from 'react';
import type { Disposable } from './core/Observable';
import { services } from './core/services';
import { useObservable } from './hooks';
import { Footer, Header } from './components/Chrome';
import { Preloader } from './components/Preloader';
import { HomePage } from './components/Home';
import { AuraCaseStudyPage, CaseStudyPage } from './components/CaseStudies';
import { AccessibilityPage, SystemPage } from './components/LabPages';
import { AboutPage, ContactCta, WorksPage } from './components/Pages';

const TITLES = {
  home: 'John Rey Sisa | UX/UI Designer',
  about: 'About | John Rey Sisa',
  works: 'Works | John Rey Sisa',
  wexdata: 'WExData case study | John Rey Sisa',
  aura: 'Aura & Essence case study | John Rey Sisa',
  system: 'Design system lab | John Rey Sisa',
  a11y: 'Accessibility report | John Rey Sisa',
} as const;

export default function App() {
  const route = useObservable(services.router);

  useEffect(() => {
    const all = Object.values(services) as Disposable[];
    all.forEach((s) => s.init());
    return () => all.forEach((s) => s.destroy());
  }, []);

  useEffect(() => {
    document.title = TITLES[route.view];
    services.reveal.scan(false);
    services.intro.whenEntered(() => services.reveal.scan());
    const id = requestAnimationFrame(() => {
      const el = route.anchor ? document.getElementById(route.anchor) : null;
      if (el) services.scroller.scrollTo(el.getBoundingClientRect().top + scrollY - 84);
      else services.scroller.jump(0);
    });
    return () => cancelAnimationFrame(id);
  }, [route.key]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <Preloader />
      <a className="skip" href="#top" data-inspect-ignore>Skip to content</a>
      <Header />
      <main id="top" tabIndex={-1}>
        {route.view === 'home' && <HomePage />}
        {route.view === 'about' && <AboutPage />}
        {route.view === 'works' && <WorksPage />}
        {route.view === 'wexdata' && <CaseStudyPage />}
        {route.view === 'aura' && <AuraCaseStudyPage />}
        {route.view === 'system' && <SystemPage />}
        {route.view === 'a11y' && <AccessibilityPage />}
        <ContactCta />
      </main>
      <Footer />
    </>
  );
}
