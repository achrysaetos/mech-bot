import { execFileSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
mkdirSync('render',{recursive:true})
execFileSync(process.execPath,['tools/capture.mjs','--full'],{stdio:'inherit',env:{...process.env,W:'1440',H:'1200',FPS:'30'}})
const encode=(...args)=>execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','30','-i','checks/run/frame%04d.png',...args],{stdio:'inherit'})
encode('-vf','scale=720:600:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full:reserve_transparent=0[p];[b][p]paletteuse=dither=bayer:bayer_scale=3:diff_mode=rectangle','-loop','0','render/Kestrel-07.gif')
encode('-vf','fps=15,scale=480:400:flags=lanczos,split[a][b];[a]palettegen=stats_mode=full:max_colors=128:reserve_transparent=0[p];[b][p]paletteuse=dither=none','-loop','0','render/Kestrel-07-preview.gif')
encode('-c:v','libx264','-pix_fmt','yuv420p','-crf','16','-preset','fast','-movflags','+faststart','render/Kestrel-07.mp4')
