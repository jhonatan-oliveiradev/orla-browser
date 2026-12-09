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
    const texture = { x: 0, y: 0, spread: 1 };
    const paths = orlaMarkPaths.map(d => new Path2D(d));
    if (stencil) {
      for (const p of paths) stencil.fill(p);
    }
    const rgba = stencil?.getImageData(0,0,256,256).data;
    const dots: [number,number,number,number][] = [];
    if (rgba) for (let y=0;y<256;y+=4) for (let x=0;x<256;x+=4) {
      if (rgba[(y*256+x)*4+3]>120) dots.push([x,y,((x*13+y*7)%31)/31, ((x*9-y*17)%41)/41]);
    }
    let dpr=1, width=1, height=1, vw=innerWidth, vh=innerHeight, look=0;
    let intro: gsap.core.Timeline|undefined, frame=0, active=true;
    const pose={gather:0, fly:0};
    let targetRect = target.getBoundingClientRect();
    let image=ctx.createImageData(1,1);
    let finished=false;

    function drawField() {
      const p=image.data;
      const dx=texture.x, dy=texture.y, spreading=texture.spread<.999;
      for (let x=0;x<width;x++) {
        const u=x/width, bend=.33 + .105*Math.sin(u*8.5+dx*.3) + .035*Math.sin(u*19);
        const energy=.37+.63*Math.exp(-Math.pow((u-.66-dx*.1)/.47,2));
        for (let y=0;y<height;y++) {
          const v=y/height, drift=v-bend-dy*.09;
          const wave=.35+.65*Math.cos(drift*44+u*4.6);
          const gate=spreading?clamp((texture.spread*1.08-Math.hypot((u-.5)*1.1,(v-.47)*1.05))*7):1;
          const level=clamp(Math.exp(-Math.pow(drift/.21,2))*energy*(.78+dx*.06)*wave)*gate;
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
    function follow(e:PointerEvent) {
      if(!active||!finished||media.matches||e.pointerType==='touch')return;
      const b=paint!.getBoundingClientRect();
      texture.x=clamp((e.clientX-b.left)/b.width)*2-1;
      texture.y=clamp((e.clientY-b.top)/b.height)*2-1;
      const now=performance.now();
      if(!frame&&now-look>38) frame=requestAnimationFrame(()=>{frame=0;look=performance.now();drawField();});
    }
    function leave(){texture.x=0;texture.y=0; if(active)drawField();}
    function finish() {
      if(finished)return;
      finished=true;intro?.kill();
      delete root!.dataset.opening;
      paint!.dataset.phase='ready';
      paint!.style.removeProperty('opacity');
      texture.spread=1;drawField();
      logo!.hidden=true;
      logo!.width=0;logo!.height=0;
      // A skip reveals everything even after an interrupted animation.
      gsap.set(root!.querySelectorAll('[data-orla-reveal], [data-orla-logo]'),{clearProps:'opacity,visibility,transform,filter'});
    }
    function onKey(e:KeyboardEvent) { if(e.key==='Escape'||e.key==='Tab')finish(); }
    document.addEventListener('keydown',onKey);
    document.addEventListener('pointerdown',finish,{once:true});
    media.addEventListener('change',finish);
    let seen=false;
    try{seen=sessionStorage.getItem('orla-mark-opening')==='1';}catch{}
    const motionNodes=root.querySelectorAll('[data-orla-reveal]');
    paint.addEventListener('pointermove',follow);
    root.querySelector('.desk-hero-stage')?.addEventListener('pointermove',follow as EventListener);
    root.querySelector('.desk-hero-stage')?.addEventListener('pointerleave',leave);
    resize();
    if(media.matches||location.hash||scrollY>6||seen||!dots.length){
      finish();
    } else {
      try{sessionStorage.setItem('orla-mark-opening','1');}catch{}
      root.dataset.opening='true';
      paint.dataset.phase='forming';
      logo.hidden=false;
      const mark=root.querySelector('[data-orla-logo]');
      texture.spread=0;
      gsap.set(motionNodes,{opacity:0,y:16,filter:'blur(6px)'});
      gsap.set(mark,{opacity:0}); gsap.set(paint,{opacity:0});
      intro=gsap.timeline({onComplete:finish});
      intro.to(pose,{gather:1,duration:1.06,ease:'power3.out',onUpdate:drawMark},0);
      intro.to(texture,{spread:1,duration:.86,ease:'power2.inOut',onStart:()=>{paint.dataset.phase='field';paint.style.opacity='1';},onUpdate:drawField},.82);
      intro.to(pose,{fly:1,duration:.79,ease:'power3.inOut',onUpdate:drawMark},1.38);
      intro.to(mark,{opacity:1,duration:.22},2.03);
      intro.to(motionNodes,{opacity:1,y:0,filter:'blur(0px)',stagger:.13,duration:.47,ease:'power2.out'},2.13);
    }
    return ()=>{
      active=false;
      finish();observer.disconnect(); cancelAnimationFrame(frame);
      document.removeEventListener('keydown',onKey);document.removeEventListener('pointerdown',finish);
      media.removeEventListener('change',finish);
      paint.removeEventListener('pointermove',follow);
      root.querySelector('.desk-hero-stage')?.removeEventListener('pointermove',follow as EventListener);
      root.querySelector('.desk-hero-stage')?.removeEventListener('pointerleave',leave);
    };
  },[]);

  return <><canvas ref={field} className="desk-field desk-opening-field" data-orla-intro data-phase="idle" aria-hidden="true"/><canvas ref={overlay} className="desk-mark-canvas" aria-hidden="true" hidden/></>;
}
