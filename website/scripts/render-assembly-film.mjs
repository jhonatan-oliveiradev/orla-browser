// Usage from website/: PLAYWRIGHT_MODULE=playwright node scripts/render-assembly-film.mjs
// Run Next locally on port 4180 first. Requires Chromium and FFmpeg.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const working = mkdtempSync(join(tmpdir(), 'orla-reel-'));
const output = resolve('public/orla-assembly');
mkdirSync(output,{recursive:true});
function ffmpeg(args) {
  const p=spawnSync('ffmpeg',['-v','error','-y',...args],{stdio:'inherit'});
  if(p.status!==0)throw new Error('FFmpeg render failed');
}
const shots=[
  { start:0,duration:1.85,title:'Keep projects apart.',label:'01 / WORKSPACES' },
  { start:.42,duration:2.25,title:'One window. Separate workspaces.',label:'01 / WORKSPACES' },
  { start:.65,duration:3.4,title:'Open the reference beside your work.',label:'02 / SPLIT VIEW' },
  { start:.81,duration:3.25,title:'Leave a note for when you return.',label:'03 / WIDGETS' },
];
const app=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
try {
  const page=await app.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
  await page.goto((process.env.ORLA_FILM_URL||'http://127.0.0.1:4180')+'/#walkthrough');
  await page.locator('.desk-takeover[data-choreography]').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  const files=[];
  for(let i=0;i<shots.length;i++){
    const s=shots[i];
    await page.evaluate(p=>{
      const episode=document.querySelector('.desk-takeover');
      const rect=episode.getBoundingClientRect();
      window.scrollTo({top:scrollY+rect.top+(episode.offsetHeight-innerHeight)*p,behavior:'instant'});
    },s.start);
    await page.waitForTimeout(470);
    const frame=join(working,'shot-'+i+'.png');
    if(i===1)await page.screenshot({path:join(working,'poster.png')});
    await page.evaluate(({title,label})=>{
      document.querySelector('[data-film-caption]')?.remove();
      const caption=document.createElement('div');
      caption.dataset.filmCaption='true';
      caption.style.cssText='position:fixed;pointer-events:none;bottom:62px;left:56px;z-index:90;color:#edf8f4;background:#091317f5;border:1px solid #395561;border-left:2px solid #a4d6df;border-radius:2px;padding:13px 17px 16px;font:600 27px/1.12 IBM Plex Sans,sans-serif;box-shadow:0 10px 38px #020609b0';
      const tag=document.createElement('p');
      tag.style.cssText='margin:0 0 8px;color:#aed2d8;font:11px/1 monospace;letter-spacing:.09em';
      tag.textContent=label;caption.append(tag,document.createTextNode(title));document.body.append(caption);
    },s);
    await page.screenshot({path:frame});
    await page.evaluate(()=>document.querySelector('[data-film-caption]')?.remove());
    const chunk=join(working,'shot-'+i+'.mp4');
    const fades=i===0?'fade=t=in:d=0.46':i===shots.length-1?'fade=t=out:st=2.80:d=0.45':'null';
    ffmpeg(['-loop','1','-framerate','24','-i',frame,'-t',String(s.duration),'-an','-vf',fades+',format=yuv420p','-c:v','libx264','-crf','23','-threads','2',chunk]);
    files.push(chunk);
    if(i===0){
      // Capture the actual scroll transformation, not a zoom over a still.
      const first=join(working,'approach-%02d.png');
      for(let f=0;f<18;f++){
        const v=f/17;
        await page.evaluate(v=>{
          const e=document.querySelector('.desk-takeover');
          window.scrollTo({top:scrollY+e.getBoundingClientRect().top+(e.offsetHeight-innerHeight)*v*.42,behavior:'instant'});
        },v);
        await page.waitForTimeout(280);
        await page.screenshot({path:join(working,'approach-'+String(f).padStart(2,'0')+'.png')});
      }
      const move=join(working,'approach.mp4');
      ffmpeg(['-framerate','12','-i',first,'-vf','fps=24,format=yuv420p','-an','-c:v','libx264','-crf','23','-threads','2',move]);
      files.push(move);
    }
  }
  const list=join(working,'input.txt');
  writeFileSync(list,files.map(f=>"file '"+f+"'").join('\n'));
  ffmpeg(['-f','concat','-safe','0','-i',list,'-c','copy','-movflags','+faststart',join(output,'orla-reel.mp4')]);
  ffmpeg(['-i',join(output,'orla-reel.mp4'),'-c:v','libvpx-vp9','-crf','36','-b:v','0','-an','-deadline','good','-cpu-used','4','-threads','2',join(output,'orla-reel.webm')]);
  ffmpeg(['-i',join(working,'poster.png'),'-c:v','libwebp','-quality','82',join(output,'orla-reel-poster.webp')]);
} finally {
  await app.close();
  rmSync(working,{recursive:true,force:true});
}
