import type { LatLon } from '../geo/projection';
import { DetailLoader } from '../geo/world/detail';
import { decodeWorld, type WorldData } from '../geo/world/world';
import { t } from '../i18n';
import { WorldView } from '../render/worldView';
import { el, escapeHtml, setText } from './dom';
import { icons } from './icons';
import { attachGestures } from './input';
import { button } from './menus';

// Écran « Carte du monde » : on se déplace, on zoome jusqu'à sa rue, on touche
// un endroit, on y joue. Les commandes sont en bas, à portée de pouce.

export interface WorldChoice {
  center: LatLon;
  /** Ville touchée ; null : un point quelconque (son nom sera cherché). */
  name: string | null;
}

export interface WorldScreenHandlers {
  onChoose(choice: WorldChoice): void;
  onBack(): void;
  /** Texte d'une réponse Overpass. */
  fetchDetail(query: string, signal: AbortSignal): Promise<string>;
}

/** Hauteurs de vue (km) où « Approcher » arrive : le pays, la ville, le quartier. */
const STEPS_KM = [900, 90, 14, 2.6];
/** En dessous, on voit déjà les rues : inutile d'approcher encore. */
const CLOSEST_KM = STEPS_KM.at(-1)! * 1.1;
const BUTTON_ZOOM = 2;

export class WorldScreen {
  private readonly root: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly view: WorldView;
  private readonly loader: DetailLoader;
  private readonly title: HTMLElement;
  private readonly hint: HTMLElement;
  private readonly status: HTMLElement;
  private readonly retry: HTMLButtonElement;
  private readonly play: HTMLButtonElement;
  private readonly closer: HTMLButtonElement;
  private loaded = false;
  private frame: number | null = null;
  private lastTime = 0;
  private dirty = true;

  constructor(
    parent: HTMLElement,
    private readonly handlers: WorldScreenHandlers,
  ) {
    this.root = el('div', 'world-screen hidden');
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-label', t('world.title'));
    this.root.tabIndex = -1;
    this.canvas = el('canvas', 'world-canvas');
    this.view = new WorldView(this.canvas);
    this.loader = new DetailLoader((query, signal) => handlers.fetchDetail(query, signal), () => this.refresh());

    const top = el('div', 'world-top');
    const back = el('button', 'icon-button world-back', icons.close);
    back.type = 'button';
    back.setAttribute('aria-label', t('menu.back'));
    back.addEventListener('click', () => handlers.onBack());
    this.status = el('span', 'world-status');
    this.status.setAttribute('role', 'status');
    this.retry = button(t('world.retry'), 'button-secondary world-retry', () => this.loader.look(this.view.box, true));
    top.append(back, el('h2', 'world-title', escapeHtml(t('world.title'))), this.status, this.retry);

    const zoom = el('div', 'world-zoom');
    for (const [icon, label, factor] of [[icons.zoomIn, 'hud.zoomIn', BUTTON_ZOOM], [icons.zoomOut, 'hud.zoomOut', 1 / BUTTON_ZOOM]] as const) {
      const b = el('button', 'icon-button zoom-button', icon);
      b.type = 'button';
      b.setAttribute('aria-label', t(label));
      b.addEventListener('click', () => {
        const { clientWidth, clientHeight } = this.canvas;
        this.view.zoomAt(factor, clientWidth / 2, clientHeight / 2);
        this.moved();
      });
      zoom.append(b);
    }

    const card = el('div', 'world-card');
    this.title = el('strong', 'world-place');
    this.hint = el('p', 'world-hint');
    this.closer = button(t('world.closer'), 'button-secondary', () => this.approach(), icons.zoomIn);
    this.play = button(t('world.play'), 'button-primary', () => this.choose(), icons.play);
    const actions = el('div', 'world-actions');
    actions.append(this.closer, this.play);
    card.append(this.title, this.hint, actions, el('p', 'attribution', escapeHtml(t('world.attribution'))));
    this.root.append(this.canvas, top, zoom, card);
    parent.append(this.root);

    attachGestures(this.canvas, {
      tap: (x, y) => {
        this.view.pin = this.view.pinAt(x, y);
        this.refresh();
      },
      pan: (dx, dy) => {
        this.view.pan(dx, dy);
        this.moved();
      },
      zoom: (factor, x, y) => {
        this.view.zoomAt(factor, x, y);
        this.moved();
      },
      end: () => this.moved(),
    });
    new ResizeObserver(() => this.resize()).observe(this.root);
  }

