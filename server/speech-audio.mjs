import { spawn } from 'node:child_process';
import { open, realpath, stat, rm } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';
import ffmpegPath from 'ffmpeg-static';

const AUDIO_LIMIT = 128 * 1024 * 1024;
const PROCESS_TIMEOUT = 60000;
export const SPEECH_CLARITY_VERSION = 'clarity-v2';
// Keep silence/very low noise unchanged, lift quiet speech, and retain the
// contrast with louder speech. This is not peak normalization or auto gain.
const CURVE = '-90/-90|-65/-65|-55/-55|-45/-29|-35/-23|-25/-18|-15/-15|0/0';
const GENTLE_CURVE = '-90/-90|-65/-65|-55/-55|-45/-36|-35/-29|-25/-22|-15/-15|0/0';
const error = (message, code='SPEECH_AUDIO_INVALID') => Object.assign(new Error(message), {code});
const aborted = () => Object.assign(error('配音清晰度处理已停止。','SPEECH_AUDIO_ABORTED'), {name:'AbortError'});

// FFmpeg writes a streaming WAV header to stdout. Replace its unknown lengths
// only after the complete PCM payload is saved, so downloaded WAVs are seekable.
async function finishWav(handle, bytes) {
  const header=Buffer.alloc(Math.min(bytes,65536));
  const {bytesRead}=await handle.read(header,0,header.length,0);
  if(bytesRead<44||header.toString('ascii',0,4)!=='RIFF'||header.toString('ascii',8,12)!=='WAVE')throw error('音频没有包含可用的声音数据。');
  let offset=12,dataSize=0,found=false;
  while(offset+8<=bytesRead) {
    const name=header.toString('ascii',offset,offset+4),size=header.readUInt32LE(offset+4);
    if(name==='data') {
      dataSize=bytes-offset-8;
      if(dataSize<=0||dataSize%2)throw error('音频没有包含完整的声音数据。');
      const value=Buffer.alloc(4);value.writeUInt32LE(dataSize);await handle.write(value,0,4,offset+4);found=true;break;
    }
    offset+=8+size+(size&1);
  }
  if(!found)throw error('音频没有包含可用的声音数据。');
  const total=Buffer.alloc(4);total.writeUInt32LE(bytes-8);await handle.write(total,0,4,4);
  return dataSize/(44100*2);
}

