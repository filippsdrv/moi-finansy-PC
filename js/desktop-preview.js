(function desktopPhonePreview(){
  const reveal=()=>{document.documentElement.style.visibility=''};
  try{
  const params=new URLSearchParams(window.location.search);
  if(window.__PHONE||params.has('phonePreview')||window.innerWidth<=430){reveal();return}
  const W=390,H=844,PAD=7;
  const payload=document.getElementById('__phone_src');
  const mount=(attr,val)=>{
    document.body.innerHTML=`<div id="pp-stage" style="position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 0%,#202d45 0,transparent 48%),#0e1014;color:#929baa;font:500 11px Montserrat,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;overflow:hidden">
    <div id="pp-box" style="flex:none;display:flex;flex-direction:column;align-items:center;gap:8px;transform-origin:center center">
      <div style="letter-spacing:1.4px;text-transform:uppercase">Предпросмотр · iPhone 13 Pro</div>
      <div style="padding:${PAD}px;border:1px solid #343b49;border-radius:46px;background:linear-gradient(145deg,#424957,#111318 34%,#292e38);box-shadow:0 16px 48px rgba(0,0,0,.45),inset 0 0 0 1px rgba(255,255,255,.08);line-height:0">
        <iframe id="pp-frame" allow="geolocation *" title="Предпросмотр на iPhone 13 Pro" style="display:block;width:${W}px;height:${H}px;border:0;border-radius:39px;background:#0a1430"></iframe>
      </div>
      <div style="color:#6f7888;font-size:10px">390 × 844 · мобильный интерфейс</div>
    </div></div>`;
    document.body.style.cssText='margin:0;padding:0;overflow:hidden;background:#0e1014;height:100vh';
    document.getElementById('pp-frame')[attr]=val;
    const box=document.getElementById('pp-box');
    const fit=()=>{const k=Math.min(1,(window.innerHeight-12)/(H+2*PAD+50),(window.innerWidth-12)/(W+2*PAD+2));box.style.transform='scale('+k+')'};
    fit();window.addEventListener('resize',fit);reveal();
  };
  const viaUrl=()=>{if(!/^(https?|file):$/.test(location.protocol)){reveal();return}const u=new URL(location.href);u.searchParams.set('phonePreview','1');u.hash='';mount('src',u.href)};
  if(payload&&payload.textContent.trim()&&window.DecompressionStream){
    const bin=atob(payload.textContent.trim()),bytes=Uint8Array.from(bin,c=>c.charCodeAt(0));
    new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text().then(t=>{
      mount('srcdoc',t.replace('<head>','<head><script>window.__PHONE=1<\/script>'));
    }).catch(viaUrl);
  }else viaUrl();
  }catch(e){reveal()}
})();
