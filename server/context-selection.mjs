// Local lexical selection is transparent and requires no embedding service.
export function selectDocument(text, query = '', budget = 45000) {
  const lines=String(text).split('\n');
  if (text.length <= budget) return {text,ranges:[{from:1,to:lines.length}],totalLines:lines.length,totalCharacters:text.length,selectedCharacters:text.length,complete:true};
  const chunks=[],chunkSize=Math.max(1,Math.min(2400,budget)); let current='', from=1;
  lines.forEach((line,index)=>{
    if (current.length+line.length+1>chunkSize && current) { chunks.push({text:current,from,to:index}); current='';from=index+1; }
    current+=(current?'\n':'')+line;
  });
  if (current) chunks.push({text:current,from,to:lines.length});
  // Also split a long single line instead of keeping only the document prefix.
  const sections=chunks.flatMap(chunk=>chunk.text.length>chunkSize?Array.from({length:Math.ceil(chunk.text.length/chunkSize)},(_,i)=>({...chunk,text:chunk.text.slice(i*chunkSize,(i+1)*chunkSize)})):[chunk]);
  const words=[...new Set(query.toLowerCase().match(/[a-z0-9_-]{2,}|[\u4e00-\u9fff]{2,}/g)||[])];
  const terms=words.flatMap(word=>/^[\u4e00-\u9fff]+$/.test(word)?[word,...Array.from({length:word.length-1},(_,i)=>word.slice(i,i+2))]:[word]);
  const ranked=sections.map((chunk,index)=>({...chunk,index,score:terms.reduce((score,term)=>score+(chunk.text.toLowerCase().includes(term)?term.length:0),0)+(index===0||index===sections.length-1?.1:0)})).sort((a,b)=>b.score-a.score||a.index-b.index);
  let remaining=budget;const chosen=[];
  for (const chunk of ranked) { if (chunk.text.length>remaining) continue;chosen.push(chunk);remaining-=chunk.text.length; }
  chosen.sort((a,b)=>a.index-b.index);
  return {text:chosen.map(chunk=>`[原文第 ${chunk.from}–${chunk.to} 行]\n${chunk.text}`).join('\n\n'),ranges:chosen.map(({from,to})=>({from,to})),totalLines:lines.length,totalCharacters:text.length,selectedCharacters:budget-remaining,complete:false};
}
export function selectHistory(history, budget=28000) {
  const recent=history.slice(-26), early=history.slice(0,-26).filter(message=>message.role==='user'&&/必须|不要|不能|要求|预算|限制|始终|务必|仅限|始终|must|never|only|require/i.test(message.content)).slice(-12);
  const requirements=early.map(message=>({role:message.role,content:String(message.content).slice(0,Math.floor(Math.min(6000,budget/4)/Math.max(1,early.length)))}));
  let remaining=budget-requirements.reduce((sum,message)=>sum+message.content.length,0); const selected=[];
  for (const message of recent.reverse()) {
    const content=String(message.content||'').slice(0,Math.min(remaining,6000));
    if (!content) break; remaining-=content.length; selected.unshift({role:message.role,content});
  }
  selected.unshift(...requirements);
  return {messages:selected,totalMessages:history.length,selectedMessages:selected.length,limitCharacters:budget,complete:selected.length===history.length&&history.every((message,index)=>message.content===selected[index]?.content)};
}
