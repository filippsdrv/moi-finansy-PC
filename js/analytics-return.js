(function(){
 const hist=document.getElementById('history'),an=document.getElementById('analytics');if(!hist||!an)return;
 const main=()=>document.querySelector('main');
 const btn=document.createElement('button');btn.type='button';btn.className='an-back';btn.textContent='← Назад в аналитику';hist.insertBefore(btn,hist.firstChild);
 let ret=null,pending=null;
 const grab=e=>{if(e.target.closest('.an-tap')||e.target.closest('.an3-tap')||e.target.closest('#analyticsSummary .chip'))pending={top:main()?main().scrollTop:0}};
 an.addEventListener('click',grab,true);
 an.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')grab(e)},true);
 const oh=window.openHistoryWith;
 window.openHistoryWith=function(){const r=pending;pending=null;const res=oh.apply(this,arguments);if(r){ret=r;btn.classList.add('show')}return res};
 const sp=window.showPage;
 window.showPage=function(id){const r=sp.apply(this,arguments);if(id!=='history'){ret=null;btn.classList.remove('show')}return r};
 btn.addEventListener('click',()=>{const r=ret;ret=null;btn.classList.remove('show');window.showPage('analytics');const m=main();if(m&&r){m.scrollTop=r.top;setTimeout(()=>{m.scrollTop=r.top},60)}});
})();
