// Coding uses the same network implementation, proxy and TLS policy as chat.
// Credentials cross stdin only; neither command arguments nor files contain them.
import {providerFetch} from '../../server/provider-network.mjs';
import {redactSecrets} from '../../server/secret-redaction.mjs';
let provider = {};
const output = value => new Promise((resolve,reject)=>process.stdout.write(JSON.stringify(value),error=>error?reject(error):resolve()));
try {
  let input = '';
  for await (const chunk of process.stdin) {
    input += chunk;
    if (Buffer.byteLength(input) > 96 * 1024 * 1024) throw Error('编码模型请求过大');
  }
  const request = JSON.parse(input); provider = request.provider;
  const response = await providerFetch(provider, request.endpoint, {
    method: 'POST', headers: {'Content-Type':'application/json', ...(provider.apiKey ? {Authorization:'Bearer '+provider.apiKey} : {})},
    body: JSON.stringify({...request.payload, model:provider.model, stream:false}),
    redirect:'error', signal:AbortSignal.timeout(180000),
  });
  const chunks=[]; let size=0;
  for await (const chunk of response.body) {
    size+=chunk.length;
    if(size>10*1024*1024)throw Error('模型返回内容过大');
    chunks.push(chunk);
  }
  const body=Buffer.concat(chunks).toString('utf8');
  await output({status:response.status, body:response.ok ? body : redactSecrets(body,[provider.apiKey],2000)});
} catch(error) {
  await output({error:redactSecrets(error.message,[provider.apiKey])});
} finally {
  // Proxy keep-alive sockets should not delay the single-request worker exit.
  process.exit();
}
