import * as T from 'three';
import { createCupola } from './cupola-model';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { bindOrbitalInput } from './orbital-loop-input';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const assets='/orla-cinema/';
const stops=[0,.14,.26,.38,.50,.62,.74,.914] as const;
const sizes=[.068,.06,.06,.06,.06,.06,.06,.057];
const models={ sky:'nebula-skybox.glb', galaxy:'galaxy.glb', collision:'galaxy-collision.glb' } as const;
const modelStations={galaxy:[1,3],collision:[5]} as const;

const ss=(a:number,b:number,x:number)=>T.MathUtils.smoothstep(x,a,b);
const toward=new T.Vector3(0,-22,0);

function dispose(root:T.Object3D){
  const allocations=new Set<T.Material|T.Texture|T.BufferGeometry>();
  root.traverse(o=>{
    const m=o as T.Mesh;
    if(m.geometry)allocations.add(m.geometry);
    for(const mat of (Array.isArray(m.material)?m.material:[m.material]))if(mat){
      allocations.add(mat);
      for(const v of Object.values(mat))if(v instanceof T.Texture)allocations.add(v);
    }
  });
  allocations.forEach(resource=>resource.dispose());
}
function starField(){
  let seed=924321;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const pos=[],strength=[];
  for(let i=0;i<3100;i++){
    const a=random()*2*Math.PI,y=2*random()-1,r=164+random()*70,d=Math.sqrt(1-y*y);
    pos.push(d*r*Math.sin(a),y*r,d*r*Math.cos(a));strength.push(Math.pow(random(),2)*.87+.13);
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geometry.setAttribute('strength',new T.Float32BufferAttribute(strength,1));
  return new T.Points(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'attribute float strength; varying float glow; void main(){glow=strength;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=1.05+1.5*strength;}',
    fragmentShader:'varying float glow;void main(){float r=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.58,.69,.88),glow*(1.-smoothstep(.04,.5,r)));}'
  }));
}
function addHorizon(){
  return new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 p;void main(){p=(uv-.5)*2.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
    varying vec2 p;
    void main(){
      vec2 q=mat2(.96,-.28,.28,.96)*p;float x=q.x,y=q.y,r=length(q);
      float core=1.-smoothstep(.22,.245,r);
      float rz=sqrt(max(0.,.112-x*x));
      float guard=1.-smoothstep(.26,.35,abs(x));
      float lens=exp(-abs(y-rz*.91)*41.)*guard*smoothstep(.02,.1,y);
      float low=exp(-abs(y+rz*.68)*57.)*guard*smoothstep(.02,.1,-y);
      float ring=exp(-abs(r-.255)*52.);
      float disk=exp(-abs(y+.05+x*x*.19)*26.)*(1.-smoothstep(.20,.95,abs(x)))*(.77+.12*sin(x*78.)+.11*cos(x*167.));
      float light=(.58*lens+.2*low+.27*ring+.83*disk);
      gl_FragColor=vec4(vec3(.67,.83,1.0)*light,max(core,clamp(light*1.8,0.,1.)));
    }`
  }));
}
export function mountJourney(root:HTMLDivElement,canvas:HTMLCanvasElement,track:HTMLDivElement,
  hooks:{onReady():void;opening(value:boolean):void;stage(value:number):void;lost():void}, auto:boolean){
  const render=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  render.outputColorSpace=T.SRGBColorSpace;
  render.toneMapping=T.ACESFilmicToneMapping;
  render.toneMappingExposure=1.13;
  const world=new T.Scene();world.background=new T.Color(0x03050a);
  world.add(starField(),new T.HemisphereLight(0xe0edff,0x332434,1.45));
  const camera=new T.PerspectiveCamera(55,1,.1,475);
  const route=new T.CatmullRomCurve3([[0,0,30],[-5,.5,16],[4,3,3],[11,7,-14],[1,12,-30],[-12,8,-48],[0,4,-72]].map(p=>new T.Vector3(...p)));
  const home=route.getPoint(0), homeAim=toward.clone().add(new T.Vector3(-2,6,0));
  const returnPath=new T.CubicBezierCurve3(route.getPoint(1),new T.Vector3(31,2,-101),new T.Vector3(44,13,43),home);
  const look=new T.Vector3(), pointer=new T.Vector2(), tmp=new T.Vector3();
  const featureCenter=stops.slice(1,7).map(c=>route.getPoint(c+.08));
  // Dim spatial markers are native geometry. The rendered feature UI carries the story.
  const markers=featureCenter.map((center)=>{
    const mount=new T.Group();mount.position.copy(center);
    const line=new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(8.6,5.3,1.45)),new T.LineBasicMaterial({color:0x91b6d5,transparent:true,opacity:.25,depthWrite:false}));
    mount.add(line);world.add(mount);mount.visible=false;return mount;
  });
  const backdrop=new T.Group();world.add(backdrop);
  const skyMaterials:T.MeshBasicMaterial[]=[];let skyAt=-1;
  const volumes=featureCenter.map(center=>{
    const cluster=new T.Group();cluster.position.copy(center);cluster.visible=false;world.add(cluster);return cluster;
  });
  const mountedVolumes=new Set<number>(), galaxyLoops:T.AnimationMixer[]=[], collisionLoops:T.AnimationMixer[]=[];
  const outward=home.clone().sub(homeAim).normalize();
  const cabin=createCupola();
  cabin.position.copy(home).addScaledVector(outward,3.4);
  cabin.lookAt(home.clone().addScaledVector(outward,6));
  cabin.visible=false;
  const localLamp=new T.PointLight(0xd0e2fa,11,6,2);localLamp.position.set(-1.5,1.4,2.2);cabin.add(localLamp);
  const lowLamp=new T.PointLight(0x8ab3df,6,6,2);lowLamp.position.set(1,-1.2,1.7);cabin.add(lowLamp);
  world.add(cabin);
  const theia=new T.Group();theia.position.copy(toward);theia.rotation.set(.15,-.20,.135);world.add(theia);
  const fallback=addHorizon();world.add(fallback);fallback.position.copy(toward);
  const decoder=new DRACOLoader().setWorkerLimit(1);
  const gltf=new GLTFLoader().setDRACOLoader(decoder);
  const modelOpacity={value:0};
  let modelAt=0,modelFailed=false;
  let model:T.Object3D|undefined,mixer:T.AnimationMixer|undefined,ok=true,frame=0,last=0,progress=0,active=-1,roll=0,tilt=0,opening=false,begin=0,launchAt=-1;
  let ready=false,flying=false;
  const shots=Array.from(track.querySelectorAll<HTMLElement>('.journey-shot'));
  const controls=bindOrbitalInput(root,stops,skip);
  const z=root.querySelector<HTMLElement>('.journey-z');

  const resize=()=>{
    const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;
    const ratio=Math.min(devicePixelRatio,w<700?1.25:1.5);
    render.setPixelRatio(ratio);render.setSize(w,h,false);
    camera.aspect=w/h;camera.fov=w<700?68:55;camera.updateProjectionMatrix();
    cabin.scale.setScalar(w<700?.72:1.02);
    theia.scale.setScalar(w<700?43:57);fallback.scale.copy(theia.scale);
  };
  const point=(p:PointerEvent)=>{if(p.pointerType!=='touch')pointer.set(p.clientX/innerWidth*2-1,1-p.clientY/innerHeight*2);};
  const neutral=()=>pointer.set(0,0);
  const lost=(e:Event)=>{e.preventDefault();ok=false;cancelAnimationFrame(frame);hooks.lost();};
  addEventListener('resize',resize);root.addEventListener('pointermove',point);root.addEventListener('pointerleave',neutral);canvas.addEventListener('webglcontextlost',lost);
  resize();
  void gltf.loadAsync(assets+'theia-prime-f.glb').then(data=>{
    if(!ok){dispose(data.scene);return;}
    const bounds=new T.Box3().setFromObject(data.scene),size=bounds.getSize(new T.Vector3());
    const scale=1/Math.max(size.x,size.y,size.z);
    if(!Number.isFinite(scale)||scale<=0){dispose(data.scene);modelFailed=true;return;}
    model=data.scene;model.position.copy(bounds.getCenter(new T.Vector3()).multiplyScalar(-scale));model.scale.setScalar(scale);
    model.traverse(o=>{
      const obj=o as T.Mesh;
      for(const m of (Array.isArray(obj.material)?obj.material:[obj.material]))if(m){
        if(m instanceof T.MeshStandardMaterial){
          if(m.name==='PhotonRing')m.emissiveIntensity=.84;
          else if(m.name==='AccretionDisk_Emissive')m.emissiveIntensity=1.64;
        }
        m.onBeforeCompile=shader=>{
          shader.uniforms.orlaModelOpacity=modelOpacity;
          shader.fragmentShader='uniform float orlaModelOpacity;\n'+shader.fragmentShader.replace('#include <tonemapping_fragment>',
            'float orlaLuma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114)); gl_FragColor.rgb = mix(gl_FragColor.rgb, orlaLuma * vec3(0.67, 0.88, 1.23), 0.82);\n#include <tonemapping_fragment>')
            .replace('#include <dithering_fragment>',
            'if (orlaModelOpacity < fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard;\n#include <dithering_fragment>');
        };
      }
      if(o instanceof T.Points)o.material.size=.017;
    });
    const clip=T.AnimationClip.findByName(data.animations,'DiskRotation');
    if(clip){mixer=new T.AnimationMixer(model);mixer.clipAction(clip).setEffectiveTimeScale(.53).play();}
    theia.add(model);modelAt=performance.now();
  }).catch(()=>{if(ok)modelFailed=true;});

  const requested=new Set<keyof typeof models>();
  function requestVolume(type:keyof typeof models){
    if(requested.has(type))return;
    requested.add(type);
    void gltf.loadAsync(assets+'infinite/'+models[type]).then(data=>{
      if(!ok){dispose(data.scene);return;}
      const original=data.scene;
      const bounds=new T.Box3().setFromObject(original),size=bounds.getSize(new T.Vector3());
      const span=Math.max(...size.toArray());
      if(!Number.isFinite(span)||span<=0){dispose(original);return;}
      const center=bounds.getCenter(new T.Vector3());
      if(type==='sky'){
        original.scale.setScalar(530/span);original.position.copy(center.multiplyScalar(-530/span));
        original.traverse(o=>{
          if(o instanceof T.Mesh){
            const old=o.material;
            if(old instanceof T.MeshStandardMaterial){
              const shell=new T.MeshBasicMaterial({map:old.map,color:0x7b8eae,side:T.DoubleSide,depthWrite:false,toneMapped:false,transparent:true,opacity:0});
              o.material=shell;skyMaterials.push(shell);
              old.dispose();
            }
            o.renderOrder=-15;
          }
        });
        backdrop.add(original);skyAt=performance.now();
      }else{
        const loops=type==='galaxy'?galaxyLoops:collisionLoops;
        modelStations[type].forEach((i,n)=>{
          const model=n===0?original:original.clone(true);
          const ratio=(type==='galaxy'?26:28)/span;
          model.scale.setScalar(ratio);
          model.position.copy(center).multiplyScalar(-ratio);
          if(type==='collision')model.traverse(o=>{
            if(o instanceof T.Points&&o.material instanceof T.PointsMaterial){
              o.material.size=.077;o.material.sizeAttenuation=true;
              o.material.onBeforeCompile=shader=>{
                shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',
                  'diffuseColor.a *= 1.0 - smoothstep(0.08, 0.50, length(gl_PointCoord - 0.5));\n#include <alphatest_fragment>');
              };
              o.material.transparent=true;o.material.blending=T.AdditiveBlending;o.material.depthWrite=false;
              o.material.color.setRGB(.56,.47,1.0);o.material.opacity=.55;o.frustumCulled=false;
            }
          });
          volumes[i].add(model);mountedVolumes.add(i);
          if(data.animations[0]){
            const anim=new T.AnimationMixer(model);
            anim.clipAction(data.animations[0]).setEffectiveTimeScale(type==='galaxy'?.6:.75).play();
            if(type==='collision')anim.setTime(4.5);
            loops.push(anim);
          }
        });
      }
      root.dataset[type==='sky'?'nebula':type]='ready';
    }).catch(()=>{if(ok)root.dataset[type==='sky'?'nebula':type]='fallback';});
  }
  requestVolume('sky');
  function start(){
    if(!ok)return;
    flying=true;begin=performance.now();launchAt=-1;
    if(!opening){opening=true;hooks.opening(true);}
    cabin.visible=true;
    root.dataset.hatch='cabin';
    root.style.setProperty('--j-chrome','0');
    for(let i=1;i<=3;i++)root.style.setProperty('--j-title-'+i,'0');
  }
  if(auto)start();
  function skip(){
    flying=false;cabin.visible=false;
    if(opening){opening=false;root.dataset.hatch='clear';hooks.opening(false);}
  }
  function position(p:number){
    // The six original stage centers are untouched. Only the last coast is remapped
    // to add the return leg after the final station.
    if(p>.785&&p<.835){
      const t=(p-.785)/.05;
      return .785+.215*(3*t*t-2*t*t*t)+.05*(t*t*t-2*t*t+t);
    }
    if(p<.056)return p*ss(0,.056,p);
    return Math.min(1,p);
  }
  function draw(timestamp:number){
    if(!ok)return;
    const dt=last?Math.min(60,timestamp-last):16.67;last=timestamp;
    const raw=controls.target();
    progress=T.MathUtils.lerp(progress,raw,1-Math.pow(.945,dt/16.67));
    if(Math.abs(raw-progress)<.0001)progress=raw;
    const p=controls.phase(progress),q=position(p), destination=controls.phase(raw);
    if(destination>.10&&destination<.77)requestVolume('galaxy');
    if(destination>.44&&destination<.91)requestVolume('collision');
    if(flying&&launchAt<0&&(model||skyAt>=0||timestamp-begin>850))launchAt=timestamp;
    const phase=flying?(launchAt<0?0:T.MathUtils.clamp((timestamp-launchAt)/2100,0,1)):1;
    if(flying&&phase>=1)skip();
    const returnT=ss(.835,1,p);
    if(p>=.835) {
      returnPath.getPoint(returnT,camera.position);
      look.copy(toward).lerp(homeAim,ss(.30,1,returnT));
    }else{
      route.getPoint(q,camera.position);route.getPoint(Math.min(q+.05,1),look);
      look.y-=(1-ss(0,.15,p))*4;
      look.lerp(homeAim,1-ss(0,.105,p));
      look.lerp(toward,ss(.765,.835,p));
    }
    let strongest=0,hover=-1;
    for(let i=0;i<markers.length;i++){
      const distance=Math.abs(p-stops[i+1]);const emphasis=1-ss(.015,.075,distance);
      if(emphasis>strongest){strongest=emphasis;hover=i;}
      const mark=markers[i];mark.visible=emphasis>.10;
      mark.rotation.set(.2+tilt*.09,.32+roll*.15,-.14);
      const volume=volumes[i];volume.visible=mountedVolumes.has(i)&&distance<.094;
      volume.position.copy(featureCenter[i]).add(tmp.set(-9,4,-10));
      volume.rotation.set((i===1?.94:i===3?.78:.44)+tilt*.20,.13+roll*.30,[-.12,.28,-.2,-.21,.16,.24][i]);
      volume.scale.setScalar(.57+.13*emphasis);
    }
    if(hover>=0)look.lerp(featureCenter[hover],strongest);
    const motionAmount=flying?.15:.82;
    roll+=(pointer.x-roll)*.06;tilt+=(pointer.y-tilt)*.06;
    camera.position.x+=roll*.75*motionAmount;camera.position.y+=tilt*.48*motionAmount;
    if(flying){
      const push=ss(0,.99,phase);
      camera.position.addScaledVector(outward,(1-push)*6);
      const remaining=2.6-push*6;
      cabin.visible=remaining>-.33;
      if(remaining<.15)root.dataset.hatch='crossing';
    }
    backdrop.position.copy(camera.position).multiplyScalar(.76);
    backdrop.rotation.set(tilt*.038,roll*.055,0);
    if(skyAt>=0){const alpha=ss(0,820,timestamp-skyAt);for(const mat of skyMaterials)mat.opacity=alpha;}
    camera.lookAt(look);camera.updateMatrixWorld();
    theia.rotation.set(.15+tilt*.15,-.20+roll*.22,.135+roll*.069+Math.sin(timestamp*.00055)*.05);
    theia.position.copy(toward).add(tmp.set(roll*1.1,tilt*.77,0));
    fallback.position.copy(theia.position);
    modelOpacity.value=model?ss(0,420,timestamp-modelAt):0;
    theia.visible=Boolean(model);fallback.visible=modelFailed;fallback.quaternion.copy(camera.quaternion);
    if(modelOpacity.value===1)root.dataset.horizon='theia';
    if(modelFailed)root.dataset.horizon='procedural';
    mixer?.update(dt*.001);
    for(const m of galaxyLoops)m.update(dt*.001);
    for(const m of collisionLoops)m.update(dt*.001);
    root.dataset.orbitLap=String(Math.floor(progress));
    root.dataset.orbitPhase=p.toFixed(4);
    root.dataset.theiaTilt=theia.rotation.y.toFixed(4);
    root.style.setProperty('--orla-yaw',(roll*-7).toFixed(2)+'deg');
    root.style.setProperty('--orla-pitch',(tilt*5).toFixed(2)+'deg');
    let current=-1,best=.49;
    for(let i=0;i<shots.length;i++){
      const distance=i===0?Math.min(p,1-p):Math.abs(p-stops[i]);
      const alpha=1-ss(sizes[i]*.49,sizes[i],distance);
      shots[i].style.opacity=String(alpha);shots[i].style.visibility=alpha>.002?'visible':'hidden';
      shots[i].toggleAttribute("data-copy-in",alpha>.32);
      if(alpha>best){best=alpha;current=i;}
    }
    if(current!==active){active=current;hooks.stage(current<0?stops.reduce<number>((best,i,j)=>Math.abs(p-i)<Math.abs(p-stops[best])?j:best,0):current);}
    root.style.setProperty('--journey-progress',(p*100).toFixed(2)+'%');
    if(z)z.textContent='Z '+camera.position.z.toFixed(2);
    if(flying){
      root.style.setProperty('--j-chrome',String(ss(.56,.95,phase)));
      for(let i=1;i<=3;i++)root.style.setProperty('--j-title-'+i,String(ss(.31+i*.11,.66+i*.11,phase)));
    }
    if(!ready){ready=true;hooks.onReady();}
    if((p<=.0001||p>=.9999)&&!flying){
      root.dataset.journeyPose=[...camera.position.toArray(),...camera.quaternion.toArray()].map(n=>n.toFixed(5)).join(',');
    }else delete root.dataset.journeyPose;
    render.render(world,camera);
    frame=requestAnimationFrame(draw);
  }
  frame=requestAnimationFrame(draw);
  return {
    skip,step:controls.step,
    home(){controls.home();},
    replay(){controls.restart();progress=0;start();},
    dispose(){ok=false;cancelAnimationFrame(frame);removeEventListener('resize',resize);root.removeEventListener('pointermove',point);root.removeEventListener('pointerleave',neutral);controls.dispose();canvas.removeEventListener('webglcontextlost',lost);
      dispose(world);decoder.dispose();render.dispose();
      if(model)mixer?.uncacheRoot(model);
    }
  };
}
