import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm,stat,access} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import {enhanceSpeechClarity} from '../server/speech-audio.mjs';

const rate=44100;
function wav(levels,seconds=1,volume=0) {
  const samples=Math.round(rate*seconds)*levels.length,bytes=Buffer.alloc(44+samples*2);
  bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);
  bytes.writeUInt32LE(16,16);bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22);bytes.writeUInt32LE(rate,24);
  bytes.writeUInt32LE(rate*2,28);bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(samples*2,40);
  for(let i=0;i<samples;i++) {
    const level=levels[Math.floor(i/(rate*seconds))];
    const value=Number.isFinite(level)?Math.sin(i*2*Math.PI*440/rate)*10**((level+volume)/20):0;
    bytes.writeInt16LE(Math.round(Math.max(-1,Math.min(1,value))*32767),44+i*2);
  }
  return bytes;
}
function pcm(bytes) {
  assert.equal(bytes.toString('ascii',0,4),'RIFF');assert.equal(bytes.toString('ascii',8,12),'WAVE');
  assert.equal(bytes.readUInt32LE(4),bytes.length-8,'WAV RIFF length must be finalized, not streaming 0xffffffff');
  let offset=12;
  while(offset+8<=bytes.length) {
    const size=bytes.readUInt32LE(offset+4);
    if(bytes.toString('ascii',offset,offset+4)==='data') {
      assert.equal(size,bytes.length-offset-8,'WAV data length must match the actual saved payload');
      return {bytes:bytes.subarray(offset+8),samples:size/2};
    }
    offset+=8+size+(size&1);
  }
  throw Error('Missing PCM data');
}
function rms(data,start,end) {
  const first=Math.round(start*rate),last=Math.min(Math.round(end*rate),data.samples);let energy=0;
  for(let i=first;i<last;i++)energy+=(data.bytes.readInt16LE(i*2)/32768)**2;
  return 10*Math.log10(energy/(last-first));
}
async function absent(path) {await assert.rejects(access(path));}

test('speech clarity lifts quiet delivery while retaining contrast, silence, waveform timing and explicit overall volume',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'moshu-clarity-'));t.after(()=>rm(directory,{recursive:true,force:true,maxRetries:5,retryDelay:50}));
  const source=join(directory,'private-original.wav'),output=join(directory,'clear.wav'),input=wav([-12,-35,-65,-Infinity]);await writeFile(source,input);
  const result=await enhanceSpeechClarity({inputPath:source,outputPath:output,format:'wav'}),saved=await readFile(output),audio=pcm(saved),original=pcm(input);
  assert.equal(result.version,'clarity-v2');assert.equal(result.bytes,saved.length);assert.equal(result.durationSeconds,4);assert.equal(audio.samples,original.samples);
  const loud=rms(audio,.3,.8),quiet=rms(audio,1.3,1.8),noise=rms(audio,2.6,2.9),originalQuiet=rms(original,1.3,1.8);
  assert.ok(loud-quiet>=7&&loud-quiet<=14,`delivery contrast should remain audible, received ${loud-quiet}dB`);
  assert.ok(quiet-originalQuiet>=9,`quiet delivery should be lifted, received ${quiet-originalQuiet}dB`);
  assert.ok(noise-rms(original,2.6,2.9)<2,'very low noise must not be substantially raised');
  assert.equal(rms(audio,3.3,3.9),-Infinity,'digital silence stays silent');
  let zeroCrossings=0;for(let i=Math.round(.3*rate);i<Math.round(.8*rate);i++)if(audio.bytes.readInt16LE((i-1)*2)<=0&&audio.bytes.readInt16LE(i*2)>0)zeroCrossings++;
  assert.ok(Math.abs(zeroCrossings-220)<=1,'pitch and temporal content stay unchanged');
  assert.deepEqual(await readFile(source),input,'source audio must remain byte-for-byte unchanged');
  const quieterSource=join(directory,'quiet-original.wav'),quieterOutput=join(directory,'quiet-output.wav');await writeFile(quieterSource,wav([-12,-35,-65,-Infinity],1,-6));
  await enhanceSpeechClarity({inputPath:quieterSource,outputPath:quieterOutput,format:'wav',volume:-6});const quieter=pcm(await readFile(quieterOutput));
  assert.ok(Math.abs((rms(quieter,.3,.8)-loud)+6)<.3,'explicit -6dB overall setting must remain -6dB');
  assert.ok(Math.abs((rms(quieter,1.3,1.8)-quiet)+6)<.5,'explicit -6dB also applies to the enhanced quiet portion');
});

