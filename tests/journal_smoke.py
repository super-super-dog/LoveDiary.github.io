"""Playwright smoke tests. All requests use the working tree in a fresh browser."""
import json
import os
from pathlib import Path
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
BASE = 'https://example.test/LoveDiary.github.io/'
PHOTOS = [ROOT / 'art' / f'{name}.webp' for name in ('snow', 'village', 'train')]


def local(route):
    path = urlparse(route.request.url).path.split('/LoveDiary.github.io/')[-1]
    file = ROOT / (path or 'index.html')
    if file.is_file() and ROOT in file.resolve().parents:
        route.fulfill(path=file)
    else:
        route.abort()


def tab(browser, width=1280):
    page = browser.new_page(viewport=dict(width=width, height=850), timezone_id='Asia/Shanghai')
    page.set_default_timeout(5000)
    page.route('**/*', local)
    page.on("requestfailed",lambda r:print("FAIL",r.url,r.failure))
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text+" "+str(m.location)) if m.type == 'error' else None)
    page.goto(BASE)
    page.wait_for_selector('.hero')
    return page


def check_legacy(browser):
    p = tab(browser)
    p.evaluate("""() => {
      let data = document.createElement('canvas').toDataURL('image/jpeg');
      let photo = {src:data,position:25};
      localStorage.setItem('od.entries.v1', JSON.stringify([
        {date:'2025.2.1',type:'diary',title:'旧日记',body:'保留',images:[photo]},
        {date:'2025.2.2',type:'moment',title:'',body:'旧动态',images:[]}]));
      localStorage.setItem('od.vault.v1', JSON.stringify([photo]));
    }""")
    # The first tab already initialized the new DB. Use another fresh context.
    state = p.context.storage_state()
    p.close()
    ctx = browser.new_context(storage_state=state)
    p = ctx.new_page()
    p.route('**/*', local)
    p.on('pageerror', lambda e: errors.append(str(e)))
    for _ in range(2):
        p.goto(BASE+'#vault')
        expect(p.locator('.tile')).to_have_count(2)
        expect(p.locator('.tile small').first).to_be_visible()
        p.goto(BASE)
        expect(p.locator('.diary h3')).to_have_text('旧日记')
        expect(p.locator('.moment p')).to_have_text('旧动态')
        assert p.evaluate("JSON.parse(localStorage.getItem('od.entries.v1')).length") == 2
        assert p.evaluate("JSON.parse(localStorage.getItem('od.vault.v1')).length") == 1
        expect(p.locator('.diary .meta')).to_contain_text('2025.02.01')
    ctx.close()
    print('PASS legacy migration is additive and idempotent')


def check_viewports(p):
    for width in [1366, 820, 710, 540, 390, 320]:
        p.set_viewport_size(dict(width=width,height=850))
        for name in ['home','moments','photos','vault','diaries','about','entry/demo-0']:
            p.goto(BASE+'#'+name)
            p.wait_for_selector('main.'+name.split('/')[0])
            assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width,name)
            if name == 'moments':
                positions = p.locator('.masonry .card').evaluate_all('(cards)=>new Set(cards.map(c=>c.offsetLeft)).size')
                assert positions == (3 if width>805 else 2 if width>510 else 1), (width, positions)
    p.set_viewport_size(dict(width=390,height=850))
    p.goto(BASE)
    print('PASS 6 widths and 7 routes, 3/2/1 columns')


