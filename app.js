'use strict';
const $=id=>document.getElementById(id), M=CrmModel, KEY='mahmoud-crm-local-v1', today=()=>M.day(new Date()), dateRE=/^\d{4}-\d{2}-\d{2}$/, monthRE=/^\d{4}-\d{2}$/;
const statuses=['جديد','في الائتمان','توقيع العقود','مكتمل','مرفوض','مؤجل','غير مؤهل حالياً'];
const fields=[
 ['name','اسم العميل','text'],['identity','رقم الهوية','text'],['phone','رقم الجوال','tel'],['request','رقم الطلب','text'],['sector','القطاع',['عسكري','مدني','متقاعد','قطاع خاص','أخرى']],['product','نوع التمويل',['شخصي','متناهي الصغر']],['score','سكور سمة','number'],['nationality','الجنسية','text'],['employer','جهة العمل','text'],['salary','الراتب','number'],['created','تاريخ الإضافة','date'],['status','الحالة',statuses],['expected','التمويل المتوقع','number'],['paid','المبلغ المنفذ','number'],['closed','تاريخ التنفيذ','date'],['reason','سبب الرفض أو التأجيل','text'],['eligibleDate','تاريخ الأهلية','date'],['next','المتابعة القادمة','date'],['source','المصدر','text'],['notes','ملاحظات','textarea']
];
const txt=v=>v==null?'':String(v), digits=v=>txt(v).replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/[۰-۹]/g,c=>c.charCodeAt(0)-1776);
const money=v=>new Intl.NumberFormat('ar-SA',{maximumFractionDigits:2}).format(v)+' ر.س';
const pct=v=>new Intl.NumberFormat('ar-SA',{style:'percent',maximumFractionDigits:2}).format(v);
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const blank=()=>({schema:1,rows:[],goals:{}});
let db=blank(), readFailed=false;
function validated(x){if(!x||x.schema!==1||!Array.isArray(x.rows)||x.rows.length>15000||!x.goals||typeof x.goals!=='object'||Array.isArray(x.goals))throw Error('ملف النسخة غير صالح.');
 const ids=new Set();
 const rows=x.rows.map(raw=>{if(!raw||typeof raw!=='object')throw Error('بيانات طلب غير صالحة.');
 const r={}; for(const [k,,type] of fields){const s=txt(raw[k]);if(s.length>4000||(type==='date'&&s&&!dateRE.test(s))||(type==='number'&&s&&(!Number.isFinite(Number(s))||Number(s)<0)))throw Error('بيانات طلب غير صالحة.');r[k]=s;}
 if(!r.name&&!r.request)throw Error('طلب بدون اسم ورقم.');
 let id=txt(raw.id).slice(0,80);if(!id||ids.has(id))id=uid();ids.add(id);r.id=id;
 r.follow=Array.isArray(raw.follow)?raw.follow.slice(0,1000).map(f=>({date:txt(f?.date).slice(0,10),note:txt(f?.note).slice(0,1000)})):[];
 return r;});
 const goals={};for(const [k,g] of Object.entries(x.goals)){if(!monthRE.test(k)||!g||!Number.isFinite(g.target)||g.target<=0||!Number.isFinite(g.rate)||g.rate<=0||g.rate>1)throw Error('بيانات تارقت غير صالحة.');goals[k]={target:g.target,rate:g.rate};}
 return {schema:1,rows,goals};}
