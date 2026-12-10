import fs from 'node:fs';
const B='http://localhost:3000/api/v1'; let cookie='';
const call=async(m,p,body)=>{const r=await fetch(B+p,{method:m,headers:{'X-Requested-With':'XMLHttpRequest','Content-Type':'application/json',cookie},body:body?JSON.stringify(body):undefined});const sc=r.headers.getSetCookie();if(sc.length)cookie=sc.map(c=>c.split(';')[0]).join('; ');return r.json()};
await call('POST','/auth/login',{email:'admin@cybersentinel.local',password:'Sentinel-Admin-2027!'});
const summary=(await call('GET','/dashboard/summary')).data;
const list=(await call('GET','/alerts?limit=20&sortBy=firstSeen&sortOrder=desc')).data;
const alerts=[];
for(const a of list){const d=(await call('GET','/alerts/'+a._id)).data;
  alerts.push({id:a._id,title:a.title,severity:a.severity,status:a.status,rule:d.ruleId?.name,firstSeen:a.firstSeen,lastSeen:a.lastSeen,
   eventCount:d.eventIds.length,
   evidence:d.eventIds.slice(0,60).map(e=>({t:e.timestamp,type:e.eventType,user:e.username,ip:e.sourceIp,host:e.hostname,msg:e.message})),
   description:a.description});}
const trendsHour=(await call('GET','/dashboard/trends?metric=events&interval=day')).data;
const evStats=(await call('GET','/imports/events/stats?groupBy=day')).data;
const incidents=(await call('GET','/incidents')).data;
fs.writeFileSync('data.json',JSON.stringify({generatedFrom:'live API, e2e database',summary,alerts,trendsDay:trendsHour,eventStats:evStats,incidents:incidents.map(i=>({title:i.title,status:i.status,severity:i.severity,createdAt:i.createdAt}))},null,1));
console.log(JSON.stringify({alerts:alerts.map(a=>[a.severity,a.status,a.title,a.eventCount,a.firstSeen]),summary:summary.summary,trends:trendsHour.dates?.length,ev:evStats.overTime?.length}));