def check_editing(p):
    click = p.click
    click('[data-act=diary]')
    p.fill('#title','测试 <b>标题</b>')
    p.fill('#body','第一段\n第二段\n第三段')
    p.fill('#season','第一季')
    p.fill('#tags','旅行，生活')
    p.set_input_files('#images',PHOTOS[:2])
    p.wait_for_selector('[data-caption="1"]')
    click('[data-type=moment]')
    expect(p.locator('#title')).to_be_hidden()
    expect(p.locator('.stage')).to_have_count(2)
    click('[data-type=diary]')
    expect(p.locator('#title')).to_have_value('测试 <b>标题</b>')
    p.fill('[data-caption="0"]','图片描述')
    p.select_option('[data-after="0"]','1')
    p.select_option('[data-after="1"]','0')
    click('[data-act=crop][data-id="0"]')
    click('[data-ratio="1"]')
    p.locator('#zoom').press('ArrowRight')
    frame = p.locator('#frame')
    bounds = frame.bounding_box()
    p.mouse.move(bounds['x']+50,bounds['y']+30)
    p.mouse.down()
    p.mouse.move(bounds['x']+115,bounds['y']+30,steps=5)
    p.mouse.up()
    click('[data-act=apply]')
    p.wait_for_selector('#crop',state='hidden')
    click('[data-act=preview]')
    expect(p.locator('#proof .prose > figure')).to_have_count(2)
    click('#preview [data-close]')
    click('#save')
    p.wait_for_selector('.entry .reading')
    p.reload()
    p.wait_for_selector('.entry .reading')
    assert p.locator('main .prose').evaluate('(e)=>Array.from(e.children,n=>n.tagName)') == ['FIGURE','P','FIGURE','P','P']
    expect(p.locator('main h1')).to_have_text('测试 <b>标题</b>')
    expect(p.locator('main h1 b')).to_have_count(0)
    p.locator('main figure').nth(1).scroll_into_view_if_needed()
    size = p.locator('main figure img').nth(1).evaluate('async i=>{await i.decode();return [i.naturalWidth,i.naturalHeight]}')
    assert 0<size[0]==size[1]<270,size
    click('main figure button')
    click('#light [data-act=next]')
    expect(p.locator('#index')).to_have_text('2 / 2')
    click('#light [data-close]')
    click('main [data-act=edit]')
    p.fill('#title','修改后的日记')
    click('#save')
    expect(p.locator('main h1')).to_have_text('修改后的日记')
    click('main [data-act=like]')
    click('a[href="#favorites"]')
    expect(p.locator('main .card')).to_have_count(1)
    click('.tools [data-act=search]')
    p.fill('#query','图片描述')
    expect(p.locator('#matches .result')).to_have_count(1)
    click('#matches .result')
    expect(p.locator('main h1')).to_have_text('修改后的日记')
    click('nav [href="#home"]')
    click('[data-act=moment]')
    p.set_input_files('#images', PHOTOS[2])
    p.wait_for_selector('.stage')
    click('#save')
    p.wait_for_selector('main.entry')
    click('nav [href="#moments"]')
    click('[data-kind=text]')
    expect(p.locator('.card')).to_have_count(0)
    click('[data-kind=image]')
    expect(p.locator('.card')).to_have_count(1)
    click('nav [href="#photos"]')
    click('main [data-act=upload]')
    p.set_input_files('#images', PHOTOS[0])
    click('[data-act=crop]')
    click('[data-ratio="0.75"]')
    click('[data-act=apply]')
    p.wait_for_selector('#crop',state='hidden')
    click('#save')
    p.wait_for_selector('main.vault')
    expect(p.locator('.tile')).to_have_count(4)
    for group,count in [('diary',2),('moment',1),('upload',1)]:
        click(f'[data-source="{group}"]')
        expect(p.locator('.tile')).to_have_count(count)
    click('.tile')
    click('#credit [data-act=remove]')
    click('#answers [value=yes]')
    expect(p.locator('.tile')).to_have_count(0)
    click('.tools [data-act=manage]')
    click('[data-act=trash]')
    click('[data-act=recover]')
    click('#drawer [data-close]')
    click('#manage [data-close]')
    expect(p.locator('.tile')).to_have_count(1)
    click('nav [href="#photos"]')
    p.wait_for_selector('main.photos')
    first = p.locator('.tile img').first.get_attribute('src')
    click('main [data-act=shuffle]')
    assert first != p.locator('.tile img').first.get_attribute('src')
    print('PASS mobile writing, type switch, real crop',size,'preview, reload, detail, edit, favorites, search, wall, vault, restore')


def check_imports(p, browser):
    p.goto(BASE)
    p.click('[data-act=moment]')
    p.fill('#body','草稿文本')
    p.click('[data-act=leave]')
    p.click('[value=draft]')
    p.wait_for_selector('#editor',state='hidden')
    p.click('.tools [data-act=manage]')
    p.click('[data-act=drafts]')
    p.click('#drawer [data-act=edit]')
    expect(p.locator('#body')).to_have_value('草稿文本')
    p.click('#save')
    expect(p.locator('main .prose')).to_have_text('草稿文本')
    p.click('.tools [data-act=manage]')
    p.click('[data-act=txt]')
    p.fill('#importSeason','第二季')
    p.click('[data-act=pickText]')
    fixture = dict(name='20260305日记测试.txt',mimeType='text/plain',buffer='完整正文'.encode())
    p.set_input_files('#txt',[fixture,fixture])
    expect(p.locator('#report')).to_contain_text('已导入 1 条，跳过 1 条')
    with p.expect_download() as download:
        p.click('[data-act=export]')
    payload = download.value.path().read_bytes()
    assert len(json.loads(payload)['records']) == 5
    q = tab(browser)
    q.click('.tools [data-act=manage]')
    backup = dict(name='backup.json',mimeType='application/json',buffer=payload)
    q.set_input_files('#restore',backup)
    expect(q.locator('#report')).to_contain_text('已导入 5 条')
    q.set_input_files('#restore',backup)
    expect(q.locator('#report')).to_contain_text('已导入 0 条，跳过 5 条')
    q.click('#manage [data-close]')
    q.click('nav [href="#diaries"]')
    q.click('[data-season="第二季"]')
    expect(q.locator('.card h3')).to_have_text('日记测试')
    q.goto(BASE+'#vault')
    expect(q.locator('.tile')).to_have_count(4)
    assert q.locator('.tile img').evaluate_all('async imgs=> {await Promise.all(imgs.map(i=>i.decode()));return imgs.every(i=>i.naturalWidth>0)}')
    q.close()
    print('PASS drafts, TXT deduplication, full backup and repeat restore in a clean browser')


if __name__ == '__main__':
    errors = []
    with sync_playwright() as playwright:
        chromium = playwright.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
        check_legacy(chromium)
        page = tab(chromium)
        check_viewports(page)
        check_editing(page)
        check_imports(page,chromium)
        chromium.close()
    assert not errors, errors
    print('PASS no browser errors')

