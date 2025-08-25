export function formatCurrency(amount: number | null): string {
  if (amount === null || isNaN(amount)) return 'N/A';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatAcres(acres: number): string {
  if (isNaN(acres)) return 'N/A';
  return `${acres.toFixed(2)} ac`;
}

export function formatScore(score: number): string {
  if (isNaN(score)) return 'N/A';
  return score.toString();
}

export function calculatePage(offset: number, limit: number): number {
  return Math.floor(offset / limit) + 1;
}

export function calculatePages(count: number, limit: number): number {
  return Math.ceil(count / limit);
}

export function calculateNextOffset(offset: number, limit: number, count: number): number {
  const pages = calculatePages(count, limit);
  return Math.min(offset + limit, (pages - 1) * limit);
}

export function calculatePrevOffset(offset: number, limit: number): number {
  return Math.max(0, offset - limit);
}

export function getScoreColor(score: number): string {
  if (score >= 80) return 'badge-success';
  if (score >= 60) return 'badge-info';
  if (score >= 40) return 'badge-warning';
  return 'badge-error';
}

export function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard) {
    return navigator.clipboard.writeText(text);
  }
  // Fallback for older browsers
  const textArea = document.createElement('textarea');
  textArea.value = text;
  document.body.appendChild(textArea);
  textArea.select();
  document.execCommand('copy');
  document.body.removeChild(textArea);
  return Promise.resolve();
}
