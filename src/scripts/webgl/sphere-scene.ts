import * as THREE from 'three';

const TRAIL_COUNT = 6;
export const SPHERE_RADIUS = 1.56;

export interface SphereTargetPixelPose {
  /** Desired center X in viewport pixels */
  centerX: number;
  /** Desired center Y in viewport pixels */
  centerY: number;
  /** Desired horizontal radius in pixels */
  radiusX: number;
  /** Desired vertical radius in pixels */
  radiusY: number;
  /** 0 = hidden (pauses render loop), 1 = visible */
  opacity: number;
}

export interface DentCursorFeedback {
  active: boolean;
  x: number;
  y: number;
}

// ============================================================================
// 1. VERTEX SHADER — Viscoelastic Dent + Scroll Impact Ripple + C2 Normals
// ============================================================================
const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uSphereRadius;
  uniform float uDentDepth;
  uniform float uDentRadius;
  uniform float uNoiseAmp;
  uniform float uImpactWave;
  uniform vec3 uHitPos;
  uniform float uHoverStrength;

  #define TRAIL_COUNT 6
  uniform vec3 uTrailPos[TRAIL_COUNT];
  uniform float uTrailStrength[TRAIL_COUNT];

  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying float vDentFactor;

  vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);

    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);

    vec3 x1 = x0 - i1 + 1.0 * C.xxx;
    vec3 x2 = x0 - i2 + 2.0 * C.xxx;
    vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;

    i = mod(i, 289.0);
    vec4 p = permute(permute(permute(
              i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));

    float n_ = 1.0 / 7.0;
    vec3 ns = n_ * D.wyz - D.xzx;

    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);

    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);

    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);

    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);

    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));

    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);

    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;

    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  float computeElasticDent(vec3 surfacePos, vec3 hitCenter, float strength, float radius) {
    if (strength <= 0.0001) return 0.0;
    float d = distance(surfacePos, hitCenter);
    float r2 = max(radius * radius, 0.0001);
    float normDist2 = (d * d) / r2;

    float smoothCore = normDist2 / (1.0 + 0.18 * normDist2);
    float depression = -exp(-smoothCore * 1.45);
    float rimBulge = 0.22 * normDist2 * exp(-normDist2 * 0.88);

    return (depression + rimBulge) * strength;
  }

  float getDisplacement(vec3 p, out float outDentIntensity) {
    vec3 n = normalize(p);

    float n1 = snoise(n * 1.35 + vec3(uTime * 0.20, -uTime * 0.16, uTime * 0.12));
    float n2 = snoise(n * 2.50 - vec3(uTime * 0.14, uTime * 0.18, -uTime * 0.15)) * 0.35;
    float organic = (n1 + n2) * uNoiseAmp;

    // Tactile ripple across the surface when switching services on scroll
    float impactRipple = sin(n.y * 9.0 + n.x * 5.0 - uTime * 24.0) * uImpactWave * 0.045;

    float dent = computeElasticDent(p, uHitPos, uHoverStrength, uDentRadius) * uDentDepth;

    for (int i = 0; i < TRAIL_COUNT; i++) {
      float falloff = 1.0 - float(i) / float(TRAIL_COUNT);
      dent += computeElasticDent(
        p,
        uTrailPos[i],
        uTrailStrength[i],
        uDentRadius * (0.88 + 0.04 * float(i))
      ) * (uDentDepth * 0.34 * falloff);
    }

    dent = clamp(dent, -uDentDepth * 1.55, uDentDepth * 0.40);
    outDentIntensity = clamp(-dent / max(uDentDepth, 0.0001), 0.0, 1.2);
    return organic + impactRipple + dent;
  }

  vec3 getDisplacedPos(vec3 origPos, out float dentIntensity) {
    vec3 dir = normalize(origPos);
    float disp = getDisplacement(origPos, dentIntensity);
    return origPos + dir * disp;
  }

  void main() {
    float dentIntensity = 0.0;
    vec3 P0 = getDisplacedPos(position, dentIntensity);
    vDentFactor = dentIntensity;

    vec3 N = normalize(position);
    vec3 upVec = abs(N.y) < 0.99 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 T = normalize(cross(upVec, N));
    vec3 B = normalize(cross(N, T));

    float eps = 0.028;
    float dummy;

    vec3 PT_plus  = getDisplacedPos(normalize(position + T * eps) * uSphereRadius, dummy);
    vec3 PT_minus = getDisplacedPos(normalize(position - T * eps) * uSphereRadius, dummy);
    vec3 PB_plus  = getDisplacedPos(normalize(position + B * eps) * uSphereRadius, dummy);
    vec3 PB_minus = getDisplacedPos(normalize(position - B * eps) * uSphereRadius, dummy);

    vec3 dPdT = PT_plus - PT_minus;
    vec3 dPdB = PB_plus - PB_minus;

    vec3 perturbedNormal = normalize(cross(dPdT, dPdB));
    if (dot(perturbedNormal, N) < 0.0) {
      perturbedNormal = -perturbedNormal;
    }

    vNormal = normalize(normalMatrix * perturbedNormal);

    vec4 mvPosition = modelViewMatrix * vec4(P0, 1.0);
    vViewPosition = -mvPosition.xyz;

    gl_Position = projectionMatrix * mvPosition;
  }
