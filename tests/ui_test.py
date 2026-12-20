"""Optional standalone UI smoke checks. Requires preinstalled Playwright/Chromium.
Uses a Storage fixture; does not establish OS persistence or real Codex execution.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json, os, shutil

ROOT = Path(__file__).resolve().parents[1]
STORAGE = """() => { const data=new Map(); Object.defineProperty(window,'localStorage',{
value:{getItem:k=>data.get(String(k))??null,setItem:(k,v)=>data.set(String(k),String(v)),
removeItem:k=>data.delete(String(k)),clear:()=>data.clear()}}); }"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE') or shutil.which('chromium'))
    page = browser.new_page(viewport={'width':1600,'height':1000})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    try:
        page.evaluate(STORAGE)
        page.set_content((ROOT/'index.html').read_text(encoding='utf-8'), wait_until='load')
        assert page.evaluate('SquadCode.getSnapshot().agents.length') == 6
        migrated = page.evaluate("normalizeRuntime({mode:'claude',model:'sonnet',tools:['Read']})")
        assert migrated['mode'] == 'codex' and migrated['model'] == 'sonnet'
        page.evaluate("openSettings('execution')")
        page.locator('#rtCodexBackend').select_option('lmstudio')
        page.locator('#rtCodexModel').fill('qwen/qwen3-14b')
        page.locator('#rtCodexEffort').select_option('low')
        preview = page.locator('#cmdPreview').inner_text()
        assert all(flag in preview for flag in ['--oss','--local-provider','lmstudio','qwen/qwen3-14b','model_reasoning_effort'])
        options = page.evaluate('stepRunOptions(squad()[0],project(),previewDraftRuntime()).options')
        assert options['provider'] == 'codex' and options['codexBackend'] == 'lmstudio'
        assert not set(options).intersection({'agents','tools','addDirs','permissionMode','effort','claudePath'})
        page.locator('#rtCodexModel').fill('')
        page.locator('button[form=runtimeForm]').click()
        assert page.get_by_text('Informe o modelo já instalado no LM Studio.', exact=True).is_visible()
        page.locator('#rtCodexModel').fill('qwen/qwen3-14b')
        page.locator('button[form=runtimeForm]').click()
        assert page.evaluate('SquadCode.getSnapshot().settings.runtime.codexBackend') == 'lmstudio'
        page.locator('#rtMode').select_option('demo')
        assert not page.locator('#rtCodexModel').is_visible()
        assert page.locator('#rtMode option[value=claude]').count() == 0
        assert page.locator('#rtPerm,#rtBudget,#rtDirs').count() == 0
        assert not errors, errors
        print(json.dumps({'passed':True,'checks':['standalone boot','legacy migration','local preview and payload','missing-model validation','settings save','demo fields','removed legacy settings','browser errors'], 'limitations':['Storage fixture only','No authenticated runtime or full operation flow tested']},indent=2))
    finally:
        browser.close()
