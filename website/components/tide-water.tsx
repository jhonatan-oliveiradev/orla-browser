'use client';

import { useEffect, useRef } from 'react';

const vertex = `attribute vec2 position;
void main(){ gl_Position = vec4(position, 0., 1.); }`;

const fragment = `precision mediump float;
uniform vec2 size;
uniform vec2 current;
uniform float time;
void main() {
  vec2 p = gl_FragCoord.xy / size;
  vec2 uv = vec2((p.x - .5) * (size.x / size.y), p.y);
  float depth = max(1.025 - uv.y, .045);
  float x = uv.x / depth + current.x * .18;
  float z = .84 / depth + current.y * .10;
  float w = sin(x*3.5 + z*5.2 - time*.68)*.23 +
    sin(x*10.7 - z*2.2 + time*.47)*.11 + sin(x*27. + z*12. - time*.6)*.037;
  float bands = sin(z*10. + w*8. + x*.85);
  float b = pow(max(0., bands), 8.);
  float drift = exp(-abs(x + .90 + .7*sin(z*.72 + time*.25) + w*.3) * 1.14);
  float broad = exp(-abs(x + .14 + .34*sin(z*.64))*.69);
  vec3 dark = vec3(.023, .055, .063);
  vec3 petrol = vec3(.053, .18, .196);
  vec3 silver = vec3(.53, .78, .78);
  vec3 amber = vec3(.83, .66, .43);
  vec3 col = mix(dark, petrol, broad * (.32 + b*.55));
  col = mix(col, silver, b*drift*(.32 + p.y*.18));
  col += amber * pow(drift, 2.) * pow(max(0., sin(z*10. + w*8. + x*.84 + .38)), 13.)*.22;
  col *= .77 + .23*pow(clamp(p.y,0.,1.),.4);
  col *= 1.-.24*pow(length((p-.5)*vec2(1.,.9)),.7);
  gl_FragColor = vec4(col,1.);
}`;

function compile(gl: WebGLRenderingContext, kind: number, source: string) {
  const shader = gl.createShader(kind);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
}

export function TideWater() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const useful = matchMedia('(prefers-reduced-motion: no-preference) and (hover: hover) and (min-width: 780px)');
    if (!useful.matches) return;
    const gl = el.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
    if (!gl) return;

    const v = compile(gl, gl.VERTEX_SHADER, vertex);
    const f = compile(gl, gl.FRAGMENT_SHADER, fragment);
    const program = gl.createProgram();
    const buffer = gl.createBuffer();
    const clean = () => {
      if (v) gl.deleteShader(v);
      if (f) gl.deleteShader(f);
      if (program) gl.deleteProgram(program);
      if (buffer) gl.deleteBuffer(buffer);
    };
    if (!v || !f || !program || !buffer) { clean(); return; }
    gl.attachShader(program, v);
    gl.attachShader(program, f);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { clean(); return; }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, 'position');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    const size = gl.getUniformLocation(program, 'size');
    const current = gl.getUniformLocation(program, 'current');
    const time = gl.getUniformLocation(program, 'time');
    let x = 0, y = 0, toX = 0, toY = 0, frame = 0, last = 0;
    let near = true;
    const resize = () => {
      const ratio = Math.min(1.25, devicePixelRatio);
      el.width = Math.min(1024, Math.max(1, Math.round(el.clientWidth * ratio)));
      el.height = Math.min(820, Math.max(1, Math.round(el.clientHeight * ratio)));
      gl.viewport(0, 0, el.width, el.height);
      gl.uniform2f(size, el.width, el.height);
    };
    const tick = (now: number) => {
      frame = 0;
      if (!near || document.hidden || !useful.matches || gl.isContextLost()) return;
      if (now - last >= 30) {
        x += (toX - x) * .09;
        y += (toY - y) * .09;
        gl.uniform2f(current, x, y);
        gl.uniform1f(time, now * .001);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        el.dataset.rendered = 'true';
        last = now;
      }
      frame = requestAnimationFrame(tick);
    };
    const manage = () => {
      if (near && !document.hidden && useful.matches && !gl.isContextLost()) {
        if (!frame) frame = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(frame);
        frame = 0;
        if (!useful.matches) delete el.dataset.rendered;
      }
    };
    const pointer = (event: PointerEvent) => {
      toX = event.clientX / innerWidth - .5;
      toY = event.clientY / innerHeight - .5;
    };
    const lost = () => { delete el.dataset.rendered; manage(); };
    const observer = new IntersectionObserver(([entry]) => { near = entry.isIntersecting; manage(); });
    const sizing = new ResizeObserver(resize);
    observer.observe(el);
    sizing.observe(el);
    window.addEventListener('pointermove', pointer, { passive: true });
    document.addEventListener('visibilitychange', manage);
    useful.addEventListener('change', manage);
    el.addEventListener('webglcontextlost', lost);
    resize();
    manage();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      sizing.disconnect();
      window.removeEventListener('pointermove', pointer);
      document.removeEventListener('visibilitychange', manage);
      useful.removeEventListener('change', manage);
      el.removeEventListener('webglcontextlost', lost);
      delete el.dataset.rendered;
      clean();
    };
  }, []);
  return <canvas className="tide-water" ref={canvas} aria-hidden="true" />;
}