try{const raw=localStorage.getItem(KEY);if(raw)db=validated(JSON.parse(raw));}catch{readFailed=true;}
function say(s){$('message').textContent=s;}
function save(next){try{localStorage.setItem(KEY,JSON.stringify(next));db=next;readFailed=false;return true;}catch{say('تعذّر حفظ التغييرات على الجهاز. سجلك السابق لم يتغير.');return false;}}
function el(tag,value,cls=''){const e=document.createElement(tag);if(cls)e.className=cls;if(value!=null)e.textContent=value;return e;}
function section(id){for(const k of ['dashboard','records','settings'])$(k).hidden=k!==id;document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tab===id)));if(id==='records')renderList();}
for(const b of document.querySelectorAll('[data-tab]'))b.onclick=()=>section(b.dataset.tab);
$('month').value=today().slice(0,7);
const month=()=>$('month').value||today().slice(0,7);
$('month').onchange=render;
function render(){
 const mo=month(), a=M.metrics(db.rows,db.goals,mo);
 $('actual').textContent=money(a.actual);$('progress').value=Math.min(100,a.achievement*100);$('achievement').textContent=pct(a.achievement)+' إنجاز';$('goal').textContent='التارقت '+money(a.target);
 const cards=[['المتبقي للتارقت',money(a.left)],['حد الحوافز '+pct(a.rate),money(a.threshold)],['المتبقي لحد الحوافز',money(a.thresholdLeft)],['فرص قائمة',money(a.pipeline)],['المطلوب يومياً للتارقت',a.days?money(a.required):'لا توجد أيام متبقية'],['المطلوب يومياً لحد الحوافز',a.days?money(a.requiredThreshold):'لا توجد أيام متبقية'],['الحوافز المحتسبة',money(a.potential)],['الحوافز المستحقة في الحسبة',money(a.incentives)],['أيام العمل المتبقية',String(a.days)],['الطلبات المكتملة المحتسبة',String(a.complete)]];
 $('metrics').replaceChildren(...cards.map(([k,v])=>{const d=el('div',null,'tile');d.append(el('span',k),el('b',v));return d;}));
 const t=el('table'), h=el('tr');for(const label of ['الشهر','التارقت','التنفيذ','الإنجاز','الحوافز المستحقة'])h.append(el('th',label));t.append(h);
 let annualTarget=0,annualActual=0,annualIncentives=0;
 for(let i=1;i<=12;i++){const y=mo.slice(0,4),r=M.metrics(db.rows,db.goals,y+'-'+String(i).padStart(2,'0'));annualTarget+=r.target;annualActual+=r.actual;annualIncentives+=r.incentives;const tr=el('tr');for(const v of [new Intl.DateTimeFormat('ar-SA',{month:'long',calendar:'gregory'}).format(new Date(Number(y),i-1,1)),money(r.target),money(r.actual),pct(r.achievement),money(r.incentives)])tr.append(el('td',v));t.append(tr);}
 const total=el('tr');for(const v of ['الإجمالي',money(annualTarget),money(annualActual),pct(annualTarget?annualActual/annualTarget:0),money(annualIncentives)])total.append(el('th',v));t.append(total);
 $('year').replaceChildren(t);if(!$('records').hidden)renderList();
}
for(const [id,description,type] of fields){
 const label=el('label',description), input=el(Array.isArray(type)?'select':type==='textarea'?'textarea':'input');
 input.name=id;input.id='field-'+id;if(Array.isArray(type)){input.append(new Option('اختر',''));for(const v of type)input.append(new Option(v,v));}else if(type!=='textarea')input.type=type;
 if(type==='number'){input.min='0';input.step=id==='score'?'1':'.01';if(id==='score')input.max='850';}else if(type!=='date'&&!Array.isArray(type)){input.maxLength=type==='textarea'?4000:250;if(['phone','identity','request'].includes(id))input.inputMode='numeric';}
 if(id==='name'||id==='status')input.required=true;if(type==='textarea')label.classList.add('wide');label.append(input);$('fields').append(label);
}
$('filter').append(new Option('كل الحالات',''),...statuses.map(s=>new Option(s,s)));
let limit=50, editing=null;
$('search').oninput=$('filter').onchange=()=>{limit=50;renderList();};$('more').onclick=()=>{limit+=50;renderList();};
function hint(r){if(r.status==='مكتمل')return '';if(r.status==='غير مؤهل حالياً'&&r.eligibleDate&&r.eligibleDate<=today())return 'إعادة فحص الأهلية';if(!r.next)return 'بدون موعد متابعة';return r.next<today()?'متابعة متأخرة':r.next===today()?'متابعة اليوم':'المتابعة '+r.next;}
function renderList(){
 const q=digits($('search').value).trim().toLowerCase(), status=$('filter').value, counts=new Map();
 for(const r of db.rows)if(r.request)counts.set(r.request,(counts.get(r.request)||0)+1);
 const rows=db.rows.filter(r=>(!status||r.status===status)&&(!q||[r.name,r.request,r.phone,r.identity].some(v=>digits(v).toLowerCase().includes(q)))).reverse();
 $('results').textContent=rows.length?rows.length+' طلب':'لا توجد طلبات مطابقة';$('more').hidden=rows.length<=limit;
 $('list').replaceChildren(...rows.slice(0,limit).map(r=>{const a=el('article'), b=el('button',null);b.type='button';b.append(el('strong',r.name||'بدون اسم'),el('span',[r.request?'#'+r.request:'',r.sector,r.status,r.paid?money(M.num(r.paid)):''].filter(Boolean).join(' · '),'rowmeta'));const msg=[hint(r),counts.get(r.request)>1?'رقم طلب مكرر':null].filter(Boolean).join(' · ');if(msg)b.append(el('span',msg,'rowmeta'));b.onclick=()=>openOrder(r);a.append(b);return a;}));
}
function openOrder(r){
 editing=r?.id||null;$('order').reset();
 $('formTitle').textContent=r?'تعديل الطلب':'طلب جديد';$('remove').hidden=!r;$('formIssue').textContent='';
 for(const [k,,type] of fields){const f=$('field-'+k);if(Array.isArray(type))for(const o of [...f.options])if(o.dataset.legacy)o.remove();const v=txt(r?.[k]??(k==='status'?'جديد':k==='created'?today():''));
 if(Array.isArray(type)&&v&&![...f.options].some(o=>o.value===v)){const o=new Option(v,v);o.dataset.legacy='1';f.append(o);}f.value=v;}
 $('followArea').hidden=!r;$('followLog').replaceChildren(...(r?.follow||[]).slice(-10).map(f=>el('p',f.date+' · '+f.note)));
 $('editor').showModal();
}
$('add').onclick=()=>openOrder();
$('field-status').onchange=()=>{if($('field-status').value==='مكتمل'&&!$('field-closed').value)$('field-closed').value=today();};
$('order').onsubmit=e=>{
 e.preventDefault();const old=db.rows.find(x=>x.id===editing), r={id:editing||uid(),follow:[...(old?.follow||[])]};
 for(const [k] of fields){const v=$('field-'+k).value.trim();r[k]=['identity','phone','request','score'].includes(k)?digits(v):v;}
 if(!r.name){$('formIssue').textContent='أدخل اسم العميل.';return;}
 if(r.status==='مكتمل'&&!M.eligible(r)){$('formIssue').textContent='لإكمال الطلب أدخل رقم الطلب وتاريخ التنفيذ ومبلغاً منفذاً أكبر من صفر.';return;}
 if(r.request&&db.rows.some(x=>x.id!==editing&&x.request===r.request)&&!confirm('رقم الطلب موجود. سيُحسب التنفيذ المكتمل مرة واحدة فقط. هل تحفظه؟'))return;
 const note=$('followNote').value.trim();if(note)r.follow.push({date:today(),note});
 const rows=old?db.rows.map(x=>x.id===editing?r:x):[...db.rows,r];
 if(save({...db,rows})){$('editor').close();say('تم حفظ الطلب على هذا الجهاز.');render();}else $('formIssue').textContent='ما اتسجل التغيير؛ الحفظ المحلي غير متاح.';
};
$('remove').onclick=()=>{if(confirm('حذف هذا الطلب من سجل هذا الجهاز؟')&&save({...db,rows:db.rows.filter(x=>x.id!==editing)})){$('editor').close();say('تم حذف الطلب.');render();}};
$('editGoal').onclick=()=>{const g=M.goal(month(),db.goals);$('goalAmount').value=g.target;$('goalRate').value=M.round(g.rate*100);$('goalDialog').showModal();};
$('goalForm').onsubmit=e=>{e.preventDefault();const goals={...db.goals,[month()]:{target:Number($('goalAmount').value),rate:Number($('goalRate').value)/100}};if(save({...db,goals})){$('goalDialog').close();say('تم تعديل تارقت هذا الشهر فقط.');render();}else alert('تعذّر حفظ التارقت.');};
for(const b of document.querySelectorAll('[data-close]'))b.onclick=()=>$(b.dataset.close).close();
function download(body,name,mime){const u=URL.createObjectURL(new Blob([body],{type:mime})),a=el('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),10000);}
$('backup').onclick=()=>download(JSON.stringify(db),'CRM-Mahmoud-'+today()+'.json','application/json');
$('csv').onclick=()=>{const esc=(v,id)=>{let s=txt(v);if(/^[\s]*[=+@-]/.test(s)||(['identity','phone','request'].includes(id)&&/^0\d/.test(s)))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};download('\uFEFF'+[fields.map(([,n])=>esc(n)).join(','),...db.rows.map(r=>fields.map(([k])=>esc(r[k],k)).join(','))].join('\r\n'),'CRM-Mahmoud-'+today()+'.csv','text/csv;charset=utf-8');};
$('upload').onclick=()=>$('file').click();
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{if(f.size>15000000)throw Error('الملف أكبر من الحد المسموح.');const x=validated(JSON.parse(await f.text()));if((db.rows.length||Object.keys(db.goals).length||readFailed)&&!confirm('استعادة النسخة ستستبدل السجل والأهداف الموجودة على هذا الجهاز. هل تابعت بعد حفظ نسخة احتياطية؟'))return;
 if(save(x)){say('تم استيراد '+x.rows.length+' طلب وحفظها على هذا الجهاز.');if(x.rows.some(r=>r.closed.startsWith('2026-11-')))$('month').value='2026-11';section('dashboard');render();}
 }catch(err){say(err instanceof SyntaxError?'اختر ملف النسخة الاحتياطية بصيغة JSON.':err.message);}};
let promptEvent;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;$('install').hidden=false;});
$('install').onclick=async()=>{if(promptEvent){await promptEvent.prompt();promptEvent=null;$('install').hidden=true;}};
window.addEventListener('appinstalled',()=>{$('install').hidden=true;});
if('serviceWorker' in navigator && location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
render();if(readFailed)say('تعذّر فتح السجل المحفوظ. يمكنك استعادة نسخة احتياطية.');
