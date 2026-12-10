(function(){['gesturestart','gesturechange','gestureend'].forEach(n=>document.addEventListener(n,e=>e.preventDefault(),{passive:false}));
let t=0;document.addEventListener('touchend',e=>{const n=Date.now();if(n-t<300&&!(e.target.closest&&e.target.closest('input,textarea,select')))e.preventDefault();t=n},{passive:false})})();
