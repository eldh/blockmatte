import * as THREE from 'three';
import { REGIONS, totalSolved, unlockedRegion } from './progress';
import type { GameInterface, InterfaceCallbacks, InterfaceState } from './types';
import { FESTIVALS } from './festivals';
import { createFestivalStage } from './festival-stage';

type Rect = { x: number; y: number; w: number; h: number };
type Hit = Rect & { action: string; label: string; disabled: boolean };
type Pointer = { action: string; startY: number; lastY: number; scrolling: boolean; canScroll: boolean };

const COLORS = {
  ink: '#203c32', muted: '#536a5c', cream: '#fff9e9', forest: '#285d45',
  green: '#dcebc8', line: '#b7c5a5', gold: '#f4c970', danger: '#a24632',
};
const AVATARS: Record<string, readonly [string, string, string]> = {
  explorer: ['#ecaa4a', '#466d79', '#624833'], forester: ['#57905f', '#68574a', '#715336'],
  miner: ['#839bab', '#4b5969', '#e5b54d'], adventurer: ['#df7957', '#65556f', '#694731'],
  mage: ['#9977c2', '#615076', '#876047'], frost: ['#8ecad8', '#627c9a', '#d8c8a9'],
  mushroom: ['#cd7474', '#6f7e5d', '#78573d'], royal: ['#6e83ba', '#4d507b', '#e3b64f'],
};
const DIRECTIONS: Record<string, readonly [number, number]> = {
  'move:up': [0, -1], 'move:down': [0, 1], 'move:left': [-1, 0], 'move:right': [1, 0],
};

