(function(root,factory){const v=factory();if(typeof module==='object'&&module.exports)module.exports=v;else root.REXBOQ=v})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const str=x=>String(x??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,' ').trim();
const norm=x=>str(x).toLowerCase().replace(/[\s_\-\/]+/g,' ').replace(/[^a-z0-9 ]/g,'').trim();
const labels={description:['description','item description','product description','material description','particulars','item','product','material item','item name','product name','details','scope','part description'],quantity:['qty','quantity','approx qty','required qty','required quantity','qnty','quantities','total qty','nos qty'],unit:['unit','uom','u o m','units','unit of measure','measure'],size:['size','dia','diameter','dimension','dimensions','nominal size','nb','nps','od','pipe size'],material:['material','grade','material grade','moc','m o c','spec material'],rating:['rating','pressure','pressure class','class','schedule','sch','pressure schedule','class schedule','pressure rating','wall thickness','specification','spec','technical specification'],remarks:['remarks','remark','notes','note','comments','comment','description remarks','requirements'],num:['sr','s no','sr no','item no','line no','serial no','no','serial','item number','line','ref']};
function key(v){let s=norm(v);for(const [k,a] of Object.entries(labels))if(a.includes(s))return k;return null}
function header(row){const map={};row.forEach((x,i)=>{let k=key(x);if(k&&map[k]===undefined)map[k]=i});return map.description!==undefined&&(map.quantity!==undefined||map.unit!==undefined||map.size!==undefined||map.material!==undefined||map.rating!==undefined)?map:null}
function parseDelimited(s){let lines=[],row=[],cell='',quote=false;const d=s.includes('\t')?'\t':detectDelimiter(s);for(let i=0;i<s.length;i++){let c=s[i];if(c==='"'){if(quote&&s[i+1]==='"'){cell+='"';i++}else if(quote||cell==='')quote=!quote;else cell+='"';}else if(c===d&&!quote){row.push(cell);cell=''}else if((c==='\n'||c==='\r')&&!quote){if(c==='\r'&&s[i+1]==='\n')i++;row.push(cell);lines.push(row);row=[];cell=''}else cell+=c}if(quote)throw Error('A quoted CSV field is not closed. Check the pasted or uploaded data.');if(row.length||cell){row.push(cell);lines.push(row)}return lines}
function detectDelimiter(s){const l=s.split(/\r?\n/).slice(0,12);let count=c=>Math.max(0,...l.map(x=>x.split(c).length-1));return count(';')>count(',')?';':','}
function quantity(x){const s=str(x).replace(/,/g,'');if(!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(s))return '';const n=Number(s);return Number.isFinite(n)&&n>0&&n<=1e9?s:''}
function freeQty(desc){let q=desc.match(/(?:\b(?:qty|quantity)\s*[:=]?\s*)(\d+(?:\.\d+)?)\s*(pcs?|pieces?|nos?|sets?|m(?:etres?|eters?)?|ft|feet|kg|tons?|lengths?|lot)?\b/i);if(!q)q=desc.match(/(?:^|\s)(\d+(?:\.\d+)?)\s+(pcs?|pieces?|nos?|sets?|m(?:etres?|eters?)?|ft|feet|kg|tons?|lengths?|lot)\s*$/i);return q?{qty:quantity(q[1]),unit:str(q[2])}:{qty:'',unit:''}}
function parseMatrix(matrix,source,options={}){const out=[],warnings=[];let map=null,found=false,previous=null;for(let i=0;i<matrix.length;i++){const row=matrix[i].map(str);if(!row.some(Boolean))continue;const h=header(row);if(h){map=h;found=true;previous=null;continue}if(!map){if(matrix.slice(0,Math.min(matrix.length,30)).some(header)){warnings.push('Preamble row '+(i+1)+' not treated as a line item.');continue}const raw=row.filter(Boolean).join(' | ');const f=freeQty(raw);out.push({description:raw,qty:f.qty,unit:f.unit,size:'',material:'',rating:'',remarks:'',raw,source:source+' · row '+(i+1),rowKey:source+'|'+(i+1),parseNote:'No recognized column header. Verify this line.'});continue}
const get=k=>map[k]===undefined?'':row[map[k]]||'';let description=get('description'),raw=row.filter(Boolean).join(' | ');const values={qty:quantity(get('quantity')),unit:get('unit'),size:get('size'),material:get('material'),rating:get('rating'),remarks:get('remarks')};const other=row.filter((x,j)=>x&&!Object.values(map).includes(j));if(other.length)values.remarks=[values.remarks,...other].filter(Boolean).join(' | ');if(!description){if(!raw)continue;description=raw;values.remarks=[values.remarks,'Description column was blank; original row preserved.'].filter(Boolean).join(' ')}
const onlyDesc=Object.entries(values).every(([k,v])=>!v)&&!get('quantity')&&!get('num');
if(options.pdf&&onlyDesc&&previous&&/^[a-z(]/.test(description)&&description.split(/\s+/).length<=3&&previous.qty){previous.description+=' '+description;previous.raw+=' | '+raw;previous.parseNote=(previous.parseNote?previous.parseNote+' ':'')+'Possible wrapped description joined from the next PDF row; verify.';continue}
const parseNote=get('quantity')&&!values.qty?'Quantity not recognized; original value: '+get('quantity')+'.':!get('quantity')?'No quantity supplied.':'';
let item={description,...values,raw,source:source+' · row '+(i+1),rowKey:source+'|'+(i+1),parseNote};out.push(item);previous=item}
return{lines:out,warnings,headerFound:found}}
function pdfMatrix(items){const lines=[];for(const item of items){if(!item.str||!item.transform)continue;const x=item.transform[4],y=item.transform[5];let l=lines.find(v=>Math.abs(v.y-y)<3);if(!l){l={y,parts:[]};lines.push(l)}l.parts.push({x,text:str(item.str),w:item.width||0})}lines.sort((a,b)=>b.y-a.y);let columns=null;const matrix=[];for(const l of lines){const p=l.parts.sort((a,b)=>a.x-b.x).filter(x=>x.text);if(!p.length)continue;const single=p.length===1?p[0].text:'';
const split=single.split(/\s{2,}|\t/).filter(Boolean);if(!columns&&split.length>1&&header(split)){columns=null;matrix.push(split);continue}
let names=p.map(x=>x.text),m=header(names);if(m){columns=p.map(v=>v.x);matrix.push(names);continue}
if(columns){let cells=Array(columns.length).fill('');for(const v of p){let best=0;for(let j=1;j<columns.length;j++){if(v.x>=columns[j]-5)best=j;else break}cells[best]+=(cells[best]?' ':'')+v.text}matrix.push(cells)}
else if(split.length>1)matrix.push(split);else matrix.push([p.map(v=>v.text).join(' ')]);}
return matrix}
const patterns=[
['dairy-tubes',/\b(?:dairy|milk)\b.*\b(?:tube|tubing|pipe|fitting)s?\b|\b(?:tube|tubing)\b.*\bdairy\b/],
['threaded-valves',/\b(?:ss|stainless(?: steel)?)\b.*\bthread(?:ed)?\b.*\bvalves?\b|\bthread(?:ed)?\b.*\b(?:ss|stainless(?: steel)?)\b.*\bvalves?\b/],
['threaded-fittings',/\b(?:ss|stainless(?: steel)?)\b.*\bthread(?:ed)?\b.*\bfittings?\b/],
['steam-traps',/\bsteam\s*traps?\b/],
['pressure-valves',/\bpressure reduc(?:ing|tion)\b|\b(?:prv|pressure gauge)s?\b/],
['boiler-tubes',/\bboiler\b.*\b(?:tubes?|pipes?)\b/],
['expansion-bellows',/\bexpansion\s+(?:joint|bellows)s?\b|\bbellows\b/],
['forged-flanges',/\bforged\b.*\bflanges?\b|\b(?:weld neck|slip on|socket weld|blind|rtj)\b.*\bflanges?\b/],
['flanged-valves',/\bflanged\b.*\bvalves?\b|\bvalves?\b.*\bflanged\b/],
['forged-valves',/\bforged\b.*\b(?:valves?|fittings?)\b/],
['butt-weld',/\b(?:carbon steel|cs)\b.*\b(?:butt weld|buttweld|bw)\b.*\b(?:fittings?|elbows?|tees?|reducers?|bends?|caps?)\b|\bbutt weld\b.*\b(?:elbows?|tees?|reducers?|fittings?)\b/],
['sanitary-pvc',/\b(?:upvc|pvc|galvanized iron|gi pipe)\b.*\b(?:pipe|fitting|valve)s?\b/],
['sanitary',/\bsanitary\b.*\b(?:fitting|range|valve|component)s?\b/],
['ss-pipe',/\b(?:ss|stainless(?: steel)?)\b.*\b(?:pipes?|fittings?|tubes?)\b/],
['ms-cs-pipe',/\b(?:mild steel|carbon steel|ms|cs)\b.*\b(?:pipes?|fittings?)\b/]];
function findMatch(line,catalog){const text=norm([line.description,line.material].join(' '));const m=patterns.find(([id,re])=>re.test(text)&&catalog.some(p=>p.id===id));if(m)return{id:m[0],confidence:'high',evidence:'Specific catalogue phrase matched: '+catalog.find(p=>p.id===m[0]).name};
const named=catalog.filter(p=>norm(p.name)&&text.includes(norm(p.name)));if(named.length===1)return{id:named[0].id,confidence:'high',evidence:'Catalogue name matched'};
return{id:'',confidence:'unmatched',evidence:'No reliable catalogue match. Keep as a custom RFQ line or select a verified catalogue category.'}}
return{parseDelimited,parseMatrix,pdfMatrix,findMatch,header,key,quantity,freeQty,norm};
});
