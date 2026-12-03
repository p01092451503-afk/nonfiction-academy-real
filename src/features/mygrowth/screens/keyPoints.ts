/** Splits the trainer's training summary into one key point per line, dropping list markers the trainer typed. */
export function splitKeyPoints(text: string | null | undefined): string[] {
  return (text ?? '').split(/\r?\n/)
    .map(line => line.replace(/^\s*(?:[•·*▪◦–—]\s*|-(?!\d)\s*|\d{1,2}[.)]\s+)/, '').trim())
    .filter(Boolean);
}