  get visible(): boolean {
    return !this.root.classList.contains('hidden');
  }

  /** `zone` : taille de la zone de jeu (m), montrée autour du lieu choisi. */
  async show(zone: { width: number; height: number }): Promise<void> {
    this.view.zone = zone;
    this.root.classList.remove('hidden');
    this.root.focus({ preventScroll: true });
    this.resize();
    this.lastTime = performance.now();
    this.frame ??= requestAnimationFrame(this.tick);
    if (!this.loaded) {
      this.loaded = true;
      const { default: data } = await import('../geo/world/world.json');
      this.view.setWorld(decodeWorld(data as unknown as WorldData));
    }
    this.moved();
  }

  hide(): void {
    if (!this.visible) return;
    this.root.classList.add('hidden');
    this.loader.close();
    if (this.frame !== null) cancelAnimationFrame(this.frame);
    this.frame = null;
  }

  /** Montre un endroit tout de suite (captures automatiques). */
  lookAt(center: LatLon, km: number): void {
    this.view.jumpTo(center, km);
    this.moved();
  }

  private resize(): void {
    if (!this.visible) return;
    this.view.resize(this.root.clientWidth, this.root.clientHeight, Math.min(window.devicePixelRatio || 1, 2));
    this.dirty = true;
  }

  private moved(): void {
    this.refresh();
    if (this.visible && !this.view.flying) this.loader.look(this.view.box);
  }

  private refresh(): void {
    this.dirty = true;
    const { pin } = this.view;
    const precise = this.view.precise;
    setText(this.title, pin ? (pin.name ?? t('world.point')) : t('world.ask'));
    setText(this.hint, t(pin === null ? (precise ? 'world.hintStreet' : 'world.hint') : !precise && !pin.name ? 'world.tooFar' : this.view.km <= CLOSEST_KM ? 'world.readyHere' : 'world.ready'));
    // De loin, un point qui n'est pas une ville serait choisi au hasard : on s'approche d'abord.
    this.play.disabled = pin === null || (!precise && pin.name === null);
    this.closer.disabled = pin === null || this.view.km <= CLOSEST_KM;
    const { status } = this.loader;
    setText(this.status, status === 'loading' ? t('world.loading') : status === 'error' ? t('world.error') : '');
    this.retry.classList.toggle('hidden', status !== 'error');
  }

  /** Vole vers le lieu choisi, un cran plus près. */
  private approach(): void {
    const { pin, km } = this.view;
    if (!pin) return;
    this.view.flyTo(pin, STEPS_KM.find((step) => step < km * 0.75) ?? STEPS_KM.at(-1)!);
    this.dirty = true;
  }

  private choose(): void {
    const { pin } = this.view;
    if (pin && !this.play.disabled) this.handlers.onChoose({ center: { lat: pin.lat, lon: pin.lon }, name: pin.name });
  }

  private readonly tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    const flying = this.view.flying;
    if (this.view.animate((now - this.lastTime) / 1000)) {
      this.dirty = true;
      if (flying && !this.view.flying) this.moved();
      else this.refresh();
    }
    this.lastTime = now;
    // Le repère bat doucement ; sans lui, on ne redessine que si la vue change.
    if (!this.dirty && !this.view.pin) return;
    this.dirty = false;
    this.view.draw(this.loader.details, now / 1000);
  };
}
