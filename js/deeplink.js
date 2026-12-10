(function(){
 try{
  var q=new URLSearchParams(location.search),a=q.get('a');if(!a)return;
  var map={expense:'[data-do="dashAddExpense"]',income:'[data-do="dashAddIncome"]',transfer:'[data-do="dashAddTransfer"]',shift:'[data-act="shift"]',invest:'[data-act="invest"]',debt:'[data-act="debt"]'};
  var sel=map[a];if(!sel)return;
  try{history.replaceState(null,'',location.pathname)}catch(e){}
  var tries=0,t=setInterval(function(){
   tries++;var b=document.querySelector('#addMenu '+sel);
   var lock=document.querySelector('#lockScreen:not([hidden]),.lock-screen:not([hidden]),#appLock:not([hidden])');
   if(b&&!lock&&document.readyState==='complete'){clearInterval(t);setTimeout(function(){b.click()},350)}
   else if(tries>40)clearInterval(t)},250);
 }catch(e){}
})();
