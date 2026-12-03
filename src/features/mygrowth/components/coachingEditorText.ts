import { z } from 'zod';

// Only editor-authored formatting is parsed; historical plain-text records stay literal.
export const EDITOR_PREFIX = '<!--mg-editor-v1-->\n';
export const editorTextSchema = z.string().max(5000);
export const isEditorText = (value: string) => value.startsWith(EDITOR_PREFIX);
export const editorBody = (value: string) => isEditorText(value) ? value.slice(EDITOR_PREFIX.length) : value;
export function editorValue(body: string, formatted: boolean) {
  return body.trim() && formatted ? EDITOR_PREFIX + body : body;
}
export type TextCommand = 'bold' | 'italic' | 'bullet' | 'ordered' | 'quote';
export function formatEditorText(body: string, start: number, end: number, command: TextCommand) {
  const from = Math.max(0, Math.min(start, body.length));
  const to = Math.max(from, Math.min(end, body.length));
  if (command === 'bold' || command === 'italic') {
    const mark = command === 'bold' ? '**' : '*';
    const selected = body.slice(from, to);
    const text = body.slice(0, from) + mark + selected + mark + body.slice(to);
    return { text, start: from + mark.length, end: to + mark.length };
  }
  const lineStart = body.lastIndexOf('\n', from - 1) + 1;
  const nextBreak = body.indexOf('\n', to > from && body[to - 1] === '\n' ? to - 1 : to);
  const lineEnd = nextBreak === -1 ? body.length : nextBreak;
  const lines = body.slice(lineStart, lineEnd).split('\n');
  const prefix = (i: number) => command === 'bullet' ? '- ' : command === 'quote' ? '> ' : `${i + 1}. `;
  const formatted = lines.map((line, i) => prefix(i) + line).join('\n');
  return { text: body.slice(0, lineStart) + formatted + body.slice(lineEnd), start: lineStart, end: lineStart + formatted.length };
}