import { createServer } from 'node:http';
import { once } from 'node:events';
import { PNG } from 'pngjs';

export async function startEditorFixture() {
  const defs = {};
  const node = (key, inputs, output) =>
    (defs[key] = { input: { required: inputs }, output });
  node(
    'CheckpointLoaderSimple',
    { ckpt_name: [['sdxl-fixture.safetensors']] },
    ['MODEL', 'CLIP', 'VAE'],
  );
  node(
    'KSampler',
    {
      sampler_name: [['euler']],
      scheduler: [['normal']],
      steps: ['INT', { default: 4 }],
      model: ['MODEL'],
      latent_image: ['LATENT'],
    },
    ['LATENT'],
  );
  node('LoadImage', { image: ['STRING'] }, ['IMAGE', 'MASK']);
  node('LoadImageMask', { image: ['STRING'], channel: [['red', 'alpha']] }, [
    'MASK',
  ]);
  node(
    'SaveImage',
    { images: ['IMAGE'], filename_prefix: ['STRING', { default: 'test' }] },
    [],
  );
  node('ImageScale', {
    image: ['IMAGE'], width: ['INT', {default: 64}], height: ['INT', {default:64}],
  }, ['IMAGE']);
  for (const type of [
    'CLIPTextEncode',
    'EmptyLatentImage',
    'VAEEncode',
    'VAEDecode',
    'SetLatentNoiseMask',
    'ImageCompositeMasked',
    'PrimitiveInt',
  ])
    node(type, {}, []);
  const files = new Map();
  const outputs = new Map();
  const server = createServer(async (req, res) => {
    try {
      if (req.url === '/object_info') return res.end(JSON.stringify(defs));
      if (req.url.startsWith('/object_info/')) {
        const type = decodeURIComponent(req.url.substring(13));
        return res.end(JSON.stringify({ [type]: defs[type] }));
      }
      if (req.url === '/upload/image') {
        const form = await new Response(req, {
          headers: req.headers,
          duplex: 'half',
        }).formData();
        const entry = form.get('image');
        files.set(entry.name, Buffer.from(await entry.arrayBuffer()));
        return res.end(JSON.stringify({ name: entry.name }));
      }
      if (req.url === '/prompt') {
        const { prompt } = JSON.parse(
          await new Response(req, { duplex: 'half' }).text(),
        );
        if (!Object.values(prompt).some(n => n.class_type === 'LoadImageMask')) {
          const find = type => Object.entries(prompt).find(([,n])=> n.class_type === type) || [];
          const [loadID, load] = find('LoadImage'), [scaleID, scale] = find('ImageScale'), [outputID, save] = find('SaveImage');
          const isEdge = (edge, id) => Array.isArray(edge) && edge[0] === id && edge[1] === 0;
          if (!load || !scale || !save || !isEdge(save.inputs.images, scaleID) || !isEdge(scale.inputs.image, loadID))
            throw Error('测试图像缩放工作流的连接不正确');
          const source = PNG.sync.read(files.get(load.inputs.image));
          const { width, height } = scale.inputs;
          if (![width, height].every(v=> Number.isInteger(v) && v >= 1 && v <= 512)) throw Error('测试尺寸无效');
          const dest = new PNG({ width, height });
          for (let y=0; y<height; y++) for (let x=0; x<width; x++) {
            const i = 4*(Math.floor(y*source.height/height)*source.width + Math.floor(x*source.width/width));
            source.data.copy(dest.data, 4*(y*width+x), i, i+4);
          }
          outputs.set('fixture-scale', {buffer:PNG.sync.write(dest), outputID});
          return res.end('{"prompt_id":"fixture-scale"}');
        }
        const source = PNG.sync.read(files.get(prompt['8'].inputs.image)),
          mask = PNG.sync.read(files.get(prompt['12'].inputs.image));
        if (
          prompt['7'].inputs.images[0] !== '14' ||
          prompt['14'].inputs.mask[0] !== '12'
        )
          throw Error('wrong mask graph');
        for (let i = 0; i < source.data.length; i += 4)
          if (mask.data[i]) source.data[i + 1] = 255;
        outputs.set('fixture-mask', {buffer: PNG.sync.write(source), outputID: '7'});
        return res.end('{"prompt_id":"fixture-mask"}');
      }
      if (req.url.startsWith('/history/')) {
        const id=req.url.slice('/history/'.length), result=outputs.get(id);
        if (!result) return res.end('{}');
        return res.end(
          JSON.stringify({
            [id]: {
              status: { completed: true },
              outputs: { [result.outputID]: { images: [{ filename: id + '.png' }] } },
            },
          }),
        );
      }
      if (req.url.startsWith('/view?')) {
        const name=new URL(req.url, 'http://local').searchParams.get('filename');
        const result=outputs.get(name?.replace(/\.png$/,''));
        if(result) return res.end(result.buffer);
      }
      res.writeHead(404);
      res.end();
    } catch (e) {
      res.writeHead(400);
      res.end(JSON.stringify({ error: e.message }));
    }
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    url: 'http://127.0.0.1:' + server.address().port,
    disableTemplates: () => { defs.CheckpointLoaderSimple.input.required.ckpt_name[0] = []; },
    close: () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
