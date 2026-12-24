import * as THREE from 'three';
const C = s => new THREE.Color(s);
// hour, zenith, horizon, sunlight, sun strength, ambient strength, lamps, exposure
const KEYS = [
  [6, '#3b5f96', '#f2b48c', '#ffb27a', 1.2, .55, .55, .95], [7.5, '#3f7fc4', '#dfe6e6', '#ffe0b8', 2.9, .8, 0, .92], [12, '#2f78cb', '#c4ddee', '#fff6e8', 3.6, .95, 0, .88],
  [16, '#3a7ac2', '#d8e2e4', '#ffe9c8', 3.1, .85, 0, .9], [17.7, '#4a6fae', '#f6c79a', '#ffbe88', 2.6, 1.25, .45, 1.05], [18.5, '#3a5fa8', '#e8a688', '#ffa67c', 1.1, 1.3, .9, 1.2],
  [19.2, '#15264f', '#5e5880', '#8b8fd0', .4, .9, 1, 1.25], [20.5, '#070d1f', '#182238', '#7f95d0', .8, .95, 1, 1.3], [24, '#050915', '#111a2c', '#7f95d0', .75, .85, 1, 1.3],
].map(k => [k[0], C(k[1]), C(k[2]), C(k[3]), ...k.slice(4)]);

export function makeSky(renderer, scene) {
  const u = { top: { value: C('#fff') }, hor: { value: C('#fff') }, sunC: { value: C('#fff') }, sun: { value: new THREE.Vector3(0, 1, 0) }, night: { value: 0 }, time: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p;}',
    fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunC,sun;uniform float night,time;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.;a*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.62,y),.7));
float s=max(dot(v,sun),0.);c+=sunC*(pow(s,6.)*.16+pow(s,60.)*.35+smoothstep(.9994,.9998,s)*4.)*(1.-night*.85);
vec2 q=v.xz/(y+.16);float k=smoothstep(.5,.85,fbm(q*.9+time*.006))*smoothstep(.02,.2,y);
c=mix(c,mix(mix(hor,vec3(1.),.55),top*1.5,night)+sunC*pow(s,3.)*.3*(1.-night),k*mix(.62,.25,night));
vec2 g=floor(v.xz/(y+.3)*170.);float st=step(.9965,h(g))*h(g+3.);c+=st*night*smoothstep(.05,.3,y)*(1.-k)*.9;
c=mix(c,hor*.32,smoothstep(0.,-.12,v.y));gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
  });
  const geo = new THREE.SphereGeometry(1, 32, 20), dome = new THREE.Mesh(geo, mat); dome.scale.setScalar(300); dome.frustumCulled = false; scene.add(dome);
  const envScene = new THREE.Scene(); const ed = new THREE.Mesh(geo, mat); ed.scale.setScalar(50); envScene.add(ed);
  const pmrem = new THREE.PMREMGenerator(renderer); let env = null;

  const sun = new THREE.DirectionalLight('#fff', 1); sun.castShadow = true; sun.shadow.mapSize.setScalar(2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .05;
  Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 34, bottom: -34, near: 1, far: 160 }); scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#fff', '#5a5148', 1); scene.add(hemi);
  scene.fog = new THREE.Fog('#fff', 60, 210);

  return {
    dome, u,
    refreshEnv() { const o = pmrem.fromScene(envScene, .02); env?.dispose(); env = o; scene.environment = o.texture; },
    set(t, world) {
      let i = 0; while (i < KEYS.length - 2 && t > KEYS[i + 1][0]) i++;
      const a = KEYS[i], b = KEYS[i + 1], k = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))), mix = j => a[j] + (b[j] - a[j]) * k;
      u.top.value.copy(a[1]).lerp(b[1], k); u.hor.value.copy(a[2]).lerp(b[2], k); u.sunC.value.copy(a[3]).lerp(b[3], k);
      u.night.value = THREE.MathUtils.smoothstep(t, 18.6, 20);
      // sun rises on the right, passes in front of the shop, sets on the left
      const e = Math.PI * (t - 5.6) / 13.3, up = Math.sin(e), moon = t > 18.8;
      u.sun.value.set(Math.cos(e), Math.max(up * .95, .02), .45).normalize();
      if (moon) u.sun.value.set(.35, .75, .55).normalize();
      sun.position.copy(u.sun.value); sun.position.y = Math.max(sun.position.y, .16); sun.position.normalize().multiplyScalar(80);
      sun.color.copy(u.sunC.value); sun.intensity = mix(4);
      hemi.color.copy(u.top.value).lerp(u.hor.value, .55); hemi.intensity = mix(5) * 1.1; scene.environmentIntensity = .75;
      scene.fog.color.copy(u.hor.value).multiplyScalar(.85);
      const L = mix(6);
      world.lamps.forEach(l => { const v = l.off + (l.on - l.off) * L; l.light ? l.light.intensity = v : l.mat.emissiveIntensity = v; });
      world.poolMat.color.set('#ffab55').multiplyScalar(L * .55); world.haloMat.opacity = L;
      renderer.toneMappingExposure = mix(7);
    },
  };
}
