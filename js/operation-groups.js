(function(){
 const open=new Set();
 window.__opGroupMarkup=function(items){
  const kids=new Map();
  items.forEach(o=>{if(o.type==='allocation'&&items.some(p=>p.type==='income'&&String(p.id)==='income_'+o.recordId)){const k=String(o.recordId);if(!kids.has(k))kids.set(k,[]);kids.get(k).push(o)}});
  return items.map(o=>{
   if(o.type==='allocation'&&kids.has(String(o.recordId)))return '';
   if(o.type==='income'&&String(o.id).indexOf('income_')===0){const k=String(o.recordId),c=kids.get(k);
    if(c&&c.length){const isOpen=open.has(k);let row=operationMarkup(o);
     row=row.replace(/<small>[^<]*<\/small>/,m=>m.replace(/ · распределено по \d+ категориям/,'').replace(/\s*·\s*(?=<\/small>)/,'')).replace(/<\/strong>/,'<button type="button" class="op-toggle" data-op-toggle="'+k+'" aria-expanded="'+isOpen+'" aria-label="Показать распределение"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button></strong>');
     return '<div class="op-group">'+row+'<div class="op-children"'+(isOpen?'':' hidden')+'><div class="op-children-head">Куда ушли деньги</div>'+c.map(operationMarkup).join('')+'</div></div>'}}
   return operationMarkup(o)}).join('')};
 document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-op-toggle]');if(!b)return;e.stopPropagation();e.preventDefault();
  const k=b.dataset.opToggle,g=b.closest('.op-group'),ch=g&&g.querySelector('.op-children');if(!ch)return;
  const on=ch.hidden;ch.hidden=!on;b.setAttribute('aria-expanded',on);on?open.add(k):open.delete(k)},true);
})();
