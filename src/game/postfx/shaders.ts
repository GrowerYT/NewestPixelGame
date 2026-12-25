/**
 * GLSL ES 3.00 shaders for the Hybrid HD-2D WebGL2 post-processing pipeline.
 * All passes use a single fullscreen triangle driven by gl_VertexID (no VBO).
 */

export const FULLSCREEN_VERT = `#version 300 es
precision highp float;

out vec2 vUv;

void main() {
  // Fullscreen triangle covering [-1, 1] in NDC
  vec2 pos = vec2(
    (gl_VertexID == 1) ? 3.0 : -1.0,
    (gl_VertexID == 2) ? 3.0 : -1.0
  );
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

export const LIGHT_COMPOSITE_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uSceneTex;
uniform sampler2D uLightTex;
uniform vec2 uLightUvOffset;
uniform vec2 uLightUvScale;
uniform float uLightStrength;
uniform vec3 uAmbientFloor;

void main() {
  // Flip Y because Canvas2D textures are top-down while WebGL UV is bottom-up
  vec2 sceneUv = vec2(vUv.x, 1.0 - vUv.y);
  vec4 scene = texture(uSceneTex, sceneUv);

  vec2 lightUv = uLightUvOffset + sceneUv * uLightUvScale;
  vec3 light = texture(uLightTex, clamp(lightUv, 0.0, 1.0)).rgb;

  // Lift floor slightly so shadow detail stays legible and never crushes to pure black
  vec3 effLight = max(light, uAmbientFloor);
  vec3 lit = scene.rgb * mix(vec3(1.0), effLight * 1.08, uLightStrength);

  fragColor = vec4(lit, scene.a);
}
`;

export const BLOOM_EXTRACT_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uLitTex;
uniform sampler2D uEmissiveTex;
uniform float uThreshold;
uniform float uEmissiveBoost;

void main() {
  vec3 lit = texture(uLitTex, vUv).rgb;
  // Emissive canvas is Canvas2D top-down, flip Y to match WebGL FBO orientation
  vec4 em = texture(uEmissiveTex, vec2(vUv.x, 1.0 - vUv.y));

  float lum = dot(lit, vec3(0.2126, 0.7152, 0.0722));
  float soft = smoothstep(uThreshold, uThreshold + 0.25, lum);
  vec3 bright = lit * soft * 0.45 + em.rgb * em.a * uEmissiveBoost;

  fragColor = vec4(bright, 1.0);
}
`;

export const KAWASE_DOWN_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTex;
uniform vec2 uHalfPixel;

void main() {
  vec3 sum = texture(uTex, vUv).rgb * 4.0;
  sum += texture(uTex, vUv - uHalfPixel).rgb;
  sum += texture(uTex, vUv + uHalfPixel).rgb;
  sum += texture(uTex, vUv + vec2(uHalfPixel.x, -uHalfPixel.y)).rgb;
  sum += texture(uTex, vUv - vec2(uHalfPixel.x, -uHalfPixel.y)).rgb;
  fragColor = vec4(sum / 8.0, 1.0);
}
`;

export const KAWASE_UP_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uTex;
uniform vec2 uHalfPixel;

