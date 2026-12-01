import { ChatEngine } from './ChatEngine';
import { DesignSystem } from './DesignSystem';
import { InspectMode } from './InspectMode';
import { DesignerCursor } from './DesignerCursor';
import { IntroSequence } from './IntroSequence';
import { Revealer } from './Revealer';
import { Router } from './Router';
import { SmoothScroller } from './SmoothScroller';
import { ThemeService } from './ThemeService';
import { profile, replies } from '../domain/data';

/** Composition root: one instance of each service for the whole app. */
const theme = new ThemeService();
export const services = {
  intro: new IntroSequence(),
  theme,
  ds: new DesignSystem(theme),
  inspect: new InspectMode(),
  router: new Router(),
  scroller: new SmoothScroller(),
  reveal: new Revealer(),
  cursor: new DesignerCursor(profile.shortName),
  chat: new ChatEngine(profile, replies),
};
