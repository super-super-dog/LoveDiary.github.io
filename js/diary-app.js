(() => {
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const ENTRY_KEY = 'od.entries.v1', VAULT_KEY = 'od.vault.v1';
  let entries = read(ENTRY_KEY), vault = read(VAULT_KEY), type = 'diary', staged = [];
  function read(k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } }
  function persist() { localStorage.setItem(ENTRY_KEY, JSON.stringify(entries)); localStorage.setItem(VAULT_KEY, JSON.stringify(vault)); }
  function esc(s) { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function today() { return new Date().toLocaleDateString('zh-CN').replaceAll('/','.'); }
  function resize(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const scale = Math.min(1, 1400 / Math.max(img.width, img.height));
          const canvas = document.createElement('canvas');
          canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
          canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', .82));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }
  function openEditor(nextType) {
    if ($('#editor').open) { type = nextType; $('#titleWrap').hidden = type === 'moment'; $('#formTitle').textContent = type === 'diary' ? '写下一篇日记' : '分享一条日常'; $('.switch button').forEach(b => b.classList.toggle('chosen', b.dataset.type === type)); return; }
    type = nextType; staged = []; $('#staging').innerHTML = '';
    $('#titleWrap').hidden = type === 'moment';
    $('#formTitle').textContent = type === 'diary' ? '写下一篇日记' : '分享一条日常';
    $$('.switch button').forEach(b => b.classList.toggle('chosen', b.dataset.type === type));
    $('#title').value = ''; $('#body').value = ''; $('#editor').showModal();
  }
  $('#writeDiary').onclick = () => openEditor('diary');
  $('#writeMoment').onclick = () => openEditor('moment');
  $$('.switch button').forEach(b => b.onclick = () => openEditor(b.dataset.type));
  $('#cancel').onclick = () => $('#editor').close();

  function renderStaging() {
    $('#staging').innerHTML = staged.map((x,i) =>
      '<div class="staged-photo"><img src="' + x.src + '" alt="待上传图片">' +
      '<label>上下调整 <input type="range" min="0" max="100" value="' + x.position + '" data-position="' + i + '"></label>' +
      '<button type="button" class="staged" data-delete="' + i + '">移除照片</button></div>'
    ).join('');
  }
  $('#images').onchange = async e => {
    for (const file of e.target.files) if (file.type.startsWith('image/')) staged.push({src: await resize(file), position: 50});
    renderStaging(); e.target.value = '';
  };
  $('#staging').addEventListener('input', e => {
    if (e.target.dataset.position !== undefined) staged[+e.target.dataset.position].position = +e.target.value;
  });
  $('#staging').addEventListener('click', e => {
    if (e.target.dataset.delete !== undefined) { staged.splice(+e.target.dataset.delete,1); renderStaging(); }
  });
  $('#entryForm').onsubmit = e => {
    e.preventDefault();
    const body = $('#body').value.trim(), title = $('#title').value.trim();
    if (!body || (type === 'diary' && !title)) return;
    entries.push({type,title,body,date:today(),images:staged});
    try { persist(); } catch { entries.pop(); alert('浏览器本地存储空间不足。请减少图片数量或图片大小后重试。'); return; }
    $('#editor').close(); render();
  };

  function render() {
    $$('[data-user-entry]').forEach(x => x.remove());
    const moments = entries.filter(e => e.type === 'moment').slice();
    const diaries = entries.filter(e => e.type === 'diary').slice();
    moments.forEach(e => {
      const card = document.createElement('article');
      card.dataset.userEntry = '1';
      card.innerHTML = '<small>✿　' + esc(e.date) + '</small><p>' + esc(e.body).replace(/\n/g,'<br>') + '</p>' +
        (e.images || []).map(x => '<img class="entry-photo" src="' + x.src + '" style="object-position:center ' + x.position + '%" alt="">').join('') +
        '<footer>我的日常</footer>';
      $('#momentList').prepend(card);
    });
    diaries.forEach(e => {
      const card = document.createElement('article');
      card.dataset.userEntry = '1';
      card.innerHTML = (e.images && e.images[0] ? '<img class="diary-cover" src="' + e.images[0].src + '" style="object-position:center ' + e.images[0].position + '%" alt="">' : '<div class="cover winter">新写下的故事</div>') +
        '<small>' + esc(e.date) + ' · 我的日记</small><h3>' + esc(e.title) + '</h3><p>' + esc(e.body.slice(0,100)) + '</p>';
      $('#diaryList').prepend(card);
    });
    $('#diaryCount').textContent = String(diaries.length + $('#diaryList article:not([data-user-entry])').length).padStart(2,'0');
    $('#momentCount').textContent = String(moments.length + $('#momentList article:not([data-user-entry])').length).padStart(2,'0');
    $('#photoCount').textContent = String(vault.length + entries.reduce((n,e) => n + (e.images || []).length,0)).padStart(2,'0');
    renderVault(); renderWall();
  }
  function allPhotos() {
    return [...vault.map(x => ({...x,source:'独立上传'})), ...entries.flatMap(e => (e.images || []).map(x => ({...x,source:e.type === 'diary' ? '正篇日记' : '日常分享'})))];
  }
  function renderVault() {
    const photos = allPhotos();
    $('#vaultGrid').innerHTML = photos.length ? photos.map(x =>
      '<div class="vault-item"><img src="' + x.src + '" style="object-position:center ' + (x.position ?? 50) + '%" alt=""><small>' + x.source + '</small></div>'
    ).join('') : '<p>仓库暂时还是空的。</p>';
  }
  function renderWall(random = false) {
    const photos = allPhotos();
    if (random) for (let i=photos.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [photos[i],photos[j]]=[photos[j],photos[i]]; }
    if (!photos.length) return;
    $('#wall').innerHTML = (random ? photos.slice(0,5) : photos.slice(-5).reverse()).map((x,i) =>
      '<div class="tile"><img src="' + x.src + '" style="object-position:center ' + (x.position ?? 50) + '%" alt=""><span>' + (x.source || '生活切片') + '</span></div>'
    ).join('');
  }
  $('#openVault').onclick = () => { $('#vault').showModal(); renderVault(); };
  $('#vaultClose').onclick = () => $('#vault').close();
  $('#vaultFiles').onchange = async e => {
    for (const file of e.target.files) if (file.type.startsWith('image/')) vault.push({src:await resize(file),position:50});
    try { persist(); render(); } catch { alert('本地存储空间不足，请减少上传图片数量。'); }
    e.target.value = '';
  };
  $('#shuffle').onclick = () => {
    if (allPhotos().length) { renderWall(true); return; }
    const tiles = $('#wall .tile');
    tiles.sort(() => Math.random() - .5).forEach(x => $('#wall').append(x));
  };
  $('#filters').onclick = e => {
    if (!e.target.dataset.filter) return;
    $$('#filters button').forEach(b => b.classList.toggle('chosen',b === e.target));
    $$('#momentList article').forEach(a => {
      const hasImage = !!a.querySelector('img,.fakephoto');
      a.hidden = e.target.dataset.filter === 'image' ? !hasImage : e.target.dataset.filter === 'text' ? hasImage : false;
    });
  };
  $$('.like').forEach(b => b.onclick = () => {
    const n = +(b.textContent.match(/\d+/) || [0])[0] + 1; b.textContent = '♥ ' + n;
  });
  render();
})();