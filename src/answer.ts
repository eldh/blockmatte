export function editAnswer(value: string, key: string): string {
  if (key === 'clear') return '';
  if (key === 'backspace') return value.slice(0, -1);
  if (value.length >= 24) return value;
  if (key === 'decimal') return /[.,]/.test(value) ? value : `${value || '0'},`;
  return /^\d$/.test(key) ? value + key : value;
}
