import test from 'node:test';
import assert from 'node:assert/strict';
import {readSourceMemory,saveSourceMemory,sourceChange,mapSourcePosition} from '../public/coding-memory.js';
import {offsetThroughDiff,formatterParser} from '../public/coding-format-map.js';
import {diagnosticSummary} from '../public/coding-diagnostics.js';

test('source updates map a selected line when lines are inserted before it',()=>{
  const previous='line one\nselected line\nlast line', next='intro\n'+previous;
  const change=sourceChange(previous,next),selected=previous.indexOf('selected');
  assert.deepEqual(change,{from:0,to:0,insert:'intro\n'});
  assert.equal(mapSourcePosition(selected,change,next.length),next.indexOf('selected'));
  assert.equal(sourceChange(previous,previous),null);
  const removal=sourceChange(previous,'line one\nlast line');
  assert.equal(mapSourcePosition(selected+5,removal,18),9);
});
test('reading journal isolates scopes, bounds growth, and excludes source text',()=>{
  const entries=new Map(),storage={getItem:k=>entries.get(k),setItem:(k,v)=>entries.set(k,v)};
  const memory=readSourceMemory('memory-test',storage);
  memory.branch='draft';memory.branches.draft={selected:'main.js',query:'main',folders:{src:true}};
  for(let i=0;i<120;i++)memory.files['draft:'+i+'.js']={anchor:i,head:i,at:i,scrollTop:i*10};
  saveSourceMemory('memory-test',memory,storage);
  assert.equal(Object.keys(memory.files).length,100);
  assert.equal(memory.files['draft:0.js'],undefined);
  assert.equal(JSON.parse([...entries.values()][0]).branches.draft.selected,'main.js');
  assert.equal(readSourceMemory('another-project',storage).branch,'source');
});
test('formatted whitespace maps selections to original source offsets in both directions',()=>{
  const changes=[{value:'<p>'},{value:'\n  ',added:true},{value:'hello'},{value:'\n',added:true},{value:'</p>'}];
  assert.equal(offsetThroughDiff(changes,6),3);
  assert.equal(offsetThroughDiff(changes,11),8);
  assert.equal(offsetThroughDiff(changes,4,false),7);
  assert.equal(formatterParser('index.html'),'html');
  assert.equal(formatterParser('app.py'),null);
});
test('delivery summary never equates a completed task with a passed check',()=>{
  assert.equal(diagnosticSummary({state:'done'}).passed,0);
  const summary=diagnosticSummary({checks:[{name:'JS',status:'failed'},{name:'JSON',status:'passed'},{name:'browser',status:'skipped'}],issues:[{path:'app.js',line:3,message:'Unexpected token'}]});
  assert.equal(summary.failed,1);assert.equal(summary.passed,1);assert.equal(summary.skipped,1);assert.equal(summary.issues[0].line,3);
});
