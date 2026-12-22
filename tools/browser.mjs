import {existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'

// The first installed browser wins: headless Chrome on Windows, Playwright's own, then a cloud image's.
const candidates=[
  process.env.CHROMIUM,
  process.env.LOCALAPPDATA+'/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe',
  chromium.executablePath(),
  '/opt/pw-browsers/chromium_headless_shell',
  '/opt/pw-browsers/chromium'
]
export const launch=()=>chromium.launch({
  executablePath:candidates.find(p=>p&&existsSync(p)),
  args:['--enable-gpu','--use-angle='+(process.platform==='win32'?'d3d11':'default'),'--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-webgl']
})
// Open the built page and wait for a hook that it puts on window.
export async function open(page,query,hook){
  await page.goto(pageURL(query))
  await page.waitForFunction(k=>window[k]||document.body.dataset.error,hook,{timeout:60000})
  const error=await page.evaluate(()=>document.body.dataset.error)
  if(error)throw Error(error+' (index.html is what `npm run page` last built)')
}
export const pageURL=(query='',file='index.html')=>pathToFileURL(process.cwd()+'/'+file).href+query
