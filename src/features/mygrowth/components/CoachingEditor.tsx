import { useRef, useState } from 'react';
import { Bold, Italic, List, ListOrdered, Quote, Undo2, Redo2, Eye, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { k } from '../uiText';
import CoachingText from './CoachingText';
import { EDITOR_PREFIX, editorBody, editorValue, editorTextSchema, formatEditorText, isEditorText, type TextCommand } from './coachingEditorText';

type Props = { id: string; value: string; onChange: (value: string) => void; rows?: number; maxLength?: number; required?: boolean; disabled?: boolean; placeholder?: string };

export default function CoachingEditor({ id, value, onChange, rows = 5, maxLength = 5000, required, disabled, placeholder }: Props) {
  const input = useRef<HTMLTextAreaElement>(null);
  const history = useRef<{ past: string[]; future: string[] }>({ past: [], future: [] });
  const [preview, setPreview] = useState(false);
  const [notice, setNotice] = useState('');
  const body = editorBody(value);
  const formatted = isEditorText(value);
  const commit = (next: string, selection?: { start: number; end: number }) => {
    if (!editorTextSchema.max(maxLength).safeParse(next).success) { setNotice(k('입력 가능한 글자 수를 초과했습니다.')); return; }
    if (next === value) return;
    history.current.past = [...history.current.past.slice(-49), value];
    history.current.future = [];
    setNotice(''); onChange(next);
    if (selection) requestAnimationFrame(() => { input.current?.focus(); input.current?.setSelectionRange(selection.start, selection.end); });
  };
  const format = (command: TextCommand) => {
    const element = input.current;
    if (!element || !body.trim()) return;
    const next = formatEditorText(body, element.selectionStart, element.selectionEnd, command);
    commit(editorValue(next.text, true), next);
  };
  const travel = (undo: boolean) => {
    const source = undo ? history.current.past : history.current.future;
    const next = source.pop();
    if (next === undefined) return;
    (undo ? history.current.future : history.current.past).push(value);
    setNotice(''); onChange(next); input.current?.focus();
  };
  const tools: { label: string; icon: typeof Bold; command?: TextCommand; action?: () => void; unavailable?: boolean; active?: boolean }[] = [
    { label: k('굵게'), icon: Bold, command: 'bold' },
    { label: k('기울임'), icon: Italic, command: 'italic' },
    { label: k('글머리 목록'), icon: List, command: 'bullet' },
    { label: k('번호 목록'), icon: ListOrdered, command: 'ordered' },
    { label: k('인용'), icon: Quote, command: 'quote' },
    { label: k('실행 취소'), icon: Undo2, action: () => travel(true), unavailable: !history.current.past.length },
    { label: k('다시 실행'), icon: Redo2, action: () => travel(false), unavailable: !history.current.future.length },
    { label: preview ? k('글 작성') : k('미리보기'), icon: preview ? Pencil : Eye, action: () => setPreview(!preview), active: preview },
  ];
  return <div className="min-w-0 space-y-2">
    <div className="min-w-0 overflow-hidden rounded-md border border-input bg-background focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2">
      <TooltipProvider delayDuration={300}><div role="toolbar" aria-label={k('글 편집')} className="flex min-w-0 flex-wrap items-center gap-0.5 border-b border-border bg-muted/40 p-1">
        {tools.map(tool => <Tooltip key={tool.label}><TooltipTrigger asChild><Button type="button" variant={tool.active ? 'secondary' : 'ghost'} size="icon" className="h-11 w-11 shrink-0 rounded-sm" aria-label={tool.label} aria-pressed={tool.active} disabled={disabled || tool.unavailable || (preview && Boolean(tool.command))} onMouseDown={e => e.preventDefault()} onClick={() => tool.command ? format(tool.command) : tool.action?.()}><tool.icon className="h-4 w-4" /></Button></TooltipTrigger><TooltipContent>{tool.label}</TooltipContent></Tooltip>)}
      </div></TooltipProvider>
      {preview && <div role="region" aria-label={k('미리보기')} className="min-h-40 p-4"><CoachingText value={value} /></div>}
      <Textarea ref={input} id={id} rows={rows} required={required} disabled={disabled} placeholder={placeholder} value={body} maxLength={maxLength - (formatted ? EDITOR_PREFIX.length : 0)} onChange={e => commit(editorValue(e.target.value, formatted))} className={preview ? 'sr-only w-px min-h-0' : 'min-h-40 resize-y border-0 rounded-none p-4 text-base shadow-none focus-visible:ring-0 focus-visible:ring-offset-0'} onInvalid={() => setPreview(false)} />
    </div>
    <div className="flex min-w-0 items-center justify-between gap-2 text-xs text-muted-foreground"><span role="status" className="text-destructive">{notice}</span><span className="shrink-0 tabular-nums">{value.length}/{maxLength}{k('자')}</span></div>
  </div>;
}