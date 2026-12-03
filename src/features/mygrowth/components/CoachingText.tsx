import ReactMarkdown from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import { cn } from '@/lib/utils';
import { editorBody, isEditorText } from './coachingEditorText';

export default function CoachingText({ value, className }: { value?: string | null; className?: string }) {
  const text = value ?? '';
  if (!isEditorText(text)) return <div className={cn('min-w-0 whitespace-pre-wrap break-words text-sm leading-relaxed', className)}>{text}</div>;
  return <div className={cn('min-w-0 break-words text-sm leading-relaxed [&_p]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-1 [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_blockquote]:text-muted-foreground', className)}>
    <ReactMarkdown remarkPlugins={[remarkBreaks]} skipHtml allowedElements={['p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'blockquote']} unwrapDisallowed>{editorBody(text)}</ReactMarkdown>
  </div>;
}