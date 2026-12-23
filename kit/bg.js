/* Grain gradient background (idea from React Bits "Grainient", rewritten in vanilla WebGL).
   KitBg.mount(canvas, { colors: ['#06170f', ...5 colors], speed: 1 }) */
(function () {
  'use strict';
  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform vec2 r;uniform float t;uniform vec2 m;uniform vec3 c0,c1,c2,c3,c4;',
    'float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    'return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;for(int k=0;k<5;k++){v+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}',
    'vec3 ramp(float x){x=clamp(x,0.,1.)*4.;',
    'if(x<1.)return mix(c0,c1,x);if(x<2.)return mix(c1,c2,x-1.);if(x<3.)return mix(c2,c3,x-2.);return mix(c3,c4,x-3.);}',
    'void main(){vec2 uv=gl_FragCoord.xy/r;vec2 p=uv*vec2(r.x/r.y,1.)*1.6;',
    'float d=distance(uv,m);vec2 q=vec2(fbm(p+t*.05),fbm(p+vec2(5.2,1.3)-t*.04));',
    'vec2 w=p+2.2*q+vec2(.25*exp(-d*5.));',
    'float f=fbm(w+t*.03);',
    'float g=f*.95+uv.y*.28-.18+.18*exp(-d*4.);',
    'vec3 col=ramp(g);',
    'float gr=h(gl_FragCoord.xy+fract(t)*91.)-.5;col+=gr*.06;',
    'gl_FragColor=vec4(col,1.);}'
  ].join('\n');

  function hex(c) { var n = parseInt(c.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }

  function mount(canvas, opts) {
    opts = opts || {};
    var gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return null;
    function sh(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    var U = {}; ['r', 't', 'm', 'c0', 'c1', 'c2', 'c3', 'c4'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
    var cols = opts.colors || ['#05140d', '#0b2619', '#124331', '#2c7a55', '#e9b955'];
    cols.forEach(function (c, i) { gl.uniform3fv(U['c' + i], hex(c)); });

    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var scale = 0.5; // render at half size: it's a soft background
    var mouse = [0.7, 0.6], mt = [0.7, 0.6], t0 = performance.now(), on = false, raf = 0, speed = opts.speed || 1;
    function size() {
      var w = Math.max(1, Math.round(canvas.clientWidth * scale)), h = Math.max(1, Math.round(canvas.clientHeight * scale));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      gl.uniform2f(U.r, w, h);
    }
    function draw() {
      size();
      mouse[0] += (mt[0] - mouse[0]) * 0.04; mouse[1] += (mt[1] - mouse[1]) * 0.04;
      gl.uniform1f(U.t, reduce ? 8 : (performance.now() - t0) / 1000 * speed);
      gl.uniform2f(U.m, mouse[0], mouse[1]);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (on && !reduce) raf = requestAnimationFrame(draw);
    }
    window.addEventListener('pointermove', function (e) {
      var r = canvas.getBoundingClientRect();
      mt = [(e.clientX - r.left) / r.width, 1 - (e.clientY - r.top) / r.height];
    });
    new IntersectionObserver(function (es) {
      var vis = es[0].isIntersecting;
      if (vis && !on) { on = true; draw(); } else if (!vis) { on = false; cancelAnimationFrame(raf); }
    }).observe(canvas);
    window.addEventListener('resize', function () { if (!on || reduce) draw(); });
    draw();
    return { draw: draw };
  }
  window.KitBg = { mount: mount };
})();
