import * as T from 'three';
import { horizonGLSL } from './event-horizon-glsl';
import { instrument, machinedMaterials, objective, scanGeometry } from './flight-models';

type Hooks={onOpening(value:boolean):void;onStage(value:number):void;onReady(value:boolean):void;onLost():void};
const ramp=(a:number,b:number,v:number)=>T.MathUtils.smoothstep(v,a,b);
function lightbox(r:T.WebGLRenderer){
  const set=new T.Scene();set.background=new T.Color(0x233038);
  const panels=[
    {at:[-5,6,5],color:0xfff1db,intensity:5,shape:[4,6]},
    {at:[5,2,3],color:0xbfdcdf,intensity:3.4,shape:[5,2]},
    {at:[0,-5,1],color:0x838b5e,intensity:.5,shape:[5,3]},
  ];
  for(const p of panels){
    const mesh=new T.Mesh(new T.PlaneGeometry(...p.shape),new T.MeshBasicMaterial({color:new T.Color(p.color).multiplyScalar(p.intensity)}));
    mesh.position.fromArray(p.at);mesh.lookAt(0,0,0);set.add(mesh);
  }
  const pm=new T.PMREMGenerator(r),map=pm.fromScene(set,.04,.1,50);
  set.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose();}});
  pm.dispose();return map;
}
const skyShader = {
 vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`
uniform vec2 res, drift;
uniform float reveal, time;
varying vec2 v;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fractal(vec2 p){return .54*noise(p)+.25*noise(p*2.07)+.13*noise(p*4.01)+.057*noise(p*8.2);}
float stars(vec2 p,float density,float offset){vec2 c=p*density;float h=hash(floor(c)+offset);vec2 q=fract(c)-vec2(.18+.63*h,.2+.6*fract(h*19.));return smoothstep(.12+.08*h,.018,length(q))*smoothstep(.951,1.,h);}
${horizonGLSL}
void main(){
 vec2 uv=v, p=(v-.5)*vec2(res.x/res.y,1.);
 float dust=fractal(p*5.+drift*.27+vec2(0,4));
 vec3 c=vec3(.023,.038,.054)+vec3(.018,.030,.033)*dust;
 c+=vec3(.61,.76,.74)*stars((p+drift*.03),105.,10.)*.45*reveal;
 c+=vec3(.92,.78,.57)*stars((p+drift*.045),43.,22.)*.38*reveal;
 float terrainLimb=.185+.055*drift.y-.22*pow(uv.x-.60,2.);
 float h=uv.y-terrainLimb;
 float glow=exp(-max(h,0.)*49.)*smoothstep(-.021,.014,h);
 c+=reveal*glow*(.09+smoothstep(.24,.99,uv.x)*.46)*vec3(.34,.50,.53);
 vec2 tx=vec2(p.x*10.+drift.x*.9,p.y*25.+drift.y*.4);
 float r=fractal(tx*1.5+vec2(2.*fractal(tx),0.));
 float relief=fractal(tx+vec2(.075,0.))-fractal(tx-vec2(.075,0.));
 float basin=smoothstep(.06,.28,length((v-vec2(.38,.06))*vec2(1.,1.7)));
 vec3 rock=vec3(.028,.043,.046)+vec3(.095,.111,.102)*(.26+r*.47+relief*.75)*basin;
 rock+=vec3(.18,.15,.099)*pow(max(0.,relief+.44),2.)*smoothstep(.26,1.,uv.x);
 c=mix(c,rock,(1.-smoothstep(-.003,.003,h))*reveal);
 c=orlaHorizon(c,v);
 c*=1.-.54*pow(min(1.,length((v-.5)*vec2(1.25,.85))),1.4);
 c+=(hash(gl_FragCoord.xy)-.5)*.015;
 gl_FragColor=vec4(c,1.);
}`,
};
export function createFlight(root:HTMLDivElement,canvas:HTMLCanvasElement,hooks:Hooks){
  const R=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  R.outputColorSpace=T.SRGBColorSpace;
  R.toneMapping=T.ACESFilmicToneMapping;R.toneMappingExposure=1.25;
  R.autoClear=false;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(43,1,.05,150);
  const sky=new T.Scene();const flat=new T.Camera();
  const skyMat=new T.ShaderMaterial({...skyShader,depthTest:false,depthWrite:false,uniforms:{
    horizon:{value:new T.Vector4(.73,.57,0,0)},orbit:{value:0},lowDetail:{value:0},
    res:{value:new T.Vector2(1,1)},drift:{value:new T.Vector2()},reveal:{value:0},time:{value:0},
  }});
  sky.add(new T.Mesh(new T.PlaneGeometry(2,2),skyMat));
  const light=lightbox(R);scene.environment=light.texture;
  const key=new T.DirectionalLight(0xf4e1bf,3.7);key.position.set(-5,5,8);
  const rim=new T.DirectionalLight(0xaacdd0,1.8);rim.position.set(7,3,-2);
  const fill=new T.HemisphereLight(0xb5d4d3,0x31241d,.87);scene.add(key,rim,fill);
  const mats=machinedMaterials(),head=objective(mats),end=objective(mats);
  const frame=new T.Group();frame.add(head.model);
  const scanMat=new T.ShaderMaterial({
    transparent:true,depthWrite:false, uniforms:{draw:{value:0},fade:{value:1}},
    vertexShader:'attribute float phase; varying float row; void main(){row=phase;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform float draw,fade; varying float row; void main(){float a=(1.-smoothstep(draw-.15,draw+.012,row))*fade; float b=exp(-abs(row-draw)*26.); gl_FragColor=vec4(.55+b*.4,.78+b*.18,.71+b*.2,a*(.58+.4*b));}',
  });
  const lines=new T.LineSegments(scanGeometry(head.model),scanMat);frame.add(lines);
  const objects=[frame,...Array.from({length:6},(_,i)=>instrument(i,mats)),end.model];
  const offsets=[0,1.1,-.8,1.3,-.8,1.15,-.55,0];
  objects.forEach((o,i)=>{o.position.z=-i*16;o.position.y=offsets[i];scene.add(o);});
  const base=Array.from(root.querySelectorAll<HTMLElement>('[data-flight-stop]'));
  const demo=root.querySelector<HTMLElement>('#demo');
  const motion=new T.Vector2();
  let scrollStops:number[]=[], mobile=false,target=0,current=0, raf=0, opening=false,started=0,tick=0,phase=-1,alive=true,paused=false,rendered=false;
  let last=0, resume=0;
  const D=4.10;
  const pos=new T.Vector3(), look=new T.Vector3(), optic=new T.Vector3();
  const resize=()=>{
    mobile=innerWidth<720;
    const w=innerWidth,h=innerHeight;
    camera.aspect=w/h;camera.fov=mobile?50:43;camera.updateProjectionMatrix();
    R.setPixelRatio(Math.min(devicePixelRatio,mobile?1.25:1.65));R.setSize(w,h,false);
    skyMat.uniforms.res.value.set(w,h);
    scrollStops=base.map(e=>e.getBoundingClientRect().top+scrollY);
    onScroll();schedule();
  };
  const getProgress=()=>{
    let p=0;const y=scrollY;
    for(let i=1;i<scrollStops.length;i++){
      const a=scrollStops[i-1],b=scrollStops[i];
      if(y>=b){p=i;continue;}
      p=i-1+ramp(.19,.92,(y-a)/Math.max(1,b-a));break;
    }
    return p;
  };
  const skip=()=>{
    if(!opening)return;
    opening=false;started=0;hooks.onOpening(false);schedule();
  };
  const onScroll=()=>{target=getProgress();if(opening&&scrollY>19)skip();schedule();};
  const onPointer=(e:PointerEvent)=>{if(e.pointerType==='mouse'&&!paused){motion.set(e.clientX/innerWidth-.5,e.clientY/innerHeight-.5);schedule();}};
  function schedule(){if(alive&&!raf&&!document.hidden)raf=requestAnimationFrame(draw);}
  function draw(now:number){
    raf=0;if(!alive||document.hidden)return;
    const dt=Math.min(.05,last?(now-last)/1000:.016);last=now;
    if(!paused)tick+=dt;
    if(opening&&!started)started=now;
    const t=opening?(now-started)/1000:D;
    const q=opening?ramp(1.64,3.65,t):1;
    const aperture=ramp(2.32,3.79,t);
    const encounter=1-ramp(.30,.89,current);
    const body=ramp(1.39,2.26,t);
    if(opening){
      root.style.setProperty("--scan-progress", String(1-ramp(.04,1.44,t)));
      const p=t<1.38?0:t<2.26?1:2;
      if(p!==phase){phase=p;hooks.onStage(p);}
      if(t>D)skip();
    }
    if(paused){current=target;motion.set(0,0);}else current=T.MathUtils.damp(current,target,7.7,dt);
    if(Math.abs(current-target)<.0003)current=target;
    const i=Math.min(objects.length-1,Math.round(current));
    const f=Math.sin(Math.PI*current);
    const u=mobile?.0:2.24;
    const y=mobile?1.42:.65;
    for(let j=0;j<objects.length;j++){
      const o=objects[j];o.visible=Math.abs(j-current)<1.17&&(j!==7||current>6.48);
      o.position.x=u*(j%2===0?1:.90);
      o.scale.setScalar(mobile&&(j===0||j===7)?.73:1);
      if(j===1){o.visible=o.visible&&current>.52;o.scale.multiplyScalar(.45+.55*ramp(.52,.88,current));}
      o.position.y=offsets[j]+y;
      o.rotation.set(-.13+(paused?0:Math.sin(tick*.55+j)*.045),-.29+(paused?0:Math.sin(tick*.38+j)*.10),.07*Math.sin(j+1));
      if(j===0){o.position.x*=q;o.position.y*=q;o.rotation.y=-.35+(q*.13)+(paused?0:Math.sin(tick*.38)*.08);}
    }
    head.model.visible=body>.003&&aperture<.975;
    head.model.scale.setScalar((.970+body*.03)*(1-aperture*.79));
    head.model.rotation.z=aperture*.37;
    // Both passes are derived from the same topology. The material resolves from shadow under the scanning line.
    lines.visible=opening&&t<2.72;
    scanMat.uniforms.draw.value=ramp(.04,1.37,t)*1.22;
    scanMat.uniforms.fade.value=(1-ramp(1.81,2.72,t));
    const spread=(1-ramp(6.42,7,current))*.55;
    end.plates.forEach((piece,k)=>{const a=(k+.5)*Math.PI*2/end.plates.length;piece.position.x=Math.cos(a)*spread;piece.position.y=Math.sin(a)*spread;});
    key.intensity=3.7*body;rim.intensity=1.8*body;fill.intensity=.87*body;
    scene.environmentIntensity=.97*body;
    pos.set((paused?0:motion.x*.33)+f*.83, (paused?0:-motion.y*.26)+(mobile?-.37:0)+f*.24,-current*16+9.3+(1-q)*1.65+Math.abs(f)*.85);
    const j=Math.floor(current), blend=current-j;
    const yy=T.MathUtils.lerp(offsets[j],offsets[Math.min(7,j+1)],blend)*.72;
    pos.y+=yy;
    camera.position.copy(pos);
    look.set(f*.46,(mobile?-.28:.04)+yy,-current*16-.74);
    camera.lookAt(look);
    camera.updateMatrixWorld(true);
    optic.copy(frame.position).project(camera);
    const sweep=ramp(.04,.77,current);
    const aim=ramp(.03,.45,current);
    const hx=T.MathUtils.lerp(T.MathUtils.clamp(.5+optic.x*.5,.34,.83),mobile?.56:.82,aim);
    const hy=T.MathUtils.lerp(T.MathUtils.clamp(.5+optic.y*.5,.47,.77),mobile?.71:.61,aim);
    skyMat.uniforms.horizon.value.set(hx,hy,aperture*encounter,sweep);
    skyMat.uniforms.orbit.value=tick*.42;
    skyMat.uniforms.lowDetail.value=mobile?1:0;
    skyMat.uniforms.reveal.value=.10+q*.90;
    skyMat.uniforms.drift.value.set(-current*.37+(paused?0:motion.x*.21),current*.047+(paused?0:-motion.y*.12));
    R.clear();R.render(sky,flat);R.clearDepth();R.render(scene,camera);
    if(!rendered){rendered=true;hooks.onReady(true);}
    const showDemo=demo && demo.getBoundingClientRect().top<0 && demo.getBoundingClientRect().bottom>innerHeight;
    if(opening||!paused&&!showDemo||current!==target||resume-->0)schedule();
    root.dataset.flightStation=String(i);
  }
  const start=(replay:boolean)=>{
    const initial=!location.hash&&scrollY<16;
    let played=false;
    try{played=sessionStorage.getItem('orla-optics-v1')==='1';}catch{}
    opening=replay||initial&&!played;
    if(opening){try{sessionStorage.setItem('orla-optics-v1','1');}catch{}}
    hooks.onStage(0);phase=-1;started=0;
    hooks.onOpening(opening);
    if(replay){target=0;current=0;motion.set(0,0);}
    resume=3;schedule();
  };
  const visibility=()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0;}else{last=0;schedule();}};
  const contextLoss=(e:Event)=>{e.preventDefault();cancelAnimationFrame(raf);raf=0;alive=false;hooks.onLost();};
  const observer=new ResizeObserver(resize);observer.observe(root);
  addEventListener('resize',resize);addEventListener('scroll',onScroll,{passive:true});addEventListener('pointermove',onPointer,{passive:true});
  document.addEventListener('visibilitychange',visibility);canvas.addEventListener('webglcontextlost',contextLoss);
  resize();current=target;start(false);
  return {skip,replay:()=>{if(alive){paused=false;start(true);}},setStill:(x:boolean)=>{paused=x;resume=2;schedule();},
    destroy:()=>{
      alive=false;cancelAnimationFrame(raf);observer.disconnect();
      removeEventListener('resize',resize);removeEventListener('scroll',onScroll);removeEventListener('pointermove',onPointer);
      document.removeEventListener('visibilitychange',visibility);canvas.removeEventListener('webglcontextlost',contextLoss);
      for(const s of [sky,scene])s.traverse(o=>{if(o instanceof T.Mesh||o instanceof T.LineSegments){o.geometry.dispose();const ms=Array.isArray(o.material)?o.material:[o.material];ms.forEach(m=>m.dispose());}});
      mats.plate.bumpMap?.dispose();light.dispose();R.dispose();
    },
  };
}
