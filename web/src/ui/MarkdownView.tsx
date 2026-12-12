import React, { useMemo, useState } from 'react';
import { Check, Code2, Copy, ListOrdered, Sparkles } from 'lucide-react';
import { copyText } from '../core/clipboard';
import { Button } from './Primitives';

export interface ExtractedArtifact {
  id: string;
  language: string;
  title: string;
  code: string;
}

/**
 * Extracts renderable HTML / SVG / Markdown / Mermaid / Code artifacts from a message.
 */
export function extractArtifacts(markdown: string): ExtractedArtifact[] {
  const out: ExtractedArtifact[] = [];
  const regex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = regex.exec(markdown)) !== null) {
    const lang = (match[1] || 'text').toLowerCase();
    const code = match[2].trim();
    if (code.length >= 24 && ['html', 'svg', 'mermaid', 'jsx', 'tsx', 'css', 'json', 'markdown', 'md', 'javascript', 'typescript', 'python'].includes(lang)) {
      idx++;
      out.push({
        id: `art-${idx}-${lang}`,
        language: lang,
        title: lang === 'html' ? `网页作品 #${idx}` : lang === 'svg' ? `矢量图形 #${idx}` : `${lang.toUpperCase()} 代码块 #${idx}`,
        code,
      });
    }
  }
  return out;
}

type Segment =
  | { type: 'text'; content: string }
  | { type: 'code'; lang: string; content: string; streaming?: boolean }
  | { type: 'think'; content: string; streaming?: boolean };

function parseSegments(raw: string): Segment[] {
  const segments: Segment[] = [];
  const src = (raw || '').replace(/\r\n/g, '\n');

  // Step 1: Extract closed <think>...</think> blocks and trailing unclosed streaming <think>...
  const thinkRe = /<think>([\s\S]*?)<\/think>/gi;
  let lastIdx = 0;
  let m: RegExpExecArray | null;
  const intermediate: Segment[] = [];
  while ((m = thinkRe.exec(src)) !== null) {
    if (m.index > lastIdx) {
      intermediate.push({ type: 'text', content: src.slice(lastIdx, m.index) });
    }
    intermediate.push({ type: 'think', content: m[1].trim() });
    lastIdx = m.index + m[0].length;
  }
  if (lastIdx < src.length) {
    const tail = src.slice(lastIdx);
    const unclosedThink = /<think>([\s\S]*)$/i.exec(tail);
    if (unclosedThink) {
      if (unclosedThink.index > 0) {
        intermediate.push({ type: 'text', content: tail.slice(0, unclosedThink.index) });
      }
      intermediate.push({ type: 'think', content: unclosedThink[1].trim(), streaming: true });
    } else {
      intermediate.push({ type: 'text', content: tail });
    }
  }

  // Step 2: Extract closed fenced code blocks and trailing unclosed streaming fenced code blocks
  for (const part of intermediate) {
    if (part.type !== 'text') {
      segments.push(part);
      continue;
    }
    const codeRe = /```([a-zA-Z0-9_-]*)[ \t]*\n([\s\S]*?)```/g;
    let cLast = 0;
    let cm: RegExpExecArray | null;
    while ((cm = codeRe.exec(part.content)) !== null) {
      if (cm.index > cLast) {
        segments.push({ type: 'text', content: part.content.slice(cLast, cm.index) });
      }
      segments.push({ type: 'code', lang: cm[1] || 'text', content: cm[2].replace(/\n$/, '') });
      cLast = cm.index + cm[0].length;
    }
    if (cLast < part.content.length) {
      const rest = part.content.slice(cLast);
      const unclosedFence = /(?:^|\n)```([a-zA-Z0-9_-]*)[ \t]*(?:\n([\s\S]*))?$/.exec(rest);
      if (unclosedFence) {
        const leadingNewline = unclosedFence[0].startsWith('\n') ? 1 : 0;
        const fenceStart = unclosedFence.index + leadingNewline;
        if (fenceStart > 0) {
          segments.push({ type: 'text', content: rest.slice(0, fenceStart) });
        }
        segments.push({
          type: 'code',
          lang: unclosedFence[1] || 'text',
          content: (unclosedFence[2] ?? '').replace(/\n$/, ''),
          streaming: true,
        });
      } else {
        segments.push({ type: 'text', content: rest });
      }
    }
  }
  return segments;
}

function isSafeHref(rawHref: string): boolean {
  const href = rawHref.trim();
  if (!href) return false;
  if (href.startsWith('https://') || href.startsWith('http://')) return true;
  if (href.startsWith('/') && !href.startsWith('//')) return true;
  return false;
}

const INLINE_TOKEN_RE =
  /(`[^`\n]+`|\[[^\]\n]+\]\([^)\s]+\)|\*\*[^*\n]+?\*\*|~~[^~\n]+?~~|\*(?!\s)[^*\n]+?(?<!\s)\*)/g;

function renderInline(line: string, depth = 0): React.ReactNode[] {
  if (!line || depth > 3) return [line];
  const out: React.ReactNode[] = [];
  let lastIndex = 0;
  let keyIdx = 0;
  INLINE_TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = INLINE_TOKEN_RE.exec(line)) !== null) {
    if (match.index > lastIndex) {
      out.push(<React.Fragment key={keyIdx++}>{line.slice(lastIndex, match.index)}</React.Fragment>);
    }
    const tok = match[0];
    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      out.push(<code key={keyIdx++}>{tok.slice(1, -1)}</code>);
    } else if (tok.startsWith('[')) {
      const linkMatch = /^\[([^\]\n]+)\]\(([^)\s]+)\)$/.exec(tok);
      if (linkMatch) {
        const label = linkMatch[1];
        const href = linkMatch[2];
        if (isSafeHref(href)) {
          out.push(
            <a key={keyIdx++} href={href} target="_blank" rel="noopener noreferrer">
              {renderInline(label, depth + 1)}
            </a>,
          );
        } else {
          out.push(<React.Fragment key={keyIdx++}>{label}</React.Fragment>);
        }
      } else {
        out.push(<React.Fragment key={keyIdx++}>{tok}</React.Fragment>);
      }
    } else if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      out.push(<strong key={keyIdx++}>{renderInline(tok.slice(2, -2), depth + 1)}</strong>);
    } else if (tok.startsWith('~~') && tok.endsWith('~~') && tok.length > 4) {
      out.push(<del key={keyIdx++}>{renderInline(tok.slice(2, -2), depth + 1)}</del>);
    } else if (tok.startsWith('*') && tok.endsWith('*') && tok.length > 2) {
      out.push(<em key={keyIdx++}>{renderInline(tok.slice(1, -1), depth + 1)}</em>);
    } else {
      out.push(<React.Fragment key={keyIdx++}>{tok}</React.Fragment>);
    }
    lastIndex = match.index + tok.length;
  }

  if (lastIndex < line.length) {
    out.push(<React.Fragment key={keyIdx++}>{line.slice(lastIndex)}</React.Fragment>);
  }
  return out;
}

