import { imageSize } from 'image-size';
import { PNG } from 'pngjs';

export function inpaintWorkflow(base) {
  const g = structuredClone(base);
  const node = (class_type, inputs, title) => ({
    class_type,
    inputs,
    _meta: { title },
  });
  g['8']._meta.title = 'ref_image_01';
  g['4'] = node('VAEEncode', { pixels: ['8', 0], vae: ['1', 2] }, '编码原图');
  g['5'].inputs.latent_image = ['13', 0];
  g['7'].inputs.images = ['14', 0];
  delete g['9'];
  delete g['10'];
  delete g['11'];
  g['12'] = node(
    'LoadImageMask',
    { image: 'mask.png', channel: 'red' },
    'ref_mask',
  );
  g['13'] = node(
    'SetLatentNoiseMask',
    { samples: ['4', 0], mask: ['12', 0] },
    '应用重绘选区',
  );
  g['14'] = node(
    'ImageCompositeMasked',
    {
      destination: ['8', 0],
      source: ['6', 0],
      mask: ['12', 0],
      x: 0,
      y: 0,
      resize_source: true,
    },
    '合成原图和局部修改',
  );
  return {
    id: 'moshu-inpaint',
    category: 'inpaint',
    name: '局部重绘',
    json: g,
    isDefault: true,
  };
}

export function validateInpaint(graph, bindings, refs) {
  const slots = Object.entries(graph);
  const mask = slots.find(([, n]) =>
    ['ref_mask', 'mask'].includes(n._meta?.title),
  );
  const base = slots.find(([, n]) => n._meta?.title === 'ref_image_01');
  if (!mask || !base) return;
  // Custom graphs may intentionally use images that already exist on the remote host.
  if (!bindings?.[mask[0]] && mask[1].inputs.image !== 'mask.png') return;
  const asset = (id) => refs.find((r) => r.id === bindings?.[id]);
  const img = asset(base[0]),
    selection = asset(mask[0]);
  if (!img || !selection) throw Error('请选择原图并绘制重绘区域。');
  const src = imageSize(img.buffer),
    cut = imageSize(selection.buffer);
  if (
    cut.type !== 'png' ||
    src.width !== cut.width ||
    src.height !== cut.height
  )
    throw Error('遮罩必须是与原图尺寸一致的 PNG。');
  if (src.width * src.height > 32 * 1024 * 1024)
    throw Error('原图超过 3200 万像素，请先缩小图片。');
  const pixels = PNG.sync.read(Buffer.from(selection.buffer));
  let painted = false;
  for (let i = 0; i < pixels.data.length; i += 4)
    if (pixels.data[i] && pixels.data[i + 3]) {
      painted = true;
      break;
    }
  if (!painted) throw Error('选区为空，请在需要修改的位置涂抹。');
}
