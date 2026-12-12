#version 300 es
precision highp float;

uniform sampler2D engraving;
uniform vec2 tilt;
uniform vec2 size;
in vec2 uv;
out vec4 pixel;

// Smooth spectrum of a diffracted ray. Overlapping lobes leave a silver
// highlight at the peak without turning the valleys grey.
vec3 spectrum(float phase) {
  vec3 wave = 0.5 + 0.5 * cos(6.2831853 * (phase + vec3(0.0, 0.66, 0.33)));
  return 0.09 + 0.91 * smoothstep(0.08, 0.88, wave);
}

float bell(float d) {
  return exp2(-d * d);
}

// Positions and orientations belong to the metal, never to the mouse.
vec3 seed(vec2 cell) {
  vec3 p = fract(cell.xyx * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yzx + 33.33);
  return fract((p.xxy + p.yzz) * p.zyx);
}

// A few inclusions catch a point light. The tiny cross fades well before
// the cell boundary; no frame-dependent noise or timers.
float glint(vec2 p) {
  vec2 cell = p / 38.0;
  vec3 r = seed(floor(cell));
  vec2 d = (fract(cell) - 0.28 - r.xy * 0.44) * 38.0;
  float view = dot(tilt, vec2(0.33 + 0.51 * r.x, r.y - 0.45));
  float hit = bell(10.0 * sin(3.14159 * (view + r.z)));
  float core = exp2(-dot(d,d) * 0.53);
  vec2 rays = exp2(-abs(d) * 1.1);
  return hit * (1.7 * core + 0.83 * (rays.x + rays.y) * bell(length(d) / (4.0 + r.x * 5.0)));
}

void main() {
  vec2 point = (uv - 0.5) * size;
  vec2 p = point / 590.0;
  vec2 light = tilt * vec2(0.39, 0.45);
  float energy = min(1.0, length(tilt));
  float view = dot(tilt, vec2(0.59, -0.47));

  // The original guilloché is a height field. Opposite flanks of a single
  // line reflect different parts of the environment as the card tilts.
  vec2 coord = point / 940.0 + 0.5;
  float height = texture(engraving, coord).r;
  vec2 slope = vec2(dFdx(height), -dFdy(height));
  float facet = dot(slope, normalize(vec2(0.54, 0.84) + tilt * 0.55));
  float line = smoothstep(0.06, 0.84, height);
  float grain = seed(floor(point * 1.35)).x;
  float path = dot(p, vec2(0.81, 0.59)) + 0.11 * dot(p,p);
  float offset = path - dot(light, vec2(0.97, 0.78));
  float counter = dot(p, vec2(-0.61, 0.79)) + 0.42 * view;
  float phase = path * 1.58 + view * 0.73 + 0.42 * tilt.y + 0.6 * p.y;
  vec3 color = spectrum(phase + facet * 0.19 + 0.61);
  vec3 secondary = spectrum(0.12 - counter * 2.1 - 0.56 * tilt.x + facet * 0.22);

  // Two broad light sources seen in the engraving and its polished valleys.
  float key = bell((offset + facet * 0.20) / 0.205);
  float rim = bell((counter - facet * 0.24 - 0.13) / 0.12);
  float cut = bell((offset + facet * 0.24 - 0.08) / 0.044);
  float luster = (0.16 + key * 0.80 + rim * 0.56 + cut * 0.64)
               * (0.52 + 0.48 * grain) * (0.68 + energy * 0.49);
  vec3 etched = mix(color, secondary, rim * 0.78);
  etched = mix(etched, vec3(1.0,0.98,0.89), cut * 0.62);
  float flecks = pow(grain, 13.0) * bell((offset + facet * 0.48) / 0.13);
  float strength = min(0.94, luster * line + flecks * 0.6);
  float spark = glint(point) * (0.28 + key + 0.58 * rim);
  vec3 radiance = etched * strength + color * key * 0.105 + secondary * rim * 0.07;
  radiance += vec3(1.0,0.99,0.93) * spark;
  // Hard-light: silver crests lift dark ink, the complementary colour
  // in the grooves stays visible even on white paper. Premultiplied alpha.
  float alpha = min(1.0, max(max(radiance.r, radiance.g), radiance.b));
  vec3 tint = (1.0 - etched) * (strength * 0.39 + key * 0.09 + rim * 0.06);
  pixel = vec4(max(vec3(0.0), 0.5 * (alpha + min(radiance, vec3(1.0)) - tint)), alpha);
}