export async function enhanceSpeechClarity({inputPath,outputPath,format,volume=0,signal,maxBytes=AUDIO_LIMIT}={}) {
  if(signal?.aborted)throw aborted();
  if(!['mp3','wav'].includes(format)||typeof inputPath!=='string'||typeof outputPath!=='string')throw error('音频清晰度处理参数无效。');
  if(typeof volume!=='number'||!Number.isFinite(volume)||volume < -12||volume>12 || !Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>AUDIO_LIMIT)throw error('音频清晰度处理参数超出范围。');
  let source,destination,sourceBytes;
  try {
    source=await realpath(inputPath);
    destination=resolve(await realpath(dirname(resolve(outputPath))),basename(outputPath));
    const info=await stat(source);sourceBytes=info.size;
    if(!info.isFile()||sourceBytes===0||sourceBytes>AUDIO_LIMIT)throw error('输入音频为空或超出处理大小限制。');
  } catch(cause) {
    if(cause.code?.startsWith('SPEECH_AUDIO_'))throw cause;
    throw error('无法读取待处理音频或保存目录。');
  }
  const compare=value=>process.platform==='win32'?value.toLowerCase():value;
  if(compare(source)===compare(destination))throw error('音频处理不能覆盖原文件。');
  if(!ffmpegPath)throw error('音频处理组件尚未安装，请修复应用依赖。','SPEECH_AUDIO_UNAVAILABLE');
  let output,created=false,child,timer,failed,bytes=0,durationUs=0,stderrRemainder='';
  const fail=(cause)=>{failed??=cause;if(child&&!child.killed)child.kill();};
  const onAbort=()=>fail(aborted());
  try {
    if(signal?.aborted)throw aborted();
    // Never overwrite an existing path, including a symlink or hard link.
    try{output=await open(destination,'wx+');created=true;}catch{throw error('无法创建清晰度音频文件，请重试。');}
    if(signal?.aborted)throw aborted();
    const dynamics=curve=>`compand=attacks=0.02:decays=0.12:points=${curve}:soft-knee=3:gain=0:volume=-20:delay=0`;
    const filter=`volume=${-volume}dB,${dynamics(CURVE)},${dynamics(GENTLE_CURVE)},volume=${volume}dB,alimiter=limit=0.95:level=0:latency=1`;
    const codec=format==='wav'?['-c:a','pcm_s16le','-bitexact']:['-c:a','libmp3lame','-b:a','128k','-write_xing','0','-id3v2_version','0'];
    const args=['-hide_banner','-loglevel','error','-nostdin','-nostats','-xerror','-err_detect','explode',
      '-protocol_whitelist','file,pipe','-threads','1','-i',source,'-map','0:a:0','-vn','-sn','-dn','-map_metadata','-1',
      '-filter_threads','1','-af',filter,'-ac','1','-ar','44100','-threads','1',...codec,'-f',format,'-progress','pipe:2','pipe:1'];
    child=spawn(ffmpegPath,args,{shell:false,windowsHide:true,stdio:['ignore','pipe','pipe']});
    const closed=new Promise(resolveClosed=>{
      child.once('error',()=>fail(error('无法启动音频处理组件，请检查应用安装。','SPEECH_AUDIO_UNAVAILABLE')));
      child.once('close',(code)=>resolveClosed(code));
    });
    child.stderr.on('data',chunk=>{
      // Parse only numeric progress. Decoder diagnostics can contain local
      // paths, so never expose or retain them in public errors or metadata.
      stderrRemainder+=chunk.toString('utf8');
      const lines=stderrRemainder.split(/\r?\n/);stderrRemainder=lines.pop().slice(-2048);
      for(const line of lines){const match=/^out_time_us=(\d+)$/.exec(line);if(match)durationUs=Math.max(durationUs,Number(match[1]));}
    });
    timer=setTimeout(()=>fail(error('音频清晰度处理超时，请缩短文案后重试。','SPEECH_AUDIO_TIMEOUT')),PROCESS_TIMEOUT);
    timer.unref?.();signal?.addEventListener('abort',onAbort,{once:true});
    if(signal?.aborted)onAbort();
    try {
      for await(const chunk of child.stdout) {
        if(failed)continue;
        if(bytes+chunk.length>maxBytes){fail(error('处理后的音频超出大小限制，请拆分文案。','SPEECH_AUDIO_TOO_LARGE'));continue;}
        let written=0;
        while(written<chunk.length) {
          const result=await output.write(chunk,written,chunk.length-written,bytes+written);
          if(!result.bytesWritten)throw error('无法完整保存处理后的音频。','SPEECH_AUDIO_WRITE');
          written+=result.bytesWritten;
        }
        bytes+=chunk.length;
      }
    } catch {fail(error('无法完整处理或保存音频。','SPEECH_AUDIO_WRITE'));}
    const code=await closed;
    if(failed)throw failed;
    if(signal?.aborted)throw aborted();
    if(code!==0||!bytes||durationUs<=0)throw error('语音服务返回的音频不完整或无法解码，未保存为成功作品。');
    // The pipe muxer cannot write a seekable Xing duration. CBR MP3 duration
    // follows its encoded byte length, including codec padding; FFmpeg's
    // progress timestamp can exclude encoder delay and under-report playback.
    const durationSeconds=format==='wav'?await finishWav(output,bytes):bytes*8/128000;
    await output.sync();await output.close();output=null;
    if(signal?.aborted)throw aborted();
    return {version:SPEECH_CLARITY_VERSION,format,bytes,sourceBytes,durationSeconds,volume,
      description:'提升过低语音的可听辨度，同时保留大小声对比和整体音量设置'};
  } catch(cause) {
    if(created){if(output)await output.close().catch(()=>{});output=null;await rm(destination,{force:true}).catch(()=>{});}
    if(cause.name==='AbortError'||cause.code?.startsWith('SPEECH_AUDIO_'))throw cause;
    throw error('音频清晰度处理失败，未保存不完整音频。');
  } finally {
    clearTimeout(timer);signal?.removeEventListener('abort',onAbort);
    if(child&&child.exitCode===null&&!child.killed)child.kill();
    if(output)await output.close().catch(()=>{});
  }
}
