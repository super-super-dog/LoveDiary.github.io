(() => {
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g,c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const paths = {
  book:'M12 6Q7 2 2 4v15q5-2 10 1 5-3 10-1V4q-5-2-10 2v14 M5 8l4 1m-4 3 4 1m6-4 4-1m-4 5 4-1',
  heart:'M12 21C5 16 1 12 2 7a5.7 5.7 0 0 1 10-1 5.7 5.7 0 0 1 10 1c1 5-3 9-10 14Z',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  pen:'M4 16 16 4c3-4 7 0 4 3L8 19l-5 2 1-5Zm10-9 4 4M4 16l4 3m6 2h8',
  image:'M2 6q0-3 3-3h14q3 0 3 3v12q0 3-3 3H5q-3 0-3-3Zm0 10 6-6 7 8m-2-2 4-4 5 5M17 7a1.4 1.4 0 1 1-2.8 0 1.4 1.4 0 1 1 2.8 0Z',
  camera:'M3 6h4l2-3h6l2 3h4q2 0 2 2v10q0 2-2 2H3q-2 0-2-2V8q0-2 2-2ZM17 13a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  left:'m15 5-7 7 7 7', right:'m9 5 7 7-7 7', arrow:'M3 12h18m-6-6 6 6-6 6',
  x:'M5 5l14 14M5 19 19 5',plus:'M12 4v16M4 12h16',
  box:'M2 4h20v5H2zm2 5v12h16V9m-11 4h6',
  folder:'M2 5q0-2 2-2h5l3 4h8q2 0 2 2v9q0 2-2 2H4q-2 0-2-2Z',
  trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 5v6m4 0v-6',
  upload:'M12 16V3m-5 5 5-5 5 5M3 15v6h18v-6',
  download:'M12 3v13m-5-5 5 5 5-5M3 16v5h18v-5',
  shuffle:'M4 11a8 8 0 0 1 14-5l2 2m0-5v5h-5m5 5a8 8 0 0 1-14 5l-2-2m0 5v-5h5',
  calendar:'M3 6q0-2 2-2h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2ZM3 10h18M8 2v5m8-5v5',
  crop:'M6 2v16h16M2 6h16v16',
  star:'M12 2l2.9 6.5L22 10l-5.2 5 .9 7L12 18.4 5.7 22l1.2-7L2 10l7-1.5Z'
};
const icon = n => `<svg class="i" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[n]}"/></svg>`;
$$('[data-icon]').forEach(e => e.insertAdjacentHTML('afterbegin',icon(e.dataset.icon)));
const label = {diary:'正篇日记',moment:'日常分享',upload:'单独上传'};
const fmt = d => d ? d.replaceAll('-','.') : '某个普通的日子';
const art = (name,caption) => ({src:'art/' + name + '.webp',caption,after:-1,position:50});
const sample = [
  ['25','前 AI 时代？','到底是我在纠缠岁月，还是岁月对我穷追不舍？\n记录一些关于时间、记忆与变化的复杂心情。','成长与思考',[art('village','冬日手记')]],
  ['18','雪夜回眸','十三号列车驶向雪境小镇。有人告别，也有人在身后轻轻叫住了她。','故事与想象',[art('train','雪夜回眸')]],
  ['04','你的生活合该你自己掌舵','不必急着抵达某个地方。只要方向仍在自己手中，就可以慢慢走。','写给自己',[art('river','晚霞备忘')]],
  ['25','','翻到以前的视频，突然觉得时间真的走得好快。那些当时以为平常的片段，原来都在悄悄发光。','生活碎片',[art('river','天空收藏夹'),art('apple','温暖日常')],'南京'],
  ['24','','今天给自己的画上了颜色。虽然还不够满意，但每次动笔都比上次更靠近心里想要的样子。','画画日记',[art('desk','冬日下午的画桌')],'宿舍'],
  ['21','','下雪的时候，世界好像会自动调低音量。想把这样的天气收藏起来。','冬日散步',[art('snow','冬天的颜色')],'雪天'],
  ['','','愿我们都有重新开始的勇气，也有慢慢生活的底气。','随手记',[]]
].map(([day,title,body,tag,images,place],i) => ({id:'demo-'+i,type:title?'diary':'moment',
    title,body,images,place,season:'',date:day?'2026-12-'+day:'',tags:[tag],demo:true}));
let rows=[], hearts=[], demoOff=false, active=[], diaries=[], moments=[], photos=[], urls=new Map();
let page='home', season='', tag='', kind='all', source='', wall=[], gallery=[], current=0;
let editing, staged=[], dirty=false, saving=false, timer, importSeason='', locked=false;
const find = id => rows.concat(sample).find(x=>x.id===id);
const liked = x => x.demo ? hearts.includes(x.id) : x.liked;
const btn = (action,title,ico,cls='secondary',id='') => `<button type="button" class="${cls}" data-act="${action}" data-id="${id}">${ico?icon(ico):''}${esc(title)}</button>`;
function notify(msg) {
  const t=$('#toast');
  (document.querySelector('dialog[open]:last-of-type') || $$('dialog[open]').at(-1) || document.body).append(t);
  t.textContent=msg;
  t.hidden=false;
  clearTimeout(timer);
  timer=setTimeout(()=>t.hidden=true,4300);
}
function failure(e) {
  console.error(e);
  notify(e.name==='QuotaExceededError' ? '空间不足，请先备份并释放空间后重试。' : (e.message || '未能保存，请重试'));
}
function show(k) {
  const d=$(k);
  if (!d.open) d.showModal();
  d.scrollTop=0;
}
function ask(question,choices) {
  return new Promise(resolve=>{
    $('#question').textContent=question;
    $('#answers').innerHTML=choices.map(([v,s],i)=>`<button class="${i===choices.length-1?'primary':'secondary'}" value="${v}">${s}</button>`).join('');
    const d=$('#confirm');
    d.returnValue='';
    d.onclose=()=>resolve(d.returnValue);
    $('#answers').onclick=e=>{ if(e.target.value) d.close(e.target.value); };
    show('#confirm');
  });
}
function photoURL(p) {
  if (p.src) return p.src;
  // Object URLs are session-only. Never put one on an IndexedDB record.
  if (!urls.has(p.blob)) urls.set(p.blob, URL.createObjectURL(p.blob));
  return urls.get(p.blob);
}
const image = (p,alt='',cls='') => `<img class="${cls}" src="${photoURL(p)}" alt="${esc(p.caption || alt)}" style="object-position:50% ${p.position??50}%" loading="lazy">`;
function sortDate(a,b) { return b.date.localeCompare(a.date) || b.created-a.created; }
function collect() {
  active=rows.filter(x=>!x.draft&&!x.deleted).sort(sortDate);
  const byType=t=>active.filter(x=>x.type===t);
  const list=t=>byType(t).length || demoOff ? byType(t) : sample.filter(x=>x.type===t);
  diaries=list('diary');
  moments=list('moment');
  photos=active.flatMap(x=>x.images.map((p,i)=>({x,p,i})));
  if (!photos.length && !demoOff) {
    const distinct=new Set();
    photos=sample.flatMap(x=>x.images.map((p,i)=>({x,p,i}))).filter(({p})=>!distinct.has(p.src)&&distinct.add(p.src));
  }
}
async function refresh() {
  const data=await Journal.read();
  $$('img[src^="blob:"]').forEach(i=>i.removeAttribute('src'));
  urls.forEach(u=>URL.revokeObjectURL(u));
  urls.clear();
  rows=data;
  collect();
}
function like(x) {
  return `<button type="button" class="heart" aria-label="${liked(x)?'取消收藏':'收藏'}" aria-pressed="${!!liked(x)}" data-id="${x.id}" data-act="like">${icon('heart')}</button>`;
}
const hint = list => list[0]?.demo ? '<span class="sample">示例</span>' : '';
const empty = text => `<div class="empty"><img src="art/dreamer.svg" alt="" width="68"><p>${esc(text)}</p></div>`;
function heading(ico,title,en,actions='',big=false) {
  const h=big?'h1':'h2';
  return `<div class="heading"><${h}>${icon(ico)}${title}<i>${en}</i></${h}><div class="actions">${actions}</div></div>`;
}
const more=(to,s='查看全部')=>`<a class="more" href="#${to}">${s}${icon('arrow')}</a>`;
function card(x,mode='diary') {
  const moment=mode==='moment';
  const p=x.images[0], count=x.images.length;
  const photo=p?`<div class="cover">${image(p,x.title||'日常照片')}${count>1?`<b>${icon('image')}${count}</b>`:''}</div>`:'';
  return `<article class="card ${mode} ${!p?'plain':''}">
    <a href="#entry/${x.id}">
      ${photo}
      <div class="cardBody">
        ${moment?'':`<h3>${esc(x.title)}</h3>`}
        ${mode!=='diary'||!p?`<p>${esc(x.body.slice(0,170))}</p>`:''}
        <div class="meta">${icon('calendar')}${fmt(x.date)}${x.place?' · '+esc(x.place):''}
        ${mode==='row'&&x.season?`<span>${esc(x.season)}</span>`:''}</div>
      </div>
    </a>${like(x)}
  </article>`;
}
function home() {
  return `<section class="hero">
    <img class="landscape" src="art/cover.webp" fetchpriority="high" alt="落雪的黄昏，白日幻想家和小金毛苹果一起看着小镇的灯火">
    <div class="heroText">
      <h1>白日幻想家</h1>
      <div class="signature">Daydreamer <span>✧</span></div>
      <p>把生活写成日记，<br>把幻想变成现实。</p>
      <div class="actions">${btn('diary','写一篇日记','pen','primary')}${btn('moment','发个日常','camera')}</div>
    </div>
  </section>
  <section>${heading('book','最近的日记','Journal',hint(diaries)+more('diaries'))}
    <div class="grid">${diaries.slice(0,3).map(x=>card(x)).join('')||empty('写一篇日记，留给未来的自己。')}</div>
  </section>
  <section>${heading('sun','日常分享','Moments',hint(moments)+more('moments'))}
    <div class="grid">${moments.slice(0,3).map(x=>card(x,'moment')).join('')||empty('随手记下生活里的一小件事。')}</div>
  </section>
  <section>${heading('camera','偶然拾起的时光','Gallery',btn('shuffle','换一组','shuffle','more')+more('photos','照片墙'))}
    <div id="wall" class="strip"></div></section>`;
}
function options(list,value,name) {
  return `<select aria-label="${name}" id="${name}">${list.map(([key,v])=>`<option value="${esc(key)}" ${value===key?'selected':''}>${esc(v)}</option>`).join('')}</select>`;
}
function filterButtons(key,menu,val) {
  return `<div class="filters">${menu.map(([k,s])=>`<button data-${key}="${esc(k)}" aria-pressed="${k===val}">${esc(s)}</button>`).join('')}</div>`;
}
function journalPage() {
  const names=[...new Set(diaries.map(x=>x.season).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'zh-Hans-CN',{numeric:true}));
  if (!names.includes(season)) season='';
  const list=diaries.filter(x=>!season||x.season===season);
  let month='';
  return heading('book','正篇日记','Journal',btn('diary','写一篇日记','pen','primary'),true)+
    `<div class="bar">${filterButtons('season',[['','全部日记'],...names.map(n=>[n,n])],season)}
     <div>${hint(list)} <small>共 ${list.length} 篇</small></div></div>`+
    (list.map(x=>{
      const m=x.date.slice(0,7);
      const head=m!==month?`<h3 class="month">${m.replace('-',' 年 ')} 月</h3>`:'';
      month=m;
      return head+card(x,'row');
    }).join('')||empty('属于你的第一篇日记，会从这里开始。'));
}
function momentPage() {
  const tags=[...new Set(moments.flatMap(x=>x.tags))];
  if (!tags.includes(tag)) tag='';
  const list=moments.filter(x=>(!tag||x.tags.includes(tag))&&(kind==='all'||(kind==='image')===!!x.images.length));
  return heading('sun','日常分享','Moments',btn('moment','发个日常','plus','primary'),true)+
    `<div class="bar">${filterButtons('kind',[['all','全部'],['image','有照片'],['text','纯文字']],kind)}
    <div>${hint(moments)} ${options([['','全部标签'],...tags.map(n=>[n,n])],tag,'tag')}</div></div>
    <div class="masonry">${list.map(x=>card(x,'moment')).join('')||empty('这里还没有这样的日常。')}</div>`;
}
function tile({p,x},i) {
  return `<button class="tile" data-act="wall" data-id="${i}">${image(p,label[x.type])}
    <span>${esc(p.caption||x.title||label[x.type])}</span><small>${x.demo?'示例 · ':''}${label[x.type]}  ${fmt(x.date)}</small></button>`;
}
function drawWall(random=false) {
  const last=wall[0];
  const pool=photos.filter(o=>page!=='vault'||!source||o.x.type===source);
  if (random) {
    for(let i=pool.length-1;i>0;i--) {
      const j=Math.floor(Math.random()*(i+1));
      [pool[i],pool[j]]=[pool[j],pool[i]];
    }
    if(pool.length>1 && pool[0].p===last?.p) pool.push(pool.shift());
  }
  wall=pool.slice(0,page==='home'?5:page==='vault'?pool.length:9);
  $('#wall').innerHTML=wall.map(tile).join('') || empty('还没有照片，可以单独上传，也可以给日记和日常配图。');
}
function photoPage() {
  const vault=page==='vault', real=photos.filter(o=>!o.x.demo);
  const menu=[['','全部照片'],...Object.entries(label)].map(([k,v])=>[k,v+' '+real.filter(o=>!k||o.x.type===k).length]);
  return heading(vault?'box':'camera',vault?'照片仓库':'照片墙',vault?'Library':'Gallery',
    (vault?'':btn('shuffle','换一组','shuffle'))+btn('upload','上传照片','upload','primary'),true)+
    `<div class="bar"><div class="filters"><a href="#photos" aria-pressed="${!vault}">随机展示</a>
    <a href="#vault" aria-pressed="${vault}">照片仓库</a></div>${photos[0]?.x.demo?'<small>插画示例 · 不计入个人照片</small>':''}</div>
    ${vault?filterButtons('source',menu,source):''}<div id="wall" class="photoGrid"></div>`;
}

function aboutPage() {
  return `<section class="about"><img src="art/dreamer.svg" width="104" alt="白日幻想家">
    <h1>白日幻想家</h1><i>Occasional Journal</i>
    <p>从此刻开始的未来，我绝不会轻言放弃。</p>
    <div class="counts">${counts()}</div>
    <p>想认真写下来的，就放进《偶尔的日记》。<br>一句话、一张照片，也可以留在日常里。<br>还有苹果，陪我一起慢慢走。</p>
    <div class="actions">${btn('manage','我的小角落','box')}${btn('example',demoOff?'显示示例':'隐藏示例','book')}</div>
    <small>记录保存在本机浏览器。示例沿用旧版公开摘录，配图为插画。</small>
    <a href="classic.html">浏览旧版首页 ↗</a><a href="login.html">旧版账号页面（不提供数据同步） ↗</a></section>`;
}
function counts() {
  return ['diary','moment','upload'].map((k,i)=>`<a href="#${['diaries','moments','vault'][i]}">
    <b>${i===2?photos.filter(o=>!o.x.demo).length:active.filter(x=>x.type===k).length}</b>${['篇正篇','条日常','张照片'][i]}</a>`).join('');
}
function favorites() {
  const list=active.concat(demoOff?[]:sample).filter(liked).sort(sortDate);
  return heading('heart','我的收藏','Favorites','',true)+
   `<div class="masonry">${list.map(x=>card(x,x.type)).join('')||empty('点一下记录上的小爱心，把想重读的那一篇留在这里。')}</div>`;
}
// Newlines are stable positions, -1 always follows the last paragraph.
function paragraphs(body) { return body ? body.split('\n') : []; }
function interleave(x,proof=false) {
  const lines=paragraphs(x.body);
  const imageAt=new Map();
  x.images.forEach((p,i)=>{
    let at=x.type==='diary'&&p.after>=0?Math.min(lines.length,p.after):lines.length;
    if(!imageAt.has(at)) imageAt.set(at,[]);
    const html=image(p,'配图 '+(i+1));
    imageAt.get(at).push(`<figure>${proof?html:`<button data-act="zoom" data-id="${i}">${html}</button>`}
      ${p.caption?`<figcaption>${esc(p.caption)}</figcaption>`:''}</figure>`);
  });
  let html='';
  for(let i=0;i<=lines.length;i++){
    html+=(imageAt.get(i)||[]).join('');
    if(i<lines.length) html+=`<p>${esc(lines[i])||'<br>'}</p>`;
  }
  return html;
}
function article(x,proof=false) {
  return `<article class="reading"><div class="intro">
    <small>${x.demo?'旧版示例摘录 · ':''}${esc(x.season||label[x.type])}</small>
    ${x.type==='diary'?`<h1>${esc(x.title||'无标题')}</h1>`:''}
    <div class="meta">${[fmt(x.date),x.place,...x.tags].filter(Boolean).map(esc).join('　·　')}</div>
    </div><div class="prose">${interleave(x,proof)}</div></article>`;
}
function detail() {
  const x=find(page.split('/')[1]);
  if(!x||x.draft||x.deleted||x.type==='upload') return empty('没有找到这篇记录，请返回首页。');
  const list=x.demo?sample.filter(o=>o.type===x.type):active.filter(o=>o.type===x.type);
  const index=list.indexOf(x), next=list[index+1], prev=list[index-1];
  const to=x.type==='diary'?'diaries':'moments';
  return `<div class="bar"><a href="#${to}">${icon('left')}${label[x.type]}</a>
    <div class="actions">${like(x)}${x.demo?'':btn('edit','编辑','pen','link',x.id)+btn('remove','移入回收站','trash','link',x.id)}</div></div>`+
    article(x)+`<div class="neighbors">${prev?`<a href="#entry/${prev.id}">← ${esc(prev.title||'较新的日常')}</a>`:'<span></span>'}
    ${next?`<a href="#entry/${next.id}">${esc(next.title||'较早的日常')} →</a>`:''}</div>`;
}
// Keep DOM reading order chronological. Reflow when a photo or font finishes loading.
let masonryObserver;
function layoutCards() {
  masonryObserver?.disconnect();
  const box=$('.masonry');
  const cards=$$('.masonry .card');
  if(!box||!cards.length||!window.ResizeObserver) return;
  box.classList.add('laid');
  const layout=()=>{
    if(!box.isConnected) return;
    const style=getComputedStyle(box);
    const lanes=Number(style.getPropertyValue('--lanes'));
    const gap=parseFloat(style.columnGap);
    const width=(box.clientWidth-gap*(lanes-1))/lanes;
    const heights=Array(lanes).fill(0);
    cards.forEach(c=>c.style.width=width+'px');
    const sizes=cards.map(c=>c.offsetHeight);
    cards.forEach((c,i)=>{
      const lane=heights.indexOf(Math.min(...heights));
      c.style.left=lane*(width+gap)+'px';
      c.style.top=heights[lane]+'px';
      heights[lane]+=sizes[i]+gap;
    });
    const height=Math.max(...heights)-gap;
    if(box.offsetHeight!==height) box.style.height=height+'px';
  };
  layout();
  masonryObserver=new ResizeObserver(layout);
  masonryObserver.observe(box);
  cards.forEach(c=>masonryObserver.observe(c));
}
function render() {
  const routes={home,diaries:journalPage,moments:momentPage,photos:photoPage,vault:photoPage,about:aboutPage,favorites};
  const entry=page.startsWith('entry/');
  if(!entry && !Object.hasOwn(routes,page)) page='home';
  let key=entry?(find(page.split('/')[1])?.type==='diary'?'diaries':'moments'):page==='vault'?'photos':page;
  $$('nav a,.tools a').forEach(a=>a.setAttribute('aria-current',a.hash==='#'+key?'page':'false'));
  $('#main').className='wrap '+(entry?'entry':page);
  $('#main').innerHTML=entry?detail():routes[page]();
  layoutCards();
  if($('#wall')) drawWall(page!=='vault');
  const title=entry?find(page.split('/')[1])?.title:$('main h1')?.textContent.split(/[a-zA-Z]/)[0];
  document.title=(title||'白日幻想家')+' · 偶尔的日记';
}
function navigate() {
  if(locked) return;
  const dest=location.hash.slice(1);
  if(dest==='main') return;
  page=dest||'home';
  $$('dialog[open]').forEach(d=>{if(!['editor','confirm','crop','preview'].includes(d.id)) d.close();});
  render();
  window.scrollTo(0,0);
  $('#main').focus({preventScroll:true});
}
function go(path) {
  if(location.hash==='#'+path) navigate();
  else location.hash=path;
}
function search() {
  const key=$('#query').value.trim().toLowerCase();
  let list=active.filter(o=>o.type!=='upload');
  if(!demoOff) list=list.concat(sample);
  const results=list.filter(x=>[x.title,x.body,x.season,x.place,x.date,fmt(x.date),...x.tags,...x.images.map(p=>p.caption)]
    .join(' ').toLowerCase().includes(key));
  $('#matches').innerHTML=`<small>${key?'搜索结果':'全部记录'} · ${results.length}</small>`+results.map(x=>
    `<a class="result" href="#entry/${x.id}"><small>${x.demo?'示例 · ':''}${label[x.type]} · ${fmt(x.date)}</small>
    <b>${esc(x.title||x.body.slice(0,55)||x.images[0]?.caption||'图片日常')}</b></a>`).join('');
}
function openLight(items,index) {
  gallery=items;
  current=(index+items.length)%items.length;
  const {p,x}=items[current];
  $('#large').src=photoURL(p);
  $('#large').alt=p.caption||x.title||label[x.type];
  $('#index').textContent=(current+1)+' / '+items.length;
  $$('.slide button').forEach(b=>b.disabled=items.length===1);
  $('#credit').innerHTML=`<span>${esc(p.caption || x.title || label[x.type])} · ${fmt(x.date)}</span>`+
    (x.type==='upload'?btn('edit','编辑','pen','link',x.id)+btn('remove','移入回收站','trash','link',x.id):
    `<a href="#entry/${x.id}">查看${label[x.type]} ${icon('arrow')}</a>`);
  show('#light');
}
function manage() {
  $('#summary').innerHTML=`<div class="counts">${counts()}</div>`;
  $('#report').textContent='';
  show('#manage');
}
function drawer(type) {
  $('#drawerTitle').textContent=type==='trash'?'回收站':'我的草稿';
  const list=rows.filter(x=>type==='trash'?x.deleted:x.draft&&!x.deleted).sort(sortDate);
  $('#drawerBody').innerHTML=list.map(x=>`<div class="result">
      <small>${label[x.type]} · ${fmt(x.date)}</small>
      <b>${esc(x.title||x.body.slice(0,40)||x.images[0]?.caption||'未命名记录')}</b>
      <div class="actions">${x.deleted?btn('recover','恢复','shuffle','secondary',x.id):
       btn('edit','继续编辑','pen','secondary',x.id)+btn('remove','移入回收站','trash','link',x.id)}</div></div>`).join('')||empty('这里暂时是空的。');
  show('#drawer');
}
function setType(type) {
  editing.type=type;
  const single=type==='upload', diary=type==='diary';
  $('#editTitle').textContent=editing.revision?'编辑记录':single?'上传照片':diary?'写一篇日记':'发个日常';
  $('#types').hidden=single;
  $$('[data-type]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.type===type));
  $('#titleWrap').hidden=$('#seasonWrap').hidden=!diary;
  $('#placeWrap').hidden=diary;
  $('#bodyWrap').hidden=single;
  $('#tags').parentElement.hidden=single;
  $('#bodyHint').hidden=!diary;
  $('#title').required=diary;
  $('#body').required=diary;
  $('#save').textContent=single?'保存照片':diary?'保存日记':'保存日常';
  renderStaged();
}
function edit(item) {
  ['#manage','#drawer','#light'].forEach(s=>$(s).close());
  editing={date:Journal.today(),title:'',body:'',place:'',season:'',tags:[],images:[],...item};
  staged=editing.images.map(p=>({...p}));
  for(const k of ['title','body','date','place','season']) $('#'+k).value=editing[k]||'';
  $('#tags').value=editing.tags.join('，');
  $('#seasons').innerHTML=[...new Set(['第一季','第二季',...rows.map(x=>x.season).filter(Boolean)])]
    .map(s=>`<option value="${esc(s)}"></option>`).join('');
  dirty=false;
  setType(editing.type);
  show('#editor');
  if(editing.type!=='upload') $(editing.type==='diary'?'#title':'#body').focus();
}
function formData() {
  const type=editing.type, diary=type==='diary', single=type==='upload';
  return {type, id:editing.id||Journal.id(), revision:editing.revision||0,
    created:editing.created??Date.now(),liked:!!editing.liked,
    date:$('#date').value, title:diary?$('#title').value.trim():'',
    body:single?'':$('#body').value, place:diary?'':$('#place').value.trim(),
    season:diary?$('#season').value.trim():'',
    tags:[...new Set($('#tags').value.split(/[，,、]/).map(s=>s.trim()).filter(Boolean))],
    images:staged.map(({blob,position,after,caption})=>({blob,position,after,caption}))};
}
function positions(p) {
  const lines=paragraphs($('#body').value);
  return `<option value="-1">放在文末</option><option value="0">放在开头</option>`+
    lines.map((v,i)=>`<option value="${i+1}">第 ${i+1} 段后 · ${esc(v.trim().slice(0,14)||'空行')}</option>`).join('');
}
function updatePositions() {
  $$('[data-after]').forEach(s=>{
    const p=staged[+s.dataset.after];
    p.after=Math.min(p.after,paragraphs($('#body').value).length);
    s.innerHTML=positions(p);
    s.value=p.after;
  });
}
function renderStaged() {
  $('#staging').innerHTML=staged.map((p,i)=>`<div class="stage">
    ${image(p,'待保存照片')}
    <div>
      <div class="actions">
        ${btn('crop','裁剪','crop','link',i)}
        ${i?btn('up','前移','','link',i):''}
        ${i<staged.length-1?btn('down','后移','','link',i):''}
        ${btn('drop','移除','','link',i)}
      </div>
      ${editing.type==='diary'?`<select aria-label="照片 ${i+1} 的位置" data-after="${i}"></select>`:''}
      <input placeholder="写一句图注（可选）" aria-label="图注 ${i+1}" data-caption="${i}" value="${esc(p.caption)}" maxlength="140">
    </div></div>`).join('');
  updatePositions();
}
function reorder(which,i) {
  if(which==='drop') staged.splice(i,1);
  else {
    const j=which==='up'?i-1:i+1;
    [staged[i],staged[j]]=[staged[j],staged[i]];
  }
  dirty=true;
  renderStaged();
}
async function save(draft=false) {
  if(saving||loading) return;
  const x=formData();
  if(!Journal.validDate(x.date)) return notify('请选择记录日期');
  if(!draft) {
    if(x.type==='diary'&&(!x.title||!x.body.trim())) return notify('请填写日记标题和正文');
    if(!x.images.length&&!x.body.trim()) return notify('请写点文字或添加照片');
  }
  saving=true;
  $('#save').disabled=true;
  try {
    await Journal.save({...x,draft});
    dirty=false;
    $('#editor').close();
    await refresh();
    season=tag=source='';
    kind='all';
    if(draft) {render();notify('草稿已存入「我的小角落」');}
    else {
      go(x.type==='upload'?'vault':'entry/'+x.id);
      notify('已保存到本机浏览器');
    }
  } finally { saving=false; $('#save').disabled=false; }
}
async function leave() {
  if(saving||loading) return;
  if(!dirty) {$('#editor').close();return;}
  const canDraft=!editing.revision||editing.draft;
  const result=await ask('有尚未保存的内容，如何处理？',
    [['','继续编辑'],['discard','放弃更改'],canDraft?['draft','保存草稿']:['save','保存修改']]);
  if(result==='discard'){dirty=false;$('#editor').close();}
  if(result==='draft'||result==='save') await save(result==='draft');
}


let loading=false, cropState;
const canvas=$('#frame'), ctx=canvas.getContext('2d');
function encode(c) {
  return new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('图片处理失败，请换一张照片')),'image/jpeg',.91));
}
async function attach(files) {
  if(loading||saving) return;
  loading=true;
  $('#save').disabled=true;
  const errors=[];
  try {
    for(const f of files) {
      const url=URL.createObjectURL(f);
      try {
        if(!/^image\/(jpeg|png|webp|avif|bmp|gif|heic|heif)$/i.test(f.type)) throw Error();
        const img=new Image();
        img.src=url;
        await img.decode();
        const c=document.createElement('canvas'), b=c.getContext('2d');
        const scale=Math.min(1,2400/Math.max(img.width,img.height));
        c.width=Math.max(1,Math.round(img.width*scale));
        c.height=Math.max(1,Math.round(img.height*scale));
        b.fillStyle='white';
        b.fillRect(0,0,c.width,c.height);
        b.drawImage(img,0,0,c.width,c.height);
        staged.push({blob:await encode(c),position:50,caption:'',after:-1});
        dirty=true;
      } catch { errors.push(f.name); }
      finally { URL.revokeObjectURL(url); }
    }
    renderStaged();
    if(errors.length) notify('以下照片无法读取，请尝试 JPG 或 PNG 格式。'+ errors.join('、'));
  } finally {loading=false;$('#save').disabled=false;}
}
async function crop(i) {
  const img=new Image();
  img.src=photoURL(staged[i]);
  await img.decode();
  cropState={i,img};
  show('#crop');
  setRatio(0);
}
function setRatio(value) {
  const s=cropState, w=s.img.width,h=s.img.height;
  s.ratio=value||w/h;
  s.cx=w/2;
  s.cy=h/2;
  $('#zoom').value=1;
  $$('[data-ratio]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.ratio===value));
  drawCrop();
}
function drawCrop() {
  const s=cropState, w=s.img.width,h=s.img.height;
  const zoom=Number($('#zoom').value);
  s.w=Math.min(w,h*s.ratio)/zoom;
  s.h=s.w/s.ratio;
  s.cx=Math.min(w-s.w/2,Math.max(s.w/2,s.cx));
  s.cy=Math.min(h-s.h/2,Math.max(s.h/2,s.cy));
  canvas.width=Math.max(1,Math.round(s.w));
  canvas.height=Math.max(1,Math.round(s.h));
  ctx.drawImage(s.img,s.cx-s.w/2,s.cy-s.h/2,s.w,s.h,0,0,canvas.width,canvas.height);
}
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  cropState.drag=[e.clientX,e.clientY,cropState.cx,cropState.cy,e.pointerId];
};
canvas.onpointermove=e=>{
  const s=cropState;
  if(!s.drag||s.drag[4]!==e.pointerId) return;
  const [x,y,cx,cy]=s.drag;
  s.cx=cx-(e.clientX-x)*s.w/canvas.clientWidth;
  s.cy=cy-(e.clientY-y)*s.h/canvas.clientHeight;
  drawCrop();
};
canvas.onlostpointercapture=()=>cropState.drag=null;
canvas.onkeydown=e=>{
  const d={ArrowLeft:[1,0],ArrowRight:[-1,0],ArrowUp:[0,1],ArrowDown:[0,-1]}[e.key];
  if(!d) return;
  e.preventDefault();
  cropState.cx+=d[0]*cropState.w/30;
  cropState.cy+=d[1]*cropState.h/30;
  drawCrop();
};
$('#zoom').oninput=drawCrop;
async function applyCrop() {
  const p=staged[cropState.i];
  const blob=await encode(canvas);
  if(!$('#crop').open) return;
  p.blob=blob;
  p.position=50;
  dirty=true;
  renderStaged();
  $('#crop').close();
}
async function changeRecord(x,action) {
  if(action==='like' && x.demo) {
    const next=liked(x)?hearts.filter(v=>v!==x.id):hearts.concat(x.id);
    await Journal.setPreference('hearts',next);
    hearts=next;
  } else {
    const patch=action==='like'?{liked:!x.liked}:{deleted:action==='remove'};
    if(action==='remove' && !await ask('将这条记录及其配图移入回收站？可以在「我的小角落」恢复。',[['','取消'],['yes','移入回收站']])) return;
    await Journal.save({...x,...patch});
    Object.assign(x,patch,{revision:x.revision+1});
  }
  collect();
  if(action==='like'&&page!=='favorites') {
    $$('button[data-act="like"]').filter(b=>b.dataset.id===x.id).forEach(b=>b.outerHTML=like(x));
    return;
  }
  if($('#drawer').open) {
    drawer(action==='recover'?'trash':'drafts');
    $('#summary').innerHTML=`<div class="counts">${counts()}</div>`;
  }
  if($('#light').open) $('#light').close();
  if(action==='remove' && page==='entry/'+x.id) go(x.type==='diary'?'diaries':'moments');
  else render();
  if(action!=='like') notify(action==='remove'?'已移入回收站':'记录已恢复');
}
async function download() {
  const blob=new Blob([await Journal.backup()],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='偶尔的日记-'+Journal.today()+'.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  $('#report').textContent='备份包含个人记录、照片、草稿与回收站，文件未加密，请妥善保管。';
}
async function importFiles(files,txt) {
  if(!files.length) return;
  $('#report').textContent='正在检查文件…';
  try {
    const [added,skipped]=txt?await Journal.importText(files,importSeason):
      await Journal.restore(JSON.parse(await files[0].text()));
    await refresh();
    hearts=await Journal.preference('hearts')||[];
    render();
    manage();
    $('#report').textContent=`已导入 ${added} 条，跳过 ${skipped} 条已有记录。`;
  } catch(e) {
    $('#report').textContent='导入失败。'+(e instanceof SyntaxError?'文件不是有效的备份。':e.message);
  }
}
function chooseText() {
  $('#drawerTitle').textContent='按季导入日记';
  $('#drawerBody').innerHTML=`<p>选择一个或多个 UTF-8 文本文件，文件名用八位日期加日记标题，例如 20261218雪夜回眸.txt。相同日期、标题和内容的记录会跳过。</p>
    <label>所属季别<input maxlength="30" id="importSeason" placeholder="例如，第二季（可选）"></label>
    <div class="actions">${btn('pickText','选择 TXT 文件','folder','primary')}</div>`;
  show('#drawer');
}
async function act(a,id) {
  const n=Number(id);
  switch(a) {
    case 'diary': case 'moment': case 'upload': return edit({type:a});
    case 'edit': return edit(find(id));
    case 'remove': case 'recover': case 'like': return changeRecord(find(id),a);
    case 'preview':
      $('#proof').innerHTML=article(formData(),true);
      return show('#preview');
    case 'leave': return leave();
    case 'attach': return $('#images').click();
    case 'crop': return crop(n);
    case 'up': case 'down': case 'drop': return reorder(a,n);
    case 'apply': return applyCrop();
    case 'reset': return setRatio(0);
    case 'shuffle': return drawWall(true);
    case 'wall': return openLight(wall,n);
    case 'zoom': {
      const x=find(page.split('/')[1]);
      const length=paragraphs(x.body).length;
      const position=p=>x.type==='diary'&&p.after>=0?Math.min(length,p.after):length;
      const ordered=x.images.map((p,i)=>({x,p,i})).sort((a,b)=>position(a.p)-position(b.p));
      return openLight(ordered,ordered.findIndex(item=>item.i===n));
    }
    case 'prev': case 'next': return openLight(gallery,current+(a==='prev'?-1:1));
    case 'search': $('#query').value='';search();return show('#search');
    case 'manage': return manage();
    case 'trash': case 'drafts': return drawer(a);
    case 'export': return download();
    case 'restore': return $('#restore').click();
    case 'txt': return chooseText();
    case 'pickText':
      importSeason=$('#importSeason').value.trim();
      $('#drawer').close();
      return $('#txt').click();
    case 'example':
      await Journal.setPreference('demoOff',!demoOff);
      demoOff=!demoOff;collect();render();break;
  }
}
document.addEventListener('click',e=>{
  const a=e.target.closest('a');
  if(a?.hash&&a.pathname===location.pathname&&a.hash!=='#main') {
    if(e.ctrlKey||e.metaKey||e.shiftKey) return;
    e.preventDefault();
    go(a.hash.slice(1));
    return;
  }
  const b=e.target.closest('button');
  if(!b) return;
  const d=b.dataset;
  if('close' in d) b.closest('dialog').close();
  if(d.act) act(d.act,d.id).catch(failure);
  if(d.type) {if(editing.type!==d.type) dirty=true;setType(d.type);}
  if(d.ratio) setRatio(+d.ratio);
  if(d.kind) {kind=d.kind;render();}
  if('source' in d) {source=d.source;render();}
  if('season' in d) {season=d.season;render();}
});
document.addEventListener('change',e=>{
  const f=e.target;
  if(f.id==='tag'){tag=f.value;render();}
  if(f.hasAttribute('data-after')) {staged[+f.dataset.after].after=Number(f.value);dirty=true;}
  if(f.type==='file') {
    const files=Array.from(f.files);
    f.value='';
    if(f.id==='images') attach(files).catch(failure);
    else importFiles(files,f.id==='txt').catch(failure);
  }
});
$('#entryForm').oninput=e=>{
  dirty=true;
  if(e.target.id==='body') updatePositions();
  if(e.target.hasAttribute('data-caption')) staged[+e.target.dataset.caption].caption=e.target.value;
};
$('#entryForm').onsubmit=e=>{e.preventDefault();save().catch(failure);};
$('#editor').oncancel=e=>{e.preventDefault();leave().catch(failure);};
$('#preview').onclose=()=>$('#proof').replaceChildren();
$('#light').onclose=()=>{ $('#large').removeAttribute('src'); gallery=[]; };
$('#editor').onclose=()=>{
  $('#staging').replaceChildren();
  const saved=new Set(rows.flatMap(x=>x.images.map(p=>p.blob)));
  for (const [blob,url] of urls) {
    if (!saved.has(blob)) { URL.revokeObjectURL(url); urls.delete(blob); }
  }
  staged=[];
  cropState=null;
};
$('#query').oninput=search;
document.addEventListener('keydown',e=>{
  if($('#light').open&&['ArrowRight','ArrowLeft'].includes(e.key))
    openLight(gallery,current+(e.key==='ArrowRight'?1:-1));
  if(e.key==='/'&&!$('dialog[open]')){e.preventDefault();act('search').catch(failure);}
});
window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=true;}});
window.addEventListener('hashchange',navigate);
async function init() {
  locked=true;
  try {
    const n=await Journal.open();
    await refresh();
    hearts=await Journal.preference('hearts')||[];
    demoOff=await Journal.preference('demoOff');
    const bad=await Journal.preference('legacyIssues');
    if(bad?.length) throw Error('部分旧数据格式异常，已原样保留旧存储。未迁移 '+bad.length+' 项。');
    if(n) notify('已复制旧版的 '+n+' 条本机记录，旧数据仍保留。');
  } catch(e) {
    $('#warning').hidden=false;
    $('#warning').textContent=e.message.startsWith('部分旧数据')?e.message:'本机存储打开失败。请允许浏览器存储并重新载入，暂时无法保存。';
  }
  locked=false;
  collect();
  navigate();
}
init().catch(failure);
})();