function splitTableRow(row: string): string[] {
  const trimmed = row.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparatorLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('-')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length >= 1 && cells.every((c) => /^:?-{3,}:?$/.test(c));
}

function parseTableAlignments(sepLine: string): Array<'left' | 'center' | 'right' | undefined> {
  return splitTableRow(sepLine).map((cell) => {
    const left = cell.startsWith(':');
    const right = cell.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    if (left) return 'left';
    return undefined;
  });
}

function isHorizontalRule(trimmed: string): boolean {
  return /^(?:---+|\*\*\*+|___+)$/.test(trimmed);
}

function isBlockStarter(lines: string[], idx: number): boolean {
  const trimmed = lines[idx].trim();
  if (!trimmed) return true;
  if (/^#{1,4}\s+/.test(trimmed)) return true;
  if (isHorizontalRule(trimmed)) return true;
  if (/^>\s?/.test(trimmed)) return true;
  if (/^[-*•]\s+/.test(trimmed)) return true;
  if (/^\d+\.\s+/.test(trimmed)) return true;
  if (idx + 1 < lines.length && trimmed.includes('|') && isTableSeparatorLine(lines[idx + 1])) return true;
  return false;
}

function renderTextBlocks(text: string): React.ReactNode[] {
  const lines = text.split('\n');
  const nodes: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule
    if (isHorizontalRule(trimmed)) {
      nodes.push(<hr key={key++} className="ms-md-hr" />);
      i++;
      continue;
    }

    // Headings (# .. ####)
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const body = renderInline(headingMatch[2]);
      if (level === 1) nodes.push(<h1 key={key++}>{body}</h1>);
      else if (level === 2) nodes.push(<h2 key={key++}>{body}</h2>);
      else if (level === 3) nodes.push(<h3 key={key++}>{body}</h3>);
      else nodes.push(<h4 key={key++}>{body}</h4>);
      i++;
      continue;
    }

    // GFM Table
    if (i + 1 < lines.length && trimmed.includes('|') && isTableSeparatorLine(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      const alignments = parseTableAlignments(lines[i + 1]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length) {
        const rowTrim = lines[i].trim();
        if (!rowTrim || !rowTrim.includes('|')) break;
        rows.push(splitTableRow(rowTrim));
        i++;
      }
      nodes.push(
        <div key={key++} className="ms-md-table-wrap">
          <table className="ms-md-table">
            <thead>
              <tr>
                {headers.map((h, ci) => (
                  <th key={ci} style={alignments[ci] ? { textAlign: alignments[ci] } : undefined}>
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            {rows.length > 0 && (
              <tbody>
                {rows.map((r, ri) => (
                  <tr key={ri}>
                    {headers.map((_, ci) => (
                      <td key={ci} style={alignments[ci] ? { textAlign: alignments[ci] } : undefined}>
                        {renderInline(r[ci] ?? '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            )}
          </table>
        </div>,
      );
      continue;
    }

    // Blockquote
    if (/^>\s?/.test(trimmed)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i].trim())) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      nodes.push(
        <blockquote key={key++} className="ms-md-quote">
          {quoteLines.map((ql, qi) => (
            <React.Fragment key={qi}>
              {qi > 0 && <br />}
              {renderInline(ql)}
            </React.Fragment>
          ))}
        </blockquote>,
      );
      continue;
    }

    // Unordered list
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*•]\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^[-*•]\s+/, ''));
        i++;
      }
      nodes.push(
        <ul key={key++}>
          {items.map((item, li) => (
            <li key={li}>{renderInline(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^\d+\.\s+/, ''));
        i++;
      }
      nodes.push(
        <ol key={key++}>
          {items.map((item, li) => (
            <li key={li}>{renderInline(item)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Plain paragraph (collect consecutive non-block lines)
    const paraLines: string[] = [lines[i]];
    i++;
    while (i < lines.length && !isBlockStarter(lines, i)) {
      paraLines.push(lines[i]);
      i++;
    }
    const paraText = paraLines.join('\n').trim();
    if (paraText) {
      nodes.push(
        <p key={key++} style={{ whiteSpace: 'pre-wrap' }}>
          {renderInline(paraText)}
        </p>,
      );
    }
  }

  return nodes;
}

type HlToken = { cls: string | null; text: string };

const CODE_IDE_LANGS = new Set([
  'html',
  'css',
  'js',
  'javascript',
  'ts',
  'typescript',
  'tsx',
  'jsx',
  'svg',
]);

const JS_KEYWORDS = new Set([
  'const', 'let', 'var', 'function', 'return', 'import', 'export', 'from', 'as', 'default',
  'async', 'await', 'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'break', 'continue',
  'try', 'catch', 'finally', 'throw', 'new', 'class', 'extends', 'implements', 'interface',
  'type', 'enum', 'namespace', 'public', 'private', 'protected', 'readonly', 'static',
  'super', 'this', 'typeof', 'instanceof', 'in', 'of', 'void', 'delete', 'yield',
  'true', 'false', 'null', 'undefined', 'NaN', 'Infinity',
]);

const PY_KEYWORDS = new Set([
  'def', 'class', 'return', 'import', 'from', 'as', 'if', 'elif', 'else', 'for', 'while',
  'break', 'continue', 'pass', 'try', 'except', 'finally', 'raise', 'with', 'yield',
  'lambda', 'async', 'await', 'in', 'not', 'and', 'or', 'is', 'global', 'nonlocal',
  'assert', 'del', 'True', 'False', 'None', 'self',
]);

const SH_KEYWORDS = new Set([
  'if', 'then', 'else', 'elif', 'fi', 'for', 'in', 'do', 'done', 'while', 'until',
  'case', 'esac', 'function', 'return', 'local', 'export', 'unset', 'readonly',
  'source', 'echo', 'printf', 'exit', 'cd', 'set', 'true', 'false',
]);

const SQL_KEYWORDS = new Set([
  'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE',
  'CREATE', 'ALTER', 'DROP', 'TABLE', 'INDEX', 'VIEW', 'JOIN', 'INNER', 'LEFT', 'RIGHT',
  'OUTER', 'FULL', 'CROSS', 'ON', 'AS', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'TRUE',
  'FALSE', 'ORDER', 'BY', 'GROUP', 'HAVING', 'LIMIT', 'OFFSET', 'DISTINCT', 'UNION',
  'ALL', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'ASC', 'DESC', 'PRIMARY', 'KEY',
  'FOREIGN', 'REFERENCES', 'DEFAULT', 'EXISTS', 'LIKE', 'ILIKE', 'BETWEEN', 'COUNT',
  'SUM', 'AVG', 'MIN', 'MAX', 'RETURNING', 'WITH',
]);

const CSS_KEYWORDS = new Set([
  'none', 'auto', 'inherit', 'initial', 'unset', 'revert', 'flex', 'inline-flex', 'grid',
  'inline-grid', 'block', 'inline-block', 'inline', 'absolute', 'relative', 'fixed',
  'sticky', 'static', 'solid', 'dashed', 'dotted', 'transparent', 'currentColor',
  'important', 'var', 'calc', 'clamp', 'min', 'max', 'color-mix', 'rgb', 'rgba', 'hsl',
]);

const JSX_HTML_TAGS = new Set([
  'div', 'span', 'button', 'input', 'textarea', 'select', 'option', 'form', 'label',
  'section', 'main', 'header', 'footer', 'nav', 'aside', 'article', 'a', 'p',
  'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li', 'pre', 'code', 'img', 'svg',
  'path', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'iframe', 'dialog', 'details', 'summary',
]);

function scanQuoted(code: string, start: number, quote: string): number {
  let i = start + 1;
  while (i < code.length) {
    const ch = code[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === quote) return i + 1;
    if (ch === '\n' && quote !== '`') return i;
    i++;
  }
  return code.length;
}

function tokenizeJs(code: string, isJsx: boolean): HlToken[] {
  const tokens: HlToken[] = [];
  const len = code.length;
  let i = 0;

  while (i < len) {
    const ch = code[i];
    const next = code[i + 1];

    // Single-line comment
    if (ch === '/' && next === '/') {
      const end = code.indexOf('\n', i);
      const stop = end === -1 ? len : end;
      tokens.push({ cls: 'ms-hl-cmt', text: code.slice(i, stop) });
      i = stop;
      continue;
    }

    // Block comment
    if (ch === '/' && next === '*') {
      const end = code.indexOf('*/', i + 2);
      const stop = end === -1 ? len : end + 2;
      tokens.push({ cls: 'ms-hl-cmt', text: code.slice(i, stop) });
      i = stop;
      continue;
    }

    // Strings & template literals
    if (ch === '"' || ch === "'" || ch === '`') {
      const stop = scanQuoted(code, i, ch);
      tokens.push({ cls: 'ms-hl-str', text: code.slice(i, stop) });
      i = stop;
      continue;
    }

    // JSX/TSX opening/closing tag names (avoid false-positives on `a < b`)
    if (isJsx && ch === '<') {
      const m = /^<(\/)?([A-Za-z][A-Za-z0-9_.-]*)/.exec(code.slice(i));
      if (m && (m[1] === '/' || /^[A-Z]/.test(m[2]) || JSX_HTML_TAGS.has(m[2]))) {
        tokens.push({ cls: 'ms-hl-tag', text: m[0] });
        i += m[0].length;
        continue;
      }
    }

    // Numbers
    if ((ch >= '0' && ch <= '9') || (ch === '.' && next >= '0' && next <= '9')) {
      const m = /^(?:0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?\d+)?n?)/.exec(
        code.slice(i),
      );
      if (m) {
        tokens.push({ cls: 'ms-hl-num', text: m[0] });
        i += m[0].length;
        continue;
      }
    }

    // Identifiers & keywords
    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === '$') {
      const m = /^[A-Za-z_$][A-Za-z0-9_$]*/.exec(code.slice(i));
      if (m) {
        const word = m[0];
        tokens.push({ cls: JS_KEYWORDS.has(word) ? 'ms-hl-kw' : null, text: word });
        i += word.length;
        continue;
      }
    }

    tokens.push({ cls: null, text: ch });
    i++;
  }
  return tokens;
}

function tokenizeMarkup(code: string): HlToken[] {
  const tokens: HlToken[] = [];
  const len = code.length;
  let i = 0;

  while (i < len) {
    if (code.startsWith('<!--', i)) {
      const end = code.indexOf('-->', i + 4);
      const stop = end === -1 ? len : end + 3;
      tokens.push({ cls: 'ms-hl-cmt', text: code.slice(i, stop) });
      i = stop;
      continue;
    }

    if (code[i] === '<') {
      const openMatch = /^<(?:\/|!)?[A-Za-z][A-Za-z0-9_.:-]*/.exec(code.slice(i));
      if (openMatch) {
        tokens.push({ cls: 'ms-hl-tag', text: openMatch[0] });
        i += openMatch[0].length;
        // Scan attributes until > or />
        while (i < len) {
          const ch = code[i];
          if (ch === '>' || (ch === '/' && code[i + 1] === '>')) {
            const close = ch === '/' ? '/>' : '>';
            tokens.push({ cls: 'ms-hl-tag', text: close });
            i += close.length;
            break;
          }
          if (ch === '"' || ch === "'") {
            const stop = scanQuoted(code, i, ch);
            tokens.push({ cls: 'ms-hl-str', text: code.slice(i, stop) });
            i = stop;
            continue;
          }
          if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_' || ch === ':') {
            const attrMatch = /^[A-Za-z_:][A-Za-z0-9_.:-]*/.exec(code.slice(i));
            if (attrMatch) {
              tokens.push({ cls: 'ms-hl-attr', text: attrMatch[0] });
              i += attrMatch[0].length;
              continue;
            }
          }
          tokens.push({ cls: null, text: ch });
          i++;
        }
        continue;
      }
    }

    const nextLt = code.indexOf('<', i + 1);
    const stop = nextLt === -1 ? len : nextLt;
    tokens.push({ cls: null, text: code.slice(i, stop) });
    i = stop;
  }
  return tokens;
}

function tokenizeCss(code: string): HlToken[] {
  const tokens: HlToken[] = [];
  const len = code.length;
  let i = 0;
  let braceDepth = 0;

  while (i < len) {
    const ch = code[i];

    if (ch === '/' && code[i + 1] === '*') {
      const end = code.indexOf('*/', i + 2);
      const stop = end === -1 ? len : end + 2;
      tokens.push({ cls: 'ms-hl-cmt', text: code.slice(i, stop) });
      i = stop;
      continue;
    }

    if (ch === '"' || ch === "'") {
      const stop = scanQuoted(code, i, ch);
      tokens.push({ cls: 'ms-hl-str', text: code.slice(i, stop) });
      i = stop;
      continue;
    }

    if (ch === '{') {
      braceDepth++;
      tokens.push({ cls: null, text: ch });
      i++;
      continue;
    }
    if (ch === '}') {
      braceDepth = Math.max(0, braceDepth - 1);
      tokens.push({ cls: null, text: ch });
      i++;
      continue;
    }

    if (ch === '@') {
      const m = /^@[A-Za-z-]+/.exec(code.slice(i));
      if (m) {
        tokens.push({ cls: 'ms-hl-kw', text: m[0] });
        i += m[0].length;
        continue;
      }
    }

    // Hex color inside declaration block
    if (ch === '#' && braceDepth > 0) {
      const m = /^#[0-9a-fA-F]{3,8}\b/.exec(code.slice(i));
      if (m) {
        tokens.push({ cls: 'ms-hl-num', text: m[0] });
        i += m[0].length;
        continue;
      }
    }

    // CSS property name inside declaration block (or media query feature)
    if (ch === '-' || (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
      const propMatch = /^(?:--)?[A-Za-z][A-Za-z0-9-]*(?=[ \t]*:(?!:))/.exec(code.slice(i));
      if (propMatch && braceDepth > 0) {
        tokens.push({ cls: 'ms-hl-attr', text: propMatch[0] });
        i += propMatch[0].length;
        continue;
      }
      const wordMatch = /^(?:--)?[A-Za-z][A-Za-z0-9-]*/.exec(code.slice(i));
      if (wordMatch) {
        const w = wordMatch[0];
        const cls =
          braceDepth === 0
            ? 'ms-hl-tag'
            : CSS_KEYWORDS.has(w)
              ? 'ms-hl-kw'
              : null;
        tokens.push({ cls, text: w });
        i += w.length;
        continue;
      }
    }

    // Numbers & units
    if ((ch >= '0' && ch <= '9') || (ch === '.' && code[i + 1] >= '0' && code[i + 1] <= '9')) {
      const m = /^\d*(?:\.\d+)?(?:px|rem|em|vh|vw|vmin|vmax|%|ms|s|deg|rad|fr|ch|cqi|cqw|dvh)?/.exec(code.slice(i));
      if (m && m[0]) {
        tokens.push({ cls: 'ms-hl-num', text: m[0] });
        i += m[0].length;
        continue;
      }
    }

    tokens.push({ cls: null, text: ch });
    i++;
  }
  return tokens;
}

function tokenizeJson(code: string): HlToken[] {
  const tokens: HlToken[] = [];
  const len = code.length;
  let i = 0;

  while (i < len) {
    const ch = code[i];
    if (ch === '"') {
      const stop = scanQuoted(code, i, '"');
      const rest = code.slice(stop);
      const isKey = /^[ \t]*:/.test(rest);
      tokens.push({ cls: isKey ? 'ms-hl-attr' : 'ms-hl-str', text: code.slice(i, stop) });
      i = stop;
      continue;
    }

    if ((ch >= '0' && ch <= '9') || (ch === '-' && code[i + 1] >= '0' && code[i + 1] <= '9')) {
      const m = /^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(code.slice(i));
      if (m) {
        tokens.push({ cls: 'ms-hl-num', text: m[0] });
        i += m[0].length;
        continue;
      }
    }

    if (ch === 't' || ch === 'f' || ch === 'n') {
      const m = /^(?:true|false|null)\b/.exec(code.slice(i));
      if (m) {
        tokens.push({ cls: 'ms-hl-kw', text: m[0] });
        i += m[0].length;
        continue;
      }
    }

    tokens.push({ cls: null, text: ch });
    i++;
  }
  return tokens;
}

function tokenizePython(code: string): HlToken[] {
  const tokens: HlToken[] = [];
  const len = code.length;
  let i = 0;

  while (i < len) {
    const ch = code[i];

    if (ch === '#') {
      const end = code.indexOf('\n', i);
      const stop = end === -1 ? len : end;
      tokens.push({ cls: 'ms-hl-cmt', text: code.slice(i, stop) });
      i = stop;
      continue;
    }

    // Triple-quoted strings
    if (code.startsWith('"""', i) || code.startsWith("'''", i)) {
      const q = code.slice(i, i + 3);
      const end = code.indexOf(q, i + 3);
      const stop = end === -1 ? len : end + 3;
      tokens.push({ cls: 'ms-hl-str', text: code.slice(i, stop) });
      i = stop;
      continue;
    }

    if (ch === '"' || ch === "'") {
      const stop = scanQuoted(code, i, ch);
      tokens.push({ cls: 'ms-hl-str', text: code.slice(i, stop) });
      i = stop;
      continue;
    }

    if (ch === '@') {
      const m = /^@[A-Za-z_][A-Za-z0-9_.]*/.exec(code.slice(i));
      if (m) {
        tokens.push({ cls: 'ms-hl-attr', text: m[0] });
        i += m[0].length;
        continue;
      }
    }

    if (ch >= '0' && ch <= '9') {
      const m = /^(?:0[xX][0-9a-fA-F_]+|\d[\d_]*(?:\.[\d_]+)?(?:[eE][+-]?\d+)?)/.exec(code.slice(i));
      if (m) {
        tokens.push({ cls: 'ms-hl-num', text: m[0] });
        i += m[0].length;
        continue;
      }
    }

    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_') {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(code.slice(i));
      if (m) {
        const word = m[0];
        tokens.push({ cls: PY_KEYWORDS.has(word) ? 'ms-hl-kw' : null, text: word });
        i += word.length;
        continue;
      }
    }

    tokens.push({ cls: null, text: ch });
    i++;
  }
  return tokens;
}

function tokenizeBash(code: string): HlToken[] {
  const tokens: HlToken[] = [];
  const len = code.length;
  let i = 0;

  while (i < len) {
    const ch = code[i];
    const prev = i > 0 ? code[i - 1] : '\n';

    if (ch === '#' && (prev === '\n' || prev === ' ' || prev === '\t' || prev === ';')) {
      const end = code.indexOf('\n', i);
      const stop = end === -1 ? len : end;
      tokens.push({ cls: 'ms-hl-cmt', text: code.slice(i, stop) });
      i = stop;
      continue;
    }

    if (ch === '"' || ch === "'") {
      const stop = scanQuoted(code, i, ch);
      tokens.push({ cls: 'ms-hl-str', text: code.slice(i, stop) });
      i = stop;
      continue;
    }

    if (ch === '$') {
      const m = /^\$(?:\{[A-Za-z0-9_:-]+\}|[A-Za-z_][A-Za-z0-9_]*|[0-9@*#?$!])/.exec(code.slice(i));
      if (m) {
        tokens.push({ cls: 'ms-hl-attr', text: m[0] });
        i += m[0].length;
        continue;
      }
    }

    if (ch === '-' && (prev === ' ' || prev === '\t')) {
      const m = /^--?[A-Za-z0-9][A-Za-z0-9_-]*/.exec(code.slice(i));
      if (m) {
        tokens.push({ cls: 'ms-hl-attr', text: m[0] });
        i += m[0].length;
        continue;
      }
    }

    if (ch >= '0' && ch <= '9') {
      const m = /^\d+\b/.exec(code.slice(i));
      if (m) {
        tokens.push({ cls: 'ms-hl-num', text: m[0] });
        i += m[0].length;
        continue;
      }
    }

    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_') {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(code.slice(i));
      if (m) {
        const word = m[0];
        tokens.push({ cls: SH_KEYWORDS.has(word) ? 'ms-hl-kw' : null, text: word });
        i += word.length;
        continue;
      }
    }

    tokens.push({ cls: null, text: ch });
    i++;
  }
  return tokens;
}

function tokenizeSql(code: string): HlToken[] {
  const tokens: HlToken[] = [];
  const len = code.length;
  let i = 0;

  while (i < len) {
    const ch = code[i];

    if (ch === '-' && code[i + 1] === '-') {
      const end = code.indexOf('\n', i);
      const stop = end === -1 ? len : end;
      tokens.push({ cls: 'ms-hl-cmt', text: code.slice(i, stop) });
      i = stop;
      continue;
    }

    if (ch === '/' && code[i + 1] === '*') {
      const end = code.indexOf('*/', i + 2);
      const stop = end === -1 ? len : end + 2;
      tokens.push({ cls: 'ms-hl-cmt', text: code.slice(i, stop) });
      i = stop;
      continue;
    }

    if (ch === "'" || ch === '"') {
      const stop = scanQuoted(code, i, ch);
      tokens.push({ cls: 'ms-hl-str', text: code.slice(i, stop) });
      i = stop;
      continue;
    }

    if (ch >= '0' && ch <= '9') {
      const m = /^\d+(?:\.\d+)?/.exec(code.slice(i));
      if (m) {
        tokens.push({ cls: 'ms-hl-num', text: m[0] });
        i += m[0].length;
        continue;
      }
    }

    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_') {
      const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(code.slice(i));
      if (m) {
        const word = m[0];
        tokens.push({ cls: SQL_KEYWORDS.has(word.toUpperCase()) ? 'ms-hl-kw' : null, text: word });
        i += word.length;
        continue;
      }
    }

    tokens.push({ cls: null, text: ch });
    i++;
  }
  return tokens;
}

function tokensToLines(tokens: HlToken[]): React.ReactNode[][] {
  const lines: React.ReactNode[][] = [[]];
  let key = 0;
  for (const tok of tokens) {
    const parts = tok.text.split('\n');
    for (let i = 0; i < parts.length; i++) {
      if (i > 0) lines.push([]);
      const chunk = parts[i];
      if (!chunk) continue;
      const line = lines[lines.length - 1];
      if (tok.cls) {
        line.push(
          <span key={key++} className={tok.cls}>
            {chunk}
          </span>,
        );
      } else {
        line.push(chunk);
      }
    }
  }
  return lines;
}

/**
 * Pure-React zero-dependency tokenizing syntax highlighter returning per-line ReactNode arrays.
 * Never uses dangerouslySetInnerHTML; emits semantic .ms-hl-* token spans.
 */
export function highlightCodeLines(code: string, lang: string): React.ReactNode[][] {
  const normalized = (lang || '').toLowerCase().trim();
  let tokens: HlToken[] | null = null;

  if (['js', 'javascript', 'ts', 'typescript', 'mjs', 'cjs'].includes(normalized)) {
    tokens = tokenizeJs(code, false);
  } else if (normalized === 'jsx' || normalized === 'tsx') {
    tokens = tokenizeJs(code, true);
  } else if (['html', 'xml', 'svg'].includes(normalized)) {
    tokens = tokenizeMarkup(code);
  } else if (normalized === 'css' || normalized === 'scss') {
    tokens = tokenizeCss(code);
  } else if (normalized === 'json') {
    tokens = tokenizeJson(code);
  } else if (normalized === 'python' || normalized === 'py') {
    tokens = tokenizePython(code);
  } else if (['bash', 'sh', 'shell', 'zsh'].includes(normalized)) {
    tokens = tokenizeBash(code);
  } else if (normalized === 'sql') {
    tokens = tokenizeSql(code);
  }

  if (!tokens) {
    return code.split('\n').map((line) => (line ? [line] : []));
  }
  return tokensToLines(tokens);
}

function CodeBlock({
  lang,
  content,
  streaming,
  onOpenArtifact,
  onSendToCode,
}: {
  lang: string;
  content: string;
  streaming?: boolean;
  onOpenArtifact?: (art: ExtractedArtifact) => void;
  onSendToCode?: (lang: string, code: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const normalizedLang = (lang || 'text').toLowerCase().trim();
  const highlightedLines = useMemo(() => highlightCodeLines(content, normalizedLang), [content, normalizedLang]);
  const [showLineNumbers, setShowLineNumbers] = useState(() => content.split('\n').length > 4);
  const canPreview = !streaming && ['html', 'svg', 'markdown', 'md'].includes(normalizedLang);
  const canSendToCode = !streaming && CODE_IDE_LANGS.has(normalizedLang);

  return (
    <div className="ms-md-codewrap">
      <div className="ms-md-codehead" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span>
          {lang || 'code'}
          {streaming ? ' · 生成中…' : ''}
        </span>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          <Button
            variant="ghost"
            size="sm"
            aria-pressed={showLineNumbers}
            title={showLineNumbers ? '隐藏行号' : '显示行号'}
            style={{
              color: showLineNumbers ? '#8ff0d2' : '#a9bdb5',
              minBlockSize: 26,
              paddingInline: 8,
            }}
            onClick={() => setShowLineNumbers((v) => !v)}
          >
            <ListOrdered size={13} /> 行号
          </Button>
          {canSendToCode && onSendToCode && (
            <Button
              variant="ghost"
              size="sm"
              style={{ color: '#9ed8ff', minBlockSize: 26, paddingInline: 8 }}
              onClick={() => onSendToCode(normalizedLang, content)}
            >
              <Code2 size={13} /> 导入编程 IDE
            </Button>
          )}
          {canPreview && onOpenArtifact && (
            <Button
              variant="ghost"
              size="sm"
              style={{ color: '#8ff0d2', minBlockSize: 26, paddingInline: 8 }}
              onClick={() =>
                onOpenArtifact({
                  id: `art-${Date.now()}`,
                  language: normalizedLang,
                  title: `${lang.toUpperCase()} 实时作品`,
                  code: content,
                })
              }
            >
              <Sparkles size={13} /> 预览作品
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            style={{ color: '#d7e6e0', minBlockSize: 26, paddingInline: 8 }}
            onClick={async () => {
              const ok = await copyText(content);
              if (ok) {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1600);
              }
            }}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />} {copied ? '已复制' : '复制'}
          </Button>
        </div>
      </div>
      <pre>
        <code className={showLineNumbers ? 'ms-code-lines' : undefined}>
          {showLineNumbers
            ? highlightedLines.map((lineNodes, idx) => (
                <span key={idx} className="ms-code-line">
                  <span className="ms-code-ln" aria-hidden="true">
                    {idx + 1}
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    {lineNodes.length > 0 ? lineNodes : '\u200B'}
                  </span>
                </span>
              ))
            : highlightedLines.map((lineNodes, idx) => (
                <React.Fragment key={idx}>
                  {lineNodes}
                  {idx < highlightedLines.length - 1 ? '\n' : null}
                </React.Fragment>
              ))}
        </code>
      </pre>
    </div>
  );
}

export function MarkdownView({
  content,
  onOpenArtifact,
  onSendToCode,
}: {
  content: string;
  onOpenArtifact?: (art: ExtractedArtifact) => void;
  onSendToCode?: (lang: string, code: string) => void;
}) {
  const segments = useMemo(() => parseSegments(content), [content]);

  return (
    <div className="ms-md">
      {segments.map((seg, idx) => {
        if (seg.type === 'think') {
          return (
            <details
              key={idx}
              open={seg.streaming ? true : undefined}
              style={{
                marginBottom: 10,
                padding: '8px 12px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--bg-subtle)',
                border: '1px solid var(--border-hairline)',
                fontSize: '0.84rem',
                color: 'var(--ink-secondary)',
              }}
            >
              <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                {seg.streaming ? '正在深度思考…' : '思考过程'}
              </summary>
              <div style={{ marginTop: 8, whiteSpace: 'pre-wrap' }}>{seg.content}</div>
            </details>
          );
        }
        if (seg.type === 'code') {
          return (
            <CodeBlock
              key={idx}
              lang={seg.lang}
              content={seg.content}
              streaming={seg.streaming}
              onOpenArtifact={onOpenArtifact}
              onSendToCode={onSendToCode}
            />
          );
        }
        return <React.Fragment key={idx}>{renderTextBlocks(seg.content)}</React.Fragment>;
      })}
    </div>
  );
}
