import { htmlLanguage } from '@codemirror/lang-html';

export interface PageField {
  tag: string;
  text: string;
  from: number;
  to: number;
  tagEnd: number;
  style?: { from: number; to: number; value: string };
}

export interface FieldChanges {
  text?: string;
  color?: string;
  backgroundColor?: string;
  fontSize?: string;
}

interface Replacement {
  from: number;
  to: number;
  insert: string;
}

function replaceRanges(source: string, changes: Replacement[]) {
  let output = '';
  let offset = 0;
  for (const change of changes.sort((a, b) => a.from - b.from)) {
    output += source.slice(offset, change.from) + change.insert;
    offset = change.to;
  }
  return output + source.slice(offset);
}

function escapeHtml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
}

// Only offer text-only elements. Replacing innerHTML on a container would discard child markup.
export function pageFields(source: string): PageField[] {
  const fields: PageField[] = [];
  const template = document.createElement('template');
  htmlLanguage.parser.parse(source).iterate({
    enter({ name, node }) {
      if (name !== 'Element') return;
      const open = node.getChild('OpenTag');
      const close = node.getChild('CloseTag');
      const tagName = open?.getChild('TagName');
      if (!open || !close || !tagName) return;
      const tag = source.slice(tagName.from, tagName.to).toLowerCase();
      if (!/^(?:h[1-6]|p|span|div|li|a|button|label|small|strong|em|b|i|blockquote|dt|dd|th|td|figcaption|header|footer|summary)$/.test(tag)) return;
      const body = source.slice(open.to, close.from);
      const text = body.trim();
      if (!text || text.includes('<')) return;
      const from = open.to + body.indexOf(text);
      template.innerHTML = text;
      const field: PageField = {
        tag,
        text: template.content.textContent || '',
        from,
        to: from + text.length,
        tagEnd: open.to - 1,
      };
      for (const attribute of open.getChildren('Attribute')) {
        const key = attribute.getChild('AttributeName');
        if (!key || source.slice(key.from, key.to).toLowerCase() !== 'style') continue;
        template.innerHTML = `<span ${source.slice(attribute.from, attribute.to)}></span>`;
        field.style = {
          from: attribute.from,
          to: attribute.to,
          value: template.content.firstElementChild?.getAttribute('style') || '',
        };
      }
      fields.push(field);
    },
  });
  return fields;
}

export function editPageField(source: string, field: PageField, changes: FieldChanges) {
  const replacements: Replacement[] = [];
  const { text, ...styles } = changes;
  if (text !== undefined && text !== field.text) {
    replacements.push({ from: field.from, to: field.to, insert: escapeHtml(text) });
  }
  if (Object.keys(styles).length) {
    const style = document.createElement('span').style;
    style.cssText = field.style?.value || '';
    Object.assign(style, styles);
    replacements.push({
      from: field.style?.from ?? field.tagEnd,
      to: field.style?.to ?? field.tagEnd,
      insert: `${field.style ? '' : ' '}style="${escapeHtml(style.cssText)}"`,
    });
  }
  return replaceRanges(source, replacements);
}

