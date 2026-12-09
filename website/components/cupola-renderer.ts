import * as T from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { createCupola } from './cupola-model';

type Hooks = { onReady(value:boolean):void; onOpening(value:boolean):void; onStage(value:number):void; onLost():void };
const dir='/orla-cinema/';
const ease=(a:number,b:number,x:number)=>T.MathUtils.smoothstep(x,a,b);
const fov=(camera:T.PerspectiveCamera)=>2*Math.tan(T.MathUtils.degToRad(camera.fov/2));
const assets=[
  { id:'station', path:'iss-nasa-ames.glb', rotation:[.31,-.47,.13] },
  { id:'telescope', path:'vehicles/hubble.glb', rotation:[.12,.34,.24] },
  { id:'probe', path:'vehicles/voyager.glb', rotation:[.13,.88,-.21] }
] as const;

function dispose(root:T.Object3D) {
  const seen=new Set<T.Material|T.Texture|T.BufferGeometry>();
  root.traverse(o=>{
    const m=o as T.Mesh;
    if(m.geometry)seen.add(m.geometry);
    for(const material of (Array.isArray(m.material)?m.material:[m.material]))if(material){
      seen.add(material);
      for(const value of Object.values(material))if(value instanceof T.Texture)seen.add(value);
    }
  });
  seen.forEach(x=>x.dispose());
}
function sky() {
  let seed=730131;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const geometry=new T.BufferGeometry(), pos:number[]=[], tint:number[]=[], intensity:number[]=[];
  for(let i=0;i<2550;i++){
    const a=random()*Math.PI*2,y=random()*2-1,d=Math.sqrt(1-y*y),r=150+random()*10;
    pos.push(Math.cos(a)*d*r,y*r,Math.sin(a)*d*r);
    const c=new T.Color(i%13===0?0xd0ddff:i%17===0?0xffe0bd:0xe2e7f3);tint.push(c.r,c.g,c.b);
    intensity.push(i%19===0?.8+random()*.2:.12+random()*.48);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));geometry.setAttribute('tint',new T.Float32BufferAttribute(tint,3));geometry.setAttribute('power',new T.Float32BufferAttribute(intensity,1));
  return new T.Points(geometry,new T.ShaderMaterial({
    depthWrite:false,transparent:true,uniforms:{density:{value:1}},
    vertexShader:'attribute vec3 tint;attribute float power;uniform float density;varying vec3 c;varying float p;void main(){c=tint;p=power;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=(1.08+1.9*power)*density;}',
    fragmentShader:'varying vec3 c;varying float p;void main(){float r=length(gl_PointCoord-.5);float a=exp(-r*r*16.)*(1.-smoothstep(.34,.5,r))*p;gl_FragColor=vec4(c,a);}'
  }));
}