/** Rasterize only changed UI; the transparent texture is composited by the world's renderer. */
export function createInterface(container: HTMLElement, callbacks: InterfaceCallbacks): GameInterface {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Gränssnittet kunde inte starta. Försök ladda om sidan.');
  const ctx = context;
  function createTexture() {
    const result = new THREE.CanvasTexture(canvas);
    result.colorSpace = THREE.SRGBColorSpace;
    result.minFilter = THREE.LinearFilter;
    result.magFilter = THREE.LinearFilter;
    result.generateMipmaps = false;
    return result;
  }
  let texture = createTexture();
  const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  const geometry = new THREE.PlaneGeometry(2, 2);
  const plane = new THREE.Mesh(geometry, material);
  const scene = new THREE.Scene();
  scene.add(plane);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
  camera.position.z = 1;
  const semantics = document.createElement('div');
  semantics.className = 'sr-only';
  semantics.setAttribute('aria-label', 'Spelkontroller');
  const live = document.createElement('div');
  live.className = 'sr-only';
  live.setAttribute('role', 'status');
  live.setAttribute('aria-live', 'polite');
  live.setAttribute('aria-atomic', 'true');
  container.append(semantics, live);

  let state: InterfaceState | null = null;
  let dirty = true;
  let disposed = false;
  let width = 0;
  let height = 0;
  let ratio = 1;
  let hits: Hit[] = [];
  let blockers: Rect[] = [];
  let modal: Rect | null = null;
  let contentClip: Rect | null = null;
  let scroll = 0;
  let maxScroll = 0;
  let focused = '';
  let signature = '';
  let moveX = 0;
  let moveZ = 0;
  const pointers = new Map<number, Pointer>();
  const keyboardMoves = new Set<string>();
  const mirrors = new Map<string, HTMLButtonElement>();
  const festivalStage = createFestivalStage(callbacks.onInvalidate);
  let stageRect: Rect | null = null;
  let stageClip: Rect | null = null;

  function rewardMeaning(): string {
    if (!state) return '';
    if (state.practice) return 'Övning klar! Du tränar utan att samla kristaller.';
    const solved = (state.roundSolved ?? state.progress.solved[state.progress.region]).length;
    const remaining = Math.max(0, 6 - solved);
    return `${solved}/6 ${state.roundSolved !== null ? 'frågor i träningsrundan' : 'kristaller lyser'}. ${remaining ? `${remaining} kvar till ${FESTIVALS[state.progress.region].name}!` : `${FESTIVALS[state.progress.region].name} väntar!`}`;
  }
  function reserveStage(x: number, y: number, w: number, full: boolean): number {
    const h = Math.min(full ? 230 : 160, w * 0.62);
    stageRect = { x, y, w, h };
    stageClip = contentClip;
    box(stageRect, '#e6f0df');
    return y + h + 16;
  }

  function invalidate(): void {
    if (disposed) return;
    dirty = true;
    callbacks.onInvalidate();
  }
  function inside(rect: Rect, x: number, y: number): boolean {
    return x >= rect.x && y >= rect.y && x <= rect.x + rect.w && y <= rect.y + rect.h;
  }
  function box(rect: Rect, fill: string, border = COLORS.line): void {
    ctx.fillStyle = fill;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
  }
  function text(value: string, x: number, y: number, size = 16, color = COLORS.ink, weight = 500): void {
    ctx.font = `${weight} ${size}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = color;
    ctx.textBaseline = 'top';
    ctx.fillText(value, x, y);
  }
  function wrap(value: string, x: number, y: number, available: number, size = 16, color = COLORS.ink, weight = 500): number {
    ctx.font = `${weight} ${size}px system-ui, -apple-system, sans-serif`;
    const lineHeight = Math.ceil(size * 1.45);
    for (const paragraph of value.split('\n')) {
      let line = '';
      for (const word of paragraph.split(/\s+/)) {
        const candidate = line ? `${line} ${word}` : word;
        if (line && ctx.measureText(candidate).width > available) {
          text(line, x, y, size, color, weight);
          y += lineHeight;
          line = '';
        }
        if (ctx.measureText(word).width > available) {
          for (const char of word) {
            if (line && ctx.measureText(line + char).width > available) {
              text(line, x, y, size, color, weight);
              y += lineHeight;
              line = '';
            }
            line += char;
          }
        } else {
          line = line ? `${line} ${word}` : word;
        }
      }
      text(line, x, y, size, color, weight);
      y += lineHeight;
    }
    return y;
  }
  function button(action: string, label: string, rect: Rect, options: { disabled?: boolean; selected?: boolean; primary?: boolean; size?: number; accessible?: string } = {}): void {
    const disabled = options.disabled ?? false;
    const fill = disabled ? '#e5e5d9' : options.primary ? COLORS.forest : options.selected ? COLORS.gold : COLORS.cream;
    box(rect, fill, options.selected ? COLORS.forest : COLORS.line);
    ctx.font = `700 ${options.size ?? 15}px system-ui, -apple-system, sans-serif`;
    let visibleLabel = label;
    while (visibleLabel.length > 1 && ctx.measureText(visibleLabel).width > rect.w - 16) {
      visibleLabel = `${visibleLabel.replace(/…$/, '').slice(0, -1)}…`;
    }
    const labelWidth = ctx.measureText(visibleLabel).width;
    text(visibleLabel, rect.x + (rect.w - labelWidth) / 2, rect.y + (rect.h - (options.size ?? 15)) / 2 - 1,
      options.size ?? 15, disabled ? '#747a6e' : options.primary ? COLORS.cream : COLORS.ink, 700);
    if (focused === action || (action === 'answer' && document.activeElement?.id === 'answer')) {
      ctx.strokeStyle = '#edac30';
      ctx.lineWidth = 3;
      ctx.strokeRect(rect.x + 4, rect.y + 4, rect.w - 8, rect.h - 8);
    }
    let hitRect = rect;
    if (contentClip) {
      scrollActions.add(action);
      const x = Math.max(rect.x, contentClip.x);
      const y = Math.max(rect.y, contentClip.y);
      hitRect = { x, y, w: Math.max(0, Math.min(rect.x + rect.w, contentClip.x + contentClip.w) - x), h: Math.max(0, Math.min(rect.y + rect.h, contentClip.y + contentClip.h) - y) };
    }
    // Keep offscreen actions in the semantic navigation order; focus scrolls them into view.
    hits.push({ ...hitRect, action, label: options.accessible ?? label, disabled });
    actionPositions.set(action, { ...rect });
  }
  const actionPositions = new Map<string, Rect>();
  const scrollActions = new Set<string>();
  function avatar(skin: string, x: number, y: number, scale = 3): void {
    const [shirt, pants, hair] = AVATARS[skin] ?? AVATARS.explorer;
    const pixel = (px: number, py: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + px * scale, y + py * scale, w * scale, h * scale);
    };
    pixel(4, 0, 8, 8, '#dca578');
    pixel(4, 0, 8, 2, hair);
    pixel(4, 2, 2, 2, hair);
    pixel(6, 4, 1, 1, COLORS.ink);
    pixel(10, 4, 1, 1, COLORS.ink);
    pixel(4, 8, 8, 8, shirt);
    pixel(1, 8, 3, 7, shirt);
    pixel(12, 8, 3, 7, shirt);
    pixel(1, 15, 3, 3, '#dca578');
    pixel(12, 15, 3, 3, '#dca578');
    pixel(4, 16, 3, 7, pants);
    pixel(9, 16, 3, 7, pants);
    pixel(4, 22, 3, 2, '#473f36');
    pixel(9, 22, 3, 2, '#473f36');
  }
  function visibleArea(): Rect {
    const bounds = container.getBoundingClientRect();
    const viewport = window.visualViewport;
    const x = Math.max(0, (viewport?.offsetLeft ?? 0) - bounds.left);
    const y = Math.max(0, (viewport?.offsetTop ?? 0) - bounds.top);
    return { x, y, w: Math.max(1, Math.min(width - x, viewport?.width ?? width)), h: Math.max(1, Math.min(height - y, viewport?.height ?? height)) };
  }
  function hud(area: Rect): void {
    if (!state) return;
    const region = REGIONS[state.progress.region];
    const roundSolved = state.roundSolved ?? state.progress.solved[state.progress.region];
    const replay = state.roundSolved !== null;
    const compact = area.w < 700;
    const left = area.x + 12;
    const top = area.y + 12;
    const card = { x: left, y: top, w: compact ? area.w - 24 : 310, h: 110 };
    box(card, 'rgba(255,249,233,0.93)');
    blockers.push(card);
    text(region.name, left + 14, top + 10, 20, COLORS.ink, 800);
    text(`${roundSolved.length}/6 ${replay ? 'träningsfrågor' : 'kristaller'}   ·   ${totalSolved(state.progress)}/48 totalt`, left + 14, top + 40, compact ? 12 : 14, COLORS.muted);
    text(`Fest: ${FESTIVALS[state.progress.region].name}`, left + 14, top + 64, compact ? 12 : 13, COLORS.forest, 700);
    const barWidth = card.w - 28;
    ctx.fillStyle = '#c9d7bb';
    ctx.fillRect(left + 14, top + card.h - 18, barWidth, 6);
    ctx.fillStyle = COLORS.forest;
    ctx.fillRect(left + 14, top + card.h - 18, barWidth * roundSolved.length / 6, 6);
    const gap = 6;
    const bw = compact ? (area.w - 24 - gap * 3) / 4 : 78;
    const bx = compact ? left : area.x + area.w - 12 - (bw * 4 + gap * 3);
    const by = compact ? top + card.h + 8 : top;
    const actions = [['map', 'Karta'], ['wardrobe', 'Kläder'], ['help', 'Hjälp'], ['sound', state.progress.sound ? 'Ljud på' : 'Ljud av']];
    actions.forEach(([action, label], index) => button(action, label, { x: bx + index * (bw + gap), y: by, w: bw, h: 44 }, { accessible: action === 'sound' ? `${label}, växla ljud` : label }));
    button('practice', 'Öva matte', { x: compact ? left : bx + bw * 2 + gap * 2, y: by + 52, w: compact ? 122 : bw * 2 + gap, h: 42 });
    const mobile = compact || state.touch;
    const bottom = area.y + area.h - 16;
    if (mobile) {
      const cell = Math.min(50, (area.h - 220) / 3);
      if (cell >= 36) {
        const x = left;
        const y = bottom - cell * 3 - 8;
        const safePadding = 16;
        blockers.push({ x: x - safePadding, y: y - safePadding, w: cell * 3 + 8 + safePadding * 2, h: cell * 3 + 8 + safePadding * 2 });
        button('move:up', '↑', { x: x + cell + 4, y, w: cell, h: cell }, { size: 24, accessible: 'Gå framåt, håll ned' });
        button('move:left', '←', { x, y: y + cell + 4, w: cell, h: cell }, { size: 24, accessible: 'Gå åt vänster, håll ned' });
        button('move:right', '→', { x: x + (cell + 4) * 2, y: y + cell + 4, w: cell, h: cell }, { size: 24, accessible: 'Gå åt höger, håll ned' });
        button('move:down', '↓', { x: x + cell + 4, y: y + (cell + 4) * 2, w: cell, h: cell }, { size: 24, accessible: 'Gå bakåt, håll ned' });
        button('jump', 'HOPPA', { x: area.x + area.w - 112, y: bottom - 64, w: 100, h: 64 }, { primary: true, accessible: 'Hoppa' });
      }
    } else {
      const legend = { x: left, y: bottom - 46, w: Math.min(640, area.w - 150), h: 46 };
      box(legend, 'rgba(255,249,233,0.9)');
      blockers.push(legend);
      text('WASD / pilar · Mellanslag: hoppa · Gå nära en kristall', left + 14, legend.y + 13, 15);
      button('jump', 'Hoppa', { x: area.x + area.w - 112, y: bottom - 46, w: 100, h: 46 });
    }
    if (state.toast) {
      const tw = Math.min(500, area.w - 24);
      const tx = area.x + (area.w - tw) / 2;
      const ty = compact ? top + card.h + 110 : top + card.h + 18;
      ctx.font = '600 16px system-ui, -apple-system, sans-serif';
      const toastHeight = Math.max(48, Math.ceil(ctx.measureText(state.toast).width / (tw - 28)) * 24 + 24);
      const toast = { x: tx, y: ty, w: tw, h: toastHeight };
      box(toast, COLORS.cream);
      wrap(state.toast, tx + 14, ty + 12, tw - 28, 16, COLORS.ink, 600);
      blockers.push(toast);
    }
  }
  function modalContent(area: Rect): void {
    if (!state) return;
    const compact = area.w < 600;
    const padding = compact ? 18 : 28;
    const touchKeypad = state.touch && state.screen === 'problem' && state.feedback !== 'correct';
    const wideKeypad = touchKeypad && area.h < 500 && area.w >= 600;
    const mw = Math.min(wideKeypad ? 1000 : state.screen === 'wardrobe' || state.screen === 'map' ? 840 : 650, area.w - 24);
    const mh = Math.min(state.screen === 'problem' ? 710 : 760, area.h - 24);
    modal = { x: area.x + (area.w - mw) / 2, y: area.y + (area.h - mh) / 2, w: mw, h: mh };
    ctx.fillStyle = 'rgba(15,35,29,0.56)';
    ctx.fillRect(0, 0, width, height);
    box(modal, COLORS.cream, COLORS.forest);
    const title = state.screen === 'problem' ? (state.practice ? 'Öva i din takt' : 'Kristallens utmaning') :
      state.screen === 'wardrobe' ? 'Dina äventyrskläder' : state.screen === 'map' ? 'Din resa' :
      state.screen === 'help' ? 'Så spelar du' : state.screen === 'celebration' ? 'Vilket äventyr!' : 'Något gick fel';
    text(title, modal.x + padding, modal.y + 20, compact ? 20 : 24, COLORS.ink, 800);
    button('close', '×', { x: modal.x + mw - 56, y: modal.y + 10, w: 44, h: 44 }, { size: 26, accessible: 'Stäng och återgå till världen' });
    const footerHeight = wideKeypad ? 16 : touchKeypad ? 350 : state.screen === 'problem' || state.screen === 'celebration' ? 80 : 16;
    const clip = { x: modal.x + padding, y: modal.y + 66, w: wideKeypad ? (mw - padding * 3) / 2 : mw - padding * 2, h: Math.max(20, mh - 66 - footerHeight) };
    contentClip = clip;
    ctx.save();
    ctx.beginPath();
    ctx.rect(clip.x, clip.y, clip.w, clip.h);
    ctx.clip();
    let y = clip.y - scroll;
    const x = clip.x;
    const w = clip.w;
    if (state.screen === 'problem' && state.problem) {
      const problem = state.problem;
      if (state.feedback === 'correct') y = wrap(problem.topic, x, y, w, 14, COLORS.muted, 700) + 10;
      y = wrap(problem.title, x, y, w, 24, COLORS.ink, 800) + 12;
      y = wrap(problem.prompt, x, y, w, 20) + 18;
      if (!touchKeypad) {
        button('answer', state.answer || 'Skriv ditt svar', { x, y, w, h: 60 }, { size: 24, accessible: `Ditt svar: ${state.answer || 'tomt'}. Skriv ett tal.`, selected: focused === 'answer', disabled: state.feedback === 'correct' });
        y += 72;
      }
      if (state.feedback === 'wrong') y = wrap('Nästan! Ta en lugn titt till. Du kan alltid få en ledtråd.', x, y, w, 20, COLORS.danger, 600) + 14;
      if (state.feedback === 'correct') {
        const festival = FESTIVALS[state.progress.region];
        y = wrap('Rätt! Snyggt tänkt!', x, y, w, 22, COLORS.forest, 800) + 8;
        y = wrap(problem.explanation, x, y, w, 20) + 16;
        y = wrap(rewardMeaning(), x, y, w, 16, COLORS.forest, 700) + 10;
        y = wrap(festival.cheers[state.practice ? 0 : state.rewardSerial % festival.cheers.length], x, y, w, 19, COLORS.forest, 800) + 10;
        y = reserveStage(x, y, w, false);
      } else {
        button('hint', state.hint ? 'Dölj ledtråd' : 'Visa ledtråd', { x, y, w: Math.min(190, w), h: 46 });
        y += 58;
        if (state.hint) y = wrap(problem.hint, x, y, w, 20, COLORS.muted) + 12;
      }
    } else if (state.screen === 'wardrobe') {
      y = wrap('Varje ny plats låser upp en ny stil. Välj din favorit!', x, y, w, 16, COLORS.muted) + 18;
      const columns = compact ? 2 : 4;
      const gap = 12;
      const cw = (w - gap * (columns - 1)) / columns;
      const ch = 240;
      REGIONS.forEach((region, index) => {
        const cx = x + index % columns * (cw + gap);
        const cy = y + Math.floor(index / columns) * (ch + gap);
        const locked = index > unlockedRegion(state!.progress);
        box({ x: cx, y: cy, w: cw, h: ch }, state!.progress.skin === region.skin ? '#e4edcc' : '#f1eddd');
        avatar(region.skin, cx + cw / 2 - 20, cy + 10, 2.5);
        const afterName = wrap(region.skinName, cx + 9, cy + 80, cw - 18, 15, COLORS.ink, 700);
        wrap(locked ? `Lås upp ${region.name}` : region.name, cx + 9, afterName + 3, cw - 18, 14, COLORS.muted);
        button(`skin:${region.skin}`, locked ? 'Låst' : state!.progress.skin === region.skin ? 'Vald' : 'Välj', { x: cx + 8, y: cy + ch - 52, w: cw - 16, h: 44 }, { disabled: locked, selected: state!.progress.skin === region.skin, accessible: `${region.skinName}, ${locked ? `låst till ${region.name}` : state!.progress.skin === region.skin ? 'vald klädsel' : 'välj klädsel'}` });
      });
      y += Math.ceil(REGIONS.length / columns) * (ch + gap);
    } else if (state.screen === 'map') {
      y = wrap(`${totalSolved(state.progress)} av 48 kristaller lyser. Samla sex på varje plats för att öppna nästa!`, x, y, w, 18, COLORS.muted) + 18;
      button('replay', 'Spela området igen', { x, y, w, h: 48 }, { primary: true, disabled: state.progress.solved[state.progress.region].length !== 6, accessible: `Spela området igen: ${REGIONS[state.progress.region].name}, med nya frågor` });
      y += 60;
      y = wrap(state.progress.solved[state.progress.region].length === 6 ? `Sex nya frågor i ${REGIONS[state.progress.region].name}. Dina upplåsta områden och kläder finns kvar.` : 'Lös områdets sex kristaller först. Sedan kan du spela det igen med nya frågor.', x, y, w, 16, COLORS.muted) + 18;
      const columns = compact ? 1 : 2;
      const gap = 14;
      const cw = (w - gap * (columns - 1)) / columns;
      const ch = 228;
      const unlocked = unlockedRegion(state.progress);
      REGIONS.forEach((region, index) => {
        const cx = x + index % columns * (cw + gap);
        const cy = y + Math.floor(index / columns) * (ch + gap);
        const locked = index > unlocked;
        box({ x: cx, y: cy, w: cw, h: ch }, '#f1eddd');
        ctx.fillStyle = region.color;
        ctx.fillRect(cx + 2, cy + 2, 7, ch - 4);
        text(`${index + 1}. ${region.name}`, cx + 17, cy + 12, 18, COLORS.ink, 800);
        const afterTopic = wrap(region.topic, cx + 17, cy + 42, cw - 32, 14, COLORS.muted);
        wrap(`Fest: ${FESTIVALS[index].name}`, cx + 17, afterTopic + 8, cw - 32, 15, COLORS.forest, 700);
        button(`region:${index}`, locked ? (index === unlocked + 1 ? 'Nästa plats · låst' : 'Låst') : `${state!.progress.solved[index].length}/6 kristaller · ${index === state!.progress.region ? 'Här är du' : 'Res hit'}`, { x: cx + 14, y: cy + ch - 56, w: cw - 28, h: 44 }, { disabled: locked, selected: index === state!.progress.region, accessible: `${region.name}, ${locked ? 'låst' : `${state!.progress.solved[index].length} av 6 kristaller, res hit`}` });
      });
      y += Math.ceil(REGIONS.length / columns) * (ch + gap);
    } else if (state.screen === 'help') {
      const instructions = [
        ['Utforska hela världen', 'Gå med WASD eller piltangenterna. Du kan också klicka eller trycka kort på marken för att gå dit. På pekskärm kan du hålla nere riktningsknapparna. Svep över marken för att titta runt: vyn fjädrar vid kanterna och din figur stannar i bild. När du går följer kameran dig igen.'],
        ['Ta ett skutt', 'Tryck på mellanslag eller knappen Hoppa. Du kan gå och hoppa samtidigt. Vatten och fasta hinder stoppar dig även när du hoppar.'],
        ['Gå nära en kristall', 'Matteutmaningen öppnas automatiskt när du kommer nära. Ingen extra knapp behövs! På pekskärm skriver du med spelets sifferknappar. Välj Kolla svaret eller tryck Enter på ett anslutet tangentbord.'],
        ['Ta det i din takt', 'Ledtrådar hjälper dig vidare och det är helt okej att prova igen. Välj Öva matte för att träna utan att samla kristaller.'],
        ['Spela en plats igen', 'När du har klarat en plats kan du återvända via kartan och välja Spela området igen. Alla sex kristaller får nya frågor, men dina kläder och upplåsta platser finns kvar.'],
        ['En resa med 48 kristaller', 'Sex lösta kristaller öppnar nästa plats och en ny klädsel. Karta visar din resa. Kläder låter dig byta stil. Framstegen sparas automatiskt i den här webbläsaren.'],
        ['Lugn musik', 'Mjuka toner och ett svagt vindbrus börjar när du spelar. Ljudknappen stänger av både musik och ljudeffekter. Allt ljud pausas när appen ligger i bakgrunden.'],
        ['Pausa när du vill', 'Öppna en meny för att pausa spelet. Stäng med krysset eller Escape.'],
      ];
      for (const [heading, body] of instructions) {
        y = wrap(heading, x, y, w, 21, COLORS.forest, 800) + 6;
        y = wrap(body, x, y, w, 17) + 22;
      }
    } else if (state.screen === 'celebration') {
      const region = state.progress.region;
      const festival = FESTIVALS[region];
      const finished = !state.celebrationReplay && region === REGIONS.length - 1 && totalSolved(state.progress) === 48;
      const next = REGIONS[region + 1];
      y = wrap(state.celebrationReplay ? `${REGIONS[region].name} klarat igen!` : finished ? 'Alla 48 kristaller lyser!' : 'Sex kristaller – dags för fest!', x, y, w, 28, COLORS.forest, 800) + 12;
      y = wrap(festival.name, x, y, w, 24, COLORS.forest, 800) + 8;
      y = wrap(festival.description, x, y, w, 19) + 14;
      y = reserveStage(x, y, w, true);
      if (state.celebrationReplay) {
        y = wrap('Sex nya frågor lösta! Dina kläder och upplåsta platser finns kvar.', x, y, w, 19) + 12;
      } else if (finished) {
        y = wrap('Du är Himmelstornets mattehjälte! Alla åtta platser firar dig. Fortsätt utforska eller spela en plats igen.', x, y, w, 20) + 14;
      } else if (next) {
        y = wrap(`Upplåst: ${next.name} och ${next.skinName}!`, x, y, w, 21, COLORS.ink, 800) + 12;
        avatar(next.skin, x + w / 2 - 24, y, 3);
        y += 86;
      }
      if (next) y = wrap(`Nästa plats: ${next.name}. ${FESTIVALS[region + 1].teaser}`, x, y, w, 17, COLORS.muted) + 16;
      button('replay', 'Spela området igen', { x, y, w, h: 48 }, { accessible: `Spela ${REGIONS[state.progress.region].name} igen med nya frågor` });
      y += 60;
    } else if (state.screen === 'error') {
      y = wrap(state.error || 'Det gick inte att fortsätta just nu. Stäng rutan och försök igen.', x, y, w, 20, COLORS.danger) + 20;
    }
    const contentHeight = y + scroll - clip.y;
    maxScroll = Math.max(0, contentHeight - clip.h);
    if (scroll > maxScroll) {
      scroll = maxScroll;
      dirty = true;
    }
    ctx.restore();
    contentClip = null;
    if (maxScroll > 0) {
      const trackX = modal.x + modal.w - 10;
      const thumb = Math.max(24, clip.h * clip.h / (clip.h + maxScroll));
      ctx.fillStyle = '#d5dcc7';
      ctx.fillRect(trackX, clip.y, 4, clip.h);
      ctx.fillStyle = COLORS.forest;
      ctx.fillRect(trackX, clip.y + scroll / maxScroll * (clip.h - thumb), 4, thumb);
    }
    const fy = modal.y + modal.h - 64;
    const controlX = wideKeypad ? modal.x + mw - padding - clip.w : clip.x;
    if (state.screen === 'problem') {
      if (touchKeypad) {
        const keyGap = wideKeypad ? 4 : 6;
        const keyHeight = wideKeypad ? 44 : 48;
        const keyColumns = wideKeypad ? 4 : 3;
        const keyRows = wideKeypad ? 3 : 4;
        const keyWidth = (clip.w - keyGap * (keyColumns - 1)) / keyColumns;
        const keypadY = fy - 8 - (keyHeight * keyRows + keyGap * (keyRows - 1));
        const answerY = keypadY - 56;
        button('answer', state.answer || 'Ditt svar', { x: controlX, y: answerY, w: clip.w - 76, h: 48 }, {
          size: 24, accessible: `Ditt svar: ${state.answer || 'tomt'}. Använd sifferknapparna eller ett anslutet tangentbord.`,
        });
        button('key:clear', 'Rensa', { x: controlX + clip.w - 70, y: answerY, w: 70, h: 48 }, { accessible: 'Rensa hela svaret' });
        const keys = wideKeypad ? [
          ['7', '7'], ['8', '8'], ['9', '9'], ['backspace', '⌫'],
          ['4', '4'], ['5', '5'], ['6', '6'], ['decimal', ','],
          ['1', '1'], ['2', '2'], ['3', '3'], ['0', '0'],
        ] : [
          ['7', '7'], ['8', '8'], ['9', '9'],
          ['4', '4'], ['5', '5'], ['6', '6'],
          ['1', '1'], ['2', '2'], ['3', '3'],
          ['decimal', ','], ['0', '0'], ['backspace', '⌫'],
        ];
        keys.forEach(([key, label], index) => {
          button(`key:${key}`, label, {
            x: controlX + index % keyColumns * (keyWidth + keyGap),
            y: keypadY + Math.floor(index / keyColumns) * (keyHeight + keyGap),
            w: keyWidth, h: keyHeight,
          }, { size: 24, accessible: key === 'decimal' ? 'Decimaltecken, komma' : key === 'backspace' ? 'Radera sista siffran' : label });
        });
      }
      button(state.feedback === 'correct' ? 'continue' : 'submit', state.feedback === 'correct' ? 'Fortsätt äventyret' : 'Kolla svaret', { x: controlX, y: fy, w: clip.w, h: 48 }, { primary: true, disabled: state.feedback !== 'correct' && !state.answer.trim() });
    } else if (state.screen === 'celebration') {
      const bw = (clip.w - 10) / 2;
      button('wardrobe', 'Kläder', { x: clip.x, y: fy, w: bw, h: 48 });
      button('next', state.progress.region === REGIONS.length - 1 ? 'Utforska' : 'Nästa plats', { x: clip.x + bw + 10, y: fy, w: bw, h: 48 }, { primary: true });
    }
    modalScrollArea = clip;
  }
  let modalScrollArea: Rect | null = null;
  function draw(): void {
    if (!state) return;
    dirty = false;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    hits = [];
    blockers = [];
    actionPositions.clear();
    scrollActions.clear();
    modal = null;
    modalScrollArea = null;
    stageRect = null;
    stageClip = null;
    const area = visibleArea();
    if (state.screen === 'play') hud(area);
    else modalContent(area);
    syncSemantics();
    texture.needsUpdate = true;
  }
  function dispatch(action: string): void {
    if (!action || action in DIRECTIONS) return;
    callbacks.onAction(action);
  }
  function focusAction(action: string): void {
    focused = action;
    const position = actionPositions.get(action);
    if (position && modalScrollArea && scrollActions.has(action)) {
      if (position.y < modalScrollArea.y) scroll = Math.max(0, scroll + position.y - modalScrollArea.y);
      else if (position.y + position.h > modalScrollArea.y + modalScrollArea.h) scroll = Math.min(maxScroll, scroll + position.y + position.h - modalScrollArea.y - modalScrollArea.h);
    }
    invalidate();
  }
  function syncSemantics(): void {
    const nextSignature = hits.map(hit => hit.action).join('|');
    if (nextSignature !== signature) {
      signature = nextSignature;
      mirrors.clear();
      semantics.replaceChildren();
      for (const hit of hits) {
        const mirror = document.createElement('button');
        mirror.type = 'button';
        mirror.dataset.action = hit.action;
        mirror.addEventListener('click', () => dispatch(hit.action));
        mirror.addEventListener('focus', () => focusAction(hit.action));
        mirror.addEventListener('blur', () => {
          if (focused === hit.action) focused = '';
          keyboardMoves.delete(hit.action);
          updateMovement();
          invalidate();
        });
        if (hit.action in DIRECTIONS) {
          mirror.addEventListener('keydown', event => {
            if (event.key !== ' ' && event.key !== 'Enter') return;
            event.preventDefault();
            event.stopPropagation();
            keyboardMoves.add(hit.action);
            updateMovement();
          });
          mirror.addEventListener('keyup', event => {
            if (event.key !== ' ' && event.key !== 'Enter') return;
            event.preventDefault();
            event.stopPropagation();
            keyboardMoves.delete(hit.action);
            updateMovement();
          });
        }
        semantics.append(mirror);
        mirrors.set(hit.action, mirror);
      }
    }
    for (const hit of hits) {
      const mirror = mirrors.get(hit.action)!;
      if (mirror.textContent !== hit.label) mirror.textContent = hit.label;
      mirror.disabled = hit.disabled;
    }
    semantics.setAttribute('aria-label', state?.screen === 'play' ? 'Spelkontroller' : 'Öppen spelmeny');
    const announcement = state?.screen === 'problem' && state.problem ? `${state.practice ? 'Övning. ' : ''}${state.problem.title}. ${state.problem.prompt} ${state.feedback === 'correct' ? `Rätt! ${state.problem.explanation} ${rewardMeaning()} ${FESTIVALS[state.progress.region].cheers[state.practice ? 0 : state.rewardSerial % 2]}` : state.feedback === 'wrong' ? 'Inte riktigt. Försök igen, eller be om en ledtråd.' : ''}${state.hint ? ` Ledtråd: ${state.problem.hint}` : ''}` :
      state?.screen === 'error' ? state.error : state?.screen === 'celebration' ? `${state.celebrationReplay ? `${REGIONS[state.progress.region].name} klarat igen! Dina upplåsta kläder finns kvar.` : state.progress.region === REGIONS.length - 1 ? 'Alla 48 kristaller lyser! Du är en mattehjälte!' : `${REGIONS[state.progress.region + 1].name} och ${REGIONS[state.progress.region + 1].skinName} är upplåsta!`} ${FESTIVALS[state.progress.region].name}. ${FESTIVALS[state.progress.region].description}` :
      `${state?.screen === 'map' ? 'Karta. ' : state?.screen === 'wardrobe' ? 'Dina äventyrskläder. ' : state?.screen === 'help' ? 'Så spelar du. ' : ''}${state?.toast ?? ''}`;
    if (live.textContent !== announcement) live.textContent = announcement;
  }
  function updateMovement(): void {
    let x = 0;
    let z = 0;
    for (const pointer of pointers.values()) {
      const direction = DIRECTIONS[pointer.action];
      if (direction) { x += direction[0]; z += direction[1]; }
    }
    for (const action of keyboardMoves) {
      const direction = DIRECTIONS[action];
      x += direction[0]; z += direction[1];
    }
    x = Math.sign(x);
    z = Math.sign(z);
    if (x !== moveX || z !== moveZ) {
      moveX = x;
      moveZ = z;
      callbacks.onMove(x, z);
    }
  }
  function clearPointers(): void {
    for (const id of pointers.keys()) {
      if (container.hasPointerCapture(id)) container.releasePointerCapture(id);
    }
    pointers.clear();
    keyboardMoves.clear();
    updateMovement();
  }
  function point(event: PointerEvent | WheelEvent): { x: number; y: number } {
    const rect = container.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }
  function hitAt(x: number, y: number): Hit | undefined {
    for (let index = hits.length - 1; index >= 0; index--) {
      const hit = hits[index];
      if (hit.w > 0 && hit.h > 0 && inside(hit, x, y)) return hit;
    }
    return undefined;
  }
  function consume(event: Event): void {
    event.preventDefault();
    event.stopPropagation();
  }
  function pointerDown(event: PointerEvent): void {
    if (!state || (event.target instanceof Node && semantics.contains(event.target))) return;
    const { x, y } = point(event);
    const hit = hitAt(x, y);
    if (!hit && !modal && !blockers.some(rect => inside(rect, x, y))) return;
    consume(event);
    const action = hit && !hit.disabled ? hit.action : '';
    pointers.set(event.pointerId, { action, startY: y, lastY: y, scrolling: false, canScroll: !!modalScrollArea && inside(modalScrollArea, x, y) });
    container.setPointerCapture(event.pointerId);
    if (action === 'jump') dispatch(action);
    updateMovement();
  }
  function pointerMove(event: PointerEvent): void {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    consume(event);
    const { x, y } = point(event);
    if (pointer.action in DIRECTIONS) {
      const hit = hitAt(x, y);
      pointer.action = hit && hit.action in DIRECTIONS ? hit.action : 'move:none';
      updateMovement();
    } else if (pointer.action === 'move:none') {
      const hit = hitAt(x, y);
      if (hit && hit.action in DIRECTIONS) pointer.action = hit.action;
      updateMovement();
    } else if (pointer.canScroll && modal && maxScroll > 0 && event.pointerType !== 'mouse') {
      if (Math.abs(y - pointer.startY) > 7) pointer.scrolling = true;
      if (pointer.scrolling) {
        scroll = Math.max(0, Math.min(maxScroll, scroll + pointer.lastY - y));
        invalidate();
      }
    }
    pointer.lastY = y;
  }
  function pointerUp(event: PointerEvent): void {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    consume(event);
    pointers.delete(event.pointerId);
    if (container.hasPointerCapture(event.pointerId)) container.releasePointerCapture(event.pointerId);
    updateMovement();
    if (event.type !== 'pointerup' || pointer.scrolling || pointer.action === 'jump') return;
    const { x, y } = point(event);
    const hit = hitAt(x, y);
    if (hit && !hit.disabled && hit.action === pointer.action) dispatch(hit.action);
  }
  function wheel(event: WheelEvent): void {
    if (!modal) return;
    consume(event);
    const { x, y } = point(event);
    if (!modalScrollArea || !inside(modalScrollArea, x, y)) return;
    const multiplier = event.deltaMode === 1 ? 24 : event.deltaMode === 2 ? modal.h : 1;
    scroll = Math.max(0, Math.min(maxScroll, scroll + event.deltaY * multiplier));
    invalidate();
  }
  function blur(): void {
    clearPointers();
    focused = '';
    invalidate();
  }
  function focusInput(event: FocusEvent): void {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.id === 'answer') focusAction('answer');
    else if (focused === 'answer' && !(target instanceof HTMLElement && target.dataset.action === 'answer')) {
      focused = '';
      invalidate();
    }
  }
  const resizeObserver = new ResizeObserver(invalidate);
  resizeObserver.observe(container);
  container.addEventListener('pointerdown', pointerDown, { capture: true });
  container.addEventListener('pointermove', pointerMove, { capture: true });
  container.addEventListener('pointerup', pointerUp, { capture: true });
  container.addEventListener('pointercancel', pointerUp, { capture: true });
  container.addEventListener('lostpointercapture', pointerUp, { capture: true });
  container.addEventListener('wheel', wheel, { capture: true, passive: false });
  document.addEventListener('focusin', focusInput);
  window.addEventListener('blur', blur);
  window.addEventListener('resize', invalidate);
  window.visualViewport?.addEventListener('resize', invalidate);
  window.visualViewport?.addEventListener('scroll', invalidate);

  return {
    setState(next): void {
      if (disposed) return;
      if (next.screen !== state?.screen || next.problem !== state?.problem) {
        clearPointers();
        scroll = 0;
        focused = '';
      }
      state = { ...next };
      const rewarding = next.screen === 'celebration' || (next.screen === 'problem' && next.feedback === 'correct');
      festivalStage.setReward(rewarding ? `${next.screen}:${next.rewardSerial}:${next.progress.region}` : '', next.progress.region, next.screen === 'celebration');
      invalidate();
    },
    render(renderer): void {
      if (disposed || !state) return;
      const nextWidth = renderer.domElement.clientWidth;
      const nextHeight = renderer.domElement.clientHeight;
      const nextRatio = Math.min(window.devicePixelRatio || 1, 2);
      if (!nextWidth || !nextHeight) return;
      if (width !== nextWidth || height !== nextHeight || ratio !== nextRatio) {
        width = nextWidth;
        height = nextHeight;
        ratio = nextRatio;
        canvas.width = Math.round(width * ratio);
        canvas.height = Math.round(height * ratio);
        texture.dispose();
        texture = createTexture();
        material.map = texture;
        dirty = true;
      }
      if (dirty) draw();
      if (dirty) draw();
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(scene, camera);
      renderer.autoClear = autoClear;
      if (stageRect && stageClip) festivalStage.render(renderer, stageRect, stageClip, width, height);
    },
    dispose(): void {
      clearPointers();
      disposed = true;
      resizeObserver.disconnect();
      container.removeEventListener('pointerdown', pointerDown, true);
      container.removeEventListener('pointermove', pointerMove, true);
      container.removeEventListener('pointerup', pointerUp, true);
      container.removeEventListener('pointercancel', pointerUp, true);
      container.removeEventListener('lostpointercapture', pointerUp, true);
      container.removeEventListener('wheel', wheel, true);
      document.removeEventListener('focusin', focusInput);
      window.removeEventListener('blur', blur);
      window.removeEventListener('resize', invalidate);
      window.visualViewport?.removeEventListener('resize', invalidate);
      window.visualViewport?.removeEventListener('scroll', invalidate);
      semantics.remove();
      live.remove();
      scene.remove(plane);
      geometry.dispose();
      material.dispose();
      texture.dispose();
      festivalStage.dispose();
    },
  };
}
