import { validateEnvelope, MAX_BYTES } from '../_shared/documentFormat.ts';

const starts = (bytes: Uint8Array, magic: number[], at = 0) => magic.every((v, i) => bytes[at + i] === v);
const ascii = (text: string) => [...text].map((c) => c.charCodeAt(0));

/** 관련 자료: 교육 자료와 같은 문서 검사에 이미지 형식을 더합니다. 확장자를 돌려줍니다. */
export function validateUpload(name: string, bytes: Uint8Array) {
  const ext = name.split('.').pop()?.toLowerCase() ?? '';
  if (!['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) return checkOffice(validateEnvelope(name, bytes), bytes);
  if (/[/\\]/.test(name) || name.length > 200 || bytes.length < 1 || bytes.length > MAX_BYTES) throw new Error('파일 이름과 50MB 이하 용량을 확인하십시오.');
  const ok = ext === 'png' ? starts(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
    : ext === 'gif' ? starts(bytes, ascii('GIF87a')) || starts(bytes, ascii('GIF89a'))
    : ext === 'webp' ? starts(bytes, ascii('RIFF')) && starts(bytes, ascii('WEBP'), 8)
    : starts(bytes, [0xff, 0xd8, 0xff]);
  if (!ok) throw new Error('확장자와 실제 이미지 형식이 다릅니다.');
  return ext;
}

/** docx·xlsx·pptx 는 압축 안에 해당 문서 본문이 있어야 합니다. */
function checkOffice(ext: string, bytes: Uint8Array) {
  if (!ext.endsWith('x')) return ext;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const names = new Set<string>();
  for (let i = 0; i + 46 <= bytes.length; i++) {
    if (view.getUint32(i, true) !== 0x02014b50) continue;
    const n = view.getUint16(i + 28, true), extra = view.getUint16(i + 30, true), comment = view.getUint16(i + 32, true);
    if (i + 46 + n + extra + comment > bytes.length) throw new Error('문서 형식이 아닙니다.');
    names.add(new TextDecoder().decode(bytes.slice(i + 46, i + 46 + n)));
    i += 45 + n + extra + comment;
  }
  const body = ext === 'docx' ? 'word/document.xml' : ext === 'xlsx' ? 'xl/workbook.xml' : 'ppt/presentation.xml';
  if (!names.has('[Content_Types].xml') || !names.has(body)) throw new Error('확장자와 실제 문서 형식이 다릅니다.');
  return ext;
}
