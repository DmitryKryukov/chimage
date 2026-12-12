import fragment from './foil.frag?raw';

export const FOIL_SCALE = 1.5;

const vertex = `#version 300 es
out vec2 uv;
void main() {
  vec2 pos = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = vec2(pos.x, 1.0 - pos.y);
  gl_Position = vec4(pos * 2.0 - 1.0, 0.0, 1.0);
}`;

/** Один треугольник на всю плоскость фольги. Без WebGL остаётся CSS-гравировка. */
export function createFoilRenderer(canvas: HTMLCanvasElement, mask: HTMLImageElement) {
  const gl = canvas.getContext('webgl2', { antialias: false, depth: false });
  if (!gl) return;
  const program = gl.createProgram();
  if (!program) return;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type);
    if (!shader) {
      gl.deleteProgram(program);
      return;
    }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn('Фольга отрисована через CSS', gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return;
  }

  gl.useProgram(program);
  const texture = gl.createTexture();
  if (!texture) {
    gl.deleteProgram(program);
    return;
  }
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  // Карта высот в foil.frag использует только .r, с той же точностью 8 бит.
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, mask);
  if (gl.getError() !== gl.NO_ERROR) {
    // Сохраняем прежний путь для драйверов, не принявших маску из <img> в R8.
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, mask);
    if (gl.getError() !== gl.NO_ERROR) {
      gl.deleteTexture(texture);
      gl.useProgram(null);
      gl.deleteProgram(program);
      return;
    }
  }
  const size = gl.getUniformLocation(program, 'size');
  const tilt = gl.getUniformLocation(program, 'tilt');
  const resize = () => {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform2f(size, canvas.width / FOIL_SCALE, canvas.height / FOIL_SCALE);
  };
  resize();

  return {
    resize,
    draw(x: number, y: number) {
      gl.uniform2f(tilt, x, y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.useProgram(null);
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
    },
  };
}
