'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { orlaMarkPaths } from './orla-mark-shape';

const grain = [0, 12, 3, 15, 8, 4, 11, 7, 2, 14, 1, 13, 10, 6, 9, 5];
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const mix = (a: number, b: number, t: number) => a + (b-a)*t;

export function DeskOpening() {
  const field = useRef<HTMLCanvasElement>(null);
  const overlay = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const paint = field.current, logo = overlay.current;
    if (!paint || !logo) return;
    const root = paint.closest<HTMLElement>('.desk');
    const target = root?.querySelector<SVGElement>('[data-orla-logo] svg');
    const ctx = paint.getContext('2d'), ink = logo.getContext('2d');
    if (!root || !target || !ctx || !ink) { if (paint) paint.dataset.phase = 'ready'; return; }

    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const mask = document.createElement('canvas');
    mask.width = mask.height = 256;
    const stencil = mask.getContext('2d', { willReadFrequently: true });
    const texture = { x: .5, y: .5, force: 0, spread: 1 };
    const pointer = { x: .5, y: .5, force: 0 };
    const paths = orlaMarkPaths.map(d => new Path2D(d));
    if (stencil) {
      for (const p of paths) stencil.fill(p);
    }
    const rgba = stencil?.getImageData(0,0,256,256).data;
    const dots: [number,number,number,number][] = [];
    if (rgba) for (let y=0;y<256;y+=4) for (let x=0;x<256;x+=4) {
      if (rgba[(y*256+x)*4+3]>120) dots.push([x,y,((x*13+y*7)%31)/31, ((x*9-y*17)%41)/41]);
    }
    let dpr=1, width=1, height=1, vw=innerWidth, vh=innerHeight;
    let visible=true, time=0, last=0;
    let intro: gsap.core.Timeline|undefined, frame=0, active=true;
    const pose={gather:0, fly:0};
    let targetRect = target.getBoundingClientRect();
    let image=ctx.createImageData(1,1);
    let finished=false;

    function drawField() {
      const p=image.data;
      const spreading=texture.spread<.999;
      const aspect=Math.max(1,paint!.clientWidth)/Math.max(1,paint!.clientHeight);
      const radius=.26;
      for (let x=0;x<width;x++) {
        const u=x/width, bend=.33+.10*Math.sin(u*8.5-time*.54)+.04*Math.sin(u*19+time*.38);
        const energy=.37+.63*Math.exp(-((u-.64)**2)/.22);
        const xOffset=(u-texture.x)*aspect;
        const xDistance=xOffset*xOffset;
        for (let y=0;y<height;y++) {
          const v=y/height, yOffset=v-texture.y;
          const weight=texture.force?clamp(1-(xDistance+yOffset*yOffset)/(radius*radius)):0;
          // A localized lens, not a translation of the full field.
          const lens=weight*weight*texture.force;
          const drift=v-bend+lens*(yOffset*.54+xOffset*.19);
          const wave=.40+.60*Math.cos(drift*44+u*4.6-time*.87+lens*.73);
          const gate=spreading?clamp((texture.spread*1.08-Math.hypot((u-.5)*1.1,(v-.47)*1.05))*7):1;
          const level=clamp(Math.exp(-((drift/.21)**2))*energy*.82*wave)*gate;
          const i=(y*width+x)*4;
          p[i]=94+Math.round(level*54); p[i+1]=151+Math.round(level*41); p[i+2]=165+Math.round(level*42);
          p[i+3]=level*16>grain[(y&3)*4+(x&3)]+.7 ? Math.round(232*level) : 0;
        }
      }
      ctx!.putImageData(image,0,0);
    }

    function drawMark() {
      const k=pose.gather, f=pose.fly, mark= Math.min(vw*.43,195);
      const ox=mix((vw-mark)/2,targetRect.left+(targetRect.width-targetRect.height)/2,f), oy=mix((vh-mark)*.45,targetRect.top,f);
      const scale=mix(mark/256,targetRect.height/256,f);
      ink!.clearRect(0,0,vw,vh);
      for(const [x,y,a,b] of dots) {
        const p=clamp((k-a*.6)*2.25), jitter=1-p;
        const side=Math.max(.65,mix(1.2,2.9,p)*(1-f*.64));
        const alpha=clamp(p+.14)*(1-clamp((f-.8)*5));
        ink!.fillStyle='rgba('+Math.round(106+133*p)+','+Math.round(182+69*p)+',255,'+alpha+')';
        ink!.fillRect(ox+x*scale+jitter*(b*230-45),oy+y*scale+jitter*(a-.5)*135,side,side);
      }
    }

    function resize() {
      vw=innerWidth; vh=innerHeight; dpr=Math.min(devicePixelRatio||1,2);
      if(!finished){logo!.width=Math.round(vw*dpr); logo!.height=Math.round(vh*dpr); ink!.setTransform(dpr,0,0,dpr,0,0);}
      targetRect=target!.getBoundingClientRect();
      width=paint!.width=Math.max(1,Math.min(450,Math.round(paint!.clientWidth/4)));
      height=paint!.height=Math.max(1,Math.min(232,Math.round(paint!.clientHeight/4)));
      image=ctx!.createImageData(width,height);drawField();if(!finished)drawMark();
    }
    const observer=new ResizeObserver(resize); observer.observe(paint);
    function tick(now:number) {
      frame=0;
      if(!active||!finished||!visible||document.hidden||media.matches)return;
      const dt=last?now-last:34;
      if(dt>=32){
        last=now;
        const elapsed=Math.min(dt,68);
        time+=elapsed/1000;
        const ease=1-Math.exp(-elapsed/95);
        texture.x=mix(texture.x,pointer.x,ease);
        texture.y=mix(texture.y,pointer.y,ease);
        texture.force=mix(texture.force,pointer.force,ease);
        if(texture.force<.001&&!pointer.force)texture.force=0;
        drawField();
      }
      frame=requestAnimationFrame(tick);
    }
    function syncMotion(){
      if(active&&finished&&visible&&!document.hidden&&!media.matches) stage?.setAttribute('data-motion','running');
      else stage?.removeAttribute('data-motion');
      if(frame)cancelAnimationFrame(frame);
      frame=0;last=0;
      if(active&&finished&&visible&&!document.hidden&&!media.matches)frame=requestAnimationFrame(tick);
    }
    const stage=paint.closest('.desk-hero-stage');
    const intersection=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;syncMotion();});
    intersection.observe(paint);
    function follow(e:PointerEvent) {
      if(!active||!finished||media.matches||e.pointerType==='touch')return;
      const b=paint!.getBoundingClientRect();
      pointer.x=clamp((e.clientX-b.left)/b.width);
      pointer.y=clamp((e.clientY-b.top)/b.height);
      if(!pointer.force&&texture.force<.01){texture.x=pointer.x;texture.y=pointer.y;}
      pointer.force=1;
    }
    function leave(){pointer.force=0;}
    function onMotionChange(){
      if(media.matches){finish();pointer.force=0;texture.force=0;time=0;drawField();}
      syncMotion();
    }
    function finish() {
      if(finished)return;
      finished=true;intro?.kill();
      delete root!.dataset.opening;
      paint!.dataset.phase='ready';
      paint!.style.removeProperty('opacity');
      texture.spread=1;drawField();
      logo!.hidden=true;
      logo!.width=0;logo!.height=0;
      syncMotion();
      // A skip reveals everything even after an interrupted animation.
      gsap.set(root!.querySelectorAll('[data-orla-reveal], [data-orla-logo]'),{clearProps:'opacity,visibility,transform,filter,clipPath'});
    }
    function onKey(e:KeyboardEvent) { if(e.key==='Escape'||e.key==='Tab')finish(); }
    document.addEventListener('keydown',onKey);
    document.addEventListener('pointerdown',finish,{once:true});
    media.addEventListener('change',onMotionChange);
    document.addEventListener('visibilitychange',syncMotion);
    const navigation=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming|undefined;
    const reload=navigation?.type==='reload';
    const motionNodes=root.querySelectorAll('[data-orla-reveal]:not([data-orla-line])');
    const titleLines=root.querySelectorAll('[data-orla-line]');
    stage?.addEventListener('pointermove',follow as EventListener);
    stage?.addEventListener('pointerleave',leave);
    resize();
    if(media.matches||(!reload&&(location.hash||scrollY>6))||!dots.length){
      finish();
    } else {
      // A reload starts the motion sequence from the top. In-page links remain ordinary anchors.
      if(reload&&scrollY>0)window.scrollTo({top:0,behavior:'instant'});
      root.dataset.opening='true';
      paint.dataset.phase='forming';
      logo.hidden=false;
      const mark=root.querySelector('[data-orla-logo]');
      texture.spread=0;
      gsap.set(motionNodes,{opacity:0,y:16,filter:'blur(6px)'});
      gsap.set(titleLines,{opacity:0,yPercent:24,clipPath:'inset(0 -0.11em 100% -0.11em)'});
      gsap.set(mark,{opacity:0}); gsap.set(paint,{opacity:0});
      intro=gsap.timeline({onComplete:finish});
      intro.to(pose,{gather:1,duration:1.06,ease:'power3.out',onUpdate:drawMark},0);
      intro.to(texture,{spread:1,duration:.86,ease:'power2.inOut',onStart:()=>{paint.dataset.phase='field';paint.style.opacity='1';},onUpdate:drawField},.82);
      intro.to(pose,{fly:1,duration:.79,ease:'power3.inOut',onUpdate:drawMark},1.38);
      intro.to(mark,{opacity:1,duration:.22},2.03);
      const firstBeat=[...motionNodes].slice(0,3), lastBeat=[...motionNodes].slice(3);
      intro.to(firstBeat,{opacity:1,y:0,filter:'blur(0px)',stagger:.08,duration:.39,ease:'power2.out'},2.04);
      intro.to(titleLines,{opacity:1,yPercent:0,clipPath:'inset(-0.14em -0.11em -0.21em -0.11em)',stagger:.19,duration:.65,ease:'power3.out'},2.21);
      intro.to(lastBeat,{opacity:1,y:0,filter:'blur(0px)',stagger:.13,duration:.47,ease:'power2.out'},2.65);
    }
    return ()=>{
      active=false;
      finish();observer.disconnect();intersection.disconnect();cancelAnimationFrame(frame);
      stage?.removeAttribute('data-motion');
      document.removeEventListener('keydown',onKey);document.removeEventListener('pointerdown',finish);
      media.removeEventListener('change',onMotionChange);
      document.removeEventListener('visibilitychange',syncMotion);
      stage?.removeEventListener('pointermove',follow as EventListener);
      stage?.removeEventListener('pointerleave',leave);
    };
  },[]);

  return <><canvas ref={field} className="desk-field desk-opening-field" data-orla-intro data-phase="idle" aria-hidden="true"/><canvas ref={overlay} className="desk-mark-canvas" aria-hidden="true" hidden/></>;
}
