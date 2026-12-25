import type { BiomeLightingTint } from '../lighting/lightCatalog.ts';
import type { SolvedLightmap } from '../lighting/lightingEngine.ts';
import type { VisualQualityTier } from './qualityConfig.ts';
import {
  BLOOM_EXTRACT_FRAG,
  FINAL_COMPOSITE_FRAG,
  FULLSCREEN_VERT,
  KAWASE_DOWN_FRAG,
  KAWASE_UP_FRAG,
  LIGHT_COMPOSITE_FRAG,
} from './shaders.ts';

export interface PostFxRenderParams {
  sceneCanvas: HTMLCanvasElement;
  emissiveCanvas: HTMLCanvasElement | null;
  lightmap: SolvedLightmap;
  lightUvOffsetX: number;
  lightUvOffsetY: number;
  lightUvScaleX: number;
  lightUvScaleY: number;
  biomeTint: BiomeLightingTint;
  timeSec: number;
  trauma: number;
  shockCenterX: number;
  shockCenterY: number;
  shockProgress: number;
  underwater: number;
  retroCrt: boolean;
  reducedMotion: boolean;
}

interface FboTarget {
  fbo: WebGLFramebuffer;
  tex: WebGLTexture;
  width: number;
  height: number;
}

interface ShaderProgram {
  program: WebGLProgram;
  uniforms: Record<string, WebGLUniformLocation | null>;
}

function compileShader(gl: WebGL2RenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(
  gl: WebGL2RenderingContext,
  vertSrc: string,
  fragSrc: string,
  uniformNames: string[]
): ShaderProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    return null;
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }

  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  for (const name of uniformNames) {
    uniforms[name] = gl.getUniformLocation(program, name);
  }
  return { program, uniforms };
}

function createFbo(gl: WebGL2RenderingContext, width: number, height: number): FboTarget | null {
  const w = Math.max(1, width | 0);
  const h = Math.max(1, height | 0);
  const tex = gl.createTexture();
  const fbo = gl.createFramebuffer();
  if (!tex || !fbo) {
    if (tex) gl.deleteTexture(tex);
    if (fbo) gl.deleteFramebuffer(fbo);
    return null;
  }
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.bindTexture(gl.TEXTURE_2D, null);

  return { fbo, tex, width: w, height: h };
}

function createDynamicTex(gl: WebGL2RenderingContext, filter: number): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindTexture(gl.TEXTURE_2D, null);
  return tex;
}

/**
 * Self-contained WebGL2 post-processing pipeline for Hybrid HD-2D lighting,
 * selective Dual-Kawase bloom, impact shockwave, underwater ripple, CRT, and grading.
 */
export class WebGLPostFxPipeline {
  public readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private contextLost = false;
  private ready = false;

  private quality: VisualQualityTier = 'high';
  private resolutionScale = 1.0;
  private physW = 1;
  private physH = 1;

  private lightCompositeProg: ShaderProgram | null = null;
  private bloomExtractProg: ShaderProgram | null = null;
  private kawaseDownProg: ShaderProgram | null = null;
  private kawaseUpProg: ShaderProgram | null = null;
  private finalProg: ShaderProgram | null = null;

  private sceneTex: WebGLTexture | null = null;
  private emissiveTex: WebGLTexture | null = null;
  private lightTex: WebGLTexture | null = null;
  private lightTexW = 0;
  private lightTexH = 0;
  private readonly zeroPixel = new Uint8Array(4);
  private emissiveCleared = false;

  private litFbo: FboTarget | null = null;
  private bloomMips: FboTarget[] = [];

