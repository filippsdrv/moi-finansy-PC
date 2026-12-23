(function(){
 const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'),today=()=>ymd(new Date());
 const D=()=>{const d=state.daily=state.daily||{};if(d.on===undefined)d.on=true;if(!d.time)d.time='09:00';if(!Array.isArray(d.hist))d.hist=[];return d};
 /* учёт посещений разделов для напоминаний «давно не заходил» */
 function visit(k){try{const v=state.visits=state.visits||{},t=today();if(v[k]!==t){v[k]=t;persist()}}catch(e){}}
 try{const sp=window.showPage;if(typeof sp==='function'&&!sp.__vt){const w=function(id){try{visit(id==='analytics'?'an:sum':id)}catch(e){}return sp.apply(this,arguments)};w.__vt=1;window.showPage=w}}catch(e){}
 document.addEventListener('click',e=>{const b=e.target&&e.target.closest&&e.target.closest('[data-an3-s]');if(b)visit('an:'+b.dataset.an3S)},true);
 let shown=[],cur=null;
 function pick(){const T=window.__dailyTips?window.__dailyTips():[],h=D().hist,age=id=>{const x=h.slice().reverse().find(e=>e.id===id);return x?(Date.now()-new Date(x.d+'T12:00:00').getTime())/864e5:99};
  const c=T.filter(t=>shown.indexOf(t.id)<0).map(t=>({t,s:t.prio+Math.random()*3-(age(t.id)<3?100:age(t.id)<7?4:0)})).sort((a,b)=>b.s-a.s);return c[0]?c[0].t:null}
 function el(){let m=document.getElementById('dayTip');if(m)return m;m=document.createElement('div');m.id='dayTip';m.hidden=true;m.innerHTML='<div class="dt"><small class="k"><span>СОВЕТ ДНЯ</span><button type="button" data-d="cfg" aria-label="Настроить">⚙</button></small><div class="ic" id="dtIc"></div><h3 id="dtTi"></h3><p id="dtTx"></p><div class="ac"><button type="button" class="go" data-d="go" id="dtGo">Открыть</button><button type="button" data-d="more">Ещё одну</button><button type="button" data-d="ok">Понятно</button></div><div class="cf" id="dtCf" hidden><label><span>Показывать подсказку дня</span><input type="checkbox" id="dtOn"></label><label><span>Не раньше, чем в</span><input type="time" id="dtTm"></label><small>Приложение работает без сервера, поэтому подсказка появляется при первом открытии после этого времени, один раз в день.</small></div></div>';document.body.appendChild(m);
  m.addEventListener('click',e=>{if(e.target===m){m.hidden=true;return}const b=e.target.closest('[data-d]');if(!b)return;const a=b.dataset.d;
   if(a==='ok'){m.hidden=true;return}
   if(a==='more'){const t=pick();if(t)render(t);else m.hidden=true;return}
   if(a==='cfg'){const c=document.getElementById('dtCf');c.hidden=!c.hidden;document.getElementById('dtOn').checked=D().on;document.getElementById('dtTm').value=D().time;return}
   if(a==='go'&&cur&&cur.go){m.hidden=true;const g=cur.go.split(':');try{showPage(g[0]);if(g[1])setTimeout(()=>{const t=document.querySelector('#an3Tabs [data-an3-s="'+g[1]+'"]');if(t)t.click()},260)}catch(_){}}});
  m.addEventListener('change',e=>{if(e.target.id==='dtOn'){D().on=e.target.checked;persist()}if(e.target.id==='dtTm'&&e.target.value){D().time=e.target.value;persist()}});return m}
 function render(t){cur=t;shown.push(t.id);const d=D();d.hist.push({id:t.id,d:today()});d.hist=d.hist.slice(-40);persist();
  const m=el();document.getElementById('dtIc').textContent=t.icon||'💡';document.getElementById('dtTi').textContent=t.title;document.getElementById('dtTx').textContent=t.text;
  const go=document.getElementById('dtGo');go.style.display=t.go?'':'none';document.getElementById('dtCf').hidden=true;m.hidden=false}
 function show(force){const t=pick();if(!t)return false;if(!force)D().last=today();persist();render(t);return true}
 window.showDailyTip=show;
 function due(){const d=D();if(!d.on||d.last===today())return false;const n=new Date(),hm=String(n.getHours()).padStart(2,'0')+':'+String(n.getMinutes()).padStart(2,'0');return hm>=d.time}
 function busy(){if(document.documentElement.classList.contains('locked'))return true;if(document.querySelector('.an3-modal:not([hidden]),.mSheet:not([hidden]),#addMenu:not([hidden]),#dayTip:not([hidden])'))return true;
  const rp=document.getElementById('rpBanner'),bd=document.getElementById('bdBanner'),bk=document.querySelector('.backup-reminder');return !!((rp&&!rp.hidden&&rp.getClientRects().length)||(bd&&!bd.hidden&&bd.getClientRects().length)||(bk&&!bk.hidden&&bk.getClientRects().length))}
 let tries=0;function check(){try{if(!due())return;if(busy()){if(tries++<40)setTimeout(check,3000);return}tries=0;shown=[];show(false)}catch(e){}}
 setTimeout(check,4500);document.addEventListener('visibilitychange',()=>{if(!document.hidden){tries=0;setTimeout(check,1200)}});
})();
