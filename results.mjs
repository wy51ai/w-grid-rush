// Keep the ten quickest three-lap finishes on this device. Times use the displayed hundredths.
const key='wedulab.grid-rush.results.v1'
const nameKey='wedulab.grid-rush.player.v1'
const limit=10
let races=[],volatile=false,playerName=''
const cleanName=value=>typeof value==='string'?value.slice(0,16).trim():''
function valid(row){
 return row && Number.isInteger(row.place)&&row.place>=1&&row.place<=5&&
  Number.isFinite(new Date(row.date).getTime())&&typeof row.date==='number'&&
  Array.isArray(row.laps)&&row.laps.length===3&&
  [row.total,...row.laps].every(t=>Number.isSafeInteger(t)&&t>0)
}
function load(){
 if(volatile)return
 try{
  playerName=cleanName(localStorage.getItem(nameKey))
  let records
  try{records=JSON.parse(localStorage.getItem(key)||'[]')}catch{records=[]}
  races=Array.isArray(records)?records.filter(valid):[]
 }catch{volatile=true}
}
const order=(a,b)=>a.total-b.total||Math.min(...a.laps)-Math.min(...b.laps)||a.date-b.date
export function time(t){
 const n=Math.round(t*100)
 return Math.floor(n/6000)+':'+String(Math.floor(n/100)%60).padStart(2,'0')+'.'+String(n%100).padStart(2,'0')
}
export function showResults(tr,finish){
 load()
 const $=id=>document.getElementById(id)
 const current=finish&&{name:playerName,date:Date.now(),place:finish.place,total:Math.round(finish.total*100),laps:finish.laps.map(t=>Math.round(t*100))}
 const pb=current&&races.every(r=>r.total>current.total)
 if(current)races.push(current)
 races.sort(order)
 const trim=races.length>limit
 if(trim)races.length=limit
 const rank=current?races.indexOf(current)+1:0
 function save(){
  if(!volatile)try{localStorage.setItem(key,JSON.stringify(races))}catch{volatile=true}
 }
 if(trim||rank)save()
 const best=r=>Math.min(...r.laps)
 const clock=n=>time(n/100)
 const date=new Intl.DateTimeFormat(tr('zh-CN','en-GB'),{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false})
 const history=!current
 $('dialog').classList.add('results')
 $('overlay').hidden=false
 $('score').hidden=$('resume').hidden=true
 $('restart').hidden=history
 $('report').hidden=false
 $('title').textContent=history?tr('本机排行榜','Local leaderboard'):tr('完赛','Race result')
 $('summary').hidden=history
 if(current){
  $('place').textContent='P'+current.place
  $('totalTime').textContent=clock(current.total)
  $('fastest').textContent=clock(best(current))
  $('standing').textContent=rank?(pb?tr('本机新纪录 · ','New record · '):'')+tr('本机排名 #','Local rank #')+rank:tr('本次未进入前 10 名','Outside the top 10')
  $('splits').innerHTML=current.laps.map((lap,i)=>'<div class="'+(lap===best(current)?'quick':'')+'">'+tr('第 '+(i+1)+' 圈','LAP 0'+(i+1))+'<b>'+clock(lap)+'</b></div>').join('')
 }
 $('boardName').textContent=tr('本机前 10 名','Local top 10')
 function notice(){
  $('notice').textContent=volatile?tr('无法访问本机存储，成绩和名称仅在本次会话保留','Storage unavailable. Session only.'):tr('按总用时排名，同分比较最快圈','Sorted by race time, then best lap')
 }
 notice()
 const guest=tr('游客','Guest')
 const input=$('playerName')
 input.value=playerName
 input.placeholder=guest
 $('nameHint').textContent=rank?tr('修改后自动保存','Changes saved automatically'):tr('下场比赛使用','For your next race')
 const rows=$('rows')
 rows.innerHTML=races.map((r,i)=>'<div class="entry'+(r===current?' latest':'')+'"><b>'+(i+1)+'</b><div class="driver"><bdi></bdi><small>'+date.format(r.date)+'</small></div><span>P'+r.place+'</span><strong>'+clock(r.total)+'</strong><span>'+clock(best(r))+'</span></div>').join('')||'<p>'+tr('完成第一场比赛后，成绩将显示在这里。','Finish a race to set your first time.')+'</p>'
 const names=rows.querySelectorAll('bdi')
 function label(i){
  names[i].title=names[i].textContent=cleanName(races[i].name)||guest
 }
 names.forEach((_,i)=>label(i))
 input.oninput=()=>{
  playerName=cleanName(input.value)
  if(!volatile)try{localStorage.setItem(nameKey,playerName)}catch{volatile=true}
  if(rank){
   current.name=playerName
   label(rank-1)
   save()
  }
  notice()
 }
 input.onblur=()=>{input.value=playerName}
 input.onkeydown=e=>{
  if(!e.isComposing&&e.key==='Enter')input.blur()
  e.stopPropagation()
 }
 $('rows').scrollTop=0
 $('dialog').scrollTop=0
 $('rows').querySelector('.latest')?.scrollIntoView({block:'nearest'})
}
