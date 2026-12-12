export function offsetThroughDiff(changes, offset, fromFormatted = true) {
  let source = 0, formatted = 0;
  for (const change of changes) {
    const size = change.value.length;
    const sourceSize = change.added ? 0 : size, formattedSize = change.removed ? 0 : size;
    const start = fromFormatted ? formatted : source, length = fromFormatted ? formattedSize : sourceSize;
    const target = fromFormatted ? source : formatted, targetLength = fromFormatted ? sourceSize : formattedSize;
    if (length && offset <= start + length) return target + Math.min(targetLength, Math.max(0, offset - start));
    source += sourceSize; formatted += formattedSize;
  }
  return fromFormatted ? source : formatted;
}

export function formatterParser(path) {
  const extension = path.split('.').at(-1)?.toLowerCase();
  if (['html','htm','vue','svg'].includes(extension)) return 'html';
  if (['js','mjs','cjs','jsx','ts','tsx'].includes(extension)) return 'babel';
  if (extension === 'json') return 'json';
  if (['css','scss'].includes(extension)) return 'css';
  if (extension === 'md') return 'markdown';
  return null;
}