void main() {
  vec3 sum = texture(uTex, vUv + vec2(-uHalfPixel.x * 2.0, 0.0)).rgb;
  sum += texture(uTex, vUv + vec2(-uHalfPixel.x, uHalfPixel.y)).rgb * 2.0;
  sum += texture(uTex, vUv + vec2(0.0, uHalfPixel.y * 2.0)).rgb;
  sum += texture(uTex, vUv + vec2(uHalfPixel.x, uHalfPixel.y)).rgb * 2.0;
  sum += texture(uTex, vUv + vec2(uHalfPixel.x * 2.0, 0.0)).rgb;
  sum += texture(uTex, vUv + vec2(uHalfPixel.x, -uHalfPixel.y)).rgb * 2.0;
  sum += texture(uTex, vUv + vec2(0.0, -uHalfPixel.y * 2.0)).rgb;
  sum += texture(uTex, vUv + vec2(-uHalfPixel.x, -uHalfPixel.y)).rgb * 2.0;
  fragColor = vec4(sum / 12.0, 1.0);
}
`;

export const FINAL_COMPOSITE_FRAG = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 fragColor;

uniform sampler2D uLitTex;
uniform sampler2D uBloomTex;
uniform vec2 uResolution;
uniform float uTime;
uniform float uBloomIntensity;
uniform float uTrauma;
uniform vec2 uShockCenter;
uniform float uShockProgress; // 0 = inactive, 0..1 = expanding
uniform float uUnderwater;    // 0..1
uniform vec3 uGradeLift;
uniform vec3 uGradeGain;
uniform float uVignetteStrength;
uniform float uRetroCrt;      // 0 or 1
uniform float uReducedMotion; // 0 or 1

void main() {
  vec2 uv = vUv;

  // Optional subtle Retro CRT barrel curvature
  if (uRetroCrt > 0.5) {
    vec2 cc = uv - 0.5;
    float dist = dot(cc, cc);
    uv = uv + cc * dist * 0.06;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
      fragColor = vec4(0.0, 0.0, 0.0, 1.0);
      return;
    }
  }

  // Gentle underwater ripple
  if (uUnderwater > 0.01 && uReducedMotion < 0.5) {
    float waveX = sin(uv.y * 28.0 + uTime * 3.2) * 0.0028 * uUnderwater;
    float waveY = cos(uv.x * 22.0 + uTime * 2.4) * 0.0018 * uUnderwater;
    uv = clamp(uv + vec2(waveX, waveY), 0.0, 1.0);
  }

  // Tight impact shockwave ring distortion on block break
  if (uShockProgress > 0.001 && uShockProgress < 0.999 && uReducedMotion < 0.5) {
    float aspect = uResolution.x / max(1.0, uResolution.y);
    vec2 delta = uv - uShockCenter;
    vec2 scaledDelta = vec2(delta.x * aspect, delta.y);
    float d = length(scaledDelta);
    float ringRadius = uShockProgress * 0.22;
    float ringWidth = 0.032;
    float ring = exp(-pow((d - ringRadius) / ringWidth, 2.0));
    float strength = ring * (1.0 - uShockProgress) * 0.012;
    if (d > 0.0001) {
      uv = clamp(uv - (delta / d) * strength, 0.0, 1.0);
    }
  }

  // Brief chromatic aberration pulse on heavy impacts/breaks
  float ca = (uReducedMotion < 0.5) ? (uTrauma * uTrauma * 0.0045) : 0.0;
  vec3 col;
  if (ca > 0.0002) {
    vec2 dir = normalize(uv - 0.5 + 0.0001) * ca;
    col.r = texture(uLitTex, clamp(uv + dir, 0.0, 1.0)).r;
    col.g = texture(uLitTex, uv).g;
    col.b = texture(uLitTex, clamp(uv - dir, 0.0, 1.0)).b;
  } else {
    col = texture(uLitTex, uv).rgb;
  }

  // Additive selective bloom
  if (uBloomIntensity > 0.001) {
    vec3 bloom = texture(uBloomTex, uv).rgb;
    col += bloom * uBloomIntensity;
  }

  // Underwater tint
  if (uUnderwater > 0.01) {
    vec3 waterTint = vec3(0.55, 0.85, 1.0);
    col = mix(col, col * waterTint + vec3(0.0, 0.04, 0.07), uUnderwater * 0.45);
  }

  // Subtle biome color grading (lift/gain)
  col = clamp(col * uGradeGain + uGradeLift, 0.0, 1.0);

  // Soft vignette
  vec2 vigUv = uv * (1.0 - uv.yx);
  float vig = vigUv.x * vigUv.y * 15.0;
  vig = clamp(pow(vig, uVignetteStrength), 0.0, 1.0);
  col *= mix(1.0, vig, uVignetteStrength);

  // Optional Retro CRT scanlines
  if (uRetroCrt > 0.5) {
    float scan = sin(uv.y * uResolution.y * 3.14159) * 0.055;
    col *= 1.0 - scan;
    col *= 1.04;
  }

  fragColor = vec4(col, 1.0);
}
`;
