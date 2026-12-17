/* FareBooks public app helpers: file downloads in any browser, and a simple free trial + payment notice.
   Payment links stay empty until Stripe is set up; while they are empty, the app is free with no notice.
   cfg.portal: Stripe customer portal sign-in link, used to restore access on a new device and to manage or cancel. */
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
  var cfg=window.FB_ACCESS||{};
  // 2. Back up and restore: one file with everything, to move records to a new phone or computer.
  if(cfg.dataKey){document.addEventListener('DOMContentLoaded',function(){
    var foot=document.querySelector('.foot');if(!foot)return;
    var css3='.fbk{border:1px solid #dde2ee;border-radius:12px;padding:12px 14px;margin:14px 0;font:15px/1.45 system-ui,sans-serif}.fbk b{display:block;margin-bottom:4px}.fbk button,.fbk label{display:inline-block;margin:6px 8px 0 0;padding:8px 12px;border-radius:9px;border:2px solid #12317a;background:#fff;color:#12317a;font:600 14px system-ui,sans-serif;cursor:pointer}.fbk input{display:none}.fbk p{margin:6px 0 0}.fbk-bar{border:2px solid #d9432a;background:#fff4f1;color:#1a1f36;border-radius:12px;padding:12px 14px;margin:0 0 14px;font:15px/1.45 system-ui,sans-serif}.fbk-bar b{display:block;margin-bottom:4px}.fbk-bar button{display:inline-block;margin:8px 8px 0 0;padding:8px 12px;border-radius:9px;border:2px solid #12317a;background:#fff;color:#12317a;font:600 14px system-ui,sans-serif;cursor:pointer}.fbk-bar .fbk-now{background:#12317a;color:#fff}';
    var s3=document.createElement('style');s3.textContent=css3;document.head.appendChild(s3);
    var box=document.createElement('div');box.className='fbk';
    box.innerHTML='<b>Back up or move your records</b>Save one backup file, then open it here on your new phone or computer to bring everything over.<br><button type="button" class="fbk-save">Download backup</button><label>Restore from backup<input type="file" accept=".json,application/json"></label><p class="fbk-msg" aria-live="polite"></p>';
    foot.parentNode.insertBefore(box,foot);
    var msg=box.querySelector('.fbk-msg');
    var bk=cfg.dataKey+'-backup-';
    function get(k){try{return localStorage.getItem(bk+k);}catch(e){return null;}}
    function put(k,v){try{localStorage.setItem(bk+k,String(v));}catch(e){}}
    function showLast(){var l=+get('last');var el=box.querySelector('.fbk-last');if(!el){el=document.createElement('p');el.className='fbk-last';box.insertBefore(el,msg);}el.textContent=l?'Last backup: '+new Date(l).toLocaleDateString('en-CA',{year:'numeric',month:'long',day:'numeric'})+'.':'No backup made yet.';}
    function markBackup(raw){put('last',Date.now());put('size',raw.length);put('snooze','');showLast();}
    box.querySelector('.fbk-save').onclick=function(){
      var raw=null;try{raw=localStorage.getItem(cfg.dataKey);}catch(e){}
      if(!raw){msg.textContent='Nothing to back up yet.';return;}
      var file=JSON.stringify({app:cfg.product,saved:new Date().toISOString(),data:JSON.parse(raw)});
      var d=new Date(),n=(cfg.product==='fleet'?'FareBooks-Fleet':'FareBooks')+'-backup-'+d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)+'.json';
      window.claude.use('downloads').then(function(dl){return dl.save({filename:n,data:file});}).then(function(){msg.textContent='Backup saved as '+n+'. Keep it somewhere safe, like your email or cloud storage.';markBackup(raw);});
    };
    box.querySelector('.fbk-save').id='fbkSave';
    showLast();
    // Reminder: records live only in this browser, so nudge a backup when there are changes not yet backed up.
    (function(){
      var raw=null;try{raw=localStorage.getItem(cfg.dataKey);}catch(e){}
      if(!raw||raw.length<200)return; // nothing real entered yet
      var now=Date.now(),day=864e5;
      var since=+get('since');if(!since){put('since',now);since=now;}
      var last=+get('last'),snooze=+get('snooze');
      if(snooze&&now<snooze)return;
      if(last&&get('size')===String(raw.length))return; // nothing changed since the last backup
      if(last?now-last<14*day:now-since<3*day)return;
      var bar=document.createElement('div');bar.className='fbk-bar';bar.setAttribute('role','status');
      bar.innerHTML='<b>Back up your records</b>'+(last?'Your last backup was '+new Date(last).toLocaleDateString('en-CA',{month:'long',day:'numeric'})+' and you\'ve added records since.':'You haven\'t made a backup yet.')+' Everything is saved only in this browser, so a lost phone or cleared browser data would erase it.<br><button type="button" class="fbk-now">Download backup now</button><button type="button" class="fbk-later">Remind me in a week</button>';
      var main=document.querySelector('main');(main||document.body).insertBefore(bar,(main||document.body).firstChild);
      bar.querySelector('.fbk-now').onclick=function(){document.getElementById('fbkSave').click();bar.remove();};
      bar.querySelector('.fbk-later').onclick=function(){put('snooze',now+7*day);bar.remove();};
    })();
    var inp=box.querySelector('input');
    inp.onchange=function(){
      var f=inp.files[0];if(!f)return;var r=new FileReader();
      r.onload=function(){
        var o=null;try{o=JSON.parse(r.result);}catch(e){}
        if(!o||typeof o.data!=='object'||!o.data){msg.textContent='That file is not a FareBooks backup.';inp.value='';return;}
        if(o.app!==cfg.product){msg.textContent='That backup is from '+(o.app==='fleet'?'FareBooks Fleet':'FareBooks')+'. Open it in that app instead.';inp.value='';return;}
        msg.innerHTML='This replaces everything in this browser with the backup from '+(function(){var d=new Date(o.saved);return isNaN(d)?'an unknown date':d.toLocaleDateString('en-CA',{year:'numeric',month:'long',day:'numeric'});})()+'. <button type="button" class="fbk-yes">Replace my records</button> <button type="button" class="fbk-no">Cancel</button>';
        msg.querySelector('.fbk-no').onclick=function(){msg.textContent='Nothing changed.';inp.value='';};
        msg.querySelector('.fbk-yes').onclick=function(){try{localStorage.setItem(cfg.dataKey,JSON.stringify(o.data));location.reload();}catch(e){msg.textContent='Could not restore: this browser blocked saving.';}};
      };
      r.readAsText(f);
    };
  });}
  // 3. Trial and payment notice.
  var links=cfg.links||{};
  var anyLink=Object.keys(links).some(function(k){return !!links[k];});
  var KEY='fb-access-'+(cfg.product||'app');
  var st={};try{st=JSON.parse(localStorage.getItem(KEY)||'{}');}catch(e){}
  var save=function(){try{localStorage.setItem(KEY,JSON.stringify(st));}catch(e){}};
  if(!st.first){st.first=Date.now();save();}
  // Stripe sends people back to ?paid=<code> after paying.
  var q=new URLSearchParams(location.search);
  if(cfg.code&&q.get('paid')===cfg.code){st.paid=Date.now();save();history.replaceState(null,'',location.pathname+location.hash);}
  var portal=cfg.portal||'';
  function manage(){
    if(!portal)return;
    var css2='.fbm{font:14px/1.4 system-ui,sans-serif;text-align:center;padding:14px 12px;color:#5a6380}.fbm a{color:#12317a;font-weight:600}';
    var s2=document.createElement('style');s2.textContent=css2;document.head.appendChild(s2);
    var m=document.createElement('div');m.className='fbm';
    m.innerHTML='Your subscription: <a href="'+portal+'" rel="noopener">manage or cancel</a>';
    document.body.appendChild(m);
  }
  if(st.paid){document.addEventListener('DOMContentLoaded',manage);return;}
  if(!anyLink)return;
  var days=cfg.trialDays||14,left=Math.ceil(days-(Date.now()-st.first)/864e5);
  var css='.fbx{position:fixed;inset:0;background:rgba(10,20,50,.55);display:flex;align-items:center;justify-content:center;z-index:999;padding:16px}.fbx>div{background:#fff;color:#0f1a3d;border-radius:14px;max-width:440px;width:100%;padding:22px;font:16px/1.45 system-ui,sans-serif}.fbx h2{margin:0 0 8px;font-size:22px;color:#12317a}.fbx a.b{display:block;text-align:center;background:#12317a;color:#fff;text-decoration:none;border-radius:10px;padding:12px;margin:8px 0;font-weight:600}.fbx a.g{background:#fff;color:#12317a;border:2px solid #12317a}.fbx button{background:none;border:0;color:#5a6380;text-decoration:underline;font:inherit;cursor:pointer;margin-top:6px}.fbx small{display:block;color:#5a6380;margin-top:8px}.fbt{background:#fff4e5;color:#5a3a00;font:14px/1.4 system-ui,sans-serif;padding:8px 12px;text-align:center}.fbt a{color:#12317a;font-weight:600}';
  var s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
  function buttons(){return (cfg.plans||[]).filter(function(p){return links[p.key];}).map(function(p,i){return '<a class="b'+(i?' g':'')+'" href="'+links[p.key]+'" rel="noopener">'+p.label+'</a>';}).join('');}
  function show(){
    var o=document.createElement('div');o.className='fbx';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');
    o.innerHTML='<div><h2>Your free trial has ended</h2><p>'+(cfg.pitch||'')+'</p>'+buttons()+(portal?'<a class="b g" href="'+portal+'" rel="noopener">Already subscribed? Restore access</a>':'')+'<small>Secure payment by Stripe. Cancel any time. Your records stay on this device either way, and you can still download them.</small><button type="button">Not now</button></div>';
    o.querySelector('button').onclick=function(){o.remove();};
    document.body.appendChild(o);
  }
  function bar(){
    var b=document.createElement('div');b.className='fbt';b.setAttribute('role','region');b.setAttribute('aria-label','Free trial');
    b.innerHTML='Free trial: '+left+' day'+(left===1?'':'s')+' left. <a href="'+(cfg.pricing||'#')+'">See prices</a>'+(portal?' · <a href="'+portal+'" rel="noopener">Already subscribed?</a>':'');
    document.body.insertBefore(b,document.body.firstChild);
  }
  document.addEventListener('DOMContentLoaded',function(){ if(left<=0)show(); else bar(); });
})();
