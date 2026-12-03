const ledgerForm=document.querySelector('#ledgerForm');
const partyFilter=document.querySelector('#partyFilter');
const currency=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
const partyKey=name=>name.trim().toLocaleLowerCase('en-IN');
ledgerForm.elements.date.valueAsDate=new Date();
function fitsWorkspace(records, nextBooks) {
  const size=new Blob([JSON.stringify({records,books:nextBooks,revision})]).size;
  if(size<=1500000) return true;
  showToast('This change exceeds the 1.5 MB account limit. Your existing history is kept.','error');
  return false;
}
function statement() {
  return books.entries.filter(e=>partyKey(e.party)===partyFilter.value).sort((a,b)=>a.date.localeCompare(b.date));
}
function renderStatement(){
  const rows=statement();
  const balance=rows.reduce((sum,e)=>sum+(e.direction==='gave'?e.paise:-e.paise),0);
  document.querySelector('#partyBalance').textContent=rows.length ? (balance>0?'To receive · ':balance<0?'To pay · ':'Settled · ')+currency.format(Math.abs(balance)/100) : 'No entries yet';
  document.querySelector('#partyEntries').replaceChildren(...rows.slice().reverse().map(e=>{
    const line=document.createElement('p');
    line.textContent=[e.date,e.direction==='gave'?'You gave':'You got',currency.format(e.paise/100),e.note].filter(Boolean).join(' · ');
    return line;
  }));
  document.querySelector('#partyExport').disabled=!rows.length;
}
function renderBooks(){
  const list=document.querySelector('#fileHistory');
  document.querySelector('#ledgerControls').hidden=!cloudMode;
  document.querySelector('#ledgerLogin').hidden=cloudMode;
  list.replaceChildren();
  if(!cloudMode || !books.files.length) list.textContent=cloudMode?'No CSV files archived yet.':'Sign in before importing to archive your original files.';
  for(const f of books.files){
    const line=document.createElement('p'),button=document.createElement('button');
    button.type='button';button.className='ghost-button';button.textContent='Download original';
    button.onclick=()=>download(f.name,Uint8Array.from(atob(f.bytes),c=>c.charCodeAt(0)),'text/csv');
    line.append(document.createTextNode(f.name+' · '+f.rows+' rows · '+f.date.slice(0,10)+' '),button);list.append(line);
  }
  const parties=new Map(books.entries.map(e=>[partyKey(e.party),e.party]));
  const previous=partyFilter.value;
  partyFilter.replaceChildren(...[...parties].sort((a,b)=>a[1].localeCompare(b[1])).map(([key,name])=>new Option(name,key)));
  if(parties.has(previous)) partyFilter.value=previous;
  document.querySelector('#knownParties').replaceChildren(...[...parties.values()].map(name=>new Option(name,name)));
  renderStatement();
}
partyFilter.onchange=renderStatement;
ledgerForm.onsubmit=event=>{
  event.preventDefault();
  const data=new FormData(ledgerForm),party=data.get('party').trim();
  if(!party){showToast('Enter a party name.','error');return;}
  const entry={party,date:data.get('date'),paise:Math.round(Number(data.get('amount'))*100),direction:data.get('direction'),note:data.get('note').trim()};
  const next={...books,entries:[...books.entries,entry]};
  if(!fitsWorkspace(state.documents,next)) return;
  books=next;persist();renderBooks();partyFilter.value=partyKey(party);renderStatement();
  ledgerForm.elements.amount.value='';ledgerForm.elements.note.value='';
};
document.querySelector('#partyExport').onclick=()=>{
  let balance=0;
  const data=statement().map(e=>{
    balance+=e.direction==='gave'?e.paise:-e.paise;
    return [e.party,e.date,e.direction,(e.paise/100).toFixed(2),(balance/100).toFixed(2),e.note];
  });
  const csv=[['Party','Date','Gave or got','Amount INR','Balance INR (+ receivable)','Note'],...data].map(row=>row.map((v,index)=>{
    const s=String(v),safe=([0,5].includes(index)&&/^\s*[=+@-]/.test(s)?"'":'')+s;
    return '"'+safe.replaceAll('"','""')+'"';
  }).join(',')).join('\r\n');
  download('paperpilot-party-statement.csv',csv,'text/csv');
};
