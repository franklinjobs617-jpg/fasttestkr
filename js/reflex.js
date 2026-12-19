// No network, layout reads or persistence between the signal and the first hit.
(() => {
  'use strict';
  const el = id => document.getElementById(id);
  const field = el('field');
  const fps = !!el('aim');
  const timer = new window.PrecisionTimer();
  const names = {visual:'반응속도 테스트', aim:'랜덤 표적', fixed:'고정 신호'};
  const read = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  };
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { el('storage').textContent = '저장이 차단되어 이 탭에서만 기록을 확인할 수 있습니다.'; }
  }
  const history = new Map();
  const version = 'v2';
  let mode = fps ? 'aim' : 'visual';
  let input = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse';
  let round, delay, frame, flash, previous, completed = false, run = 0;
  let state = 'idle';
  const n = () => mode === 'aim' ? 10 : 5;
  const key = () => ['rft',version,mode,input].join(':');
  const ms = x => x == null ? '—' : x + ' ms';
  const empty = () => ({times:[],early:0,miss:0});
  function track(name, extra = {}) {
    window.gtag?.('event','rt_'+name,{locale:'ko', mode, input, version, session_run:run, ...extra});
  }
  function stats(r) {
    const a = [...r.times].sort((x,y) => x-y);
    const len = a.length;
    return {
      avg:len ? (mode==='aim' ? Math.round : Math.floor)(a.reduce((sum,x) => sum+x,0)/len) : null,
      best:a[0], median:len ? (a[Math.floor((len-1)/2)]+a[Math.floor(len/2)])/2 : null,
      acc:len+r.miss ? (100*len/(len+r.miss)).toFixed(1)+'%' : '—'
    };
  }
  function records() {
    if (!history.has(key())) {
      const stored = read(key(),[]);
      history.set(key(), Array.isArray(stored) ? stored.filter(r => Number.isFinite(r?.avg)).slice(0,10) : []);
    }
    return history.get(key());
  }
  function showRecords() {
    const list = el('entries');
    list.replaceChildren();
    const add = text => {
      const li = document.createElement('li');
      li.textContent = text;
      list.append(li);
    };
    records().forEach(r => add(r.date+' · '+ms(r.avg)+(mode==='aim'?' · '+r.acc:'')));
    if (!list.children.length) add('아직 이 입력 방식으로 완료한 기록이 없습니다.');
    if (mode === 'visual') {
      el('gamification-panel').textContent=records().length ?
        '최근 '+records().length+'세트 · 조기 입력 없는 세트 '+records().filter(r=>r.early===0).length+'회' : '';
      const allTime = Number(read('reactionHighScore',null));
      if(allTime>0) add('전체 최고 평균 · 이전 버전 포함 · '+ms(allTime));
      const old = read('reactionTest_recentRecords',[]);
      if (Array.isArray(old)) old.slice(0,5).forEach(r => {
        if (Number.isFinite(r?.score)) add('이전 버전 · '+ms(r.score));
      });
    }
    el('history').querySelector('summary').textContent =
      '최근 기록 · '+({mouse:'마우스',touch:'터치',keyboard:'키보드',pen:'펜'}[input] || input);
  }
  function paint() {
    const s = stats(round);
    el('avg').textContent = s.avg ?? '—';
    el('best').textContent = ms(s.best);
    el('median').textContent = ms(s.median);
    el('early').textContent = round.early+'회';
    el('metric').textContent = mode==='aim' ? '평균 명중 시간' : '평균 반응속도';
    const personal = el('personal');
    personal.parentElement.firstChild.textContent = mode==='aim' ? '명중률 ' : '최고 평균 ';
    personal.textContent = mode==='aim' ? s.acc : ms(read(key()+':best',records()[0]?.avg));
    el('slots').replaceChildren();
    for(let i=0;i<n();i++) {
      const span=document.createElement('span');
      span.textContent=round.times[i] ?? (i+1);
      span.className=round.times[i] == null ? '' : 'hit';
      span.title=(i+1)+'회 · '+ms(round.times[i]);
      el('slots').append(span);
    }
    el('step').textContent = String(Math.min(n(),round.times.length+1)).padStart(2,'0')+' / '+String(n()).padStart(2,'0');
  }
  function view(next, title, hint, action='눌러서 시작') {
    state=field.dataset.state=next;
    el('prompt').textContent=title;
    el('hint').textContent=hint;
    el('action').firstChild.textContent=action+' ';
    el('target').hidden=next!=='aim';
    field.setAttribute('aria-label',names[mode]+' · '+title+' '+hint);
  }
  function cancel() {
    clearTimeout(delay);
    clearTimeout(flash);
    cancelAnimationFrame(frame);
    el('feedback').textContent='';
    timer.reset();
  }
  function reset(message='') {
    cancel();
    round=empty();
    previous=null;
    el('report').hidden=true;
    el('notice').textContent='';
    el('fallback').hidden=true;
    el('sample').hidden=true;
    el('label').textContent=names[mode];
    el('control').textContent=mode==='aim'?'마우스 또는 터치':'클릭 · 터치 · Space';
    if (fps) {
      for (const x of ['aim','fixed']) el(x).setAttribute('aria-pressed',String(x===mode));
      el('next').textContent=mode==='aim'?'고정 신호 측정':'랜덤 표적 훈련';
    }
    view('idle',mode==='aim'?'훈련 시작':'테스트 시작',message || (mode==='aim'?'표적이 나타나면 중심을 눌러 주세요.':'초록색으로 바뀌면 바로 누르세요.'));
    paint();
    showRecords();
  }
  function wait() {
    cancel();
    view('wait','기다리세요',mode==='aim'?'표적이 보이면 누르세요.':'초록색 신호가 나오면 누르세요.');
    const randomDelay=mode==='aim'?500+Math.random()*1500:1000+Math.random()*2000;
    delay=setTimeout(() => {
      if (mode==='aim') {
        const target=el('target');
        target.style.left=(40+Math.random()*(field.clientWidth-80))+'px';
        target.style.top=(40+Math.random()*(field.clientHeight-80))+'px';
      }
      frame=requestAnimationFrame(() => {
        if (document.hidden) return interrupt();
        if (mode==='aim') view('aim','표적을 누르세요','');
        else view('go','지금!','바로 누르세요');
        timer.start();
      });
    },randomDelay);
  }
  function description(r,s) {
    return '평균 '+ms(s.avg)+' · 중앙값 '+ms(s.median)+' · 최고 '+ms(s.best)+' · 조기 입력 '+r.early+'회'+
      (mode==='aim'?' · 명중률 '+s.acc+' (명중 '+r.times.length+' / 빗나감 '+r.miss+')':'');
  }
  function advice(r) {
    if (r.early) return '신호를 끝까지 기다린 뒤 다시 도전하세요.';
    if (r.miss) return '다음 세트는 속도보다 정확도에 집중하세요.';
    return mode==='aim'?'모두 명중했어요. 다음에는 중앙값을 줄여 보세요.':'같은 기기로 한 번 더 측정해 중앙값을 비교하세요.';
  }
  function finish() {
    completed=true;
    const s=stats(round);
    const current={...s,early:round.early,date:new Date().toLocaleString('ko-KR')};
    const list=records();
    previous=list[0];
    list.unshift(current);
    list.length=Math.min(list.length,10);
    write(key(),list);
    if(mode!=='aim') {
      const bestKey=key()+':best';
      if(mode==='visual' && s.avg < (Number(read('reactionHighScore',null)) || Infinity)) write('reactionHighScore',s.avg);
      const old=Number(read(bestKey,null));
      if(!old || old>s.avg) write(bestKey,s.avg);
    }
    view('done',ms(s.avg),'측정 완료 · '+names[mode],'다시 도전');
    el('report').hidden=false;
    el('modeName').textContent=names[mode]+' · '+n()+'회 완료';
    el('advice').textContent=advice(round);
    el('summary').textContent=description(round,s);
    if (mode==='visual' && !round.early) el('summary').textContent+=' · 🏅 조기 입력 없이 완료';
    if (mode==='aim') {
      const badge=['RADIANT','IMMORTAL','DIAMOND','PLATINUM','GOLD','SILVER']
        [[150,180,210,240,270].filter(limit=>s.avg>=limit).length];
      el('summary').textContent+=' · 연습 배지 '+badge+' (실제 게임 티어와 무관)';
    }
    el('compare').textContent=previous ?
      '이전 세트 평균 '+ms(previous.avg)+' · 중앙값 '+ms(previous.median)+(mode==='aim'?' · 명중률 '+previous.acc:'') :
      '첫 기록입니다. 같은 모드와 입력 방식으로 재측정하면 이전 기록과 비교할 수 있습니다.';
    paint();
    showRecords();
    track('complete',{mean_ms:s.avg,median_ms:s.median,miss_count:round.miss,early_count:round.early});
    el('report').focus({preventScroll:true});
    el('report').scrollIntoView({block:'nearest'});
  }
  function press(kind,hit) {
    if (mode==='aim' && kind==='keyboard') {
      el('control').textContent='키보드는 고정 신호를 선택하세요.';
      return;
    }
    if (state==='done') reset();
    if (state==='idle') {
      input=kind;
      run++;
      if(completed) track('retry');
      completed=false;
      track('start');
      paint();
      showRecords();
      el('sample').hidden=true;
      return wait();
    }
    if(kind!==input) return;
    if(state==='between') return wait();
    if(state==='wait') {
      cancel();
      round.early++;
      view('between','너무 빨라요','이번 시도는 기록하지 않았어요.','같은 회차 다시 시작');
      paint();
      track('early');
      return;
    }
    if(state==='aim' && !hit) {
      round.miss++;
      el('feedback').textContent='빗나감 '+round.miss;
      clearTimeout(flash);
      flash=setTimeout(()=>el('feedback').textContent='',280);
      paint();
      return;
    }
    if(state!=='go' && state!=='aim') return;
    const elapsed=Math.round(timer.stop());
    round.times.push(elapsed);
    cancel();
    if(round.times.length===n()) return finish();
    paint();
    if(mode==='aim') wait();
    else view('between',ms(elapsed),'다음 신호를 준비하세요.','다음 회차 시작');
  }
  field.addEventListener('pointerdown',e=>{
    if(e.button!==0 || !e.isPrimary) return;
    press(e.pointerType||'mouse',e.target===el('target'));
  });
  field.addEventListener('keydown',e=>{
    if (![' ','Enter'].includes(e.key)) return;
    e.preventDefault();
    if(!e.repeat) press('keyboard',false);
  });
  field.addEventListener('click',e=>{
    if(e.detail===0 && !e.pointerType) press('keyboard',false);
  });
  function interrupt() {
    if(!['idle','done'].includes(state)) reset('환경이 바뀌어 측정을 취소했어요. 다시 시작하세요.');
  }
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) interrupt(); });
  window.addEventListener('pagehide',interrupt);
  let width=field.clientWidth;
  window.addEventListener('resize',()=>{
    if(width!==field.clientWidth) interrupt();
    width=field.clientWidth;
  });
  window.addEventListener('orientationchange',interrupt);
  el('reset').onclick=()=>{completed=false;reset();};
  el('retry').onclick=e=>{
    reset();
    field.scrollIntoView({block:'center'});
    field.focus({preventScroll:true});
    const kind=e.pointerType || (e.detail?input:'keyboard');
    if(mode!=='aim' || kind!=='keyboard') press(kind,false);
  };
  function change(m) {
    if(m===mode) return;
    track('next',{destination:m});
    completed=false;
    mode=m;
    reset();
    field.scrollIntoView({block:'nearest'});
  }
  if(fps) ['aim','fixed'].forEach(m=>el(m).onclick=()=>change(m));
  el('next').onclick=()=>{
    if(fps) return change(mode==='aim'?'fixed':'aim');
    track('next',{destination:'aim'});
    location.href='/valorant-banungsokdo-test.html';
  };
  el('clear').onclick=()=>{
    if(!confirm('현재 입력 방식의 최근 기록을 지울까요? 이전 버전과 최고 기록은 유지됩니다.')) return;
    history.set(key(),[]);
    write(key(),[]);
    showRecords();
  };
  el('example').onclick=()=>{
    const r=mode==='aim'?{times:[331,310,354,435,295,367,390,315,330,343],miss:2,early:0}:
      {times:[180,190,200,210,420],miss:0,early:0};
    const sample=el('sample');
    sample.hidden=!sample.hidden;
    sample.replaceChildren();
    for(const line of ['예시 · '+names[mode],advice(r),description(r,stats(r)),r.times.join(' · ')+' ms']) {
      const item=document.createElement(sample.children.length===1?'h2':'p');
      item.textContent=line;
      sample.append(item);
    }
    if(!sample.hidden) sample.focus();
  };
  el('share').onclick=async()=>{
    const text='ReactFastTest · '+names[mode]+' · '+el('summary').textContent+
      ' https://reactfasttest.com/'+(fps?'valorant-banungsokdo-test.html':'');
    track('share',{status:'attempt'});
    try {
      await navigator.clipboard.writeText(text);
      el('notice').textContent='결과를 복사했어요.';
      track('share',{status:'copied'});
    } catch {
      el('notice').textContent='아래 결과를 직접 복사하세요.';
      const box=el('fallback');
      box.value=text;
      box.hidden=false;
      box.select();
      track('share',{status:'manual'});
    }
  };
  reset();
})();
