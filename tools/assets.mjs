// Lets Node import modules that bring pictures along, which the page's build puts in as bytes.
// Import this first, then the module with `await import()`.
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {fileURLToPath} from 'node:url'

registerHooks({load(url,context,next){
  if(!/\.(avif|woff2)$/.test(url))return next(url,context)
  return {format:'module',shortCircuit:true,source:`export default Uint8Array.from(atob('${readFileSync(fileURLToPath(url)).toString('base64')}'),c=>c.charCodeAt(0))`}
}})
