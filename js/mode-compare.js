(function(){
 const COL={buffer:'#5bbcf0',rent:'#d9e4f7',debt:'#c4a0f0',cushion:'#6fa8c7',obligations:'#b58cf0',wants:'#f07b4d',investments:'#4fade0',charity:'#e59f8a',deposit:'#8a97ab'};
 const NAME={buffer:'Буфер',rent:'Аренда',debt:'Долг резервам',cushion:'Подушка',obligations:'Обязательства',wants:'Хотелки',investments:'Инвестиции',charity:'Благотворительность',deposit:'Залог'};
 const ABBR={obligations:'Обязат.',charity:'Благотв.',investments:'Инвест.',debt:'Долг рез.'};
 const LIFE=['cushion','obligations','wants','investments','charity','deposit'];
 const STAGES={clear:'Обычный',rent:'Копим аренду',debt:'Есть долг резервам'};
 let stage='clear';
 function split(m,st){const w=m.stages[st],out={};out.buffer=w[0]||0;if(st==='rent')out.rent=w[1]||0;if(st==='debt')out.debt=w[2]||0;const life=st==='rent'?0:(w[3]||0);const ls=m.life.before.reduce((a,b)=>a+(Number(b)||0),0)||1;LIFE.forEach((k,j)=>{out[k]=life*(Number(m.life.before[j])||0)/ls});return out}
 function keysFor(st){return ['buffer'].concat(st==='rent'?['rent']:st==='debt'?['debt']:[]).concat(st==='rent'?[]:LIFE)}
 const r1=n=>Math.round(n*10)/10;
 const short=n=>n.length>7?n.slice(0,6)+'.':n;
 const root=document.createElement('div');root.className='mc-overlay';root.id='modeCompare';root.hidden=true;
 root.innerHTML='<div class="mc-sheet" role="dialog" aria-modal="true" aria-label="Сравнение режимов"><div class="mc-head"><h2>Сравнение режимов</h2><button type="button" class="mc-close" aria-label="Закрыть">×</button></div><div class="mc-stages"></div><div class="mc-body"></div></div>';
 document.body.appendChild(root);
 const close=()=>{root.hidden=true};
 function render(){
  const modes=state.financialModes,cur=(window.getHomeFinancialModeData?window.getHomeFinancialModeData().current:0);
  root.querySelector('.mc-stages').innerHTML=Object.entries(STAGES).map(([k,v])=>'<button type="button" data-stage="'+k+'" class="'+(k===stage?'on':'')+'">'+v+'</button>').join('');
  const keys=keysFor(stage).filter(k=>[1,2,3,4].some(i=>split(modes[i],stage)[k]>0));
  let h='';
  [1,2,3,4].forEach(i=>{const sp=split(modes[i],stage);const top=keys.filter(k=>k!=='buffer').sort((a,b)=>sp[b]-sp[a])[0];
   h+='<div class="mc-row"><div class="mc-row-head"><b>'+escapeHtml(modes[i].name)+(i===cur?'<i>сейчас</i>':'')+'</b><span>'+(top?'упор: '+NAME[top]+' '+r1(sp[top])+'%':'')+'</span></div><div class="mc-bar">'+keys.filter(k=>sp[k]>0).map(k=>'<div class="mc-seg" style="flex:'+sp[k]+';background:'+COL[k]+'">'+(sp[k]>=9?r1(sp[k])+'%':'')+'</div>').join('')+'</div></div>'});
  h+='<div class="mc-legend">'+keys.map(k=>'<span><i style="background:'+COL[k]+'"></i>'+NAME[k]+'</span>').join('')+'</div>';
  h+='<div class="mc-table"><div class="h"></div>'+[1,2,3,4].map(i=>'<div class="h">'+escapeHtml(short(modes[i].name))+'</div>').join('');
  keys.forEach(k=>{h+='<div class="n"><i style="background:'+COL[k]+'"></i>'+(ABBR[k]||NAME[k])+'</div>';[1,2,3,4].forEach(i=>{const v=r1(split(modes[i],stage)[k]);let cls='v',d='';if(v===0)cls+=' zero';else if(i>1){const pv=r1(split(modes[i-1],stage)[k]),df=r1(v-pv);if(df>0){cls+=' up';d='<small>+'+df+'</small>'}else if(df<0){cls+=' down';d='<small>−'+Math.abs(df)+'</small>'}}h+='<div class="'+cls+'">'+v+'%'+d+'</div>'})});
  h+='</div><div class="mc-note">Доли показаны от каждого полученного дохода. Цветные числа — на сколько процентных пунктов режим отличается от предыдущего (зелёный — больше, красный — меньше). Значения берутся из сохранённых настроек режимов.</div>';
  root.querySelector('.mc-body').innerHTML=h;
 }
 window.openModeCompare=()=>{render();root.hidden=false;root.querySelector('.mc-sheet').scrollTop=0};
 root.addEventListener('click',e=>{if(e.target===root||e.target.closest('.mc-close')){close();return}const b=e.target.closest('[data-stage]');if(b){stage=b.dataset.stage;render()}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!root.hidden)close()});
 const hm=document.getElementById('homeFinancialModeStatus');if(hm){hm.setAttribute('role','button');hm.setAttribute('tabindex','0');hm.setAttribute('aria-label','Сравнить финансовые режимы');hm.addEventListener('click',()=>window.openModeCompare());hm.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();window.openModeCompare()}})}
})();
