/*
 * The Factory · a continuous three-lobed ribbon on a closed parametric curve.
 * The original monogram is visible until the first frame and on context loss.
 */
(() => {
  'use strict';
  const canvas = document.querySelector('#ribbon');
  if (!canvas || !window.IntersectionObserver) return;
  const stage = canvas.parentElement;
  const root = document.documentElement;
  const gl = canvas.getContext('webgl2', {
    alpha:true, depth:true, antialias:true, powerPreference:'low-power'
  });
  if (!gl) return;

  // The cross-section is fixed. Rotate the whole sculpture without stretching the loops.
  const vertex = `#version 300 es
  precision highp float;
  in vec2 uv;
  uniform float clock;
  out vec3 pos, normal;
  const float TAU = 6.28318530718;
  mat2 spin(float a) {
    return mat2(cos(a),sin(a),-sin(a),cos(a));
  }
  vec3 point(float u, float v) {
    vec3 p=vec3(1.88*sin(2.*u)-sin(u),-1.88*cos(2.*u)-cos(u)+.32,1.12*sin(3.*u));
    vec3 tangent=normalize(vec3(3.76*cos(2.*u)-cos(u),3.76*sin(2.*u)+sin(u),3.36*cos(3.*u)));
    vec3 side=normalize(cross(tangent,vec3(0.,0.,1.)));
    vec3 front=cross(side,tangent);
    float tilt=.31+.69*sin(3.*u)+.36*cos(2.*u);
    vec2 section=spin(tilt)*vec2(.55*cos(v),.228*sin(v));
    return p+side*section.x+front*section.y;
  }
  void main() {
    float u=uv.x*TAU, v=uv.y*TAU;
    pos=point(u,v);
    // Sample both surface directions so light stays smooth around each bend.
    vec3 du=point(u+.003,v)-point(u-.003,v);
    vec3 dv=point(u,v+.012)-point(u,v-.012);
    normal=normalize(cross(du,dv));
    mat2 tilt=spin(-.065+.065*sin(clock*.21));
    mat2 yaw=spin(.095+.11*cos(clock*.18));
    mat2 roll=spin(-.105+.075*sin(clock*.16));
    pos.yz=tilt*pos.yz; normal.yz=tilt*normal.yz;
    pos.xz=yaw*pos.xz; normal.xz=yaw*normal.xz;
    pos.xy=roll*pos.xy; normal.xy=roll*normal.xy;
    gl_Position=vec4(pos.xy/3.91,-pos.z*.21,1.);
  }`;

  const fragment = `#version 300 es
  precision highp float;
  in vec3 pos,normal;
  out vec4 fragColor;
  float softbox(float d, float width){return exp(-d*d*width);}
  void main() {
    vec3 n=normalize(normal);
    vec3 r=reflect(vec3(0.,0.,-1.),n);
    float key=dot(n,normalize(vec3(-.49,.86,.34)))*.5+.5;
    float edge=pow(1.-max(0.,n.z),2.5);
    float depth=mix(.55,1.,smoothstep(-1.6,.85,pos.z));
    vec3 copper=mix(vec3(.255,.095,.042),vec3(.98,.522,.243),pow(max(key,0.),1.4));
    float light=r.y-.33*r.x;
    vec3 c=copper*(1.-.41*softbox(light+.44,14.));
    c+=vec3(1.,.75,.48)*(.38*softbox(light-.52,12.)+.30*softbox(r.x+.78,25.));
    c+=vec3(1.,.86,.64)*(.29*softbox(light-.58,81.)+.40*softbox(r.x-.82,49.));
    c+=vec3(.65,.32,.17)*edge;
    fragColor=vec4(c*depth,1.);
  }`;

  function compile(kind,text) {
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,text);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }
  const vs=compile(gl.VERTEX_SHADER,vertex);
  const fs=compile(gl.FRAGMENT_SHADER,fragment);
  if (!vs || !fs) return;
  const program=gl.createProgram();
  gl.attachShader(program,vs);
  gl.attachShader(program,fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const clock=gl.getUniformLocation(program,'clock');

  const length=288, ring=40;
  const uv=[], index=[];
  for (let i=0;i<=length;i++) {
    for (let j=0;j<=ring;j++) {
      uv.push(i/length,j/ring);
      if (i<length && j<ring) {
        const a=i*(ring+1)+j, b=a+ring+1;
        index.push(a,b,a+1,b,b+1,a+1);
      }
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(uv),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(program,'uv');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(index),gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0,0,0,0);

  let visible=false, last=0, frameId=0, seconds=0, lost=false;
  const paused=() => root.classList.contains('motion-paused');
  const active=() => visible && !document.hidden && !lost;
  function draw() {
    if (!active()) return;
    const size=Math.min(1120,Math.ceil(canvas.clientWidth*Math.min(2,devicePixelRatio)));
    if (canvas.width!==size) canvas.width=canvas.height=size;
    gl.viewport(0,0,size,size);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform1f(clock,seconds);
    gl.drawElements(gl.TRIANGLES,index.length,gl.UNSIGNED_SHORT,0);
    stage.classList.add('drawn');
  }
  function tick(time) {
    if (!active() || paused()) return;
    const delta=(time-last)/1000;
    if (delta>=1/30) {
      const dt=Math.min(delta,.065);
      last=time;
      seconds+=dt;
      draw();
    }
    frameId=requestAnimationFrame(tick);
  }
  function refresh() {
    cancelAnimationFrame(frameId);
    if (!active()) return;
    last=performance.now();
    draw();
    if (!paused()) frameId=requestAnimationFrame(tick);
  }
  canvas.addEventListener('webglcontextlost', () => {
    lost=true;
    cancelAnimationFrame(frameId);
    stage.classList.remove('drawn');
  });
  new IntersectionObserver(entries => {
    visible=entries[0].isIntersecting;
    refresh();
  }).observe(stage);
  document.addEventListener('fff:motion',refresh);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('resize',refresh,{passive:true});
})();