`;

// ============================================================================
// 2. FRAGMENT SHADER — MISTYPE Pure Glossy Black Obsidian Studio Sphere
// ============================================================================
const FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;

  varying vec3 vNormal;
  varying vec3 vViewPosition;
  varying float vDentFactor;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  void main() {
    vec3 normal = normalize(vNormal);
    vec3 viewDir = normalize(vViewPosition);
    vec3 reflectDir = reflect(-viewDir, normal);
    float ndv = max(dot(normal, viewDir), 0.0);

    vec3 pitchBlack  = vec3(0.008, 0.009, 0.012);
    vec3 onyxDark    = vec3(0.028, 0.030, 0.036);
    vec3 charcoalMid = vec3(0.085, 0.090, 0.102);
    vec3 silverRim   = vec3(0.760, 0.790, 0.840);
    vec3 studioWhite = vec3(0.970, 0.980, 1.000);
    vec3 coolBounce  = vec3(0.450, 0.490, 0.550);

    float centerDepth = smoothstep(0.0, 0.95, ndv);
    vec3 color = mix(onyxDark, pitchBlack, centerDepth * 0.88);

    float fresnel = pow(1.0 - ndv, 2.8);
    float rightRimMask = smoothstep(-0.05, 0.78, normal.x * 0.72 + normal.y * 0.62);

    // Subtle charcoal depth gradient along the curved upper-right rim
    float rimCurve = normal.x * 0.68 + normal.y * 0.68 + normal.z * 0.25;
    float sheenGlow = smoothstep(0.08, 0.82, rimCurve) * (0.25 + 0.65 * (1.0 - ndv));
    color = mix(color, charcoalMid, sheenGlow * 0.75);

    // Crisp silver/white glossy rim sweep on upper-right edge
    float rimBand = smoothstep(0.32, 0.88, rimCurve) * pow(1.0 - ndv, 1.85);
    float rimSpecSweep = pow(max(dot(reflectDir, normalize(vec3(0.66, 0.68, 0.32))), 0.0), 22.0);
    float rimTotal = clamp(rimBand * 0.72 + rimSpecSweep * rightRimMask * 0.85, 0.0, 1.0);
    color = mix(color, silverRim, rimTotal * 0.68);

    float rimCrest = smoothstep(0.62, 0.95, rimSpecSweep) * rightRimMask;
    color = mix(color, studioWhite, rimCrest * 0.65);

    // Studio softbox window reflections
    vec3 windowDirMain = normalize(vec3(-0.56, 0.48, 0.67));
    float windowDot = max(dot(reflectDir, windowDirMain), 0.0);
    float softboxMain = smoothstep(0.835, 0.935, windowDot) * smoothstep(-0.2, 0.45, -normal.x + normal.y * 0.5);

    vec3 windowDirThin = normalize(vec3(-0.42, 0.74, 0.52));
    float thinDot = max(dot(reflectDir, windowDirThin), 0.0);
    float softboxThin = smoothstep(0.935, 0.978, thinDot);

    color += studioWhite * (softboxMain * 0.62 + softboxThin * 0.45);

    vec3 keyHalf = normalize(normalize(vec3(-0.52, 0.58, 0.82)) + viewDir);
    float pinSpec = pow(max(dot(normal, keyHalf), 0.0), 96.0) * 0.52;
    color += studioWhite * pinSpec;

    vec3 lowBounceDir = normalize(vec3(0.55, -0.58, 0.60));
    float lowBounce = smoothstep(0.80, 0.95, max(dot(reflectDir, lowBounceDir), 0.0));
    color += coolBounce * lowBounce * 0.24;

    vec3 rimTint = mix(coolBounce * 0.5, silverRim * 0.85, rightRimMask);
    color += rimTint * fresnel * 0.38;

    // Neutral silver-white rim inside viscoelastic dent
    float dentAO = 1.0 - (vDentFactor * 0.38);
    color *= dentAO;
    float dentRing = smoothstep(0.08, 0.55, vDentFactor) * (1.0 - smoothstep(0.65, 1.05, vDentFactor));
    color += silverRim * dentRing * 0.20;

    float grain = (hash(gl_FragCoord.xy + fract(uTime)) - 0.5) * 0.012;
    color = clamp(color + grain, 0.0, 1.0);

    gl_FragColor = vec4(color, uOpacity);
  }
`;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export class MistypeSphereScene {
  private readonly container: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;

  private readonly rootGroup: THREE.Group;
  private readonly sphereMesh: THREE.Mesh;
  private readonly proxySphere: THREE.Mesh;

  private readonly geometry: THREE.IcosahedronGeometry;
  private readonly proxyGeometry: THREE.SphereGeometry;
  private readonly material: THREE.ShaderMaterial;
  private readonly proxyMaterial: THREE.MeshBasicMaterial;

  private readonly uniforms: {
    uTime: { value: number };
    uSphereRadius: { value: number };
    uDentDepth: { value: number };
    uDentRadius: { value: number };
    uNoiseAmp: { value: number };
    uImpactWave: { value: number };
    uOpacity: { value: number };
    uHitPos: { value: THREE.Vector3 };
    uHoverStrength: { value: number };
    uTrailPos: { value: THREE.Vector3[] };
    uTrailStrength: { value: number[] };
  };

  private targetPose: SphereTargetPixelPose = {
    centerX: 740,
    centerY: 1100,
    radiusX: 380,
    radiusY: 260,
    opacity: 1,
  };
  private currentPose: SphereTargetPixelPose = { ...this.targetPose };

  // Tactile thump / vibration timer triggered on service scroll change
  private impactElapsed = -1;

  // Viscoelastic dent physics
  private isHovering = false;
  private readonly targetHitPos = new THREE.Vector3(0, 0, SPHERE_RADIUS);
  private readonly currentHitPos = new THREE.Vector3(0, 0, SPHERE_RADIUS);
  private targetStrength = 0;
  private currentStrength = 0;
  private readonly trailPos: THREE.Vector3[];
  private readonly trailStrength: number[];
  private pointerX = 0;
  private pointerY = 0;
  private smoothPointerX = 0;
  private smoothPointerY = 0;
  private cursorScreenX = 0;
  private cursorScreenY = 0;

  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNDC = new THREE.Vector2(-10, -10);
  private readonly projectedDentWorld = new THREE.Vector3();

  private rafId: number | null = null;
  private startTime = 0;
  private lastTime = 0;
  private isDisposed = false;
  private isDocumentHidden = false;
  private reducedMotion = false;
  private hasFinePointer = false;
  private readonly onCursorUpdate?: (feedback: DentCursorFeedback) => void;

  private readonly onResizeBound: () => void;
  private readonly onVisibilityBound: () => void;
  private readonly onPointerMoveBound: (event: PointerEvent) => void;
  private readonly onPointerLeaveBound: () => void;

  constructor(
    container: HTMLElement,
    canvas: HTMLCanvasElement,
    onCursorUpdate?: (feedback: DentCursorFeedback) => void,
  ) {
    this.container = container;
    this.canvas = canvas;
    this.onCursorUpdate = onCursorUpdate;
    this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.hasFinePointer = window.matchMedia('(pointer: fine)').matches;

    this.trailPos = Array.from({ length: TRAIL_COUNT }, () =>
      new THREE.Vector3(0, 0, SPHERE_RADIUS),
    );
    this.trailStrength = new Array<number>(TRAIL_COUNT).fill(0);

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    this.camera.position.set(0, 0, 7.2);

    this.geometry = new THREE.IcosahedronGeometry(SPHERE_RADIUS, 64);
    this.proxyGeometry = new THREE.SphereGeometry(SPHERE_RADIUS, 40, 40);

    this.uniforms = {
      uTime: { value: 0 },
      uSphereRadius: { value: SPHERE_RADIUS },
      uDentDepth: { value: this.reducedMotion ? 0 : 0.29 },
      uDentRadius: { value: 0.54 },
      uNoiseAmp: { value: this.reducedMotion ? 0 : 0.024 },
      uImpactWave: { value: 0 },
      uOpacity: { value: 1 },
      uHitPos: { value: this.currentHitPos.clone() },
      uHoverStrength: { value: 0 },
      uTrailPos: { value: this.trailPos.map((v) => v.clone()) },
      uTrailStrength: { value: [...this.trailStrength] },
    };

    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      uniforms: this.uniforms,
    });

    this.sphereMesh = new THREE.Mesh(this.geometry, this.material);
    this.rootGroup = new THREE.Group();
    this.rootGroup.add(this.sphereMesh);
    this.scene.add(this.rootGroup);

    this.proxyMaterial = new THREE.MeshBasicMaterial({ visible: false });
    this.proxySphere = new THREE.Mesh(this.proxyGeometry, this.proxyMaterial);
    this.scene.add(this.proxySphere);

    this.onResizeBound = () => this.resize();
    this.onVisibilityBound = () => {
      this.isDocumentHidden = document.hidden;
      if (this.isDocumentHidden) {
        this.stopLoop();
      } else if (this.targetPose.opacity > 0.01 || this.currentPose.opacity > 0.01) {
        this.startLoop();
      }
    };
    this.onPointerMoveBound = (event: PointerEvent) => this.handlePointerMove(event);
    this.onPointerLeaveBound = () => this.clearHover();

    window.addEventListener('resize', this.onResizeBound, { passive: true });
    document.addEventListener('visibilitychange', this.onVisibilityBound);
    window.addEventListener('pointermove', this.onPointerMoveBound, { passive: true });
    window.addEventListener('pointerleave', this.onPointerLeaveBound);

    this.startTime = performance.now();
    this.lastTime = this.startTime;
    this.resize();
    this.applyTransforms(0);
    this.renderer.render(this.scene, this.camera);
    this.startLoop();
  }

  /** Fires a short damped viscoelastic punch / vibration on service change */
  public triggerImpact(): void {
    if (this.reducedMotion) return;
    this.impactElapsed = 0;
    this.startLoop();
  }

  private clearHover(): void {
    this.targetStrength = 0;
    if (this.isHovering) {
      this.isHovering = false;
      this.onCursorUpdate?.({
        active: false,
        x: this.cursorScreenX,
        y: this.cursorScreenY,
      });
    }
  }

  private handlePointerMove(event: PointerEvent): void {
    if (this.reducedMotion || this.currentPose.opacity < 0.15) {
      this.clearHover();
      return;
    }

    const w = Math.max(window.innerWidth, 1);
    const h = Math.max(window.innerHeight, 1);

    this.pointerNDC.x = (event.clientX / w) * 2 - 1;
    this.pointerNDC.y = -(event.clientY / h) * 2 + 1;
    this.pointerX = this.pointerNDC.x;
    this.pointerY = this.pointerNDC.y;

    this.proxySphere.position.copy(this.rootGroup.position);
    this.proxySphere.rotation.copy(this.rootGroup.rotation);
    this.proxySphere.scale.copy(this.rootGroup.scale);
    this.proxySphere.updateMatrixWorld();

    this.raycaster.setFromCamera(this.pointerNDC, this.camera);
    const intersects = this.raycaster.intersectObject(this.proxySphere, false);

    if (intersects.length > 0) {
      this.rootGroup.updateMatrixWorld();
      const localHit = this.rootGroup
        .worldToLocal(intersects[0].point.clone())
        .normalize()
        .multiplyScalar(SPHERE_RADIUS);

      if (!this.isHovering && this.currentStrength < 0.08) {
        this.currentHitPos.copy(localHit);
        this.cursorScreenX = event.clientX;
        this.cursorScreenY = event.clientY;
      }

      this.targetHitPos.copy(localHit);
      this.targetStrength = 1.0;

      if (!this.isHovering) {
        this.isHovering = true;
      }
    } else {
      this.clearHover();
    }
  }

  public setTargetPose(next: Partial<SphereTargetPixelPose>, immediate = false): void {
    this.targetPose = { ...this.targetPose, ...next };
    if (immediate || this.reducedMotion) {
      this.currentPose = { ...this.targetPose };
      this.applyTransforms(0);
      this.renderer.render(this.scene, this.camera);
    }
    if (!this.isDocumentHidden && (this.targetPose.opacity > 0.01 || this.currentPose.opacity > 0.01)) {
      this.startLoop();
    }
  }

  private resize(): void {
    const width = Math.max(this.container.clientWidth || window.innerWidth, 1);
    const height = Math.max(this.container.clientHeight || window.innerHeight, 1);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private applyTransforms(impactFactor: number): void {
    const vw = Math.max(this.container.clientWidth || window.innerWidth, 1);
    const vh = Math.max(this.container.clientHeight || window.innerHeight, 1);
    const fovRad = THREE.MathUtils.degToRad(this.camera.fov);
    const worldHeightAtZero = 2 * Math.tan(fovRad / 2) * this.camera.position.z;
    const worldPerPx = worldHeightAtZero / vh;

    // Vibrational jolt offsets during service switch impact
    const joltPxX = impactFactor * 11;
    const joltPxY = impactFactor * -8;
    const scalePunch = 1 + impactFactor * 0.075;

    const worldX = (this.currentPose.centerX + joltPxX - vw / 2) * worldPerPx;
    const worldY = -(this.currentPose.centerY + joltPxY - vh / 2) * worldPerPx;

    const sx = ((this.currentPose.radiusX * worldPerPx) / SPHERE_RADIUS) * scalePunch;
    const sy = ((this.currentPose.radiusY * worldPerPx) / SPHERE_RADIUS) * scalePunch;
    const sz = Math.min(sx, sy);

    this.rootGroup.position.set(worldX, worldY, 0);
    this.rootGroup.scale.set(Math.max(sx, 0.01), Math.max(sy, 0.01), Math.max(sz, 0.01));

    const op = clamp(this.currentPose.opacity, 0, 1);
    this.uniforms.uOpacity.value = op;
    this.canvas.style.opacity = String(op);
  }

  private startLoop(): void {
    if (this.rafId !== null || this.isDisposed) return;
    this.lastTime = performance.now();

    const tick = (now: number) => {
      if (this.isDisposed) return;

      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;
      const elapsed = (now - this.startTime) / 1000;
      this.uniforms.uTime.value = elapsed;

      const damping = 1 - Math.exp(-10 * dt);
      this.currentPose.centerX = lerp(this.currentPose.centerX, this.targetPose.centerX, damping);
      this.currentPose.centerY = lerp(this.currentPose.centerY, this.targetPose.centerY, damping);
      this.currentPose.radiusX = lerp(this.currentPose.radiusX, this.targetPose.radiusX, damping);
      this.currentPose.radiusY = lerp(this.currentPose.radiusY, this.targetPose.radiusY, damping);
      this.currentPose.opacity = lerp(this.currentPose.opacity, this.targetPose.opacity, damping);

      // Compute damped harmonic vibration when triggerImpact() was called
      let impactOsc = 0;
      if (this.impactElapsed >= 0) {
        this.impactElapsed += dt;
        if (this.impactElapsed > 0.65) {
          this.impactElapsed = -1;
          this.uniforms.uImpactWave.value = 0;
        } else {
          const decay = Math.exp(-this.impactElapsed * 7.8);
          impactOsc = Math.sin(this.impactElapsed * 46) * decay;
          this.uniforms.uImpactWave.value = decay;
        }
      }

      // Viscoelastic dent + 6-point trail interpolation
      this.currentHitPos
        .lerp(this.targetHitPos, 0.14)
        .normalize()
        .multiplyScalar(SPHERE_RADIUS);
      this.currentStrength += (this.targetStrength - this.currentStrength) * 0.12;

      this.uniforms.uHitPos.value.copy(this.currentHitPos);
      this.uniforms.uHoverStrength.value = this.currentStrength;

      for (let i = TRAIL_COUNT - 1; i > 0; i--) {
        this.trailPos[i]
          .lerp(this.trailPos[i - 1], 0.36)
          .normalize()
          .multiplyScalar(SPHERE_RADIUS);
        this.trailStrength[i] +=
          (this.trailStrength[i - 1] * 0.84 - this.trailStrength[i]) * 0.28;
      }
      this.trailPos[0].copy(this.currentHitPos);
      this.trailStrength[0] = this.currentStrength * 0.88;

      for (let i = 0; i < TRAIL_COUNT; i++) {
        this.uniforms.uTrailPos.value[i].copy(this.trailPos[i]);
        this.uniforms.uTrailStrength.value[i] = this.trailStrength[i];
      }

      this.smoothPointerX += (this.pointerX - this.smoothPointerX) * 0.06;
      this.smoothPointerY += (this.pointerY - this.smoothPointerY) * 0.06;

      if (!this.reducedMotion) {
        this.rootGroup.rotation.y =
          this.smoothPointerX * 0.15 + Math.sin(elapsed * 0.35) * 0.04 + impactOsc * 0.06;
        this.rootGroup.rotation.x =
          -this.smoothPointerY * 0.12 + Math.cos(elapsed * 0.28) * 0.035;
        this.rootGroup.rotation.z = impactOsc * 0.045;
      }

      this.applyTransforms(impactOsc);
      this.rootGroup.updateMatrixWorld();

      if (this.hasFinePointer && this.onCursorUpdate) {
        this.projectedDentWorld.copy(this.currentHitPos).applyMatrix4(this.rootGroup.matrixWorld);
        this.projectedDentWorld.project(this.camera);

        const dentScreenX = (this.projectedDentWorld.x * 0.5 + 0.5) * window.innerWidth;
        const dentScreenY = (-this.projectedDentWorld.y * 0.5 + 0.5) * window.innerHeight;

        this.cursorScreenX += (dentScreenX - this.cursorScreenX) * 0.45;
        this.cursorScreenY += (dentScreenY - this.cursorScreenY) * 0.45;

        this.onCursorUpdate({
          active: this.isHovering,
          x: this.cursorScreenX,
          y: this.cursorScreenY,
        });
      }

      this.renderer.render(this.scene, this.camera);

      const shouldSleep =
        this.isDocumentHidden ||
        (this.targetPose.opacity < 0.01 &&
          this.currentPose.opacity < 0.01 &&
          this.impactElapsed < 0);

      if (shouldSleep) {
        this.clearHover();
        this.rafId = null;
        return;
      }

      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public dispose(): void {
    if (this.isDisposed) return;
    this.isDisposed = true;
    this.stopLoop();

    window.removeEventListener('resize', this.onResizeBound);
    document.removeEventListener('visibilitychange', this.onVisibilityBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerleave', this.onPointerLeaveBound);

    this.geometry.dispose();
    this.proxyGeometry.dispose();
    this.material.dispose();
    this.proxyMaterial.dispose();
    this.renderer.dispose();
  }
}
