const $ = id => document.getElementById(id);
const canvas = $('scene');
const startButton = $('start');
const stopButton = $('stop');
const quality = $('quality');
const presets = {
  preview: { steps: 160, shadows: 12, scale: 0.65, pixels: 800000 },
  heavy: { steps: 320, shadows: 24, scale: 1, pixels: 2000000 },
  extreme: { steps: 512, shadows: 48, scale: 1.5, pixels: 4000000 },
};
let gl, program, uniforms, timerExtension, vao, texture;
let running = false, loading = false, lost = false;
let raf = 0, deadline = 0, started = 0, frameStart = 0, frames = 0;
let controller, generation = 0, queries = [];
let yaw = -0.25, pitch = 0.18, zoom = 1, pointer;

function status(message) { $('status').textContent = message; }
function controls() {
  startButton.disabled = running || loading || lost;
  stopButton.disabled = !running && !loading;
  quality.disabled = loading || lost;
}
function clearQueries() {
  if (gl && !lost) for (const query of queries) gl.deleteQuery(query);
  queries = [];
}
function stop(message = 'Stopped · GPU frames are no longer scheduled.') {
  generation++;
  running = loading = false;
  cancelAnimationFrame(raf);
  clearTimeout(deadline);
  controller?.abort();
  clearQueries();
  controls();
  status(message);
}
function compile(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`Shader compilation failed: ${info}`);
  }
  return shader;
}
async function initialize(signal) {
  if (program) return;
  gl ??= canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL2 is unavailable. Enable hardware acceleration or try a supported browser.');
  if (gl.getParameter(gl.MAX_3D_TEXTURE_SIZE) < 192) throw new Error('This device cannot fit the rose volume texture.');
  const responses = await Promise.all([
    fetch('./rose.frag', { signal }), fetch('./rose-volume.bin', { signal }),
  ]);
  if (responses.some(response => !response.ok)) throw new Error('The shader or rose volume could not be downloaded.');
  const [fragment, volume] = await Promise.all([responses[0].text(), responses[1].arrayBuffer()]);
  signal.throwIfAborted();
  if (volume.byteLength !== 128 * 192 * 128 * 2) throw new Error('Rose volume data is incomplete.');
  let vertexShader, fragmentShader, nextProgram;
  try {
    vertexShader = compile(gl.VERTEX_SHADER, `#version 300 es
      void main() {
        vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
        gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
      }`);
    fragmentShader = compile(gl.FRAGMENT_SHADER, fragment);
    nextProgram = gl.createProgram();
    gl.attachShader(nextProgram, vertexShader);
    gl.attachShader(nextProgram, fragmentShader);
    gl.linkProgram(nextProgram);
    if (!gl.getProgramParameter(nextProgram, gl.LINK_STATUS)) throw new Error(`Shader link failed: ${gl.getProgramInfoLog(nextProgram)}`);
    texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_3D, texture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, wrap, gl.CLAMP_TO_EDGE);
    gl.texImage3D(gl.TEXTURE_3D, 0, gl.RG8, 128, 192, 128, 0, gl.RG, gl.UNSIGNED_BYTE, new Uint8Array(volume));
    if (gl.getError() !== gl.NO_ERROR) throw new Error('The GPU could not allocate the volume texture.');
    vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    program = nextProgram;
    gl.useProgram(program);
    uniforms = Object.fromEntries(['uVolume', 'uResolution', 'uCenter', 'uEye', 'uTarget', 'uSteps', 'uShadowSteps', 'uTime'].map(name => [name, gl.getUniformLocation(program, name)]));
    gl.uniform1i(uniforms.uVolume, 0);
    timerExtension = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  } catch (error) {
    if (nextProgram) gl.deleteProgram(nextProgram);
    if (texture) gl.deleteTexture(texture);
    if (vao) gl.deleteVertexArray(vao);
    texture = vao = program = null;
    throw error;
  } finally {
    if (vertexShader) gl.deleteShader(vertexShader);
    if (fragmentShader) gl.deleteShader(fragmentShader);
  }
}
function resize() {
  if (!gl || lost) return;
  const preset = presets[quality.value];
  const box = canvas.getBoundingClientRect();
  const scale = Math.min(devicePixelRatio || 1, 2) * preset.scale;
  const max = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
  const factor = Math.min(1, Math.sqrt(preset.pixels / (box.width * box.height * scale * scale)), max[0] / (box.width * scale), max[1] / (box.height * scale));
  canvas.width = Math.max(1, Math.floor(box.width * scale * factor));
  canvas.height = Math.max(1, Math.floor(box.height * scale * factor));
  gl.viewport(0, 0, canvas.width, canvas.height);
  $('resolution').textContent = `${canvas.width}×${canvas.height}`;
}
function measureGPU() {
  if (!timerExtension) return;
  if (gl.getParameter(timerExtension.GPU_DISJOINT_EXT)) { clearQueries(); $('gpu').textContent = '—'; return; }
  while (queries.length && gl.getQueryParameter(queries[0], gl.QUERY_RESULT_AVAILABLE)) {
    const query = queries.shift();
    $('gpu').textContent = (gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6).toFixed(1);
    gl.deleteQuery(query);
  }
}
function frame(now) {
  if (!running || lost) return;
  if (now - started >= 60000) { stop('60-second limit reached · let your device cool before another run.'); return; }
  try {
    const preset = presets[quality.value];
    const mobile = innerWidth <= 700;
    const distance = (mobile ? 12.8 : 7.8) * zoom;
    const target = [0, -0.5, 0];
    const turn = yaw + (now - started) * 0.00008;
    gl.uniform2f(uniforms.uResolution, canvas.width, canvas.height);
    gl.uniform2f(uniforms.uCenter, canvas.width * (mobile ? 0.5 : 0.69), canvas.height * (mobile ? 0.76 : 0.53));
    gl.uniform3fv(uniforms.uTarget, target);
    gl.uniform3f(uniforms.uEye, Math.sin(turn) * Math.cos(pitch) * distance, target[1] + Math.sin(pitch) * distance, Math.cos(turn) * Math.cos(pitch) * distance);
    gl.uniform1i(uniforms.uSteps, preset.steps);
    gl.uniform1i(uniforms.uShadowSteps, preset.shadows);
    gl.uniform1f(uniforms.uTime, (now - started) / 1000);
    measureGPU();
    let query;
    if (timerExtension && queries.length < 4) {
      query = gl.createQuery();
      gl.beginQuery(timerExtension.TIME_ELAPSED_EXT, query);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (query) { gl.endQuery(timerExtension.TIME_ELAPSED_EXT); queries.push(query); }
    frames++;
    if (now - frameStart >= 1000) {
      $('fps').textContent = (frames * 1000 / (now - frameStart)).toFixed(1);
      frames = 0; frameStart = now;
      status(`Running ${quality.value} · ${Math.ceil((60000 - now + started) / 1000)}s remaining`);
    }
    raf = requestAnimationFrame(frame);
  } catch (error) { stop(error.message); }
}
startButton.addEventListener('click', async () => {
  if (loading || running || lost) return;
  const token = ++generation;
  loading = true;
  controller = new AbortController();
  controls();
  status('Loading rose volume and compiling shader…');
  try {
    await initialize(controller.signal);
    if (token !== generation) return;
    if (document.hidden) { stop('Tab hidden · test not started.'); return; }
    resize();
    loading = false; running = true;
    started = frameStart = performance.now(); frames = 0;
    $('fps').textContent = '—'; $('gpu').textContent = timerExtension ? '…' : 'N/A';
    controls(); status(`Running ${quality.value} · 60s remaining`);
    deadline = setTimeout(() => stop('60-second limit reached · let your device cool before another run.'), 60000);
    raf = requestAnimationFrame(frame);
  } catch (error) {
    if (token === generation) stop(error.name === 'AbortError' ? 'Loading cancelled.' : error.message);
  }
});
stopButton.addEventListener('click', () => stop());
quality.addEventListener('change', () => { stop('Workload changed · press Start to apply it.'); resize(); });
$('reset').addEventListener('click', () => { yaw = -0.25; pitch = 0.18; zoom = 1; });
document.addEventListener('keydown', event => { if (event.key === 'Escape') stop(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && (running || loading)) stop('Tab hidden · test stopped. Press Start to resume.'); });
window.addEventListener('pagehide', () => stop());
window.addEventListener('resize', () => { if (running) resize(); });
canvas.addEventListener('pointerdown', event => { pointer = { id: event.pointerId, x: event.clientX, y: event.clientY }; canvas.setPointerCapture(event.pointerId); });
canvas.addEventListener('pointermove', event => {
  if (pointer?.id !== event.pointerId) return;
  yaw -= (event.clientX - pointer.x) * 0.005;
  pitch = Math.max(-0.7, Math.min(0.7, pitch + (event.clientY - pointer.y) * 0.004));
  pointer.x = event.clientX; pointer.y = event.clientY;
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, () => { pointer = null; });
canvas.addEventListener('wheel', event => { event.preventDefault(); zoom = Math.max(0.85, Math.min(1.6, zoom * Math.exp(event.deltaY * 0.001))); }, { passive: false });
canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); lost = true; stop('WebGL context lost · test stopped. Waiting for the browser to restore it.'); });
canvas.addEventListener('webglcontextrestored', () => { lost = false; gl = program = vao = texture = null; controls(); status('GPU context restored · press Start to reload.'); });