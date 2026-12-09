import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { sigilSlices } from './orbit-form';

const skyVertex = `
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;
const skyFragment = `
varying vec2 vUv;
uniform float ratio, depth, phase;
uniform vec2 eye;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y);}
float grain(vec2 p){
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i), hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);
}
float dust(vec2 p){
  return grain(p)*.47 + grain(p*2.13+7.)*.27 + grain(p*4.57+4.)*.15 + grain(p*9.34)*.11;
}
float stars(vec2 p,float grid,float cutoff,float sparkle){
  vec2 g=p*grid, id=floor(g), f=fract(g)-.5;
  float k=hash(id+11.);
  vec2 spot=vec2(hash(id+43.),hash(id+19.))*.62-.31;
  float radius=.038+.10*pow(k,14.);
  float d=length(f-spot);
  return step(cutoff,k)*((1.-smoothstep(radius*.25,radius,d))+.19*exp(-d*17.))*(.48+.48*pow(k,4.))*(.86+.14*sin(k*64.+sparkle));
}
void main(){
  vec2 p=(vUv-.5)*vec2(ratio,1.);
  vec2 q=p+eye*.052+vec2(depth*.12,depth*.31);
  float lane=q.y-q.x*.27+.05+.07*sin(4.5*q.x);
  float filament=exp(-abs(lane+.032*sin(q.x*11.))*13.);
  float drift=pow(dust(q*4.+vec2(8.1,4.)),2.5);
  float clouds=filament*drift*(.39+.56*exp(-abs(q.x-.57)*.8));
  vec3 c=vec3(.020,.036,.057)+clouds*vec3(.34,.49,.58);
  c+=clouds*clouds*vec3(.36,.19,.08);
  // A distant horizon passes behind the chapter stage, never over its text.
  vec2 planet=q-vec2(.73-depth*.46,-.46+depth*.27);
  float limb=abs(length(planet)-(.49+depth*.10));
  float pass=smoothstep(.14,.35,depth)*(1.-smoothstep(.72,.96,depth));
  float ring=exp(-limb*81.)*smoothstep(-.2,.22,planet.y);
  c+=pass*(ring*.071+exp(-limb*20.)*.024)*vec3(.42,.65,1.);
  c+=pass*vec3(.017,.019,.031)*exp(-abs(lane-.16)*6.5);
  float far=stars(p+eye*.015+vec2(3.,depth*.08),116.,.55,phase*.42)*.32;
  float mid=stars(p+eye*.032+vec2(6.,depth*.18),65.,.71,phase*.67)*.52;
  float near=stars(p+eye*.063+vec2(7.,depth*.31),35.,.88,phase)*.76;
  c+=far*vec3(.42,.6,.75)+mid*vec3(.67,.77,1.)+near*vec3(.95,.83,.69);
  c*=1.-.36*smoothstep(.35,1.45,length(p));
  gl_FragColor=vec4(c,1.);
}
`;

export function connectOrbit(canvas: HTMLCanvasElement, surface: HTMLElement, finale: HTMLElement, gate: MediaQueryList) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.15));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.autoClear = false;

  const sky = new T.Scene();
  const skyCamera = new T.Camera();
  const plane = new T.PlaneGeometry(2, 2);
  const atmosphere = new T.ShaderMaterial({
    vertexShader: skyVertex, fragmentShader: skyFragment,
    uniforms: { ratio: { value: 1 }, depth: { value: 0 }, phase: { value: 0 }, eye: { value: new T.Vector2() } },
    depthTest: false, depthWrite: false, toneMapped: false,
  });
  sky.add(new T.Mesh(plane, atmosphere));

  const museum = new T.Scene();
  const room = new RoomEnvironment();
  const source = new T.PMREMGenerator(renderer);
  const reflections = source.fromScene(room, .06);
  museum.environment = reflections.texture;
  museum.environmentIntensity = .85;
  room.dispose();
  source.dispose();
  const camera = new T.PerspectiveCamera(33, 1, .1, 24);
  camera.position.set(0, 0, 6.55);
  const assembly = new T.Group();
  const model = new T.Group();
  assembly.add(model);
  museum.add(assembly);
  model.scale.set(.013, -.013, .013);
  const material = new T.MeshPhysicalMaterial({
    color: '#9bbfd2', metalness: .79, roughness: .23, clearcoat: 1, clearcoatRoughness: .15,
    emissive: '#132735', emissiveIntensity: .19,
  });
  const svg = new SVGLoader().parse('<svg xmlns="http://www.w3.org/2000/svg">' + sigilSlices.map(d => '<path d="' + d + '"/>').join('') + '</svg>');
  const pieces = svg.paths.map((path) => {
    const geometry = new T.ExtrudeGeometry(SVGLoader.createShapes(path), {
      depth: 13, bevelEnabled: true, bevelSize: 1.8, bevelThickness: 2, bevelSegments: 2, curveSegments: 28,
    }).translate(-131, -124, -6.5);
    const mesh = new T.Mesh(geometry, material);
    model.add(mesh);
    return mesh;
  });
  const light = (color: string, intensity: number, x:number,y:number,z:number) => {
    const source = new T.DirectionalLight(color, intensity);
    source.position.set(x, y, z);
    museum.add(source);
  };
  museum.add(new T.HemisphereLight('#d8ecf8', '#3d556c', 1.42));
  light('#a5ebff', 4.5, -2, 4, 3);
  light('#ffcc98', 2.6, 4, 1, 1.8);
  light('#79c9ff', 3.8, 1, -3, -2);
  let w = 1, h = 1, frame = 0, last = 0, x = 0, y = 0, mx = 0, my = 0, ax = 0, ay = 0;
  let over: HTMLElement | null = null;
  let localX=0, localY=0;
  let failed = false;
  let disposed = false;
  const smooth = T.MathUtils.smoothstep;
  const reduce = () => {
    if (!gate.matches || document.hidden || failed || disposed) { cancelAnimationFrame(frame); frame = 0; }
    else if (!frame) frame = requestAnimationFrame(tick);
    if (!gate.matches) {
      delete canvas.dataset.orbitReady;
      delete surface.dataset.sculptureReady;
      delete finale.dataset.sculptureReady;
    }
  };
  const resize = () => {
    w = Math.max(1, innerWidth);
    h = Math.max(1, innerHeight);
    renderer.setSize(w, h, false);
    atmosphere.uniforms.ratio.value = w/h;
  };
  const offsets = [[67,-52,42],[-54,32,-20],[72,46,32]];
  function object(el: HTMLElement, dispersion: number, footer: boolean, now: number) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || r.bottom < 0 || r.top > h || r.right < 0 || r.left > w) return;
    if (el.closest('[data-opening]')) { delete el.dataset.sculptureReady; return; }
    const left = Math.max(0, r.left), bottom = Math.max(0, h-r.bottom);
    const right = Math.min(w, r.right), top = Math.min(h, h-r.top);
    renderer.setViewport(r.left, h-r.bottom, r.width, r.height);
    renderer.setScissor(left,bottom,right-left,top-bottom);
    renderer.setScissorTest(true);
    renderer.clearDepth();
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    const reactive = over === el;
    assembly.rotation.set(.12 + (reactive ? ay : 0) * .42, -.21 + Math.sin(now/4800)*.16 + (reactive ? ax : 0)*.92, -.09 + (reactive ? ax : 0)*.08);
    assembly.position.y = Math.sin(now/1650)*.054;
    assembly.scale.setScalar(footer ? .85 : 1.05);
    pieces.forEach((part,i) => {
      const q=offsets[i];
      part.position.set(q[0]*dispersion,q[1]*dispersion,q[2]*dispersion);
      part.rotation.y = (i-1)*dispersion*.87;
      part.rotation.z = (i-1)*dispersion*.57;
    });
    renderer.render(museum,camera);
    el.dataset.sculptureReady='true';
  }
  function tick(now: number) {
    frame = 0;
    if (!gate.matches || document.hidden || failed || disposed) return;
    if (now-last>=27) {
      last=now;
      x+=(mx-x)*.12; y+=(my-y)*.12;
      ax+=(localX-ax)*.16; ay+=(localY-ay)*.16;
      const scrollRange=Math.max(1,document.documentElement.scrollHeight-h);
      atmosphere.uniforms.eye.value.set(x,y);
      atmosphere.uniforms.depth.value=Math.max(0,Math.min(1,scrollY/scrollRange));
      atmosphere.uniforms.phase.value=now*.001;
      renderer.setScissorTest(false);
      renderer.setViewport(0,0,w,h);
      renderer.clear(true,true,false);
      renderer.render(sky,skyCamera);
      canvas.dataset.orbitReady='true';
      const peel=smooth(scrollY, h*.08,h*.74);
      const close=1-smooth(h-finale.getBoundingClientRect().top,h*.06,h*.64);
      object(surface,peel,false,now);
      object(finale,close,true,now);
      renderer.setScissorTest(false);
    }
    frame=requestAnimationFrame(tick);
  }
  const pointer=(event:PointerEvent)=>{
    mx=event.clientX/w-.5; my=event.clientY/h-.5;
    const target=event.target;
    over=target instanceof Element ? target.closest<HTMLElement>('[data-sculpture]') : null;
    if (over) {
      const r=over.getBoundingClientRect();
      localX=T.MathUtils.clamp((event.clientX-r.left)/r.width*2-1,-1,1);
      localY=T.MathUtils.clamp((event.clientY-r.top)/r.height*2-1,-1,1);
    } else { localX=0; localY=0; }
    surface.dataset.orbitReacting=String(over===surface);
    finale.dataset.orbitReacting=String(over===finale);
  };
  const lost = () => {
    failed=true; reduce();
    delete canvas.dataset.orbitReady;
    delete surface.dataset.sculptureReady;
    delete finale.dataset.sculptureReady;
  };
  resize(); reduce();
  window.addEventListener('resize',resize,{passive:true});
  window.addEventListener('pointermove',pointer,{passive:true});
  document.addEventListener('visibilitychange',reduce);
  gate.addEventListener('change',reduce);
  canvas.addEventListener('webglcontextlost',lost);
  return () => {
    disposed=true;
    cancelAnimationFrame(frame);
    window.removeEventListener('resize',resize);
    window.removeEventListener('pointermove',pointer);
    document.removeEventListener('visibilitychange',reduce);
    gate.removeEventListener('change',reduce);
    canvas.removeEventListener('webglcontextlost',lost);
    pieces.forEach(part=>part.geometry.dispose());
    material.dispose(); plane.dispose(); atmosphere.dispose(); reflections.dispose(); renderer.dispose();
    delete canvas.dataset.orbitReady;
    delete surface.dataset.sculptureReady;
    delete finale.dataset.sculptureReady;
  };
}
