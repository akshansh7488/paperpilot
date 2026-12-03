const cloudMode = new URLSearchParams(location.search).get('workspace') === 'cloud';
let books = {files:[],entries:[]};
let revision = null;
let writing = false;
let dirty = false;
let conflict = false;
function cloudStatus(message) { document.querySelector('#cloudStatus').textContent=message; }
async function saveCloud() {
  if (writing || conflict || revision===null) return;
  writing=true;
  try {
    while(dirty) {
      dirty=false;
      cloudStatus('Saving to your account…');
      const response=await fetch('/api/workspace',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,records:state.documents,books})});
      const body=await response.json();
      if(!response.ok) {conflict=response.status===409;throw Error(body.error || 'Save failed.');}
      revision=body.revision;
    }
    cloudStatus('Saved to your account');
  } catch(error) {dirty=true;cloudStatus('Unsaved changes · '+error.message);}
  finally {writing=false;}
}
async function openCloud() {
  const shell=document.querySelector('.app-shell');
  shell.inert=true;
  const banner=document.querySelector('#cloudBar');
  banner.hidden=false;
  try {
    const response=await fetch('/api/workspace',{cache:'no-store'});
    if(response.status===401){location.replace('/account');return;}
    if(!response.ok) throw Error('Could not load your records.');
    const body=await response.json();
    state.documents=body.records;
    books=body.books;
    revision=body.revision;
    document.querySelector('#accountLabel').textContent=body.email || 'Cloud workspace';
    cloudStatus('Saved to your account');
    render();
    shell.inert=false;
  }catch {cloudStatus('Cloud workspace unavailable. Reload to try again.');}
}
window.addEventListener('beforeunload',event=>{if(dirty || writing){event.preventDefault();event.returnValue='';}});
window.addEventListener('pageshow',event=>{if(cloudMode && event.persisted) location.reload();});
const monthInput=document.querySelector('#closeMonth');
monthInput.onchange=renderClose;
function monthReview() {
  const rows=state.documents.filter(r=>r.date.startsWith(monthInput.value+'-'));
  const counts=new Map();
  const key=r=>JSON.stringify([r.vendor.trim().toLowerCase(),r.date,r.amount,r.flow||'expense']);
  for(const r of rows) counts.set(key(r),(counts.get(key(r))||0)+1);
  return rows.map(r=>({r,pending:r.status==='pending' && r.flow!=='income',duplicate:counts.get(key(r))>1}));
}
function renderClose() {
  if(!monthInput.value) monthInput.value=state.documents.map(r=>r.date.slice(0,7)).sort().pop() || new Date().toISOString().slice(0,7);
  const rows=monthReview(), pending=rows.filter(i=>i.pending), suspects=rows.filter(i=>i.duplicate);
  document.querySelector('#closeSummary').textContent=rows.length+' records · '+rupees(pending.reduce((n,i)=>n+i.r.amount,0))+' in pending bills · '+suspects.length+' possible duplicate entries';
  const list=document.querySelector('#closeIssues');
  list.replaceChildren(...rows.filter(i=>i.pending||i.duplicate).slice(0,50).map(i=>{
    const item=document.createElement('li');
    item.textContent=[i.r.date,i.r.vendor,rupees(i.r.amount),i.pending?'Pending bill':'',i.duplicate?'Matches vendor, date, amount and flow':''].filter(Boolean).join(' · ');
    return item;
  }));
  document.querySelector('#closeExport').disabled=!rows.length;
}
document.querySelector('#closeExport').onclick=()=>{
  const rows=monthReview().map(({r,pending,duplicate})=>[r.date,r.vendor,r.category,r.flow||'expense',r.amount,r.status,pending?'Pending bill':'',duplicate?'Review matching entries':'']);
  const csv=[['Date','Vendor','Category','Flow','Amount INR','Status','Bill review','Duplicate review'],...rows].map(row=>row.map(value=>{
    const s=String(value);
    return '"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"';
  }).join(',')).join('\r\n');
  download('paperpilot-handoff-'+monthInput.value+'.csv',csv,'text/csv');
};
