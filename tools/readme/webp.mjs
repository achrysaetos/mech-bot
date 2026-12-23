import {mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const chunk=(name,...parts)=>{const body=Buffer.concat(parts),head=Buffer.alloc(8);head.write(name);head.writeUInt32LE(body.length,4);return Buffer.concat([head,body,Buffer.alloc(body.length&1)])}
const number=(n,bytes)=>{const b=Buffer.alloc(bytes);b.writeUIntLE(n,0,bytes);return b}

// A moving WebP in which every picture is whole. FFmpeg's own encoder, libwebp_anim, keeps blocks of the picture before
// where the new one is nearly the same, and leaves a mosaic in smoke and sky.
export function moving(input,filter,{fps,quality},out){
  const dir=mkdtempSync(join(tmpdir(),'webp-'))
  try{
    execFileSync('ffmpeg',['-y','-loglevel','error',...input,'-an','-vf',`fps=${fps},${filter},format=yuv420p`,'-c:v','libwebp','-quality',quality+'','-compression_level','6','-f','image2',join(dir,'%04d.webp')])
    let size
    const frames=readdirSync(dir).sort().map((name,i)=>{
      const file=readFileSync(join(dir,name)),at=file.indexOf('VP8 ',12,'latin1'),picture=file.subarray(at,at+8+file.readUInt32LE(at+4))
      const width=picture.readUInt16LE(14)&0x3fff,height=picture.readUInt16LE(16)&0x3fff
      size=[number(width-1,3),number(height-1,3)]
      const time=Math.round((i+1)*1000/fps)-Math.round(i*1000/fps)
      return chunk('ANMF',number(0,6),...size,number(time,3),number(2,1),picture,Buffer.alloc(picture.length&1))
    })
    const body=Buffer.concat([Buffer.from('WEBP'),chunk('VP8X',number(2,4),...size),chunk('ANIM',number(0,6)),...frames])
    writeFileSync(out,Buffer.concat([Buffer.from('RIFF'),number(body.length,4),body]))
  }finally{rmSync(dir,{recursive:true})}
}