  private readonly onContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.ready = false;
  };

  private readonly onContextRestored = (): void => {
    this.contextLost = false;
    this.initResources();
    this.rebuildFbos();
  };

  constructor(canvas?: HTMLCanvasElement) {
    this.canvas = canvas ?? document.createElement('canvas');
    this.canvas.addEventListener('webglcontextlost', this.onContextLost);
    this.canvas.addEventListener('webglcontextrestored', this.onContextRestored);
    this.initResources();
  }

  public isAvailable(): boolean {
    return this.ready && !this.contextLost && this.gl !== null;
  }

  public setQuality(tier: VisualQualityTier): void {
    if (this.quality === tier) return;
    this.quality = tier;
    this.rebuildFbos();
  }

  public setResolutionScale(scale: number): void {
    const clamped = Math.max(0.5, Math.min(1.0, scale));
    if (Math.abs(this.resolutionScale - clamped) < 0.01) return;
    this.resolutionScale = clamped;
    this.rebuildFbos();
  }

  public getResolutionScale(): number {
    return this.resolutionScale;
  }

  public resize(physW: number, physH: number): void {
    const w = Math.max(1, physW | 0);
    const h = Math.max(1, physH | 0);
    if (this.physW === w && this.physH === h) return;
    this.physW = w;
    this.physH = h;
    this.canvas.width = w;
    this.canvas.height = h;
    this.rebuildFbos();
  }

  private initResources(): void {
    const gl = this.canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
    });
    if (!gl) {
      this.gl = null;
      this.ready = false;
      return;
    }
    this.gl = gl;
    this.vao = gl.createVertexArray();

    this.lightCompositeProg = createProgram(gl, FULLSCREEN_VERT, LIGHT_COMPOSITE_FRAG, [
      'uSceneTex',
      'uLightTex',
      'uLightUvOffset',
      'uLightUvScale',
      'uLightStrength',
      'uAmbientFloor',
    ]);
    this.bloomExtractProg = createProgram(gl, FULLSCREEN_VERT, BLOOM_EXTRACT_FRAG, [
      'uLitTex',
      'uEmissiveTex',
      'uThreshold',
      'uEmissiveBoost',
    ]);
    this.kawaseDownProg = createProgram(gl, FULLSCREEN_VERT, KAWASE_DOWN_FRAG, [
      'uTex',
      'uHalfPixel',
    ]);
    this.kawaseUpProg = createProgram(gl, FULLSCREEN_VERT, KAWASE_UP_FRAG, ['uTex', 'uHalfPixel']);
    this.finalProg = createProgram(gl, FULLSCREEN_VERT, FINAL_COMPOSITE_FRAG, [
      'uLitTex',
      'uBloomTex',
      'uResolution',
      'uTime',
      'uBloomIntensity',
      'uTrauma',
      'uShockCenter',
      'uShockProgress',
      'uUnderwater',
      'uGradeLift',
      'uGradeGain',
      'uVignetteStrength',
      'uRetroCrt',
      'uReducedMotion',
    ]);

    if (
      !this.lightCompositeProg ||
      !this.bloomExtractProg ||
      !this.kawaseDownProg ||
      !this.kawaseUpProg ||
      !this.finalProg
    ) {
      this.ready = false;
      return;
    }

    // Crisp nearest filtering for pixel-art scene, linear for smooth lightmap & emissive mask
    this.sceneTex = createDynamicTex(gl, gl.NEAREST);
    this.emissiveTex = createDynamicTex(gl, gl.LINEAR);
    this.lightTex = createDynamicTex(gl, gl.LINEAR);

    this.ready = Boolean(this.sceneTex && this.emissiveTex && this.lightTex);
  }

  private destroyFbos(): void {
    const gl = this.gl;
    if (!gl) return;
    if (this.litFbo) {
      gl.deleteFramebuffer(this.litFbo.fbo);
      gl.deleteTexture(this.litFbo.tex);
      this.litFbo = null;
    }
    for (const mip of this.bloomMips) {
      gl.deleteFramebuffer(mip.fbo);
      gl.deleteTexture(mip.tex);
    }
    this.bloomMips = [];
  }

  private rebuildFbos(): void {
    const gl = this.gl;
    if (!gl || !this.ready) return;
    this.destroyFbos();

    this.litFbo = createFbo(gl, this.physW, this.physH);

    const mipCount = this.quality === 'ultra' ? 4 : this.quality === 'high' ? 3 : 2;
    let mw = Math.max(1, Math.floor(this.physW * 0.5 * this.resolutionScale));
    let mh = Math.max(1, Math.floor(this.physH * 0.5 * this.resolutionScale));
    for (let i = 0; i < mipCount; i++) {
      const fbo = createFbo(gl, mw, mh);
      if (fbo) this.bloomMips.push(fbo);
      mw = Math.max(1, mw >> 1);
      mh = Math.max(1, mh >> 1);
    }
  }

  public render(params: PostFxRenderParams): boolean {
    const gl = this.gl;
    if (!gl || !this.ready || this.contextLost || !this.litFbo || this.bloomMips.length === 0) {
      return false;
    }
    if (
      !this.lightCompositeProg ||
      !this.bloomExtractProg ||
      !this.kawaseDownProg ||
      !this.kawaseUpProg ||
      !this.finalProg ||
      !this.sceneTex ||
      !this.lightTex ||
      !this.emissiveTex
    ) {
      return false;
    }

    gl.bindVertexArray(this.vao);

    // Upload 2D scene canvas
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, params.sceneCanvas);

    // Upload dynamic lightmap texture
    const lm = params.lightmap;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.lightTex);
    if (this.lightTexW !== lm.cols || this.lightTexH !== lm.rows) {
      this.lightTexW = lm.cols;
      this.lightTexH = lm.rows;
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, lm.cols, lm.rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, lm.rgba);
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, lm.cols, lm.rows, gl.RGBA, gl.UNSIGNED_BYTE, lm.rgba);
    }

    // Pass 1: Lightmap composite -> litFbo
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.litFbo.fbo);
    gl.viewport(0, 0, this.litFbo.width, this.litFbo.height);
    gl.useProgram(this.lightCompositeProg.program);
    gl.uniform1i(this.lightCompositeProg.uniforms.uSceneTex, 0);
    gl.uniform1i(this.lightCompositeProg.uniforms.uLightTex, 1);
    gl.uniform2f(
      this.lightCompositeProg.uniforms.uLightUvOffset,
      params.lightUvOffsetX,
      params.lightUvOffsetY
    );
    gl.uniform2f(
      this.lightCompositeProg.uniforms.uLightUvScale,
      params.lightUvScaleX,
      params.lightUvScaleY
    );
    gl.uniform1f(this.lightCompositeProg.uniforms.uLightStrength, 0.88);
    const amb = params.biomeTint.ambientRgb;
    gl.uniform3f(
      this.lightCompositeProg.uniforms.uAmbientFloor,
      amb[0] / 255,
      amb[1] / 255,
      amb[2] / 255
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Upload emissive mask (if present)
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.emissiveTex);
    if (params.emissiveCanvas) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, params.emissiveCanvas);
      this.emissiveCleared = false;
    } else if (!this.emissiveCleared) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.zeroPixel);
      this.emissiveCleared = true;
    }

    // Pass 2: Bloom extract -> bloomMips[0]
    const m0 = this.bloomMips[0];
    gl.bindFramebuffer(gl.FRAMEBUFFER, m0.fbo);
    gl.viewport(0, 0, m0.width, m0.height);
    gl.useProgram(this.bloomExtractProg.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.litFbo.tex);
    gl.uniform1i(this.bloomExtractProg.uniforms.uLitTex, 0);
    gl.uniform1i(this.bloomExtractProg.uniforms.uEmissiveTex, 1);
    gl.uniform1f(this.bloomExtractProg.uniforms.uThreshold, 0.68);
    gl.uniform1f(
      this.bloomExtractProg.uniforms.uEmissiveBoost,
      params.emissiveCanvas ? 1.25 : 0.0
    );
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Pass 3a: Dual-Kawase Downsample
    gl.useProgram(this.kawaseDownProg.program);
    gl.uniform1i(this.kawaseDownProg.uniforms.uTex, 0);
    for (let i = 1; i < this.bloomMips.length; i++) {
      const src = this.bloomMips[i - 1];
      const dst = this.bloomMips[i];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
      gl.viewport(0, 0, dst.width, dst.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform2f(this.kawaseDownProg.uniforms.uHalfPixel, 0.5 / src.width, 0.5 / src.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // Pass 3b: Dual-Kawase Upsample
    gl.useProgram(this.kawaseUpProg.program);
    gl.uniform1i(this.kawaseUpProg.uniforms.uTex, 0);
    for (let i = this.bloomMips.length - 2; i >= 0; i--) {
      const src = this.bloomMips[i + 1];
      const dst = this.bloomMips[i];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fbo);
      gl.viewport(0, 0, dst.width, dst.height);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, src.tex);
      gl.uniform2f(this.kawaseUpProg.uniforms.uHalfPixel, 0.5 / src.width, 0.5 / src.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // Pass 4: Final composite to screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.physW, this.physH);
    gl.useProgram(this.finalProg.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.litFbo.tex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.bloomMips[0].tex);
    gl.uniform1i(this.finalProg.uniforms.uLitTex, 0);
    gl.uniform1i(this.finalProg.uniforms.uBloomTex, 1);
    gl.uniform2f(this.finalProg.uniforms.uResolution, this.physW, this.physH);
    gl.uniform1f(this.finalProg.uniforms.uTime, params.timeSec);
    const bloomIntensity =
      this.quality === 'ultra' ? 0.85 : this.quality === 'high' ? 0.7 : 0.48;
    gl.uniform1f(this.finalProg.uniforms.uBloomIntensity, bloomIntensity);
    gl.uniform1f(this.finalProg.uniforms.uTrauma, params.trauma);
    gl.uniform2f(this.finalProg.uniforms.uShockCenter, params.shockCenterX, params.shockCenterY);
    gl.uniform1f(this.finalProg.uniforms.uShockProgress, params.shockProgress);
    gl.uniform1f(this.finalProg.uniforms.uUnderwater, params.underwater);
    const lift = params.biomeTint.gradeLift;
    const gain = params.biomeTint.gradeGain;
    gl.uniform3f(this.finalProg.uniforms.uGradeLift, lift[0], lift[1], lift[2]);
    gl.uniform3f(this.finalProg.uniforms.uGradeGain, gain[0], gain[1], gain[2]);
    gl.uniform1f(this.finalProg.uniforms.uVignetteStrength, params.biomeTint.vignetteStrength);
    gl.uniform1f(this.finalProg.uniforms.uRetroCrt, params.retroCrt ? 1.0 : 0.0);
    gl.uniform1f(this.finalProg.uniforms.uReducedMotion, params.reducedMotion ? 1.0 : 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.bindVertexArray(null);
    return true;
  }

  public dispose(): void {
    this.canvas.removeEventListener('webglcontextlost', this.onContextLost);
    this.canvas.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.destroyFbos();
    const gl = this.gl;
    if (gl) {
      if (this.sceneTex) gl.deleteTexture(this.sceneTex);
      if (this.emissiveTex) gl.deleteTexture(this.emissiveTex);
      if (this.lightTex) gl.deleteTexture(this.lightTex);
      if (this.vao) gl.deleteVertexArray(this.vao);
      if (this.lightCompositeProg) gl.deleteProgram(this.lightCompositeProg.program);
      if (this.bloomExtractProg) gl.deleteProgram(this.bloomExtractProg.program);
      if (this.kawaseDownProg) gl.deleteProgram(this.kawaseDownProg.program);
      if (this.kawaseUpProg) gl.deleteProgram(this.kawaseUpProg.program);
      if (this.finalProg) gl.deleteProgram(this.finalProg.program);
    }
    this.gl = null;
    this.ready = false;
  }
}
