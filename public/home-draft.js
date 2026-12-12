// Files waiting for a project stay in this browser. No provider receives them.
const database = new Promise((resolve,reject)=>{
  const request=indexedDB.open('moshu-home-draft',1);
  request.onupgradeneeded=()=>request.result.createObjectStore('drafts');
  request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
});
// An unavailable browser store must not produce an unhandled rejection at boot.
void database.catch(()=>{});
let pending=Promise.resolve();
export function saveHomeDraft(value) {
  const snapshot=structuredClone({...value,savedAt:Date.now()});
  pending=pending.catch(()=>{}).then(async()=>{
    const db=await database;return new Promise((resolve,reject)=>{const tx=db.transaction('drafts','readwrite');tx.objectStore('drafts').put(snapshot,'home');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});
  });
  return pending;
}
export async function readHomeDraft() {
  await pending.catch(()=>{});const db=await database;
  return new Promise((resolve,reject)=>{const request=db.transaction('drafts').objectStore('drafts').get('home');request.onsuccess=()=>resolve(request.result||null);request.onerror=()=>reject(request.error);});
}
export function clearHomeDraft(requestId) {
  if(!requestId)return saveHomeDraft({text:'',attachments:[]});
  pending=pending.catch(()=>{}).then(async()=>{
    const db=await database;
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('drafts','readwrite'),store=tx.objectStore('drafts'),read=store.get('home');
      read.onsuccess=()=>{if(read.result?.pendingRequest?.id===requestId)store.delete('home');};
      tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
    });
  });
  return pending;
}
