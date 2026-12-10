(function(){const m=document.querySelector('meta[name="theme-color"]');if(!m)return;
 const set=()=>{m.setAttribute('content',document.documentElement.getAttribute('data-theme')==='light'?'#e1ebff':'#0a1430')};
 set();new MutationObserver(set).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']})})();
