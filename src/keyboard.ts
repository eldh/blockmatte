import type { InterfaceState } from './types';

export function enterAction(
  screen: InterfaceState['screen'],
  feedback: InterfaceState['feedback'],
  buttonFocused: boolean,
): 'continue' | 'next' | null {
  if (buttonFocused) return null;
  if (screen === 'celebration') return 'next';
  if (screen === 'problem' && feedback === 'correct') return 'continue';
  return null;
}
