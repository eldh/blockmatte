import type { WebGLRenderer } from 'three';

export interface MathProblem {
  title: string;
  prompt: string;
  answer: number;
  hint: string;
  explanation: string;
  topic: string;
}

export interface Region {
  id: string;
  name: string;
  subtitle: string;
  topic: string;
  color: string;
  skin: string;
  skinName: string;
  skinColors: [string, string, string];
}

export interface Progress {
  version: 1;
  seed: number;
  region: number;
  solved: string[][];
  replays: ({ seed: number; solved: string[] } | null)[];
  skin: string;
  sound: boolean;
}

export interface WorldSnapshot {
  x: number;
  z: number;
  frames: number;
  drawCalls: number;
  triangles: number;
  y: number;
  cameraX: number;
  cameraZ: number;
}

export interface GameWorld {
  setRegion(index: number): void;
  setAvatar(skinId: string): void;
  setSolved(ids: string[]): void;
  setPaused(paused: boolean): void;
  setInput(x: number, z: number): void;
  jump(): void;
  celebrate(level: boolean): void;
  requestRender(): void;
  getSnapshot(): WorldSnapshot;
  dispose(): void;
}

export interface WorldCallbacks {
  onNearChallenge?(id: string | null): void;
  onInteract(id: string): void;
  onMove?(x: number, z: number): void;
  onRender?(renderer: WebGLRenderer): void;
  onSecret?(message: string): void;
}

export type Screen = 'play' | 'problem' | 'wardrobe' | 'map' | 'help' | 'celebration' | 'error';

export interface InterfaceState {
  progress: Progress;
  touch: boolean;
  roundSolved: string[] | null;
  screen: Screen;
  problem: MathProblem | null;
  answer: string;
  feedback: 'none' | 'wrong' | 'correct';
  hint: boolean;
  practice: boolean;
  toast: string;
  error: string;
  rewardSerial: number;
  celebrationReplay: boolean;
}

export interface GameInterface {
  setState(state: InterfaceState): void;
  render(renderer: WebGLRenderer): void;
  dispose(): void;
}

export interface InterfaceCallbacks {
  onAction(action: string): void;
  onMove(x: number, z: number): void;
  onInvalidate(): void;
}
