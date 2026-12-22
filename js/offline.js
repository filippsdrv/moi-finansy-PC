(function(){
 if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))window.addEventListener('load',function(){
  try{navigator.serviceWorker.getRegistrations().then(function(rs){rs.forEach(function(r){r.unregister()})}).catch(function(){})}catch(e){}
  try{if(window.caches&&caches.keys)caches.keys().then(function(keys){keys.filter(function(k){return /^mf-/.test(k)}).forEach(function(k){caches.delete(k)})}).catch(function(){})}catch(e){}
 });
 var t=function(m){try{if(typeof showToast==='function')showToast(m)}catch(e){}};
 window.addEventListener('offline',function(){t('Нет сети. Операции сохраняются на устройстве.')});
 window.addEventListener('online',function(){t('Сеть появилась.')});
})();
