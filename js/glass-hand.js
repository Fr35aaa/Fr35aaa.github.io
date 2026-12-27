/* Original analytic hand study: tapered 3D phalanges, palm volumes and
   distance-dependent frost. No source or assets from the reference site. */
(() => {
  'use strict';
  const canvas = document.getElementById('glass-hand');
  const hint = document.getElementById('hand-hint');
  const title = document.getElementById('hero-title');
  const landingContent = title && title.closest('.landing-content');
  const fallback = () => { if (hint) hint.textContent = 'BEHIND THE GLASS'; };
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) { fallback(); return; }
  const vertex = 'attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}';
  const fragment = `precision highp float;
    uniform vec2 resolution, origin, reach;
    uniform vec4 jointA[24], jointB[24];
    uniform float size, angle, contact, presence;
    // x: projected boundary distance, y: distance of the skin behind glass.
    vec2 unite(vec2 a,vec2 b,float k){
      float h=clamp(.5+.5*(b.x-a.x)/k,0.,1.);
      return vec2(mix(b.x,a.x,h)-k*h*(1.-h),mix(b.y,a.y,h));
    }
    vec2 oval(vec2 p,vec2 center,vec2 r,float z,float thickness){
      float q=length((p-center)/r);
      return vec2((q-1.)*min(r.x,r.y),max(.012,z-thickness*sqrt(max(0.,1.-q*q))));
    }
    vec2 hand(vec2 p){
      float push=contact;
      // Heel, thenar mound, and four raised knuckle pads give the palm a
      // tapered anatomical outline rather than one round mitten silhouette.
      vec2 skin=oval(p,vec2(.005,-.07),vec2(.54,.70),mix(.39,.17,push),.14);
      skin=unite(skin,oval(p,vec2(-.34,-.25),vec2(.27,.43),mix(.31,.14,push),.11),.16);
      skin=unite(skin,oval(p,vec2(.30,-.32),vec2(.25,.39),mix(.42,.19,push),.12),.14);
      skin=unite(skin,oval(p,vec2(-.01,.41),vec2(.48,.22),mix(.34,.16,push),.08),.09);
      for(int k=0;k<4;k++){
        float x=(float(k)-1.5)*.255;
        skin=unite(skin,oval(p,vec2(x,.51),vec2(.125,.18),mix(.27,.12,push),.085),.075);
      }
      for(int i=0;i<24;i++){
        vec4 a=jointA[i],b=jointB[i];vec2 axis=b.xy-a.xy;
        float h=clamp(dot(p-a.xy,axis)/max(dot(axis,axis),.00001),0.,1.);
        vec2 perpendicular=normalize(vec2(-axis.y,axis.x)+vec2(.00001));
        vec2 delta=p-mix(a.xy,b.xy,h);
        float r=mix(a.w,b.w,h);
        if(i>=3&&i<15)r+=.018*exp(-pow((h-.86)*8.,2.));
        float radial=length(vec2(dot(delta,axis/max(length(axis),.00001)),dot(delta,perpendicular)));
        float z=mix(a.z,b.z,h)-sqrt(max(0.,r*r-radial*radial))*.8;
        skin=unite(skin,vec2(radial-r,max(.012,z)),i<3?.12:.045);
      }
      return skin;
    }
    float grain(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float lineSegment(vec2 p,vec2 a,vec2 b){vec2 v=b-a;return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));}
    void main(){
      vec2 uv=gl_FragCoord.xy/resolution;
      vec2 p=(gl_FragCoord.xy-origin)/size;
      float c=cos(angle),s=sin(angle);p=mat2(c,-s,s,c)*p;
      vec2 skin=hand(p);
      // Reaching across the pane rolls the palm on both axes. The forearm's
      // own joint depths carry it away from the glass, not toward a screen edge.
      float roll=dot(p-vec2(0.,.20),reach)*.26;
      float depth=max(.012,skin.y-presence*.15+(length(reach)*.14+roll)*(1.-contact*.75))
        +(1.-presence)*2.8;
      // Distant wrist/curled joints diffuse into the pane; fingertips and the
      // pressed palm become nearly black and sharp at the contact plane.
      float blur=.012+depth*.30;
      float coverage=1.-smoothstep(-blur,blur,skin.x);
      float fog=exp(-depth*1.18);
      float contactInk=clamp(presence*.28+contact*.16,0.,.42);
      float core=coverage*mix(fog,1.,contactInk);
      float halo=exp(-max(skin.x,0.)/(.055+depth*.27))*.12*fog*(1.-coverage);
      vec3 paper=vec3(1.)+.002*sin(uv.y*3.1+uv.x*1.4);
      float relief=smoothstep(.02,.42,-skin.x);
      float shade=(1.-smoothstep(-.13,.08,skin.x))*(.11+relief*.16);
      float highlight=exp(-pow((p.x+.22)*2.1,2.)-pow((p.y-.12)*1.25,2.))*coverage*.12;
      vec3 charcoal=vec3(.008)+vec3(.032)*shade+vec3(highlight);
      vec3 color=mix(paper,charcoal,clamp(core+halo,0.,.995)*presence);
      float rim=exp(-abs(skin.x-.012)*32.)*fog*presence;
      color+=vec3(.14)*rim;
      // Fine flexion creases follow the palm and knuckles, with a soft
      // highlight/shadow pair instead of hard graphic lines.
      float life=lineSegment(p,vec2(-.37,.22),vec2(-.19,-.12));
      life=min(life,lineSegment(p,vec2(-.19,-.12),vec2(-.27,-.48)));
      float head=lineSegment(p,vec2(-.34,.32),vec2(.31,.22));
      float heart=lineSegment(p,vec2(-.23,.43),vec2(.36,.37));
      float crease=exp(-min(life,min(head,heart))*75.);
      float creaseLight=exp(-min(life,min(head,heart))*48.);
      float knuckle=0.;
      for(int k=0;k<4;k++){
        float x=(float(k)-1.5)*.255;
        float fold=lineSegment(p,vec2(x-.055,.50),vec2(x+.055,.50));
        knuckle=max(knuckle,exp(-fold*90.));
      }
      float fingerFolds=0.;
      for(int i=3;i<15;i++){
        float joint=mod(float(i-3),3.);
        if(joint<1.5){
          vec4 a=jointA[i],b=jointB[i];
          vec2 axis=normalize(b.xy-a.xy+vec2(.00001));
          vec2 side=vec2(-axis.y,axis.x);
          vec2 center=b.xy-axis*b.w*.32;
          float fold=lineSegment(p,center-side*b.w*.72,center+side*b.w*.72);
          fingerFolds=max(fingerFolds,exp(-fold*100.));
        }
      }
      float wrist=exp(-abs(p.y+.72+.025*sin(p.x*6.))*100.)*(1.-smoothstep(.22,.40,abs(p.x)));
      color+=vec3(.025)*creaseLight*contact*coverage*fog*presence;
      color-=vec3((crease*.065+knuckle*.035+fingerFolds*.045+wrist*.045)*contact*coverage*fog*presence);
      color+=grain(gl_FragCoord.xy)*.016-.008;
      gl_FragColor=vec4(color,1.);
    }`;
  function compile(type, source) {
    const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){gl.deleteShader(shader);throw new Error('Hand shader unavailable');}
    return shader;
  }
  let program;
  try {
    program=gl.createProgram();const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment);
    gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error('Hand renderer unavailable');
  } catch {fallback();return;}
  gl.useProgram(program);
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  const attribute=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(attribute);gl.vertexAttribPointer(attribute,2,gl.FLOAT,false,0,0);
  const uniforms=Object.fromEntries(['resolution','origin','jointA[0]','jointB[0]','size','angle','contact','presence','reach'].map(n=>[n,gl.getUniformLocation(program,n)]));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let target={x:innerWidth*.67,y:innerHeight*.53},current={...target};
  let held=false,pointing=false,contact=.32,pose=0,rotation=-.07;
  let pointerInside=false,focusPresence=false,pointerPointing=false,presence=0,touchTimer=0;
  let titleContact=false;
  let reach={x:0,y:0};
  let raf=0,last=0,lost=false;
  const jointA=new Float32Array(96),jointB=new Float32Array(96);
  const lerp=(a,b,t)=>a+(b-a)*t;
  function geometry() {
    let count=0;
    function segment(a,b,r1,r2){jointA.set([...a,r1],count*4);jointB.set([...b,r2],count*4);count++;}
    // The viewer faces the palm: the elbow is BEHIND it, not offscreen below.
    // Most arm length is along Z. Only a short, curved wrist projects onto
    // the pane, revealing a different side as the hand reaches in any direction.
    const wrist=[reach.x*.10,-.83+reach.y*.08,.80];
    const forearm=[reach.x*.42,-1.01+reach.y*.34,2.0];
    const elbow=[reach.x*.70,-1.10+reach.y*.58,4.6];
    segment([0,-.60,.36],wrist,.35,.30);
    segment(wrist,forearm,.30,.34);
    segment(forearm,elbow,.34,.40);
    // Four staggered knuckles and three phalanges per finger. Curling happens
    // in depth, rather than shortening each finger into a flat little bar.
    const fingers=[[-.44,.52,-.13,[.40,.31,.23],.108],[-.15,.62,-.025,[.44,.34,.25],.116],[.16,.58,.07,[.41,.31,.23],.108],[.43,.44,.17,[.33,.25,.19],.092]];
    fingers.forEach(([x,y,splay,lengths,r],index)=>{
      const fold=pose*(index===0?.025:1);
      let a=[x,y,lerp(.29,.12,contact)],bend=splay;
      lengths.forEach((length,j)=>{
        const curl=fold*(j===0?.60:j===1?1.95:2.55);
        bend=splay+(index-1.5)*.045*contact;
        const b=[a[0]+Math.sin(bend)*length,a[1]+Math.cos(bend)*Math.cos(curl)*length,a[2]+Math.sin(curl)*length+(1-contact)*.025];
        segment(a,b,r*(1-j*.11),r*(.89-j*.10));
        a=b;
      });
    });
    const thumbCurl=pose*.24;
    segment([-.38,-.39,.30],[-.68,-.15,.25],.235,.20);
    segment([-.68,-.15,.25],[-.91,.08-thumbCurl,.19+pose*.2],.20,.165);
    segment([-.91,.08-thumbCurl,.19+pose*.2],[-1.08,.34-thumbCurl,.16+pose*.35],.165,.132);
    // Metacarpal volumes bridge each knuckle into the palm, avoiding a
    // mitten-like circular palm and disconnected tubular fingers.
    fingers.forEach(([x,y,,,r])=>segment([x*.68,-.16,.33],[x,y,.29],r*1.22,r*1.06));
    segment([-.25,-.53,.28],[-.58,-.06,.24],.235,.20);
    segment([.27,-.55,.37],[.39,.20,.32],.21,.17);
  }
  function resize(){
    const scale=Math.min(devicePixelRatio||1,1.5,Math.sqrt(1000000/(innerWidth*innerHeight)));
    canvas.width=Math.round(innerWidth*scale);canvas.height=Math.round(innerHeight*scale);gl.viewport(0,0,canvas.width,canvas.height);request();
  }
  function render(now){
    raf=0;if(lost||document.hidden)return;
    if(now-last<32&&!reduced.matches){raf=requestAnimationFrame(render);return;}
    const dt=Math.min((now-last)/1000,.06)||.032;last=now;
    const ease=reduced.matches?1:1-Math.exp(-dt*9);
    current.x+=(target.x-current.x)*ease;current.y+=(target.y-current.y)*ease;
    const desiredPresence=pointerInside||focusPresence?1:0;
    const approach=reduced.matches?1:1-Math.exp(-dt*(desiredPresence?4.8:3.8));
    presence+=(desiredPresence-presence)*approach;
    if(Math.abs(desiredPresence-presence)<.001)presence=desiredPresence;
    const desiredContact=held?1:pointing?.62:.32,desiredPose=pointing&&!held?1:0;
    contact+=(desiredContact-contact)*ease;pose+=(desiredPose-pose)*ease;
    const desiredAngle=(current.x/innerWidth-.5)*.26;
    rotation+=(desiredAngle-rotation)*ease;
    // A shoulder roughly opposite the center of the pane anchors the reach.
    // Convert that screen-space direction into the hand's rotated local axes.
    const nx=Math.max(-1,Math.min(1,current.x/innerWidth*2-1));
    const ny=Math.max(-1,Math.min(1,current.y/innerHeight*2-1));
    const c=Math.cos(rotation),s=Math.sin(rotation);
    reach={x:-nx*c+ny*s,y:nx*s+ny*c};
    const ratio=canvas.width/innerWidth;
    const size=Math.min(Math.max(innerWidth*.19,85),innerHeight*.185,165);
    if(landingContent){
      const bounds=title.firstElementChild.getBoundingClientRect(),padX=size*.36,padY=size*.42;
      const overlaps=current.x+padX>bounds.left&&current.x-padX<bounds.right&&current.y+padY>bounds.top&&current.y-padY<bounds.bottom;
      // Latch the ink/glitch once the palm presses Fr35aa; keep it until the
      // hand actually moves away so lifting the pointer does not clear it.
      const nextTitleContact=presence>.72&&(titleContact?overlaps:held&&overlaps);
      if(nextTitleContact!==titleContact){titleContact=nextTitleContact;landingContent.classList.toggle('is-hand-contact',titleContact);}
    }
    geometry();
    gl.uniform2f(uniforms.resolution,canvas.width,canvas.height);
    const retreat=reduced.matches?0:1-presence;
    gl.uniform2f(uniforms.origin,current.x*ratio,(innerHeight-current.y-retreat*size*.30)*ratio);
    gl.uniform1f(uniforms.size,size*ratio*(1-retreat*.12));gl.uniform1f(uniforms.angle,rotation);gl.uniform1f(uniforms.contact,contact);
    gl.uniform1f(uniforms.presence,presence);gl.uniform2f(uniforms.reach,reach.x,reach.y);
    gl.uniform4fv(uniforms['jointA[0]'],jointA);gl.uniform4fv(uniforms['jointB[0]'],jointB);
    gl.drawArrays(gl.TRIANGLES,0,3);
    const unsettled=Math.abs(target.x-current.x)+Math.abs(target.y-current.y)+Math.abs(desiredContact-contact)*100+Math.abs(desiredPose-pose)*100+Math.abs(desiredAngle-rotation)*100+Math.abs(desiredPresence-presence)*200;
    if(unsettled>.12&&!reduced.matches)request();
  }
  function request(){if(!raf&&!lost&&!document.hidden)raf=requestAnimationFrame(render);}
  function follow(e){clearTimeout(touchTimer);pointerInside=true;target={x:e.clientX,y:e.clientY};request();}
  function updatePointing(){pointing=pointerPointing||focusPresence;request();}
  function leave(){clearTimeout(touchTimer);pointerInside=false;pointerPointing=false;held=false;updatePointing();}
  document.documentElement.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')follow(e);},{passive:true});
  document.documentElement.addEventListener('pointerleave',leave,{passive:true});
  window.addEventListener('pointerout',e=>{if(!e.relatedTarget&&e.pointerType!=='touch')leave();},{passive:true});
  window.addEventListener('pointermove',follow,{passive:true});
  window.addEventListener('pointerdown',e=>{focusPresence=false;follow(e);held=true;updatePointing();},{passive:true});
  function release(e){held=false;if(e.pointerType==='touch')touchTimer=setTimeout(leave,450);request();}
  window.addEventListener('pointerup',release);window.addEventListener('pointercancel',leave);
  window.addEventListener('blur',()=>{focusPresence=false;leave();});
  document.querySelectorAll('a,button').forEach(element=>{
    element.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch'){pointerPointing=true;updatePointing();}});
    element.addEventListener('pointerleave',()=>{pointerPointing=false;updatePointing();});
    element.addEventListener('focus',()=>{
      if(!element.matches(':focus-visible'))return;
      const r=element.getBoundingClientRect();target={x:r.left+r.width*.5,y:r.top+r.height*.5};focusPresence=true;updatePointing();
    });
    element.addEventListener('blur',()=>{focusPresence=false;updatePointing();});
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden){focusPresence=false;leave();presence=0;cancelAnimationFrame(raf);raf=0;}else{last=performance.now();request();}});
  reduced.addEventListener('change',request);
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();lost=true;cancelAnimationFrame(raf);raf=0;});
  canvas.addEventListener('webglcontextrestored',()=>location.reload());
  window.addEventListener('resize',resize,{passive:true});resize();
})();