test('speech clarity supports MP3 and refuses invalid containers without exposing paths or leaving outputs',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'moshu-clarity-invalid-'));t.after(()=>rm(directory,{recursive:true,force:true,maxRetries:5,retryDelay:50}));
  const source=join(directory,'source.wav');await writeFile(source,wav([-20]));const mp3=join(directory,'result.mp3');
  const result=await enhanceSpeechClarity({inputPath:source,outputPath:mp3,format:'mp3'});const bytes=await readFile(mp3);
  assert.equal(result.format,'mp3');assert.ok(bytes.length>1000);assert.equal(bytes[0],0xff);assert.equal(bytes[1]&0xe0,0xe0);
  const cases=[Buffer.from('not audio'),wav([-20]).subarray(0,12),wav([-20]).subarray(0,44),wav([-20]).subarray(0,100)];
  for(const [index,data] of cases.entries()) {
    const bad=join(directory,'private-invalid-'+index+'.wav'),out=join(directory,'invalid-output-'+index+'.wav');await writeFile(bad,data);
    await assert.rejects(enhanceSpeechClarity({inputPath:bad,outputPath:out,format:'wav'}),error=>!error.message.includes(directory)&&!error.message.includes('private-invalid')&&/音频/.test(error.message));
    await absent(out);
  }
});

test('speech clarity enforces byte limits and cancellation and never overwrites source or an existing output',async t=>{
  const directory=await mkdtemp(join(tmpdir(),'moshu-clarity-stop-'));t.after(()=>rm(directory,{recursive:true,force:true,maxRetries:5,retryDelay:50}));
  const source=join(directory,'source.wav');await writeFile(source,wav([-20],120));
  const tooLarge=join(directory,'limit.wav');await assert.rejects(enhanceSpeechClarity({inputPath:source,outputPath:tooLarge,format:'wav',maxBytes:1024}),{code:'SPEECH_AUDIO_TOO_LARGE'});await absent(tooLarge);
  const existing=join(directory,'preserved.wav');await writeFile(existing,'existing-user-content');
  await assert.rejects(enhanceSpeechClarity({inputPath:source,outputPath:existing,format:'wav'}));assert.equal(await readFile(existing,'utf8'),'existing-user-content');
  const sourceBefore=await stat(source);await assert.rejects(enhanceSpeechClarity({inputPath:source,outputPath:source,format:'wav'}));assert.equal((await stat(source)).size,sourceBefore.size);
  const pre=new AbortController();pre.abort();const preOut=join(directory,'pre-abort.wav');await assert.rejects(enhanceSpeechClarity({inputPath:source,outputPath:preOut,format:'wav',signal:pre.signal}),{name:'AbortError'});await absent(preOut);
  const controller=new AbortController(),cancelOut=join(directory,'cancel.wav');
  const pending=enhanceSpeechClarity({inputPath:source,outputPath:cancelOut,format:'wav',signal:controller.signal});
  // Attach the rejection handler before aborting so no rejected promise is left
  // temporarily unobserved while waiting for the process to begin writing.
  const rejected=assert.rejects(pending,{name:'AbortError'});
  let started=false;for(let i=0;i<300;i++){try{if((await stat(cancelOut)).size>4096){started=true;break;}}catch{}await delay(2);}
  assert.ok(started,'fixture must exercise cancellation after FFmpeg starts writing');controller.abort();await rejected;await absent(cancelOut);
});
