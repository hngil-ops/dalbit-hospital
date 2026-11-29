/* 달빛어린이병원 찾기 - 필터 & 지금 운영 여부 */
(function(){
  var DATA = window.DALBIT_DATA || [];
  var DAYS = ['일','월','화','수','목','금','토']; /* getDay() 기준 */
  var regionSel = document.getElementById('f-region');
  var qInput = document.getElementById('f-q');
  var results = document.getElementById('results');
  var line = document.getElementById('result-line');
  var chips = Array.prototype.slice.call(document.querySelectorAll('.chip'));
  var state = {now:false, weekday:false, weekend:false, late:false};

  function nowKST(){
    var d = new Date();
    var parts = new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Seoul',hour12:false,
      year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',weekday:'short'}).formatToParts(d);
    var o = {};
    parts.forEach(function(p){ o[p.type]=p.value; });
    var wd = {Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6}[o.weekday];
    var day = parseInt(o.day,10), month = parseInt(o.month,10), year=parseInt(o.year,10);
    /* 그 달의 몇 번째 해당 요일인지 */
    var nth = Math.floor((day-1)/7)+1;
    return {hour:parseInt(o.hour,10), minute:parseInt(o.minute,10), wd:wd, day:day, month:month, year:year, nth:nth,
      mins:parseInt(o.hour,10)*60+parseInt(o.minute,10)};
  }

  function parseSlot(v){
    if(!v) return null;
    v = String(v).trim();
    if(v==='-'||v==='') return null;
    var m = v.match(/^(?:([\d,\s]+)째주\s*)?(\d\d):(\d\d)~(\d\d):(\d\d)$/);
    if(!m) return null;
    var weeks = null;
    if(m[1]){ weeks = (m[1].match(/\d/g)||[]).map(Number); }
    return {weeks:weeks, start:+m[2]*60 + +m[3], end:+m[4]*60 + +m[5]};
  }

  /* data.h = [월,화,수,목,금,토,일,공휴일] */
  var IDX = {1:0,2:1,3:2,4:3,5:4,6:5,0:6};

  function slotFor(h, nk){
    var i = IDX[nk.wd];
    var s = parseSlot(h[i]);
    if(!s) return null;
    if(s.weeks && s.weeks.indexOf(nk.nth)<0) return null;
    return s;
  }
  function openNow(item, nk){
    var s = slotFor(item.h, nk);
    if(!s) return false;
    var end = s.end;
    if(nk.mins >= s.start && nk.mins < end) return true;
    /* 자정 넘김: 전날 시작해 오늘 끝나는 구간 */
    if(end > 1440){
      var prev = (nk.wd+6)%7;
      var ps = parseSlot(item.h[prev]);
      if(ps && nk.mins < (ps.end-1440)) return true;
    }
    return false;
  }
  function hasWeekday(item){ return [0,1,2,3,4].some(function(i){ return parseSlot(item.h[i]); }); }
  function hasWeekend(item){ return [5,6,7].some(function(i){ return parseSlot(item.h[i]); }); }
  function isLate(item){ return item.h.some(function(v){ var s=parseSlot(v); return s && s.end>=1440; }); }

  function regionHint(){
    var r = regionSel.value;
    return r ? r + ' ' : '전국 ';
  }

  function render(){
    var nk = nowKST();
    var r = regionSel.value, q = (qInput.value||'').trim().toLowerCase();
    var list = DATA.filter(function(it){
      if(r && it.r !== r) return false;
      if(q){
        var hay = (it.n+' '+it.l+' '+it.a+' '+it.t).toLowerCase();
        if(hay.indexOf(q)<0) return false;
      }
      if(state.now && !openNow(it, nk)) return false;
      if(state.weekday && !hasWeekday(it)) return false;
      if(state.weekend && !hasWeekend(it)) return false;
      if(state.late && !isLate(it)) return false;
      return true;
    });
    list.sort(function(a,b){ return a.n.localeCompare(b.n,'ko'); });
    var cap = 200;
    var html = list.slice(0,cap).map(function(it){
      var open = openNow(it, nk);
      return '<a class="rcard" href="'+it.u+'">'
        + '<span class="rc-top"><span class="rc-name">'+esc(it.n)+'</span><span class="rc-region">'+esc(it.r)+' · '+esc(it.l)+'</span></span>'
        + '<span class="rc-meta">'+(open?'<strong style="color:#12855b">진료시간상 운영 중</strong> · ':'')+esc(hoursText(it))+'</span>'
        + '<span class="rc-tel">☎ '+esc(it.t)+'</span>'
        + '</a>';
    }).join('');
    results.innerHTML = html || '<p class="empty">조건에 맞는 병원이 없습니다. 지역을 넓히거나 필터를 풀어보세요.</p>';
    var openCount = list.filter(function(it){ return openNow(it,nk); }).length;
    line.textContent = regionHint() + '결과 ' + list.length + '곳'
      + (state.now ? '' : ' · 이 중 공식 진료시간상 지금(' + pad(nk.hour)+':'+pad(nk.minute) + ') 진료 중 ' + openCount + '곳')
      + (list.length>cap ? ' (상위 '+cap+'곳 표시, 조건을 좁혀 보세요)' : '');
  }

  function esc(s){ return String(s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];}); }
  function pad(n){ return (n<10?'0':'')+n; }

  function shortSlot(v){
    if(!v||v==='-') return null;
    var m = String(v).match(/^(?:([\d,\s]+)째주\s*)?(\d\d:\d\d)~(\d\d:\d\d)$/);
    if(!m) return v;
    var pre = '';
    if(m[1]){
      var ws = (m[1].match(/\d/g)||[]).map(Number).sort(function(a,b){return a-b;});
      pre = (ws.join(',')==='1,2,3,4,5') ? '' : ws.join('·')+'째주 ';
    }
    return pre + m[2]+'~'+m[3];
  }
  function hoursText(it){
    var bits = [];
    var wd = it.h.slice(0,5);
    var act = wd.filter(function(v){ return v && v!=='-'; });
    if(act.length===5 && wd.every(function(v){return v===wd[0];})) bits.push('평일 '+wd[0]);
    else if(act.length && act.every(function(v){return v===act[0];})){
      var names = ['월','화','수','목','금'].filter(function(_,i){ return wd[i] && wd[i]!=='-'; });
      bits.push('평일 '+names.join('')+' '+act[0]);
    } else {
      var per = wd.map(function(v,i){ return (v&&v!=='-') ? ['월','화','수','목','금'][i]+' '+shortSlot(v) : null; }).filter(Boolean);
      if(per.length) bits.push(per.join(', '));
    }
    [['토',5],['일',6],['공휴일',7]].forEach(function(p){
      var v = it.h[p[1]];
      if(v && v!=='-') bits.push(p[0]+' '+shortSlot(v));
    });
    return bits.join(' · ') || '진료시간 정보 없음';
  }

  /* 상단 현재 시각 박스 */
  function paintNow(){
    var box = document.getElementById('nowbox');
    if(!box) return;
    var nk = nowKST();
    var openAll = DATA.filter(function(it){ return openNow(it, nk); });
    var todayName = DAYS[nk.wd];
    var hh = pad(nk.hour)+':'+pad(nk.minute);
    var tomorrow = (nk.hour*60+nk.minute) > 20*60;
    var sub = '';
    if(tomorrow){
      sub = '밤이 늦었습니다. 지금 문을 연 곳이 없다면 119 상담이나 아이안심톡으로 가까운 진료 가능 기관을 확인하세요.';
    } else if(nk.hour>=18){
      sub = '평일·주말 저녁 시간대입니다. 아래 필터에서 “지금 운영 중”을 눌러 가까운 곳을 추려보세요.';
    } else if(nk.hour<10){
      sub = '이른 아침이라 운영 중인 곳이 적습니다. 위급하면 119에 신고하세요.';
    } else {
      sub = '낮 시간대입니다. 오늘 밤이나 주말에 갈 곳을 미리 정해두면 마음이 놓입니다.';
    }
    box.innerHTML = '<p class="now-line">지금은 <strong>'+nk.month+'월 '+nk.day+'일 '+todayName+'요일 '+hh+'</strong> · '
      + '공식 진료시간 기준 문을 연 달빛어린이병원은 <strong>'+openAll.length+'곳</strong>입니다.</p>'
      + '<p class="now-sub">'+esc(sub)+' 실제 운영 여부는 병원 사정에 따라 다를 수 있으니 전화로 확인하세요.</p>';
  }

  if(regionSel){ regionSel.addEventListener('change', render); }
  if(qInput){
    var t;
    qInput.addEventListener('input', function(){ clearTimeout(t); t=setTimeout(render,120); });
  }
  chips.forEach(function(c){
    c.addEventListener('click', function(){
      var f = c.getAttribute('data-filter');
      if(f==='reset'){
        state={now:false,weekday:false,weekend:false,late:false};
        regionSel.value=''; qInput.value='';
        chips.forEach(function(x){ x.setAttribute('aria-pressed','false'); });
      } else {
        state[f] = !state[f];
        c.setAttribute('aria-pressed', state[f] ? 'true':'false');
      }
      render();
    });
  });
  if(results){ paintNow(); render(); }
})();
