(function(){
 if('serviceWorker' in navigator&&/^https?:$/.test(location.protocol))window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(){})});
 var t=function(m){try{if(typeof showToast==='function')showToast(m)}catch(e){}};
 window.addEventListener('offline',function(){t('Нет сети. Операции сохраняются на устройстве.')});
 window.addEventListener('online',function(){t('Сеть появилась.')});
})();
