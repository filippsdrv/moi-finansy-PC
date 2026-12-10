(function(){
 function trend(){var t=window.__scoreTrend;if(!t||!t.rows||t.rows.length<2)return '';
  var R=t.rows,vs=R.map(function(x){return x.v}),lo=Math.max(0,Math.floor((Math.min.apply(0,vs)-8)/10)*10),hi=Math.min(100,Math.ceil((Math.max.apply(0,vs)+8)/10)*10);if(hi-lo<40){hi=Math.min(100,lo+40);lo=Math.max(0,hi-40)}if((hi-lo)%20){if(hi<100)hi+=10;else lo-=10}
  var W=320,H=130,L=26,B=18,T=10,Rr=10,pw=W-L-Rr,ph=H-B-T,X=function(i){return L+pw*i/(R.length-1)},Y=function(v){return T+ph*(1-(v-lo)/(hi-lo))};
  var g='',k;for(k=0;k<=2;k++){var gv=lo+(hi-lo)*k/2;g+='<line x1="'+L+'" x2="'+(W-Rr)+'" y1="'+Y(gv)+'" y2="'+Y(gv)+'" class="gl"/><text x="'+(L-4)+'" y="'+(Y(gv)+3)+'" text-anchor="end" class="ax">'+Math.round(gv)+'</text>'}
  var pts=R.map(function(x,i){return X(i).toFixed(1)+','+Y(x.v).toFixed(1)}).join(' ');
  var dots=R.map(function(x,i){var c=i?(x.v>R[i-1].v?'up':x.v<R[i-1].v?'dn':'eq'):'eq';return '<circle cx="'+X(i).toFixed(1)+'" cy="'+Y(x.v).toFixed(1)+'" r="3" class="dt '+c+'"/>'}).join('');
  var last=R[R.length-1],svg='<svg viewBox="0 0 '+W+' '+H+'" class="tsv">'+g+'<polyline points="'+pts+'" class="ln"/>'+dots+'<text x="'+L+'" y="'+(H-3)+'" class="ax">'+R[0].lab+'</text><text x="'+(W-Rr)+'" y="'+(H-3)+'" text-anchor="end" class="ax">'+last.lab+'</text><text x="'+X(R.length-1).toFixed(1)+'" y="'+(Y(last.v)-7).toFixed(1)+'" text-anchor="end" class="lv">'+last.v+'</text></svg>';
  var h='<div class="trw"><b>Как менялась оценка по дням</b><small>Оценка на конец каждого дня: период считается с начала до этого дня'+(t.limited?', показаны последние 31 день':'')+'. Синяя точка — рост, оранжевая — снижение.</small>'+svg;
  if(t.changes.length){h+='<div class="trl">';t.changes.slice(0,20).forEach(function(c){h+='<div class="tr1"><div class="hd"><b>'+c.lab+'</b><em class="'+(c.dl>0?'up':'dn')+'">'+c.from+' → '+c.to+' ('+(c.dl>0?'+':'−')+Math.abs(c.dl)+')</em></div><small>За день: '+c.ev+'</small>'+c.why.map(function(w){return '<p>'+w+'</p>'}).join('')+'</div>'});h+='</div>'}else h+='<div class="note">За эти дни оценка не менялась.</div>';
  return h+'</div>'}
 function open(){var d=window.__scoreParts;if(!d)return;var m=document.getElementById('scSheet');
  if(!m){m=document.createElement('div');m.id='scSheet';m.className='mSheet';m.hidden=true;m.innerHTML='<div class="sh scx"></div>';document.body.appendChild(m);m.addEventListener('click',function(e){if(e.target===m||e.target.closest('[data-scx-close]'))m.hidden=true})}
  var h='<h3>Оценка периода</h3><div class="sub">Общий балл — взвешенное среднее показателей ниже, у каждого своя шкала 0–100. Под названием указан вклад показателя в общий балл.</div>';
  h+=trend();
  d.parts.forEach(function(x){h+='<div class="it"><div class="hd"><b>'+x.n+'</b><em>'+x.v+' / 100</em></div><small>вклад в оценку '+x.share+'%</small><p>'+x.d+'</p><p class="t">'+x.t+'</p></div>'});
  h+='<div class="note"><b>Что не входит в оценку.</b> Доходы и смены: они зависят от заказов, а не от твоих решений, поэтому оценка их не наказывает. Они видны на плитках сводки. Бюджет по категориям уже отражён в показателе «Траты».</div><div class="note"><b>Если показателя нет в списке,</b> по нему за период нет данных, и вес делится между остальными.</div><button type="button" class="ok" data-scx-close="1">Понятно</button>';
  m.querySelector('.sh').innerHTML=h;m.hidden=false}
 document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('[data-scinfo]'))open()});
 document.addEventListener('keydown',function(e){if((e.key==='Enter'||e.key===' ')&&e.target&&e.target.matches&&e.target.matches('[data-scinfo]')){e.preventDefault();open()}});
})();
