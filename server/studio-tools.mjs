import Papa from 'papaparse';
import { diffLines } from 'diff';

const str = { type: 'string', maxLength: 60000 };
const num = { type: 'number' };
const options = (items) => ({ type: 'string', enum: items });
const tool = (name, description, properties, run) => ({
  name,
  description,
  inputSchema: {
    type: 'object',
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  },
  run,
});
const units = {
  mm: ['length', 0.001],
  cm: ['length', 0.01],
  m: ['length', 1],
  km: ['length', 1000],
  in: ['length', 0.0254],
  ft: ['length', 0.3048],
  g: ['mass', 0.001],
  kg: ['mass', 1],
  lb: ['mass', 0.45359237],
  s: ['time', 1],
  min: ['time', 60],
  h: ['time', 3600],
};
const hexColor = { type: 'string', pattern: '^#[0-9A-Fa-f]{6}$' };
const dimension = { type: 'integer', minimum: 1, maximum: 100000 };
function luminance(hex) {
  const rgb = hex
    .slice(1)
    .match(/../g)
    .map((channel) => parseInt(channel, 16) / 255)
    .map((value) =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
    );
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
export const groups = {
  data: [
    tool(
      'csv_profile',
      '解析含表头的 CSV，返回列名、数据行数、缺失值和前五行。',
      { csv: str },
      ({ csv }) => {
        const result = Papa.parse(csv, { skipEmptyLines: 'greedy' });
        if (result.errors.some((e) => e.code !== 'UndetectableDelimiter'))
          throw Error('CSV 引号或结构有误');
        const [columns, ...rows] = result.data;
        if (!columns?.length) throw Error('请提供含表头的 CSV');
        return {
          columns,
          rows: rows.length,
          irregularRows: rows.filter((r) => r.length !== columns.length).length,
          missing: columns.map((name, i) => ({
            column: name,
            count: rows.filter((r) => !r[i]?.trim()).length,
          })),
          sample: rows.slice(0, 5),
        };
      },
    ),
    tool(
      'numeric_summary',
      '计算数列的总和、均值、中位数和范围。',
      { values: { type: 'array', minItems: 1, maxItems: 10000, items: num } },
      ({ values }) => {
        const sorted = [...values].sort((a, b) => a - b),
          mid = Math.floor(sorted.length / 2),
          sum = sorted.reduce((s, v) => s + v, 0);
        return {
          count: values.length,
          sum,
          mean: sum / values.length,
          median:
            sorted.length % 2
              ? sorted[mid]
              : (sorted[mid - 1] + sorted[mid]) / 2,
          min: sorted[0],
          max: sorted.at(-1),
        };
      },
    ),
  ],
  text: [
    tool(
      'compare_lines',
      '逐行比较两段文本，指出新增与移除内容。',
      { before: str, after: str },
      ({ before, after }) => {
        const changes = diffLines(before, after, { timeout: 1000 });
        if (!changes) throw Error('文本差异太大，请分段比较');
        return changes
          .filter((c) => c.added || c.removed)
          .map((c) => ({
            change: c.added ? '新增' : '移除',
            count: c.count,
            text: c.value,
          }));
      },
    ),
    tool(
      'text_counts',
      '统计字符、中文汉字、分词数与行数。',
      { text: str },
      ({ text }) => ({
        characters: [...text].length,
        han: (text.match(/\p{Script=Han}/gu) || []).length,
        words: [
          ...new Intl.Segmenter('zh', { granularity: 'word' }).segment(text),
        ].filter((w) => w.isWordLike).length,
        lines: text ? text.split(/\r\n?|\n/).length : 0,
      }),
    ),
    tool(
      'format_json',
      '验证 JSON，并以两空格缩进重新排版。',
      { json: str },
      ({ json }) => JSON.stringify(JSON.parse(json), null, 2),
    ),
  ],
  design: [
    tool(
      'color_contrast',
      '计算两种纯色对比度与 WCAG AA 正文/大字达标情况。',
      { foreground: hexColor, background: hexColor },
      ({ foreground, background }) => {
        const [dark, light] = [
            luminance(foreground),
            luminance(background),
          ].sort((a, b) => a - b),
          ratio = (light + 0.05) / (dark + 0.05);
        return {
          ratio: Number(ratio.toFixed(3)),
          aaNormal: ratio >= 4.5,
          aaLarge: ratio >= 3,
        };
      },
    ),
    tool(
      'resize_image',
      '等比例缩放画幅，返回适合目标边界的整数像素尺寸。',
      {
        width: dimension,
        height: dimension,
        maxWidth: dimension,
        maxHeight: dimension,
      },
      ({ width, height, maxWidth, maxHeight }) => {
        const scale = Math.min(maxWidth / width, maxHeight / height);
        return {
          width: Math.max(1, Math.floor(width * scale + 1e-9)),
          height: Math.max(1, Math.floor(height * scale + 1e-9)),
          scale,
        };
      },
    ),
  ],
  units: [
    tool(
      'convert_units',
      '换算长度、质量、时间，同类单位之间可互换。',
      {
        value: num,
        from: options(Object.keys(units)),
        to: options(Object.keys(units)),
      },
      ({ value, from, to }) => {
        if (units[from][0] !== units[to][0]) throw Error('请选取同类单位');
        return { value: (value * units[from][1]) / units[to][1], unit: to };
      },
    ),
    tool(
      'time_in_zone',
      '将带时区的 ISO 日期时间转换到指定 IANA 时区。',
      { instant: str, timeZone: { type: 'string', maxLength: 100 } },
      ({ instant, timeZone }) => {
        if (!/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:\d\d)$/i.test(instant))
          throw Error('时间必须包含日期、时刻和时区');
        return new Intl.DateTimeFormat('zh-CN', {
          dateStyle: 'full',
          timeStyle: 'long',
          timeZone,
        }).format(new Date(instant));
      },
    ),
  ],
};