function projectPath(ref: string, entry: string) {
  if (!ref || /^(?:[a-z]+:|\/\/|#)/i.test(ref)) return '';
  try {
    const url = new URL(ref, `https://project.invalid/${entry}`);
    return decodeURIComponent(url.pathname.slice(1));
  } catch {
    return '';
  }
}

// Bind only the project's linked styles and scripts. Leave other source bytes intact.
export async function inlinePageFiles(
  html: string,
  entry: string,
  read: (path: string) => Promise<string | undefined>,
) {
  const pending: Promise<Replacement | null>[] = [];
  const template = document.createElement('template');
  htmlLanguage.parser.parse(html).iterate({
    enter({ name, node, from, to }) {
      if (name !== 'Element') return;
      const open = node.getChild('OpenTag') || node.getChild('SelfClosingTag');
      const tagName = open?.getChild('TagName');
      if (!open || !tagName) return;
      const tag = html.slice(tagName.from, tagName.to).toLowerCase();
      if (tag !== 'link' && tag !== 'script') return;
      template.innerHTML = html.slice(open.from, open.to);
      const element = template.content.firstElementChild;
      if (!element || (tag === 'link' && !element.getAttribute('rel')?.toLowerCase().includes('stylesheet'))) return;
      const path = projectPath(element.getAttribute(tag === 'link' ? 'href' : 'src') || '', entry);
      if (!path) return;
      pending.push(read(path).then((text) => {
        if (text === undefined) return null;
        const media = element.getAttribute('media');
        const module = element.getAttribute('type') === 'module';
        const insert = tag === 'link'
          ? `<style${media ? ` media="${escapeHtml(media)}"` : ''}>${text.replace(/<\/style/gi, '<\\/style')}</style>`
          : `<script${module ? ' type="module"' : ''}>${text.replace(/<\/script/gi, '<\\/script')}</script>`;
        return { from, to, insert };
      }));
    },
  });
  const replacements = await Promise.all(pending);
  return replaceRanges(html, replacements.filter((change) => change !== null));
}

const previewBridge = `
  addEventListener('error', event => parent.postMessage({
    type: 'moshu-preview-error', message: event.message, line: event.lineno,
    source: event.filename?.split('/').pop() || '网页草稿'
  }, '*'));
  addEventListener('unhandledrejection', event => parent.postMessage({
    type: 'moshu-preview-error', message: String(event.reason), source: '网页草稿'
  }, '*'));
`;

const visualBridge = `
  let active, originalStyle, originalText;
  function deselect() {
    if (!active) return;
    active.textContent = originalText;
    active.style.cssText = originalStyle;
    active.removeAttribute('data-gd-selected');
  }
  function select(element) {
    deselect();
    active = element;
    if (!active) return;
    originalStyle = active.style.cssText;
    originalText = active.textContent;
    active.setAttribute('data-gd-selected', '');
    const computed = getComputedStyle(active);
    parent.postMessage({
      type: 'gdai-page-field', index: Number(active.dataset.gdField),
      color: computed.color, backgroundColor: computed.backgroundColor, fontSize: computed.fontSize
    }, '*');
  }
  addEventListener('click', event => {
    event.preventDefault();
    event.stopImmediatePropagation();
    const element = event.target.closest('[data-gd-field]');
    if (element) select(element);
  }, true);
  addEventListener('message', event => {
    if (event.source !== parent) return;
    const data = event.data;
    if (data?.type === 'gdai-select-field') {
      select(document.querySelector('[data-gd-field="' + Number(data.index) + '"]'));
      active?.scrollIntoView({block: 'nearest'});
    }
    if (data?.type === 'gdai-update-field' && active) {
      const { text, ...styles } = data.changes;
      active.textContent = text ?? originalText;
      active.style.cssText = originalStyle;
      Object.assign(active.style, styles);
    }
  });
`;

export function markFields(html: string, fields: PageField[]) {
  return replaceRanges(html, fields.map(({ tagEnd }, index) => ({
    from: tagEnd, to: tagEnd, insert: ` data-gd-field="${index}"`,
  })));
}

export function sandboxPage(html: string, signedUrl: string, visual: boolean) {
  const base = new URL(signedUrl, location.origin);
  const prefix = base.pathname.match(/^\/preview\/p\/[\w.-]+\//)?.[0];
  const root = prefix && base.origin === location.origin ? base.origin + prefix : '';
  const policy = [
    "default-src 'none'", `script-src 'unsafe-inline' ${root}`, `style-src 'unsafe-inline' ${root}`,
    `img-src data: blob: ${root}`, `media-src data: blob: ${root}`, `font-src data: ${root}`,
    `connect-src ${root || "'none'"}`, "form-action 'none'", `base-uri ${root || "'none'"}`,
  ].join('; ');
  const controls = `<meta http-equiv="Content-Security-Policy" content="${escapeHtml(policy)}">` +
    `<meta name="referrer" content="no-referrer"><base href="${escapeHtml(base.href)}">` +
    `<script>(() => {${previewBridge}${visual ? visualBridge : ''}})();</script>` +
    (visual ? `<style>[data-gd-field]{cursor:crosshair!important}[data-gd-field]:hover,[data-gd-selected]{outline:2px solid #1d9775!important;outline-offset:2px}</style>` : '');
  const doctype = html.match(/^\s*<!doctype\s+[^>]+>/i)?.[0] || '';
  return (doctype || '<!doctype html>') + controls + html.slice(doctype.length);
}
