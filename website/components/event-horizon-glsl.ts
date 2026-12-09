// WebGL adaptation of the orbit, gravitational bend and disk-crossing technique in
// Event Horizon: https://33t7oquv7uzju.ok.kimi.link/shaders/scene.wgsl. Only the singularity is used;
// the Orla star field / terrain / models stay on the existing renderer.
export const horizonGLSL = /* glsl */ `
uniform vec4 horizon; // center in UV, blend, camera approach
uniform float orbit, lowDetail;

vec3 orlaDisk(vec3 point, vec3 ray, float epoch) {
  float r = length(point.xz);
  float edge = smoothstep(2.55, 3.18, r) * (1. - smoothstep(7.3, 10.8, r));
  if (edge < .001) return vec3(0.);
  // Differential rotation keeps the filaments coherent, rather than scrolling a texture.
  float angle = epoch * 4.9 / (r * sqrt(r));
  float cc = cos(angle), sn = sin(angle);
  vec2 uv = mat2(cc, sn, -sn, cc) * point.xz;
  float filaments = fractal(uv * .64 + vec2(r * 1.32, r * .38));
  float lanes = .66 + .34 * sin(r * 25. + filaments * 8.);
  filaments = pow(clamp(filaments * 1.65 - .20, 0., 1.), 1.35);
  float velocity = .49 * inversesqrt(r / 2.75);
  vec3 tangent = normalize(vec3(point.z, 0., -point.x));
  float shift = 1. / (sqrt(1. - velocity * velocity) *
    (1. - velocity * dot(tangent, -normalize(ray))));
  vec3 amber = mix(vec3(1.00,.88,.69), vec3(.96,.30,.047), smoothstep(2.7, 8.7, r));
  amber = mix(amber, vec3(1.,.94,.81), smoothstep(1.05, 1.95, shift) * .70);
  float heat = 2.0 * pow(3.1 / r, 2.2) * pow(shift, 2.45);
  return amber * heat * edge * (.30 + filaments) * lanes;
}

vec3 orlaHorizon(vec3 background, vec2 v) {
  vec2 uv = (v - horizon.xy) * vec2(res.x / res.y, 1.);
  float roll = -.15 + .10 * horizon.w;
  uv = mat2(cos(roll), sin(roll), -sin(roll), cos(roll)) * uv;
  float border = 1. - smoothstep(.49, .70, length(uv * vec2(1., 1.30)));
  if (horizon.z < .002 || border < .002) return background;

  float altitude = mix(1.85, 2.95, horizon.w);
  vec3 pos = vec3(0., altitude, mix(18.2, 14.9, horizon.w));
  vec3 forward = normalize(-pos);
  vec3 side = normalize(cross(forward, vec3(0.,1.,0.)));
  vec3 up = cross(side, forward);
  vec3 dir = normalize(forward + (uv.x * side + uv.y * up) * 1.325);
  vec3 angular = cross(pos, dir);
  float impactSq = dot(angular, angular);
  vec3 emitted = vec3(0.);
  float shadow = 0.;

  // Adaptive steps follow the steep part of the trajectory tightly. Two disk
  // crossings explain the front band and the far side bent over the shadow.
  for (int i = 0; i < 99; i++) {
    if (lowDetail > .5 && i >= 77) break;
    float radiusSq = dot(pos,pos);
    if (radiusSq < 1.10) { shadow = 1.; break; }
    if (radiusSq > 610. && dot(pos,dir) > 0.) break;
    float dt = clamp(sqrt(radiusSq) * (lowDetail > .5 ? .135 : .109), .050, .87);
    vec3 old = pos;
    float inv = inversesqrt(radiusSq);
    dir -= pos * (1.5 * impactSq * inv / (radiusSq * radiusSq)) * dt;
    pos += dir * dt;
    if (old.y * pos.y < 0.) {
      vec3 hit = mix(old, pos, old.y / (old.y - pos.y));
      emitted += orlaDisk(hit, dir, orbit);
    }
  }
  // Tiny photon rim suppresses sampling holes at the critical impact parameter.
  float bend = sqrt(impactSq);
  float rim = exp(-abs(bend - 2.59) * 19.);
  emitted += vec3(1.,.62,.29) * rim * .095 * (1. - smoothstep(.2,.56,abs(uv.y)));
  vec3 lens = normalize(dir);
  float twinkle = stars(lens.xy * 2.9, 89., 74.) * .34;
  vec3 occluded = mix(background*.68 + vec3(.61,.78,.78)*twinkle, vec3(.004,.006,.008),shadow);
  vec3 disk = 1. - exp(-emitted);
  float glow = exp(-abs(bend - 3.85) * .64) * exp(-abs(uv.y) * 8.);
  vec3 c = occluded + disk + vec3(.34,.12,.023)*glow*.21;
  return mix(background, c, border * horizon.z);
}
`;
