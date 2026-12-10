(function(){
var K='moi-finansy-theme-v1',G='moi-finansy-geo-v1',m='auto',geo=null;
m='dark';try{localStorage.removeItem(K)}catch(e){}
try{geo=JSON.parse(localStorage.getItem(G)||'null')}catch(e){}
if(!geo||typeof geo.lat!=='number')geo={name:'Москва',lat:55.7558,lon:37.6173};
var R=Math.PI/180,JD=function(t){return t/86400000+2440587.5};
function events(lat,lon,now){var out=[],j=JD(now);for(var k=-1;k<=1;k++){var n=Math.ceil(j-2451545.0009+69.184/86400)+k,Js=n+0.0009-lon/360,M=(357.5291+0.98560028*Js)%360,C=1.9148*Math.sin(M*R)+0.02*Math.sin(2*M*R)+0.0003*Math.sin(3*M*R),L=(M+C+180+102.9372)%360,Jt=2451545+Js+0.0053*Math.sin(M*R)-0.0069*Math.sin(2*L*R),sd=Math.sin(L*R)*Math.sin(23.4397*R),cd=Math.cos(Math.asin(sd)),c=(Math.sin(-0.833*R)-Math.sin(lat*R)*sd)/(Math.cos(lat*R)*cd);if(c<-1)return{polar:'day'};if(c>1)return{polar:'night'};var w=Math.acos(c)/R;out.push([(Jt-w/360-2440587.5)*86400000,(Jt+w/360-2440587.5)*86400000])}return{iv:out}}
function isDay(now,g){g=g||geo;var e=events(g.lat,g.lon,now);if(e.polar)return e.polar==='day';for(var i=0;i<e.iv.length;i++)if(now>=e.iv[i][0]&&now<e.iv[i][1])return true;return false}
function today(g){g=g||geo;var now=Date.now(),e=events(g.lat,g.lon,now);if(e.polar)return null;var d=new Date(),a=new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime(),b=a+86400000;for(var i=0;i<e.iv.length;i++)if(e.iv[i][0]>=a&&e.iv[i][0]<b)return{rise:new Date(e.iv[i][0]),set:new Date(e.iv[i][1])};return null}
window.__sun={isDay:isDay,today:today,geo:function(){return geo},setGeo:function(g){geo=g;try{localStorage.setItem(G,JSON.stringify(g))}catch(e){}}};
window.__themeMode=m;
document.documentElement.setAttribute('data-theme',m==='auto'?(isDay(Date.now())?'light':'dark'):m);
})();