export function createCupolaFlight(root:HTMLDivElement,canvas:HTMLCanvasElement,hooks:Hooks){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.20;
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(49,1,.025,220);scene.add(camera);
  const stars=sky();scene.add(stars);
  const cabin=createCupola();cabin.position.z=2.70;scene.add(cabin);
  const lamp=new T.DirectionalLight(0xf0e7d6,2.8);lamp.position.set(-6,7,9);
  const cool=new T.DirectionalLight(0x9acbfa,1.15);cool.position.set(4,1,5);
  scene.add(lamp,cool,new T.HemisphereLight(0xc3dfff,0x263848,1.55));
  const earthGroup=new T.Group();
  const earthMaterial=new T.MeshStandardMaterial({color:0x78b4ee,roughness:1,metalness:0});
  const earth=new T.Mesh(new T.SphereGeometry(12.5,88,64),earthMaterial);
  const cloudMaterial=new T.MeshStandardMaterial({color:0xe5f4fb,opacity:.80,transparent:true,depthWrite:false,roughness:1});
  const clouds=new T.Mesh(new T.SphereGeometry(12.57,72,52),cloudMaterial);clouds.visible=false;
  const glow=new T.Mesh(new T.SphereGeometry(12.78,88,64),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.FrontSide,
    vertexShader:'varying vec3 n,w;void main(){n=normalize(mat3(modelMatrix)*normal);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
    fragmentShader:'varying vec3 n,w;void main(){vec3 v=normalize(cameraPosition-w);float e=pow(1.-max(dot(normalize(n),v),0.),3.1);gl_FragColor=vec4(vec3(.12,.44,1.)*(.3+.65*e),e*.68);}'
  }));earthGroup.add(earth,clouds,glow);scene.add(earthGroup);
  const draco=new DRACOLoader().setWorkerLimit(1);
  const loader=new GLTFLoader().setDRACOLoader(draco), textures=new T.TextureLoader();
  const theia=new T.Group();scene.add(theia);
  const hardware=new Map<number,T.Group>(),loading=new Set<number>();
  let nearModel:T.Group|undefined, nearRequested=false;
  let mixer:T.AnimationMixer|undefined, readyTheia=false, readyEarth=false, failedTheia=false;
  let alive=true,drawn=false,opening=false,paused=false,frame=0,phase=-1,begin=-1,last=0,tick=0;
  let flyAt=-1,goTime=0,current=0,target=0,stops:number[]=[],mobile=false;
  const stopsEls=Array.from(root.querySelectorAll<HTMLElement>('[data-flight-stop]'));
  const demo=root.querySelector<HTMLElement>('#demo');
  const aim=new T.Vector3(), motion=new T.Vector2(), touch=new T.Vector2();
  const down=Boolean((navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData)||matchMedia('(prefers-reduced-data: reduce)').matches;

  const unit=(data:GLTF)=>{
    const model=data.scene,bounds=new T.Box3().setFromObject(model), size=bounds.getSize(new T.Vector3());
    const factor=1/Math.max(size.x,size.y,size.z);
    if(!Number.isFinite(factor)||factor<=0)throw Error('Missing orbital geometry');
    model.position.copy(bounds.getCenter(new T.Vector3()).multiplyScalar(-factor));
    model.scale.setScalar(factor);
    const g=new T.Group();g.add(model);g.visible=false;scene.add(g);return g;
  };
  const map=(name:string,assign:(tex:T.Texture)=>void,error?:()=>void)=>textures.load(dir+name,tex=>{
    if(!alive){tex.dispose();return;}
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());assign(tex);schedule();
  },undefined,error);
  map('vehicles/earth-day.webp',tex=>{earthMaterial.map=tex;earthMaterial.color.set(0xffffff);earthMaterial.needsUpdate=true;readyEarth=true;},()=>{readyEarth=true;});
  if(!down)map('vehicles/earth-clouds.webp',tex=>{cloudMaterial.map=tex;cloudMaterial.needsUpdate=true;clouds.visible=true;});
  if(!down){
    root.dataset.horizon='loading';
    void loader.loadAsync(dir+'theia-prime-f.glb').then(data=>{
      if(!alive){dispose(data.scene);return;}
      const g=unit(data);
      const clip=T.AnimationClip.findByName(data.animations,'DiskRotation');
      if(clip){mixer=new T.AnimationMixer(data.scene);mixer.clipAction(clip).play();}
      data.scene.traverse(o=>{
        const obj=o as T.Mesh;
        const mats=Array.isArray(obj.material)?obj.material:[obj.material];
        for(const m of mats)if(m instanceof T.MeshStandardMaterial){
          if(m.name==='PhotonRing')m.emissiveIntensity=.84;
          else if(m.name==='AccretionDisk_Emissive')m.emissiveIntensity=1.64;
        }
        if(o instanceof T.Points)o.material.size=.017;
      });
      theia.add(g);g.visible=true;theia.rotation.set(.15,-.20,.135);
      readyTheia=true;root.dataset.horizon='theia';schedule();
    }).catch(()=>{if(alive){failedTheia=true;root.dataset.horizon='still';schedule();}});
  }else {failedTheia=true;root.dataset.horizon='still';}

  function loadHardware(i:number){
    if(loading.has(i))return;
    loading.add(i);
    const asset=assets[i];
    void loader.loadAsync(dir+asset.path).then(data=>{
      if(!alive){dispose(data.scene);return;}
      const g=unit(data);hardware.set(i,g);root.dataset['vehicle'+i]='ready';schedule();
    }).catch(()=>{if(alive)root.dataset['vehicle'+i]='unavailable';});
  }
  function loadNear(){
    if(nearRequested||mobile||down)return;
    nearRequested=true;
    void loader.loadAsync(dir+'iss-nasa-igoal.glb').then(data=>{
      if(!alive){dispose(data.scene);return;}
      nearModel=unit(data);root.dataset.iss='near';schedule();
    }).catch(()=>{});
  }
  function place(object:T.Object3D,x:number,y:number,depth:number,width:number){
    const height=fov(camera)*depth,span=height*camera.aspect;
    object.position.set((x-.5)*span,(.5-y)*height,-depth).applyMatrix4(camera.matrixWorld);
    object.scale.setScalar(span*width);
  }
  function aimForScroll(){
    const y=scrollY;
    let p=0;
    for(let i=1;i<stops.length;i++){
      if(y>=stops[i]){p=i;continue;}
      p=i-1+ease(.14,.94,(y-stops[i-1])/Math.max(1,stops[i]-stops[i-1]));break;
    }
    return p;
  }
  function resize(){
    mobile=innerWidth<720;
    camera.fov=mobile?54:48;camera.aspect=innerWidth/Math.max(1,innerHeight);camera.updateProjectionMatrix();
    const pixel=Math.min(devicePixelRatio,mobile?1.2:1.45);
    renderer.setPixelRatio(pixel);renderer.setSize(innerWidth,innerHeight,false);
    stars.material.uniforms.density.value=pixel;
    stops=stopsEls.map(a=>a.getBoundingClientRect().top+scrollY);
    target=aimForScroll();schedule();
  }
  function showStage(s:number){if(s!==phase){phase=s;hooks.onStage(s);}}
  function openingSet(value:boolean){
    if(opening===value)return;
    opening=value;hooks.onOpening(value);
  }
  function start(replay=false){
    let seen=false;try{seen=sessionStorage.getItem('orla-cupola-v1')==='1';}catch{}
    openingSet(replay||(!seen&&!location.hash&&scrollY<18));
    begin=-1;flyAt=-1;goTime=opening?0:1;
    if(opening){showStage(0);paused=false;try{sessionStorage.setItem('orla-cupola-v1','1');}catch{}}
    if(replay){current=target=0;motion.set(0,0);touch.set(0,0);}
    schedule();
  }
  function skip(){if(!opening)return;goTime=1;begin=-1;openingSet(false);schedule();}
  function scroll(){target=aimForScroll();if(opening&&scrollY>12)skip();schedule();}
  function pointer(e:PointerEvent){if(e.pointerType==='mouse'&&!paused){touch.set(e.clientX/innerWidth-.5,e.clientY/innerHeight-.5);schedule();}}
  function schedule(){if(alive&&!frame&&!document.hidden)frame=requestAnimationFrame(draw);}
  function draw(now:number){
    frame=0;if(!alive||document.hidden)return;
    const dt=Math.min(.075,last?(now-last)/1000:.016);last=now;
    if(!paused)tick+=dt;
    if(opening){
      if(begin<0)begin=now;
      const elapsed=now-begin;
      const canFly=(readyEarth&&(readyTheia||failedTheia)&&elapsed>850)||elapsed>2300;
      if(canFly&&flyAt<0)flyAt=now;
      if(flyAt>=0)goTime=Math.min(1,(now-flyAt)/2700);
      showStage(goTime<.19?0:goTime<.67?1:2);
      if(goTime>=1)openingSet(false);
    }
    const approach=ease(.02,.61,goTime), drift=ease(.55,1,goTime);
    const scrolling=paused?target:T.MathUtils.damp(current,target,7.2,dt);
    current=Math.abs(scrolling-target)<.0005?target:scrolling;
    if(paused)motion.set(0,0);else motion.lerp(touch,Math.min(1,dt*2.5));
    const wandering=Math.sin(current*Math.PI), journey=ease(0,1,current);
    camera.position.set(motion.x*.17*drift+wandering*.32,motion.y*-.13*drift+wandering*.12,T.MathUtils.lerp(6.85,1.1,approach)-drift*2.0-current*1.15);
    aim.set(motion.x*.35*drift+wandering*.12,-.08+(mobile?.10:0),camera.position.z-12);
    camera.lookAt(aim);camera.rotateZ(Math.sin(goTime*Math.PI)*.022*drift);camera.updateMatrixWorld(true);
    cabin.visible=opening&&goTime<.67;
    earthGroup.position.set(1.8-5.6*drift,-8.6-9.7*drift+journey*.6,-20-current*.68);
    earth.rotation.set(.13,2.6+tick*.01,.19);
    clouds.rotation.copy(earth.rotation);clouds.rotation.y+=tick*.003+.07;
    const arrive=ease(.54,.98,goTime),hero=(1-ease(.19,.93,current))*arrive,returning=ease(6.2,7,current);
    const horizon=Math.max(hero,returning);
    theia.visible=readyTheia&&horizon>.025;
    const hasHorizon=String(theia.visible);if(root.dataset.horizonVisible!==hasHorizon)root.dataset.horizonVisible=hasHorizon;
    if(theia.visible){
      const width=(mobile?.98:.79)*(opening?.64+arrive*.36:1)*(returning>.01?.50+.50*returning:1-ease(.32,.96,current)*.5);
      place(theia,mobile?.50:.693,mobile?.347:.467,18+(1-horizon)*6,width);
      theia.rotation.set((mobile?.29:.16)+motion.y*.17,-.21+motion.x*.35,.14+journey*.11);
      if(!paused)mixer?.update(dt);
    }
    if(current>.22&&current<2.25)loadHardware(0);
    if(current>.65&&current<1.5)loadNear();
    if(current>1.24&&current<4.1)loadHardware(1);
    if(current>3.24&&current<6.85)loadHardware(2);
    for(const model of hardware.values())model.visible=false;
    if(nearModel)nearModel.visible=false;
    const i=current<1.58?0:current<3.55?1:2;
    const object=(i===0?nearModel:undefined)??hardware.get(i);
    if(object&&current>.5&&current<6.75){
      object.visible=true;
      const pass=ease(.45,.92,current)*(1-ease(6.31,6.76,current));
      const roll=Math.sin(current*1.8)*.14;
      place(object,mobile?.52:.72,mobile?.38:.48,14+Math.abs(wandering)*2,(mobile?.87:.53)*(.79+pass*.21));
      const [rx,ry,rz]=assets[i].rotation;
      object.rotation.set(rx+motion.y*.26,ry+Math.sin(tick*.24)*.20+wandering*.2,rz+roll);
    }
    const demoSpans=demo&&demo.getBoundingClientRect().top<0&&demo.getBoundingClientRect().bottom>innerHeight;
    renderer.render(scene,camera);
    if(!drawn){drawn=true;hooks.onReady(true);}
    const index=String(Math.round(current));if(root.dataset.flightStation!==index)root.dataset.flightStation=index;
    if(opening||current!==target||(!paused&&!demoSpans))schedule();
  }
  const visibility=()=>{if(document.hidden){cancelAnimationFrame(frame);frame=0;}else{last=0;schedule();}};
  const contextLoss=(e:Event)=>{e.preventDefault();cancelAnimationFrame(frame);frame=0;alive=false;hooks.onLost();};
  const observer=new ResizeObserver(resize);observer.observe(root);
  addEventListener('resize',resize);addEventListener('scroll',scroll,{passive:true});addEventListener('pointermove',pointer,{passive:true});
  document.addEventListener('visibilitychange',visibility);canvas.addEventListener('webglcontextlost',contextLoss);
  resize();current=target;start();
  return {
    skip,replay:()=>{if(alive)start(true);},setStill:(value:boolean)=>{paused=value;schedule();},
    destroy:()=>{
      alive=false;cancelAnimationFrame(frame);observer.disconnect();
      removeEventListener('resize',resize);removeEventListener('scroll',scroll);removeEventListener('pointermove',pointer);
      document.removeEventListener('visibilitychange',visibility);canvas.removeEventListener('webglcontextlost',contextLoss);
      mixer?.stopAllAction();draco.dispose();dispose(scene);renderer.dispose();
    }
  };
}
