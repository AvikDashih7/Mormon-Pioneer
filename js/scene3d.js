(function () {
  var canvas = document.getElementById('bg3d-webgl');
  if (!canvas) return;

  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var state = {
    scroll: 0,
    targetScroll: 0,
    velocity: 0,
    mouseX: 0,
    mouseY: 0,
    targetMouseX: 0,
    targetMouseY: 0,
    time: 0
  };

  function updateScrollTarget() {
    var doc = document.documentElement;
    var maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    state.targetScroll = Math.max(0, Math.min(1, (window.scrollY || window.pageYOffset || 0) / maxScroll));
  }

  window.addEventListener('scroll', updateScrollTarget, { passive: true });
  window.addEventListener('resize', updateScrollTarget, { passive: true });
  window.addEventListener('mousemove', function (e) {
    state.targetMouseX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    state.targetMouseY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  }, { passive: true });
  updateScrollTarget();
  window.__trail3DState = state;

  function mat4Perspective(fovRad, aspect, near, far) {
    var f = 1.0 / Math.tan(fovRad / 2);
    var nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }

  function mat4LookAt(eye, target, up) {
    var zx = eye[0] - target[0];
    var zy = eye[1] - target[1];
    var zz = eye[2] - target[2];
    var zLen = Math.hypot(zx, zy, zz) || 1;
    zx /= zLen; zy /= zLen; zz /= zLen;

    var xx = up[1] * zz - up[2] * zy;
    var xy = up[2] * zx - up[0] * zz;
    var xz = up[0] * zy - up[1] * zx;
    var xLen = Math.hypot(xx, xy, xz) || 1;
    xx /= xLen; xy /= xLen; xz /= xLen;

    var yx = zy * xz - zz * xy;
    var yy = zz * xx - zx * xz;
    var yz = zx * xy - zy * xx;

    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1
    ]);
  }

  function mat4Multiply(a, b) {
    var out = new Float32Array(16);
    for (var i = 0; i < 4; i++) {
      var ai0 = a[i], ai1 = a[i + 4], ai2 = a[i + 8], ai3 = a[i + 12];
      out[i] = ai0 * b[0] + ai1 * b[1] + ai2 * b[2] + ai3 * b[3];
      out[i + 4] = ai0 * b[4] + ai1 * b[5] + ai2 * b[6] + ai3 * b[7];
      out[i + 8] = ai0 * b[8] + ai1 * b[9] + ai2 * b[10] + ai3 * b[11];
      out[i + 12] = ai0 * b[12] + ai1 * b[13] + ai2 * b[14] + ai3 * b[15];
    }
    return out;
  }

  function trailCenterX(wz) {
    return Math.sin(wz * 0.045) * 20.0 + Math.cos(wz * 0.02) * 7.0;
  }

  function terrainBaseHeight(wx, wz, scrollFactor) {
    var amp = 0.8 + 0.5 * scrollFactor;
    var d = Math.abs(wx - trailCenterX(wz));
    var t = Math.min(1, Math.max(0, (d - 2.5) / 13.5));
    var side = t * t * (3 - 2 * t);
    var roll = Math.sin(wx * 0.08 + wz * 0.05) * 2.8 + Math.cos(wx * 0.15 - wz * 0.07) * 1.6 + Math.sin(wx * 0.31 + wz * 0.19) * 0.6;
    var crag = Math.pow(Math.sin(wx * 0.05 - wz * 0.03), 2) * 4.0;
    var wall = Math.min(d, 70.0) * 0.22;
    var climb = -wz * 0.2 + Math.sin(wz * 0.03) * 5.0;
    return -2.0 + climb + side * (roll + crag * amp + wall);
  }

  var lowEnd = (navigator.hardwareConcurrency || 4) <= 4 || window.innerWidth < 800 ||
    /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  var gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'default', depth: true })
    || canvas.getContext('experimental-webgl', { alpha: false, antialias: false });

  if (!gl) {
    initCanvas2DFallback();
    return;
  }

  function compileShader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  function createProgram(vsSrc, fsSrc) {
    var vs = compileShader(gl.VERTEX_SHADER, vsSrc);
    var fs = compileShader(gl.FRAGMENT_SHADER, fsSrc);
    if (!vs || !fs) return null;
    var p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    return p;
  }

  /* ---------- Warm Sunlit Parchment & Sandstone Sky Shader ---------- */
  var skyVS = [
    'attribute vec2 aPos;',
    'varying vec2 vUv;',
    'void main() {',
    '  vUv = aPos * 0.5 + 0.5;',
    '  gl_Position = vec4(aPos, 0.999, 1.0);',
    '}'
  ].join('\n');

  var skyFS = [
    'precision mediump float;',
    'varying vec2 vUv;',
    'uniform float uScroll;',
    'uniform float uTime;',
    'uniform vec2 uMouse;',
    'uniform float uAspect;',
    '',
    'void main() {',
    '  vec2 uv = vUv;',
    '  // Warm cream, sunlit sandstone & golden-hour frontier sky',
    '  vec3 topCream = vec3(0.97, 0.94, 0.87);',
    '  vec3 midSand  = vec3(0.93, 0.86, 0.72);',
    '  vec3 horAmber = vec3(0.90, 0.74, 0.52);',
    '',
    '  vec3 topGold = vec3(0.96, 0.92, 0.84);',
    '  vec3 midGold = vec3(0.91, 0.82, 0.65);',
    '  vec3 horGold = vec3(0.93, 0.69, 0.39);',
    '',
    '  float t = smoothstep(0.15, 0.85, uScroll);',
    '  vec3 topC = mix(topCream, topGold, t);',
    '  vec3 midC = mix(midSand, midGold, t);',
    '  vec3 horC = mix(horAmber, horGold, t);',
    '',
    '  float h = clamp(uv.y, 0.0, 1.0);',
    '  vec3 col = mix(horC, midC, smoothstep(0.06, 0.48, h));',
    '  col = mix(col, topC, smoothstep(0.42, 0.96, h));',
    '',
    '  // Distant layered ridgelines',
    '  col = mix(col, vec3(0.74, 0.86, 0.96), smoothstep(0.35, 0.95, h) * smoothstep(0.25, 1.0, uScroll) * 0.6);',
    '  float r1 = 0.46 - uScroll * 0.14 + sin(uv.x * 5.0 + uScroll * 1.5 - uMouse.x * 0.5) * 0.030 + sin(uv.x * 13.0 + 1.3) * 0.012;',
    '  float r2 = 0.41 - uScroll * 0.14 + sin(uv.x * 7.0 - uScroll * 2.0 - uMouse.x * 0.9 + 2.0) * 0.030 + sin(uv.x * 19.0) * 0.010;',
    '  col = mix(col, vec3(0.80, 0.66, 0.48), smoothstep(r1 + 0.004, r1 - 0.004, uv.y) * 0.55);',
    '  col = mix(col, vec3(0.68, 0.52, 0.36), smoothstep(r2 + 0.004, r2 - 0.004, uv.y) * 0.65);',
    '',
    '  // Warm frontier sun halo',
    '  vec2 sunPos = vec2(0.52 - uMouse.x * 0.05, 0.42 + sin(uScroll * 3.14159) * 0.07 - uMouse.y * 0.03);',
    '  vec2 d = (uv - sunPos) * vec2(uAspect, 1.0);',
    '  float dist = length(d);',
    '  float sunHalo = exp(-dist * 3.2) * 0.28;',
    '  col += vec3(1.0, 0.84, 0.55) * sunHalo;',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  /* ---------- Sculpted 3D Topographic Parchment Terrain ---------- */
  var terrainVS = [
    "attribute vec2 aGrid;",
    "uniform mat4 uMVP;",
    "uniform float uCamZ;",
    "uniform float uCamX;",
    "uniform float uScroll;",
    "uniform float uCell;",
    "varying float vElev;",
    "varying float vDist;",
    "varying vec3 vNormal;",
    "varying vec2 vWorld;",
    "",
    "float trailX(float wz) {",
    "  return sin(wz * 0.045) * 20.0 + cos(wz * 0.02) * 7.0;",
    "}",
    "",
    "float getHeight(float wx, float wz) {",
    "  float amp = 0.8 + 0.5 * uScroll;",
    "  float d = abs(wx - trailX(wz));",
    "  float side = smoothstep(2.5, 16.0, d);",
    "  float roll = sin(wx * 0.08 + wz * 0.05) * 2.8 + cos(wx * 0.15 - wz * 0.07) * 1.6 + sin(wx * 0.31 + wz * 0.19) * 0.6;",
    "  float crag = pow(sin(wx * 0.05 - wz * 0.03), 2.0) * 4.0;",
    "  float wall = min(d, 70.0) * 0.22;",
    "  float climb = -wz * 0.2 + sin(wz * 0.03) * 5.0;",
    "  return -2.0 + climb + side * (roll + crag * amp + wall);",
    "}",
    "",
    "void main() {",
    "  float snapZ = floor(uCamZ / uCell) * uCell;",
    "  float snapX = floor(uCamX / uCell) * uCell;",
    "  float wx = aGrid.x + snapX;",
    "  float wz = aGrid.y + snapZ;",
    "  float wy = getHeight(wx, wz);",
    "  float eps = 1.2;",
    "  float hx = getHeight(wx + eps, wz) - getHeight(wx - eps, wz);",
    "  float hz = getHeight(wx, wz + eps) - getHeight(wx, wz - eps);",
    "  vNormal = normalize(vec3(-hx, 2.0 * eps, -hz));",
    "  vElev = wy;",
    "  vWorld = vec2(wx, wz);",
    "  vDist = abs(wz - uCamZ);",
    "  gl_Position = uMVP * vec4(wx, wy, wz, 1.0);",
    "}"
  ].join('\n');

  var terrainFS = [
    "#ifdef GL_FRAGMENT_PRECISION_HIGH",
    "precision highp float;",
    "#else",
    "precision mediump float;",
    "#endif",
    "varying float vElev;",
    "varying float vDist;",
    "varying vec3 vNormal;",
    "varying vec2 vWorld;",
    "uniform float uScroll;",
    "uniform float uTime;",
    "",
    "float trailX(float wz) {",
    "  return sin(wz * 0.045) * 20.0 + cos(wz * 0.02) * 7.0;",
    "}",
    "",
    "void main() {",
    "  vec3 n = normalize(vNormal);",
    "  vec3 lightDir = normalize(vec3(0.35, 0.58, -0.73));",
    "  float diff = max(0.0, dot(n, lightDir));",
    "  float td = abs(vWorld.x - trailX(vWorld.y));",
    "",
    "  // Altitude bands: foothill grass -> sunlit scrub -> bare rock -> summit snow",
    "  vec3 grass = vec3(0.58, 0.56, 0.32);",
    "  vec3 scrub = vec3(0.82, 0.70, 0.46);",
    "  vec3 rock  = vec3(0.70, 0.60, 0.48);",
    "  vec3 snow  = vec3(0.95, 0.94, 0.92);",
    "  vec3 col = mix(grass, scrub, smoothstep(10.0, 30.0, vElev));",
    "  col = mix(col, rock, smoothstep(34.0, 58.0, vElev));",
    "  float steep = smoothstep(0.30, 0.62, 1.0 - n.y);",
    "  col = mix(col, rock * 0.9, steep * 0.7);",
    "  col = mix(col, snow, smoothstep(62.0, 95.0, vElev) * (1.0 - steep * 0.55));",
    "  col = mix(col * 0.55, col, diff * 0.85 + 0.15);",
    "",
    "  // Contour lines on the mountainside",
    "  float cw = abs(fract(vElev * 0.16) - 0.5) * 2.0;",
    "  col = mix(col, vec3(0.40, 0.27, 0.14), smoothstep(0.94, 0.995, cw) * 0.2 * smoothstep(2.5, 7.0, td));",
    "",
    "  // Narrow worn footpath winding up the slope",
    "  float pathMask = 1.0 - smoothstep(1.7, 2.4, td);",
    "  vec3 dirt = vec3(0.76, 0.57, 0.34) * (0.75 + 0.25 * diff);",
    "  float centre = 1.0 - smoothstep(0.0, 1.0, td);",
    "  dirt = mix(dirt, dirt * 0.8, centre * 0.5);",
    "  float speck = fract(sin(dot(floor(vWorld * 2.5), vec2(12.9898, 78.233))) * 43758.5453);",
    "  dirt *= 0.98 + speck * 0.04;",
    "  // Orange pioneer-trail glow flowing along the path",
    "  float pulse = 0.5 + 0.5 * sin(vWorld.y * 0.35 + uTime * 1.6);",
    "  dirt = mix(dirt, vec3(1.0, 0.50, 0.08), (1.0 - smoothstep(0.0, 0.9, td)) * (0.35 + 0.2 * pulse));",
    "  float edge = smoothstep(0.4, 0.0, abs(td - 2.0));",
    "  dirt = mix(dirt, vec3(0.95, 0.85, 0.66), edge * 0.35);",
    "  col = mix(col, dirt, pathMask);",
    "",
    "  // Thin, clear mountain air toward the summit",
    "  vec3 fogColor = mix(vec3(0.93, 0.84, 0.68), vec3(0.86, 0.90, 0.92), smoothstep(0.35, 1.0, uScroll) * 0.65);",
    "  float fog = smoothstep(30.0, 170.0, vDist);",
    "  gl_FragColor = vec4(mix(col, fogColor, fog), 1.0);",
    "}"
  ].join('\n');

  /* ---------- 3D Waypoint Rings ---------- */
  var beaconVS = [
    'attribute vec3 aPos;',
    'uniform mat4 uMVP;',
    'uniform vec3 uOffset;',
    'uniform float uScale;',
    'uniform float uSpin;',
    'void main() {',
    '  float c = cos(uSpin);',
    '  float s = sin(uSpin);',
    '  vec3 p = aPos * uScale;',
    '  vec3 rot = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);',
    '  gl_Position = uMVP * vec4(rot + uOffset, 1.0);',
    '}'
  ].join('\n');

  var beaconFS = [
    'precision mediump float;',
    'uniform float uAlpha;',
    'void main() {',
    '  gl_FragColor = vec4(0.92, 0.44, 0.08, uAlpha);',
    '}'
  ].join('\n');

  /* ---------- 3D Dust Motes ---------- */
  var partVS = [
    'attribute vec3 aSeed;',
    'uniform mat4 uMVP;',
    'uniform float uCamZ;',
    'uniform float uCamX;',
    'uniform float uCamY;',
    'uniform float uTime;',
    'uniform float uVel;',
    'varying float vAlpha;',
    'void main() {',
    '  float spanZ = 180.0;',
    '  float relZ = mod(aSeed.z - uCamZ, spanZ);',
    '  if (relZ > 0.0) relZ -= spanZ;',
    '  float wz = uCamZ + relZ;',
    '  float wx = uCamX + aSeed.x + sin(uTime * 0.4 + aSeed.z) * 2.0;',
    '  float wy = uCamY - 8.0 + aSeed.y * 0.6 + cos(uTime * 0.35 + aSeed.x) * 1.2 + uVel * 3.0;',
    '  vec4 pos = uMVP * vec4(wx, wy, wz, 1.0);',
    '  float depthFade = smoothstep(-175.0, -25.0, relZ) * (1.0 - smoothstep(-10.0, 0.0, relZ));',
    '  vAlpha = depthFade * 0.45;',
    '  gl_PointSize = clamp((150.0 / max(8.0, -relZ)) * (1.2 + min(1.5, abs(uVel) * 18.0)), 1.5, 7.0);',
    '  gl_Position = pos;',
    '}'
  ].join('\n');

  var partFS = [
    'precision mediump float;',
    'varying float vAlpha;',
    'void main() {',
    '  vec2 d = gl_PointCoord - 0.5;',
    '  float r = length(d);',
    '  if (r > 0.5) discard;',
    '  float soft = pow(1.0 - r * 2.0, 1.6);',
    '  gl_FragColor = vec4(0.78, 0.46, 0.16, soft * vAlpha);',
    '}'
  ].join('\n');

  var skyProg = createProgram(skyVS, skyFS);
  var terrainProg = createProgram(terrainVS, terrainFS);
  var beaconProg = createProgram(beaconVS, beaconFS);
  var partProg = createProgram(partVS, partFS);

  if (!skyProg || !terrainProg || !beaconProg || !partProg) {
    initCanvas2DFallback();
    return;
  }

  var skyBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  var cell = lowEnd ? 2.8 : 2.0;
  var cols = lowEnd ? 58 : 80, rows = lowEnd ? 64 : 90;
  var gridVerts = [];
  var gridIdx = [];
  var widthSpan = cols * cell;
  var depthSpan = rows * cell;
  for (var r = 0; r <= rows; r++) {
    var gz = -(r / rows) * depthSpan + 8.8;
    for (var c = 0; c <= cols; c++) {
      var gx = (c / cols - 0.5) * widthSpan;
      gridVerts.push(gx, gz);
    }
  }
  for (var r2 = 0; r2 < rows; r2++) {
    for (var c2 = 0; c2 < cols; c2++) {
      var i0 = r2 * (cols + 1) + c2;
      var i1 = i0 + 1;
      var i2 = i0 + (cols + 1);
      var i3 = i2 + 1;
      gridIdx.push(i0, i2, i1, i1, i2, i3);
    }
  }
  var terrainVbo = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, terrainVbo);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(gridVerts), gl.STATIC_DRAW);

  var terrainIbo = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, terrainIbo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(gridIdx), gl.STATIC_DRAW);
  var terrainIndexCount = gridIdx.length;

  var ringVerts = [];
  var segs = 26;
  for (var s = 0; s < segs; s++) {
    var a1 = (s / segs) * Math.PI * 2;
    var a2 = ((s + 1) / segs) * Math.PI * 2;
    ringVerts.push(Math.cos(a1), Math.sin(a1), 0, Math.cos(a2), Math.sin(a2), 0);
  }
  var beaconBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, beaconBuf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(ringVerts), gl.STATIC_DRAW);
  var beaconVertCount = ringVerts.length / 3;

  var pCount = lowEnd ? 250 : 500;
  var pSeeds = new Float32Array(pCount * 3);
  for (var p = 0; p < pCount; p++) {
    pSeeds[p * 3] = (Math.random() - 0.5) * 130.0;
    pSeeds[p * 3 + 1] = Math.random() * 40.0 - 2.0;
    pSeeds[p * 3 + 2] = -Math.random() * 180.0;
  }
  var partBuf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, partBuf);
  gl.bufferData(gl.ARRAY_BUFFER, pSeeds, gl.STATIC_DRAW);

  var dpr = Math.min(window.devicePixelRatio || 1, lowEnd ? 1 : 1.25);
  function resizeCanvas() {
    dpr = Math.min(window.devicePixelRatio || 1, lowEnd ? 1 : 1.25);
    var w = Math.max(1, Math.floor(window.innerWidth * dpr));
    var h = Math.max(1, Math.floor(window.innerHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }
  var rzT = null;
  window.addEventListener('resize', function () { clearTimeout(rzT); rzT = setTimeout(resizeCanvas, 150); });
  resizeCanvas();

  var U = {};
  function loc(prog, name) {
    var k = name + (prog === skyProg ? 's' : prog === terrainProg ? 't' : prog === beaconProg ? 'b' : 'p');
    if (!(k in U)) U[k] = gl.getUniformLocation(prog, name);
    return U[k];
  }
  var A = {
    sky: gl.getAttribLocation(skyProg, 'aPos'),
    grid: gl.getAttribLocation(terrainProg, 'aGrid'),
    beacon: gl.getAttribLocation(beaconProg, 'aPos'),
    part: gl.getAttribLocation(partProg, 'aSeed')
  };
  var lastTime = performance.now();
  var lastDraw = 0;
  var frameGap = lowEnd ? 1000 / 30 : 1000 / 45;
  var running = true;
  document.addEventListener('visibilitychange', function () {
    running = !document.hidden;
    if (running) { lastTime = performance.now(); requestAnimationFrame(render); }
  });
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); running = false; });
  function render(now) {
    if (!running) return;
    if (now - lastDraw < frameGap) { requestAnimationFrame(render); return; }
    lastDraw = now;
    var dt = Math.min(0.1, (now - lastTime) * 0.001);
    lastTime = now;

    if (!reducedMotion) {
      var prevScroll = state.scroll;
      state.scroll += (state.targetScroll - state.scroll) * Math.min(1, dt * 8.5);
      state.velocity = (state.scroll - prevScroll) / Math.max(0.001, dt);
      state.mouseX += (state.targetMouseX - state.mouseX) * Math.min(1, dt * 5.0);
      state.mouseY += (state.targetMouseY - state.mouseY) * Math.min(1, dt * 5.0);
      state.time += dt;
    } else {
      state.scroll = state.targetScroll;
    }

    var aspect = canvas.width / Math.max(1, canvas.height);
    var camZ = -state.scroll * 480.0;
    var trailXNow = trailCenterX(camZ);
    var groundY = terrainBaseHeight(trailXNow, camZ, state.scroll);
    var camX = trailXNow + state.mouseX * 5.0;
    var stepBob = reducedMotion ? 0 : Math.sin(camZ * 0.9) * 0.35 * Math.min(1, Math.abs(state.velocity) * 25.0);
    var camY = groundY + 6.5 - state.mouseY * 1.2 + stepBob;

    var lookZ = camZ - 38.0;
    var lookX = trailCenterX(lookZ) + state.mouseX * 1.8;
    var lookY = terrainBaseHeight(lookX, lookZ, state.scroll) + 5.5 + state.mouseY * 1.5;
    var curveSlope = (trailCenterX(camZ - 12.0) - trailXNow) * 0.014;

    var proj = mat4Perspective((56 * Math.PI) / 180, aspect, 0.6, 225.0);
    var view = mat4LookAt([camX, camY, camZ], [lookX, lookY, lookZ], [curveSlope, 1.0, 0.0]);
    var mvp = mat4Multiply(proj, view);

    gl.clearColor(0.95, 0.91, 0.82, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.disable(gl.DEPTH_TEST);
    gl.useProgram(skyProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf);
    var skyLoc = A.sky;
    gl.enableVertexAttribArray(skyLoc);
    gl.vertexAttribPointer(skyLoc, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(loc(skyProg, 'uScroll'), state.scroll);
    gl.uniform1f(loc(skyProg, 'uTime'), state.time);
    gl.uniform2f(loc(skyProg, 'uMouse'), state.mouseX, state.mouseY);
    gl.uniform1f(loc(skyProg, 'uAspect'), aspect);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(terrainProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, terrainVbo);
    var gridLoc = A.grid;
    gl.enableVertexAttribArray(gridLoc);
    gl.vertexAttribPointer(gridLoc, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, terrainIbo);
    gl.uniformMatrix4fv(loc(terrainProg, 'uMVP'), false, mvp);
    gl.uniform1f(loc(terrainProg, 'uCamZ'), camZ);
    gl.uniform1f(loc(terrainProg, 'uCell'), cell);
    gl.uniform1f(loc(terrainProg, 'uCamX'), camX);
    gl.uniform1f(loc(terrainProg, 'uScroll'), state.scroll);
    gl.uniform1f(loc(terrainProg, 'uTime'), state.time);
    gl.drawElements(gl.TRIANGLES, terrainIndexCount, gl.UNSIGNED_SHORT, 0);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(beaconProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, beaconBuf);
    var bLoc = A.beacon;
    gl.enableVertexAttribArray(bLoc);
    gl.vertexAttribPointer(bLoc, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(loc(beaconProg, 'uMVP'), false, mvp);

    var spacing = 48.0;
    var firstBeacon = Math.floor(camZ / spacing) * spacing;
    for (var b = 0; b < 5; b++) {
      var bz = firstBeacon - b * spacing;
      var distAhead = camZ - bz;
      if (distAhead < 4 || distAhead > 175) continue;
      var bx = trailCenterX(bz);
      var by = terrainBaseHeight(bx, bz, state.scroll) + 4.5;
      var alpha = Math.min(1, (175 - distAhead) / 55) * Math.min(1, (distAhead - 4) / 14) * 0.42;
      gl.uniform3f(loc(beaconProg, 'uOffset'), bx, by, bz);
      gl.uniform1f(loc(beaconProg, 'uScale'), 4.0);
      gl.uniform1f(loc(beaconProg, 'uSpin'), state.time * 0.7 + b * 0.9);
      gl.uniform1f(loc(beaconProg, 'uAlpha'), alpha);
      gl.drawArrays(gl.LINES, 0, beaconVertCount);
    }

    gl.depthMask(false);
    gl.useProgram(partProg);
    gl.bindBuffer(gl.ARRAY_BUFFER, partBuf);
    var pLoc = A.part;
    gl.enableVertexAttribArray(pLoc);
    gl.vertexAttribPointer(pLoc, 3, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(loc(partProg, 'uMVP'), false, mvp);
    gl.uniform1f(loc(partProg, 'uCamZ'), camZ);
    gl.uniform1f(loc(partProg, 'uCamX'), camX);
    gl.uniform1f(loc(partProg, 'uCamY'), camY);
    gl.uniform1f(loc(partProg, 'uTime'), state.time);
    gl.uniform1f(loc(partProg, 'uVel'), state.velocity);
    gl.drawArrays(gl.POINTS, 0, pCount);
    gl.depthMask(true);
    gl.disable(gl.BLEND);

    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);

  function initCanvas2DFallback() {
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    function resize2D() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize2D);
    resize2D();
    function draw2D() {
      state.scroll += (state.targetScroll - state.scroll) * 0.1;
      state.mouseX += (state.targetMouseX - state.mouseX) * 0.08;
      state.mouseY += (state.targetMouseY - state.mouseY) * 0.08;
      if (!reducedMotion) state.time += 0.016;
      var w = canvas.width, h = canvas.height;
      var grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#f7f1e3');
      grad.addColorStop(0.5, '#ede0c3');
      grad.addColorStop(1, '#dec89e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      var camZ = -state.scroll * 320 - state.time * 1.0;
      var horizonY = h * 0.42 - state.mouseY * 20;
      var fov = Math.min(w, h) * 0.72;
      ctx.strokeStyle = 'rgba(130, 86, 40, 0.25)';
      ctx.lineWidth = 1.1;
      for (var z = 120; z >= 8; z -= 10) {
        var wz = camZ - z;
        ctx.beginPath();
        for (var x = -60; x <= 60; x += 8) {
          var wx = trailCenterX(camZ) + x + state.mouseX * 4;
          var wy = terrainBaseHeight(wx, wz, state.scroll) - terrainBaseHeight(trailCenterX(camZ), camZ, state.scroll) - 10;
          var sx = w * 0.5 + ((wx - trailCenterX(camZ)) * fov) / z;
          var sy = horizonY - (wy * fov) / z;
          if (x === -60) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();
      }
      requestAnimationFrame(draw2D);
    }
    requestAnimationFrame(draw2D);
  }
})();
