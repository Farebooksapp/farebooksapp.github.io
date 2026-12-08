/* FareBooks public app helpers: file downloads in any browser, and a simple free trial + payment notice.
   Payment links stay empty until Stripe is set up; while they are empty, the app is free with no notice. */
(function(){
  // 1. Downloads: the apps ask for a "downloads" helper; give them one that saves files in any browser.
  if(!window.claude){
    window.claude={use:async function(name){
      if(name!=='downloads')return null;
      return{save:async function(r){
        var data=r.data,type=/\.ics$/.test(r.filename)?'text/calendar':/\.csv$/.test(r.filename)?'text/csv':/\.pdf$/.test(r.filename)?'application/pdf':/\.xlsx$/.test(r.filename)?'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'application/octet-stream';
        var blob=data instanceof Blob?data:new Blob([data],{type:type});
        var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=r.filename;document.body.appendChild(a);a.click();
        setTimeout(function(){URL.revokeObjectURL(a.href);a.remove();},1500);
        return{status:'saved'};
      }};
    }};
  }
  // 2. Trial and payment notice.
  var cfg=window.FB_ACCESS||{};
  var links=cfg.links||{};
  var anyLink=Object.keys(links).some(function(k){return !!links[k];});
  var KEY='fb-access-'+(cfg.product||'app');
  var st={};try{st=JSON.parse(localStorage.getItem(KEY)||'{}');}catch(e){}
  var save=function(){try{localStorage.setItem(KEY,JSON.stringify(st));}catch(e){}};
  if(!st.first){st.first=Date.now();save();}
  // Stripe sends people back to ?paid=<code> after paying.
  var q=new URLSearchParams(location.search);
  if(cfg.code&&q.get('paid')===cfg.code){st.paid=Date.now();save();history.replaceState(null,'',location.pathname+location.hash);}
  if(!anyLink||st.paid)return;
  var days=cfg.trialDays||14,left=Math.ceil(days-(Date.now()-st.first)/864e5);
  var css='.fbx{position:fixed;inset:0;background:rgba(10,20,50,.55);display:flex;align-items:center;justify-content:center;z-index:999;padding:16px}.fbx>div{background:#fff;color:#0f1a3d;border-radius:14px;max-width:440px;width:100%;padding:22px;font:16px/1.45 system-ui,sans-serif}.fbx h2{margin:0 0 8px;font-size:22px;color:#12317a}.fbx a.b{display:block;text-align:center;background:#12317a;color:#fff;text-decoration:none;border-radius:10px;padding:12px;margin:8px 0;font-weight:600}.fbx a.g{background:#fff;color:#12317a;border:2px solid #12317a}.fbx button{background:none;border:0;color:#5a6380;text-decoration:underline;font:inherit;cursor:pointer;margin-top:6px}.fbx small{display:block;color:#5a6380;margin-top:8px}.fbt{background:#fff4e5;color:#5a3a00;font:14px/1.4 system-ui,sans-serif;padding:8px 12px;text-align:center}.fbt a{color:#12317a;font-weight:600}';
  var s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
  function buttons(){return (cfg.plans||[]).filter(function(p){return links[p.key];}).map(function(p,i){return '<a class="b'+(i?' g':'')+'" href="'+links[p.key]+'" rel="noopener">'+p.label+'</a>';}).join('');}
  function show(){
    var o=document.createElement('div');o.className='fbx';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');
    o.innerHTML='<div><h2>Your free trial has ended</h2><p>'+(cfg.pitch||'')+'</p>'+buttons()+'<small>Secure payment by Stripe. Cancel any time. Your records stay on this device either way, and you can still download them.</small><button type="button">Not now</button></div>';
    o.querySelector('button').onclick=function(){o.remove();};
    document.body.appendChild(o);
  }
  function bar(){
    var b=document.createElement('div');b.className='fbt';
    b.innerHTML='Free trial: '+left+' day'+(left===1?'':'s')+' left. <a href="'+(cfg.pricing||'#')+'">See prices</a>';
    document.body.insertBefore(b,document.body.firstChild);
  }
  document.addEventListener('DOMContentLoaded',function(){ if(left<=0)show(); else bar(); });
})();
