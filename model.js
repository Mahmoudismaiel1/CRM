(function(g){
const round=x=>Math.round((x+Number.EPSILON)*100)/100;
const day=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const num=v=>Number(v)||0;
const eligible=r=>r.request&&r.status==='مكتمل'&&/^\d{4}-\d{2}-\d{2}$/.test(r.closed)&&num(r.paid)>0;
function incentive(r){if(r.sector==='متقاعد')return 200;const s=num(r.score);if(!['مدني','عسكري'].includes(r.sector)||s<531||s>850)return 0;const t=s<=590?0:s<=670?1:s<=710?2:3;const rate=r.product==='شخصي'?[.01,.015,.01,.005]:r.product==='متناهي الصغر'?[.025,.03,.035,.02]:[0,0,0,0];return round(num(r.paid)*rate[t]);}
function goal(m,goals){return Object.hasOwn(goals,m)?goals[m]:{target:m==='2026-11'?600000:1200000,rate:.7};}
function accepted(rows){const seen=new Set();return rows.filter(r=>{if(!eligible(r)||seen.has(r.request))return false;seen.add(r.request);return true;});}
function workdays(m,now){const [y,j]=m.split('-').map(Number), end=new Date(y,j,0), start=new Date(y,j-1,1), today=new Date(now.getFullYear(),now.getMonth(),now.getDate());if(start<today)start.setTime(+today);let n=0;while(start<=end){if(![5,6].includes(start.getDay()))n++;start.setDate(start.getDate()+1);}return n;}
function metrics(rows,goals,m,now=new Date()){const {target,rate}=goal(m,goals), done=accepted(rows).filter(r=>r.closed.startsWith(m+'-')),actual=round(done.reduce((s,r)=>s+num(r.paid),0)), potential=round(done.reduce((s,r)=>s+incentive(r),0)), threshold=round(target*rate), left=Math.max(0,round(target-actual)), thresholdLeft=Math.max(0,round(threshold-actual)), days=workdays(m,now), pipeline=round(rows.filter(r=>['في الائتمان','توقيع العقود'].includes(r.status)).reduce((s,r)=>s+num(r.expected),0));return {target,rate,actual,potential,threshold,left,thresholdLeft,days,pipeline,required:days?round(left/days):0,requiredThreshold:days?round(thresholdLeft/days):0,achievement:target?actual/target:0,incentives:target>0&&actual>=threshold?potential:0,complete:done.length};}
g.CrmModel={day,num,round,eligible,incentive,goal,metrics};if(typeof module!=='undefined')module.exports=g.CrmModel;
})(globalThis);
