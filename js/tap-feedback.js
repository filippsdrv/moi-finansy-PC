(function(){
  const SEL='button,[role=button],[role=tab],a[href],label,summary,[onclick],.tappable,.tab,.settings-menu-item,.acc-tile,.acc-row2,.acc-btn,.an-tap,.vd-row,.am-btn,.tab-add,.month-flow-item,.health-debt,.dash-envelope,.debt-contact';
  const SKIP='input,textarea,select,[disabled],[aria-disabled=true]';
  let cur=null,timer=0;
  function find(t){
    if(!t||!t.closest)return null;
    if(t.closest(SKIP))return null;
    let e=t.closest(SEL);
    if(!e){
      let n=t,d=0;
      while(n&&n!==document.body&&d<5){
        if(n.nodeType===1&&getComputedStyle(n).cursor==='pointer'){e=n;break}
        n=n.parentElement;d++;
      }
    }
    return e&&e!==document.body&&e!==document.documentElement?e:null;
  }
  function off(){
    if(!cur)return;
    const e=cur;cur=null;
    e.classList.add('tap-off');e.classList.remove('tap-on');
    setTimeout(()=>e.classList.remove('tap-off'),230);
  }
  let start=0;
  document.addEventListener('pointerdown',ev=>{
    clearTimeout(timer);off();
    const e=find(ev.target);if(!e)return;
    const w=e.offsetWidth,h=e.offsetHeight;
    e.style.setProperty('--tap-s',w>320||h>200?'.988':w>160?'.975':'.95');
    cur=e;start=Date.now();e.classList.add('tap-on');
  },{passive:true});
  const release=()=>{
    if(!cur)return;
    const wait=Math.max(0,110-(Date.now()-start));
    timer=setTimeout(off,wait);
  };
  ['pointerup','pointercancel','pointerleave','dragstart'].forEach(n=>document.addEventListener(n,release,{passive:true}));
  document.addEventListener('scroll',()=>{clearTimeout(timer);off()},{passive:true,capture:true});
})();
