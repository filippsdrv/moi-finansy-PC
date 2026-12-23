/* PATCH COLOR: graphite / champagne amber / cold platinum runtime accents */
(function(){
  var m=document.querySelector('meta[name="theme-color"]');
  if(m){
    var fixTheme=function(){if(m.getAttribute('content')!=='#090C11')m.setAttribute('content','#090C11')};
    fixTheme();
    new MutationObserver(fixTheme).observe(m,{attributes:true,attributeFilter:['content']});
  }

  var KEEP=new Set([
    '9,12,17','7,10,14','21,26,34','27,34,45','35,44,58',
    '175,196,228','229,234,242','198,212,230','137,148,166','90,102,120','52,59,71',
    '255,121,31','255,196,119','255,221,179','255,155,66','145,160,181'
  ]);
  var EXACT={
    '#0297de':[175,196,228],'#37b6f5':[175,196,228],'#5fc8f5':[198,212,230],'#7fd0ff':[229,234,242],
    '#249fe2':[175,196,228],'#2facf0':[175,196,228],'#5ac5ff':[198,212,230],'#31b7ff':[175,196,228],
    '#6bcbff':[198,212,230],'#4eb7f0':[175,196,228],'#2a6fb8':[137,148,166],'#a9c4e6':[198,212,230],
    '#8acaec':[175,196,228],'#4fa3d1':[137,148,166],'#79bce0':[175,196,228],'#4fade0':[145,160,181],
    '#6fa8c7':[137,148,166],'#8a97ab':[90,102,120],'#8a98ad':[90,102,120],'#d9e4f7':[229,234,242],
    '#5bbcf0':[175,196,228],'#fc734d':[255,121,31],'#ff9b6e':[255,196,119],'#ff9a78':[255,196,119],
    '#ffa88f':[255,196,119],'#ffb199':[255,196,119],'#ffb08f':[255,196,119],'#ffb29b':[255,196,119],
    '#ffb29a':[255,196,119],'#ffb59c':[255,196,119],'#ffb79b':[255,196,119],'#ffd1c3':[255,221,179],
    '#ffd9cc':[255,221,179],'#ffd0d7':[255,221,179],'#ff956b':[255,121,31],'#f07b4d':[255,221,179],
    '#e59f8a':[255,196,119],'#e8a88f':[255,196,119],'#e09e8a':[255,196,119],'#c4472a':[255,155,66],
    '#c79af0':[255,155,66],'#b58cf0':[255,121,31],'#b97ef3':[255,155,66],'#c4a0f0':[255,155,66],
    '#ff8a8a':[255,155,66],'#3dff9a':[175,196,228],'#4fd69c':[175,196,228],'#1fb377':[137,148,166],
    '#7ff0bd':[198,212,230],'#2fbf87':[175,196,228],'#ff4d6a':[255,121,31],'#9bd6f2':[175,196,228],
    '#ff8762':[255,121,31],'#6e91d4':[137,148,166],'#b2e4ff':[229,234,242],'#429fd1':[175,196,228],
    '#a8e1ff':[175,196,228],'#a9e1ff':[175,196,228],'#dbe7ff':[255,196,119],'#dce8fa':[229,234,242]
  };

  function normalize(r,g,b){
    var key=Math.round(r)+','+Math.round(g)+','+Math.round(b);
    var hex='#'+[r,g,b].map(function(v){return ('0'+Math.round(v).toString(16)).slice(-2)}).join('');
    if(KEEP.has(key))return {r:Math.round(r),g:Math.round(g),b:Math.round(b),changed:false};
    if(EXACT[hex])return {r:EXACT[hex][0],g:EXACT[hex][1],b:EXACT[hex][2],changed:true};
    r/=255;g/=255;b/=255;
    var mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,s=0,h=0;
    if(mx!==mn){
      var d=mx-mn;
      s=l>.5?d/(2-mx-mn):d/(mx+mn);
      if(mx===r)h=(g-b)/d+(g<b?6:0);
      else if(mx===g)h=(b-r)/d+2;
      else h=(r-g)/d+4;
      h*=60;
    }
    if(s<.14)return {r:Math.round(r*255),g:Math.round(g*255),b:Math.round(b*255),changed:false};
    var out=null;
    if(h>=250&&h<335){
      out=l>.74?[255,221,179]:l>.56?[255,196,119]:[255,155,66];
    }else if(h>=95&&h<250){
      out=l>.86?[229,234,242]:l>.68?[198,212,230]:l>.45?[175,196,228]:l>.3?[137,148,166]:[90,102,120];
    }else if(h<55||h>=335){
      out=l>.8?[255,221,179]:l>.63?[255,196,119]:l>.48?[255,155,66]:[255,121,31];
    }
    if(!out)return {r:Math.round(r*255),g:Math.round(g*255),b:Math.round(b*255),changed:false};
    return {r:out[0],g:out[1],b:out[2],changed:true};
  }

  function toHex(r,g,b,a){
    var s='#'+[r,g,b].map(function(v){return ('0'+Math.max(0,Math.min(255,Math.round(v))).toString(16)).slice(-2)}).join('');
    if(a!=null&&a!==1)s+=('0'+Math.max(0,Math.min(255,Math.round(a*255))).toString(16)).slice(-2);
    return s;
  }

  function fixColors(value){
    if(!value||value.indexOf('#')<0&&value.indexOf('rgb')<0)return value;
    var out=value.replace(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{4}|[0-9a-fA-F]{3})(?![0-9a-fA-F])/g,function(match,hex){
      var r,g,b,a=1;
      if(hex.length===3||hex.length===4){
        r=parseInt(hex[0]+hex[0],16);g=parseInt(hex[1]+hex[1],16);b=parseInt(hex[2]+hex[2],16);
        if(hex.length===4)a=parseInt(hex[3]+hex[3],16)/255;
      }else{
        r=parseInt(hex.slice(0,2),16);g=parseInt(hex.slice(2,4),16);b=parseInt(hex.slice(4,6),16);
        if(hex.length===8)a=parseInt(hex.slice(6,8),16)/255;
      }
      var n=normalize(r,g,b);
      return n.changed?toHex(n.r,n.g,n.b,a):match;
    });
    out=out.replace(/rgba?\(\s*([0-9.]+)\s*,\s*([0-9.]+)\s*,\s*([0-9.]+)(?:\s*,\s*([0-9.]+%?))?\s*\)/g,function(match,r,g,b,a){
      var n=normalize(parseFloat(r),parseFloat(g),parseFloat(b));
      if(!n.changed)return match;
      if(a==null)return 'rgb('+n.r+', '+n.g+', '+n.b+')';
      if(a.indexOf('%')>=0)return 'rgba('+n.r+', '+n.g+', '+n.b+', '+a+')';
      return 'rgba('+n.r+', '+n.g+', '+n.b+', '+(+a)+')';
    });
    return out;
  }

  var ATTRS=['style','fill','stroke','stop-color','color','flood-color','lighting-color','bgcolor'];
  function fixEl(el){
    if(!el||el.nodeType!==1)return;
    for(var i=0;i<ATTRS.length;i++){
      var a=ATTRS[i];
      if(!el.hasAttribute(a))continue;
      var v=el.getAttribute(a);
      var n=fixColors(v);
      if(n!==v)el.setAttribute(a,n);
    }
  }
  var SEL='[style],[fill],[stroke],[stop-color],[color],[flood-color],[lighting-color],[bgcolor]';
  function walk(root){
    if(!root||root.nodeType!==1&&root.nodeType!==9&&root.nodeType!==11)return;
    if(root.nodeType===1)fixEl(root);
    if(root.querySelectorAll){
      var list=root.querySelectorAll(SEL);
      for(var i=0;i<list.length;i++)fixEl(list[i]);
    }
  }
  var scheduled=false;
  function scheduleWalk(){
    if(scheduled)return;
    scheduled=true;
    (window.requestAnimationFrame||function(fn){return setTimeout(fn,16)})(function(){
      scheduled=false;
      walk(document.body||document.documentElement);
    });
  }
  var mo=new MutationObserver(function(records){
    for(var i=0;i<records.length;i++){
      var rec=records[i];
      if(rec.type==='attributes'){
        fixEl(rec.target);
      }else if(rec.type==='childList'){
        for(var j=0;j<rec.addedNodes.length;j++){
          var node=rec.addedNodes[j];
          if(node.nodeType===1)walk(node);
        }
      }
    }
  });
  function start(){
    walk(document.body||document.documentElement);
    mo.observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:ATTRS});
    setTimeout(scheduleWalk,0);
    setTimeout(scheduleWalk,400);
    setTimeout(scheduleWalk,1200);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);
  else start();
})();
