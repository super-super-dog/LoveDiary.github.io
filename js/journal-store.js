// Keep the old localStorage keys unchanged. One IDB record owns its image blobs.
const Journal = (() => {
  let db;
  const names = ['entries', 'prefs'];
  const id = () => 'j-' + crypto.randomUUID();
  const today = () => new Intl.DateTimeFormat('sv-SE').format(new Date());
  function validDate(s) {
    if (!/^\d{4}-\d\d-\d\d$/.test(s)) return false;
    const d = new Date(s);
    return !isNaN(d) && d.toISOString().slice(0,10) === s;
  }
  function legacyDate(raw) {
    const m = String(raw).match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})/);
    if (!m) return today();
    const date = m[1] + '-' + m[2].padStart(2,'0') + '-' + m[3].padStart(2,'0');
    return validDate(date) ? date : today();
  }
  function imageBlob(src) {
    if (typeof src !== 'string' || !/^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+=*$/.test(src))
      throw Error('无法识别备份中的图片');
    const [head, data] = src.split(',');
    const binary = atob(data);
    return new Blob([Uint8Array.from(binary, v => v.charCodeAt(0))], {type: head.slice(5,-7)});
  }
  function asData(blob) {
    return new Promise((resolve,reject) => {
      const f = new FileReader();
      f.onload = () => resolve(f.result);
      f.onerror = () => reject(f.error);
      f.readAsDataURL(blob);
    });
  }
  function tx(mode, work) {
    if (!db) throw Error('本机存储不可用，请允许本网站使用浏览器存储');
    return new Promise((resolve, reject) => {
      const t = db.transaction(names, mode);
      let value;
      t.oncomplete = () => resolve(typeof value === 'function' ? value() : value);
      t.onabort = () => reject(t.error || Error('未能完成保存'));
      try { value = work(t.objectStore('entries'), t.objectStore('prefs'), t); }
      catch (e) { t.abort(); reject(e); }
    });
  }
  async function open() {
    db = await new Promise((resolve,reject) => {
      const r = indexedDB.open('love-diary-journal', 1);
      r.onupgradeneeded = () => names.forEach(n => r.result.createObjectStore(n, {keyPath:'id'}));
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
      r.onblocked = () => reject(Error('请关闭其他旧版日记标签页后重试'));
    });
    db.onversionchange = () => db.close();
    if (await preference('migrated')) return;
    const old = [], bad = [];
    for (const key of ['od.entries.v1','od.vault.v1']) {
      try {
        const list = JSON.parse(localStorage.getItem(key) || '[]');
        if (!Array.isArray(list)) throw Error();
        list.forEach((item, index) => {
          try {
            const single = key === 'od.vault.v1';
            const images = single ? [item] : (item.images || []);
            if (!single && (typeof item.body !== 'string' || !['diary','moment'].includes(item.type))) throw Error();
            old.push({id:'legacy-' + (single ? 'photo-' : 'post-') + index,
              type: single ? 'upload' : item.type, title: String(item.title || ''),
              date:legacyDate(item.date), body: String(item.body || ''), tags:[], season:'', place:'',
              created:index, revision:1, images:images.map(p => ({blob:imageBlob(p.src),
                position:Number.isFinite(p.position) ? Math.max(0,Math.min(100,p.position)) : 50,
                caption:'', after:-1}))});
          } catch { bad.push(key + '[' + index + ']'); }
        });
      } catch { bad.push(key); }
    }
    await tx('readwrite',(entries,prefs) => {
      const r = prefs.get('migrated');
      r.onsuccess = () => {
        if (r.result) return;
        old.forEach(x => entries.add(x));
        prefs.put({id:'migrated',value:true});
        if (bad.length) prefs.put({id:'legacyIssues',value:bad});
      };
    });
    return old.length;
  }
  function preference(k) {
    return tx('readonly',(_,prefs) => {
      const r = prefs.get(k);
      return () => r.result?.value;
    });
  }
  function setPreference(id,value) {
    return tx('readwrite',(_,prefs) => { prefs.put({id,value}); });
  }
  function read() {
    return tx('readonly',entries => {
      const r = entries.getAll();
      return () => r.result;
    });
  }
  // Check the revision in the same transaction that writes the edit.
  async function save(x) {
    const ok = await tx('readwrite',entries => {
      const r = entries.get(x.id);
      let changed = false;
      r.onsuccess = () => {
        if ((r.result?.revision || 0) !== (x.revision || 0)) return;
        entries.put({...x,revision:(x.revision || 0) + 1});
        changed = true;
      };
      return () => changed;
    });
    if (!ok) throw Error('这个记录在其他窗口有更新。请先复制未保存的文字，再刷新查看。');
  }
  async function merge(items) {
    return tx('readwrite',entries => {
      const keys = entries.getAllKeys();
      let count = 0;
      keys.onsuccess = () => {
        const seen = new Set(keys.result);
        for (const x of items) {
          if (seen.has(x.id)) continue;
          entries.add(x);
          seen.add(x.id);
          count++;
        }
      };
      return () => count;
    });
  }
  async function backup() {
    const records = await read();
    for (const x of records) {
      for (const p of x.images) {
        p.src = await asData(p.blob);
        delete p.blob;
      }
    }
    return JSON.stringify({format:'occasional-journal',version:2,records,
      hearts:(await preference('hearts')) || []});
  }
  function checked(v) {
    if (typeof v !== 'string') throw Error('文本格式有误');
    return v;
  }
  async function restore(data) {
    if (data.format !== 'occasional-journal' || data.version !== 2 || !Array.isArray(data.records))
      throw Error('请选择从本站导出的 JSON 备份');
    const items = [];
    for (const x of data.records) {
      if (!/^(j-[\da-f-]{36}|legacy-(photo|post)-\d+)$/.test(checked(x.id)) ||
          !validDate(checked(x.date)) || !['diary','moment','upload'].includes(x.type) ||
          !Number.isSafeInteger(x.created) || !Array.isArray(x.tags) || !Array.isArray(x.images))
        throw Error('备份中有无效记录');
      const images = [];
      for (const p of x.images) {
        if (!Number.isInteger(p.after) || p.after < -1) throw Error('插图位置无效');
        const blob = imageBlob(p.src);
        const img = new Image();
        const url = URL.createObjectURL(blob);
        try { img.src = url; await img.decode(); }
        finally { URL.revokeObjectURL(url); }
        images.push({blob, after:p.after, caption:checked(p.caption),
          position:Number.isFinite(p.position) ? Math.max(0,Math.min(100,p.position)) : 50});
      }
      items.push({id:x.id,created:x.created,revision:1,date:x.date,type:x.type,
        title:checked(x.title),body:checked(x.body),season:checked(x.season),place:checked(x.place),
        tags:x.tags.map(checked),images,deleted:!!x.deleted,draft:!!x.draft,liked:!!x.liked});
    }
    const count = await merge(items);
    if (Array.isArray(data.hearts)) {
      const chosen = new Set((await preference('hearts')) || []);
      data.hearts.filter(v => typeof v === 'string' && v.startsWith('demo-')).forEach(v => chosen.add(v));
      await setPreference('hearts',[...chosen]);
    }
    return [count,items.length-count];
  }
  async function importText(files,season) {
    const items = [];
    const seen = new Set((await read()).filter(x => x.type === 'diary').map(x => JSON.stringify([x.date,x.title,x.body])));
    for (const f of files) {
      const m = /^(\d{4})(\d{2})(\d{2})\s*(.+)\.txt$/i.exec(f.name);
      if (!m || !validDate(m.slice(1,4).join('-'))) throw Error('请检查文件名 ' + f.name + '，需要八位日期加标题和 .txt');
      const date = m.slice(1,4).join('-'), title = m[4].trim();
      const body = new TextDecoder('utf-8',{fatal:true}).decode(await f.arrayBuffer()).replace(/\r\n?/g,'\n');
      if (!body.trim() || !title) throw Error('文件缺少标题或正文 ' + f.name);
      const key = JSON.stringify([date,title,body]);
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({id:id(),type:'diary',title,date,body,season,place:'',tags:[],images:[],
        created:Date.now()+items.length,revision:1});
    }
    const n = await merge(items);
    return [n,files.length-n];
  }
  return {open,read,save,merge,id,today,validDate,preference,setPreference,backup,restore,importText};
})();
