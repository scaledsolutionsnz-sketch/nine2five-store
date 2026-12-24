/*
  The 3D side of the sock designer. Plain three.js, no framework, loaded only
  in the browser.
*/
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { drawGrip, drawWrap, gripHeight, GRIP_UNITS, hitPicture, type Design } from "./sock-art";
import { fineShape, HEEL_REACH, RIBS, SOLE_REACH, sockShape, type SockShape } from "./sock-shape";

export type View = "design" | "grip";
export type Angle = "hero" | "left" | "right" | "back" | "top" | "sole" | "current";
type Fixed = Exclude<Angle, "current">;

const PIVOT = new THREE.Vector3(12, 10.9, 0.2);
const SOLE_PIVOT = new THREE.Vector3(12.5, 2.2, 0.3);
const FOV = 26;

/* polar is the tilt from straight up, azimuth is measured the way OrbitControls does */
interface Shot { polar: number; azimuth: number; target: THREE.Vector3; fitW: number; fitH: number }
const ANGLES: Record<Fixed, Shot> = {
  hero: { polar: 1.24, azimuth: Math.PI - 0.5, target: PIVOT, fitW: 27.5, fitH: 29 },
  left: { polar: 1.36, azimuth: Math.PI - 0.12, target: PIVOT, fitW: 28, fitH: 29 },
  right: { polar: 1.36, azimuth: 0.12, target: PIVOT, fitW: 28, fitH: 29 },
  back: { polar: 1.36, azimuth: -Math.PI / 2 - 0.35, target: PIVOT, fitW: 26, fitH: 29 },
  top: { polar: 0.86, azimuth: Math.PI / 2 + 0.42, target: new THREE.Vector3(14.4, 6.6, 0.3), fitW: 21, fitH: 24 },
  sole: { polar: 2.98, azimuth: Math.PI, target: SOLE_PIVOT, fitW: 28.5, fitH: 15 },
};

export interface SceneEvents {
  onPick(id: string): void; // a picture on the sock was pressed
  onMove(id: string, u: number, s: number): void;
  onSpin(): void; // the person turned the sock by hand
}

export class SockScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 1, 300);
  private controls: OrbitControls;
  private touch: THREE.Mesh; // a light copy of the sock, only for finding the pointer
  private lights = new THREE.Group();
  private shadow: THREE.Mesh;
  private wrap = document.createElement("canvas");
  private relief = document.createElement("canvas");
  private grip = document.createElement("canvas");
  private wrapTex: THREE.CanvasTexture;
  private reliefTex: THREE.CanvasTexture;
  private gripTex: THREE.CanvasTexture;
  private heightTex: THREE.DataTexture;
  private uniforms: Record<string, THREE.IUniform>;
  private liningMat: THREE.MeshStandardMaterial;
  private insideMat: THREE.MeshBasicMaterial;
  private design: Design;
  private font: string;
  private view: View = "design";
  private spin = false;
  private move: { t: number; from: { p: number; a: number; d: number; tgt: THREE.Vector3 }; to: { p: number; a: number; d: number; tgt: THREE.Vector3 } } | null = null;
  private raf = 0;
  private dirty = true;
  private visible = true;
  private last = 0;
  private calm: boolean;
  private drag: { id: string; du: number; ds: number; mirror: boolean } | null = null;
  private grab = false;
  private wrapKey = "";
  private gripKey = "";
  private wrapPending = false;
  private gripPending = false;
  private cleanups: Array<() => void> = [];

  constructor(private host: HTMLElement, design: Design, font: string, private events: SceneEvents) {
    this.design = design;
    this.font = font;
    this.calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = Math.min(window.screen.width, window.screen.height) < 600;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.toneMapping = THREE.NeutralToneMapping; // keeps picked colours true
    this.renderer.toneMappingExposure = 1;
    const el = this.renderer.domElement;
    el.style.cssText = "display:block;width:100%;height:100%;outline:none;touch-action:none;cursor:grab";
    el.setAttribute("aria-hidden", "true");
    host.appendChild(el);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04);
    this.scene.environment = env.texture;
    this.scene.environmentIntensity = 0.34;
    room.dispose();
    pmrem.dispose();
    this.cleanups.push(() => env.dispose());

    /* studio lights that follow the camera, so the sole is lit as well as the leg */
    const key = new THREE.DirectionalLight(0xffffff, 2.1);
    key.position.set(-17, 16, 22);
    key.castShadow = true;
    key.shadow.mapSize.setScalar(small ? 1024 : 2048);
    key.shadow.radius = 5;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.12;
    Object.assign(key.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 70 });
    const fill = new THREE.DirectionalLight(0xffffff, 0.45);
    fill.position.set(18, 1, 16);
    const rim = new THREE.DirectionalLight(0xffffff, 1.5);
    rim.position.set(15, 12, -20);
    for (const l of [key, fill, rim]) this.lights.add(l, l.target);
    this.scene.add(this.lights);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.wrap.width = small ? 1024 : 2048;
    this.wrap.height = small ? 1536 : 3072;
    this.relief.width = this.relief.height = 1;
    this.grip.width = small ? 1600 : 2560;
    this.grip.height = Math.round((this.grip.width * GRIP_UNITS.h) / GRIP_UNITS.w);
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    this.wrapTex = new THREE.CanvasTexture(this.wrap);
    this.wrapTex.colorSpace = THREE.SRGBColorSpace;
    this.wrapTex.anisotropy = aniso;
    this.reliefTex = new THREE.CanvasTexture(this.relief);
    this.reliefTex.anisotropy = aniso;
    this.gripTex = new THREE.CanvasTexture(this.grip);
    this.gripTex.anisotropy = aniso;
    const hw = small ? 800 : 1200, hh = Math.round((hw * GRIP_UNITS.h) / GRIP_UNITS.w);
    this.heightTex = new THREE.DataTexture(new Uint8Array(hw * hh), hw, hh, THREE.RedFormat);
    this.heightTex.unpackAlignment = 1;
    this.heightTex.minFilter = this.heightTex.magFilter = THREE.LinearFilter;

    const knit = new THREE.CanvasTexture(knitTile());
    knit.wrapS = knit.wrapT = THREE.RepeatWrapping;
    knit.anisotropy = aniso;
    this.cleanups.push(() => knit.dispose());

    const { marks, length } = sockShape();
    this.uniforms = {
      uGrip: { value: this.gripTex },
      uGripHeight: { value: this.heightTex },
      uGripSize: { value: new THREE.Vector2(hw, hh) },
      uGripColour: { value: new THREE.Color(design.grip.colour) },
      uGripText: { value: new THREE.Color(design.colours.sole) },
      uRelief: { value: this.reliefTex },
      uKnit: { value: knit },
      uMarks: { value: new THREE.Vector4(marks.cuff, marks.ribEnd, marks.heelEnd, marks.toe) },
      uHeel: { value: new THREE.Vector2(marks.heelTop, marks.heelMid) },
      uLength: { value: length },
    };

    const geo = sockGeometry(fineShape(RIBS * (small ? 6 : 8)), true);
    const fabric = new THREE.MeshPhysicalMaterial({ color: 0xf4f4f4, map: this.wrapTex, roughness: 0.95, sheen: 0.22, sheenRoughness: 0.55, sheenColor: new THREE.Color(0xffffff) });
    fabric.onBeforeCompile = (shader) => patchFabric(shader, this.uniforms);
    const sock = new THREE.Mesh(geo, fabric);
    sock.castShadow = sock.receiveShadow = true;
    this.scene.add(sock);
    this.touch = new THREE.Mesh(sockGeometry(sockShape(), false), new THREE.MeshBasicMaterial());
    this.touch.updateMatrixWorld();

    this.insideMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
    this.scene.add(new THREE.Mesh(geo, this.insideMat));
    this.liningMat = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide, vertexColors: true });
    const lining = new THREE.Mesh(liningGeometry(), this.liningMat);
    lining.castShadow = true;
    this.scene.add(lining);

    this.shadow = floorShadow();
    this.scene.add(this.shadow);

    this.controls = new OrbitControls(this.camera, el);
    this.controls.enablePan = false;
    this.controls.enableDamping = !this.calm;
    this.controls.dampingFactor = 0.08;
    this.controls.rotateSpeed = 0.85;
    this.controls.autoRotateSpeed = 1.6;
    this.controls.minPolarAngle = 0.35;
    this.controls.maxPolarAngle = Math.PI - 0.08;
    this.controls.addEventListener("start", () => {
      this.move = null;
      el.style.cursor = "grabbing";
      if (this.spin) this.events.onSpin();
    });
    this.controls.addEventListener("end", () => { el.style.cursor = "grab"; });
    this.controls.addEventListener("change", () => { this.dirty = true; });

    /* a plain scroll should move the page, not zoom the sock */
    const wheel = (e: WheelEvent) => { if (!e.ctrlKey) e.stopPropagation(); };
    host.addEventListener("wheel", wheel, { capture: true });
    this.cleanups.push(() => host.removeEventListener("wheel", wheel, { capture: true }));

    this.bindPictureDrag();

    const ro = new ResizeObserver(() => this.resize());
    ro.observe(host);
    const io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.dirty = true; });
    io.observe(host);
    this.cleanups.push(() => { ro.disconnect(); io.disconnect(); });

    this.update(design);
    this.resize();
    this.place(ANGLES.hero);
    this.raf = requestAnimationFrame(this.tick);
  }

  /* ── design ── */

  update(design: Design) {
    this.design = design;
    const { grip } = design;
    this.uniforms.uGripColour.value.set(grip.colour);
    this.uniforms.uGripText.value.set(grip.textColour ?? grip.colour);
    this.liningMat.color.set(design.colours.cuff);
    this.insideMat.color.set(design.colours.body).multiplyScalar(0.16);
    const wrapKey = JSON.stringify([design.colours, design.rings, design.size, design.pictures.map((p) => ({ ...p, img: 0, art: 0, file: 0 }))]);
    if (wrapKey !== this.wrapKey) {
      this.wrapKey = wrapKey;
      this.wrapPending = true; // painted once per frame, however fast the slider moves
    }
    const { art, colour: _c, textColour: _t, ...shape } = grip;
    void _c; void _t;
    const gripKey = JSON.stringify([shape, art && [art.file.name, art.file.size, art.img.src.length, art.invert, art.layout, art.size, art.rotate]]);
    if (gripKey !== this.gripKey) {
      this.gripKey = gripKey;
      this.gripPending = true;
    }
    this.dirty = true;
  }

  private paint() {
    if (this.wrapPending) {
      // the patch relief is only full size while there is a patch to show
      const patch = this.design.pictures.some((p) => p.method === "patch");
      const w = patch ? this.wrap.width : 1, h = patch ? this.wrap.height : 1;
      if (this.relief.width !== w) {
        this.relief.width = w;
        this.relief.height = h;
        this.reliefTex.dispose(); // the size changed, so it needs a new home on the graphics card
      }
      drawWrap(this.wrap.getContext("2d")!, this.wrap.width, this.wrap.height, this.design, patch ? this.relief.getContext("2d")! : undefined);
      this.wrapTex.needsUpdate = this.reliefTex.needsUpdate = true;
    }
    if (this.gripPending) {
      drawGrip(this.grip, this.design.grip, this.font);
      this.gripTex.needsUpdate = true;
      const size = this.uniforms.uGripSize.value as THREE.Vector2;
      (this.heightTex.image.data as Uint8Array).set(gripHeight(this.grip, size.x).data.subarray(0, size.x * size.y));
      this.heightTex.needsUpdate = true;
    }
    this.wrapPending = this.gripPending = false;
  }

  /* ── camera ── */

  private fit(a: { fitW: number; fitH: number }, aspect: number) {
    const t = Math.tan((FOV * Math.PI) / 360);
    return Math.max(a.fitH / 2 / t, a.fitW / 2 / (t * aspect)) + 5;
  }

  private place(a: Shot) {
    this.controls.target.copy(a.target);
    this.camera.position.copy(a.target).add(new THREE.Vector3().setFromSphericalCoords(this.fit(a, this.camera.aspect), a.polar, a.azimuth));
    this.camera.lookAt(a.target);
    this.limitZoom(a);
    this.dirty = true;
  }

  private limitZoom(a: { fitW: number; fitH: number }) {
    const d = this.fit(a, this.camera.aspect);
    this.controls.minDistance = d * 0.42;
    this.controls.maxDistance = d * 1.35;
  }

  setView(view: View, angle: Fixed = view === "grip" ? "sole" : "hero") {
    if (view === this.view && view === "grip") return;
    this.view = view;
    this.controls.autoRotate = this.spin && view === "design";
    this.glide(ANGLES[angle]);
  }

  /** Swings round to the side of the sock where something was put. */
  showSpot(u: number) {
    this.view = "design";
    this.glide({ ...ANGLES.hero, polar: 1.32, azimuth: Math.PI / 2 + u * Math.PI * 2 });
  }

  private glide(a: Shot) {
    if (this.calm) { this.place(a); return; }
    const from = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
    let az = a.azimuth;
    while (az - from.theta > Math.PI) az -= Math.PI * 2;
    while (az - from.theta < -Math.PI) az += Math.PI * 2;
    this.controls.minDistance = 0;
    this.controls.maxDistance = Infinity;
    this.move = {
      t: 0,
      from: { p: from.phi, a: from.theta, d: from.radius, tgt: this.controls.target.clone() },
      to: { p: a.polar, a: az, d: this.fit(a, this.camera.aspect), tgt: a.target },
    };
    this.dirty = true;
  }

  /** Turns the sock so this side faces the camera. */
  face(u: number) {
    this.move = null;
    const at = new THREE.Spherical().setFromVector3(this.camera.position.clone().sub(this.controls.target));
    this.camera.position.copy(this.controls.target).add(new THREE.Vector3().setFromSphericalCoords(at.radius, Math.min(at.phi, 1.45), Math.PI / 2 + u * Math.PI * 2));
    this.camera.lookAt(this.controls.target);
    this.dirty = true;
  }

  setSpin(on: boolean) {
    this.spin = on;
    this.controls.autoRotate = on && this.view === "design";
    this.dirty = true;
  }

  zoom(k: number) {
    const off = this.camera.position.clone().sub(this.controls.target);
    off.setLength(THREE.MathUtils.clamp(off.length() * k, this.controls.minDistance, this.controls.maxDistance));
    this.camera.position.copy(this.controls.target).add(off);
    this.dirty = true;
  }

  private resize() {
    const w = this.host.clientWidth, h = this.host.clientHeight;
    if (!w || !h) return;
    const old = this.camera.aspect;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const a = ANGLES[this.view === "grip" ? "sole" : "hero"];
    const k = this.fit(a, w / h) / this.fit(a, old);
    this.limitZoom(a);
    if (Math.abs(k - 1) > 0.001) this.zoom(k);
    this.dirty = true;
  }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    const dt = Math.min((now - this.last) / 1000, 0.1);
    this.last = now;
    if (!this.visible) return;
    if (this.move) {
      const m = this.move;
      m.t = Math.min(m.t + dt / 0.9, 1);
      const e = 1 - Math.pow(1 - m.t, 4);
      const mix = THREE.MathUtils.lerp;
      this.controls.target.lerpVectors(m.from.tgt, m.to.tgt, e);
      this.camera.position.copy(this.controls.target).add(new THREE.Vector3().setFromSphericalCoords(mix(m.from.d, m.to.d, e), mix(m.from.p, m.to.p, e), mix(m.from.a, m.to.a, e)));
      this.camera.lookAt(this.controls.target);
      if (m.t === 1) { this.move = null; this.limitZoom(ANGLES[this.view === "grip" ? "sole" : "hero"]); }
      this.dirty = true;
    } else {
      this.controls.update(dt); // marks the frame dirty itself when something moved
    }
    if (this.wrapPending || this.gripPending) { this.paint(); this.dirty = true; }
    if (!this.dirty) return;
    this.dirty = false;
    this.draw(this.camera);
  };

  private draw(cam: THREE.PerspectiveCamera) {
    cam.updateMatrixWorld();
    this.lights.quaternion.copy(cam.quaternion);
    this.scene.environmentRotation.setFromQuaternion(cam.quaternion);
    this.renderer.render(this.scene, cam);
  }

  /* ── dragging pictures on the sock ── */

  private ray = new THREE.Raycaster();

  /** Where on the sock a screen point lands. */
  pick(clientX: number, clientY: number): { u: number; s: number } | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, 1 - ((clientY - r.top) / r.height) * 2), this.camera);
    const hit = this.ray.intersectObject(this.touch, false)[0];
    return hit?.uv ? { u: hit.uv.x, s: 1 - hit.uv.y } : null;
  }

  /** Whether a press on a picture moves it. Otherwise it turns the sock like anywhere else. */
  setGrab(on: boolean) {
    this.grab = on;
    if (!on) this.renderer.domElement.style.cursor = "grab";
  }

  private bindPictureDrag() {
    const el = this.renderer.domElement;
    const down = (e: PointerEvent) => {
      if (!this.grab || !e.isPrimary || e.button !== 0) return;
      const at = this.pick(e.clientX, e.clientY);
      const hit = at && hitPicture(this.design.pictures, at.u, at.s);
      if (!at || !hit) return;
      e.stopImmediatePropagation(); // keep the sock still while the picture moves
      el.setPointerCapture(e.pointerId);
      const { picture: p, mirror } = hit;
      this.drag = { id: p.id, du: (mirror ? 1 - at.u : at.u) - p.u, ds: at.s - p.s, mirror };
      this.events.onPick(p.id);
      this.move = null;
      el.style.cursor = "move";
      if (this.spin) this.events.onSpin();
    };
    const move = (e: PointerEvent) => {
      if (!this.drag) {
        if (this.grab && e.pointerType === "mouse" && !e.buttons) {
          const at = this.pick(e.clientX, e.clientY);
          el.style.cursor = at && hitPicture(this.design.pictures, at.u, at.s) ? "move" : "grab";
        }
        return;
      }
      const at = this.pick(e.clientX, e.clientY);
      if (!at) return;
      const u = (this.drag.mirror ? 1 - at.u : at.u) - this.drag.du;
      this.events.onMove(this.drag.id, ((u % 1) + 1) % 1, THREE.MathUtils.clamp(at.s - this.drag.ds, 0.03, 0.95));
    };
    const up = () => { this.drag = null; el.style.cursor = "grab"; };
    // Capture on the parent runs before OrbitControls sees the event.
    this.host.addEventListener("pointerdown", down, { capture: true });
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    this.cleanups.push(() => this.host.removeEventListener("pointerdown", down, { capture: true }));
  }

  /* ── pictures ── */

  /** Renders one picture. With no background the canvas is see through. */
  picture(angle: Angle, width: number, height: number, background?: string): HTMLCanvasElement {
    this.paint();
    const cam = new THREE.PerspectiveCamera(FOV, width / height, 1, 300);
    if (angle === "current") {
      const a = ANGLES[this.view === "grip" ? "sole" : "hero"];
      const k = this.fit(a, cam.aspect) / this.fit(a, this.camera.aspect);
      const off = this.camera.position.clone().sub(this.controls.target).multiplyScalar(k);
      cam.position.copy(this.controls.target).add(off);
      cam.quaternion.copy(this.camera.quaternion);
    } else {
      const a = ANGLES[angle];
      cam.position.copy(a.target).add(new THREE.Vector3().setFromSphericalCoords(this.fit(a, cam.aspect), a.polar, a.azimuth));
      cam.lookAt(a.target);
    }
    const ratio = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(Math.max(1, Math.min(2, 4000 / Math.max(width, height)))); // render large, then shrink for clean edges
    this.renderer.setSize(width, height, false);
    this.shadow.visible = !!background; // no floor shadow on the white factory sheet
    this.draw(cam);
    this.shadow.visible = true;
    const out = document.createElement("canvas");
    out.width = width;
    out.height = height;
    const ctx = out.getContext("2d")!;
    if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, width, height); }
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(this.renderer.domElement, 0, 0, width, height);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.host.clientWidth, this.host.clientHeight, false);
    this.draw(this.camera);
    return out;
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.cleanups.forEach((f) => f());
    this.controls.dispose();
    this.scene.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      (o.material as THREE.Material & { map?: THREE.Texture | null }).map?.dispose();
      (o.material as THREE.Material).dispose();
    });
    this.touch.geometry.dispose();
    this.wrapTex.dispose();
    this.reliefTex.dispose();
    this.gripTex.dispose();
    this.heightTex.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

/* ───────────────────────── geometry ───────────────────────── */

/** Strength of the ribbing at a spot: the whole leg, plus the band over the arch. */
function ribbing(u: number, s: number): number {
  const { ribEnd, heelEnd, toe } = sockShape().marks;
  const step = (a: number, b: number, x: number) => THREE.MathUtils.smoothstep(x, a, b);
  const leg = 1 - step(ribEnd - 0.01, ribEnd + 0.004, s);
  const [a, b] = archBand(heelEnd, toe);
  return Math.max(leg, 0.7 * step(a - 0.004, a + 0.004, s) * (1 - step(b - 0.004, b + 0.004, s)) * step(SOLE_REACH, SOLE_REACH + 0.02, Math.abs(u - 0.5)));
}
const archBand = (heelEnd: number, toe: number): [number, number] => [heelEnd + (toe - heelEnd) * 0.2, heelEnd + (toe - heelEnd) * 0.52];

function sockGeometry({ rows, cols, points, s, sole, soleEnd, girth }: SockShape, ribbed: boolean): THREE.BufferGeometry {
  const n = (rows + 1) * (cols + 1);
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), onSole = new Float32Array(n * 2);
  const mouldW = soleEnd * 0.955; // cm covered by the mould artwork, margin included
  const mouldH = (mouldW * GRIP_UNITS.h) / GRIP_UNITS.w;
  const mid = soleEnd * 0.5;
  let i = 0;
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++, i++) {
      pos.set(points[r][c], i * 3);
      const u = c / cols;
      uv.set([u, 1 - s[r]], i * 2);
      // Seen from below with the toe at the left, so the text reads the right way up.
      onSole.set([0.5 - (sole[r] - mid) / mouldW, 0.5 + ((0.5 - u) * girth[r]) / mouldH], i * 2);
    }
  const index: number[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1;
      index.push(a, d, b, b, d, e);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setAttribute("aSole", new THREE.BufferAttribute(onSole, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  // The first and last columns are the same line on the sock, so share their normals.
  const nor = geo.attributes.normal as THREE.BufferAttribute;
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let r = 0; r <= rows; r++) {
    const p = r * (cols + 1), q = p + cols;
    a.fromBufferAttribute(nor, p).add(b.fromBufferAttribute(nor, q)).normalize();
    nor.setXYZ(p, a.x, a.y, a.z);
    nor.setXYZ(q, a.x, a.y, a.z);
  }
  if (!ribbed) return geo;
  // Push the ribs out for real, so they show along the edges. The shading still uses the smooth surface.
  const lift = new Float32Array(n);
  const at = geo.attributes.position as THREE.BufferAttribute;
  for (let r = 0, j = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++, j++) {
      const u = c / cols;
      lift[j] = ribbing(u, s[r]) * 0.1 * (Math.pow(0.5 + 0.5 * Math.cos(u * Math.PI * 2 * RIBS), 0.6) - 0.6);
      at.setXYZ(j, at.getX(j) + nor.getX(j) * lift[j], at.getY(j) + nor.getY(j) * lift[j], at.getZ(j) + nor.getZ(j) * lift[j]);
    }
  geo.setAttribute("aLift", new THREE.BufferAttribute(lift, 1));
  return geo;
}

/** The rolled top edge and the fabric you see just inside the cuff. */
function liningGeometry(): THREE.BufferGeometry {
  const { cols, points } = sockShape();
  const top = points[0];
  const cx = (top[0][0] + top[cols / 2][0]) / 2;
  const T = 0.16;
  const steps: Array<{ inset: number; y: number; shade: number }> = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    steps.push({ inset: T * (1 - Math.cos(a)), y: T * Math.sin(a), shade: 1 - 0.25 * (i / 8) });
  }
  for (let i = 1; i <= 8; i++) steps.push({ inset: T * 2 + i * 0.16, y: -i * 0.7, shade: Math.max(0.75 - i * 0.085, 0.1) });
  const pos: number[] = [], col: number[] = [], index: number[] = [];
  steps.forEach((st, r) => {
    for (let c = 0; c <= cols; c++) {
      const [x, y, z] = top[c];
      const len = Math.hypot(x - cx, z) || 1;
      const k = 1 - st.inset / len;
      pos.push(cx + (x - cx) * k, y + st.y, z * k);
      col.push(st.shade, st.shade, st.shade);
      if (r < steps.length - 1 && c < cols) {
        const a = r * (cols + 1) + c;
        index.push(a, a + cols + 1, a + 1, a + 1, a + cols + 1, a + cols + 2);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

/** A soft shadow in the shape of the foot. */
function floorShadow(): THREE.Mesh {
  const { points, rows, cols } = sockShape();
  const W = 36, D = 20, k = 16; // cm across, cm deep, pixels per cm
  const c = document.createElement("canvas");
  c.width = W * k;
  c.height = D * k;
  const ctx = c.getContext("2d")!;
  const cx = 12.4;
  const side: Array<[number, number]> = [], other: Array<[number, number]> = [];
  for (let r = Math.round(rows * 0.37); r <= rows; r++) {
    side.push(points[r][Math.round(cols * 0.36)].filter((_, i) => i !== 1) as [number, number]);
    other.push(points[r][Math.round(cols * 0.64)].filter((_, i) => i !== 1) as [number, number]);
  }
  // Drawn off the canvas, so only its blurred shadow lands on it. Works in every browser.
  const OFF = 4000;
  for (const [blur, alpha] of [[70, 0.42], [34, 0.45], [12, 0.6]] as const) {
    ctx.save();
    ctx.shadowColor = `rgba(0,0,0,${alpha})`;
    ctx.shadowBlur = blur;
    ctx.shadowOffsetX = OFF;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    for (const [x, z] of [...side, ...other.reverse()]) ctx.lineTo((x - cx + W / 2) * k - OFF, (z + D / 2) * k);
    other.reverse();
    ctx.fill();
    ctx.restore();
  }
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }),
  );
  m.rotation.x = -Math.PI / 2; // one sided, so it vanishes when you look from below
  m.position.set(cx, -0.14, 0);
  return m;
}

/* ───────────────────────── fabric ───────────────────────── */

/** A small repeating tile of knit stitches, as a height map. */
function knitTile(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#3a3a3a";
  ctx.fillRect(0, 0, 64, 64);
  ctx.lineCap = "round";
  for (const [w, col] of [[17, "#777"], [11, "#b4b4b4"], [5, "#ececec"]] as const) {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    for (const y of [-64, 0, 64]) {
      ctx.beginPath(); ctx.moveTo(7, y + 8); ctx.lineTo(25, y + 52); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(57, y + 8); ctx.lineTo(39, y + 52); ctx.stroke();
    }
  }
  return c;
}

function patchFabric(shader: THREE.WebGLProgramParametersWithUniforms, uniforms: Record<string, THREE.IUniform>) {
  const { heelEnd, toe } = sockShape().marks;
  const [archA, archB] = archBand(heelEnd, toe);
  const f = (n: number) => n.toFixed(5);
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec2 aSole;\nattribute float aLift;\nuniform sampler2D uRelief;\nvarying vec2 vSole;\nvarying vec2 vWrap;\nvarying vec3 vSmooth;\nvarying vec3 vSpot;")
    .replace("#include <uv_vertex>", "#include <uv_vertex>\nvSole = aSole;\nvWrap = vec2(uv.x, 1.0 - uv.y);\nvSpot = position;\nvSmooth = (modelViewMatrix * vec4(position - normal * aLift, 1.0)).xyz;")
    // a sewn patch lies flat across the ribs
    .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += normal * (0.05 - aLift) * smoothstep(0.08, 0.35, texture2D(uRelief, uv).r);");

  const head = /* glsl */ `
#include <common>
varying vec2 vSole;
varying vec2 vWrap;
varying vec3 vSmooth;
varying vec3 vSpot; // cm, so the plush does not bunch up at the toe
uniform sampler2D uGrip;
uniform sampler2D uKnit;
uniform sampler2D uRelief;
uniform sampler2D uGripHeight;
uniform vec2 uGripSize;
uniform vec3 uGripColour;
uniform vec3 uGripText;
uniform vec4 uMarks; // cuff, end of ribs, end of heel, toe
uniform vec2 uHeel; // top of heel, middle of heel
uniform float uLength;

float hash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 p) {
  vec3 i = floor(p), w = fract(p);
  w = w * w * (3.0 - 2.0 * w);
  return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), w.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), w.x), w.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), w.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), w.x), w.y), w.z);
}
/*
  What the fabric is at a spot, as on our own socks:
  x ribbed (leg and arch band), y open mesh (top of the foot), z plush (heel, sole, toe)
*/
vec3 zones(vec2 p) {
  float side = abs(p.x - 0.5);
  float over = smoothstep(${f(SOLE_REACH)}, ${f(SOLE_REACH + 0.012)}, side);
  float leg = 1.0 - smoothstep(uMarks.y - 0.003, uMarks.y + 0.003, p.y);
  float arch = smoothstep(${f(archA - 0.003)}, ${f(archA + 0.003)}, p.y) * (1.0 - smoothstep(${f(archB - 0.003)}, ${f(archB + 0.003)}, p.y)) * over;
  float d = side / ${f(HEEL_REACH)};
  float lens = 1.0 - pow(min(d, 1.0), 1.5);
  float heel = smoothstep(-0.003, 0.003, p.y - (uHeel.y - (uHeel.y - uHeel.x) * lens)) * smoothstep(-0.003, 0.003, uHeel.y + (uMarks.z - uHeel.y) * lens - p.y) * step(d, 1.0);
  float toe = smoothstep(uMarks.w - 0.003, uMarks.w + 0.003, p.y);
  float sole = (1.0 - over) * smoothstep(uMarks.y - 0.003, uMarks.y + 0.003, p.y); // runs up the back of the heel too
  float plush = max(max(heel, toe), sole);
  float plain = smoothstep(uMarks.w - 0.022, uMarks.w - 0.016, p.y);
  float mesh = over * (1.0 - leg) * (1.0 - arch) * (1.0 - plush) * (1.0 - plain);
  return vec3(max(leg, arch), mesh, plush);
}
// 1 on top of a rib, 0 down in the groove. Wide ribs, narrow grooves.
float rib(float u) { return pow(0.5 + 0.5 * cos(u * 6.2831853 * ${RIBS.toFixed(1)}), 0.45); }
// Little holes: one row down each groove on the ribs, a staggered grid on the mesh.
float holes(vec2 p, vec3 z) {
  vec2 g = vec2(p.x * ${RIBS.toFixed(1)} - 0.5, p.y * uLength * 4.2);
  vec2 a = fract(g) - 0.5;
  float ribHole = 1.0 - smoothstep(0.28, 0.42, length(a * vec2(4.6, 1.0)));
  ribHole *= 1.0 - smoothstep(0.3, 0.7, fwidth(g.y));
  vec2 m = vec2(p.x * 84.0, p.y * uLength * 3.7);
  m.x += 0.5 * mod(floor(m.y), 2.0);
  vec2 b = fract(m) - 0.5;
  float meshHole = 1.0 - smoothstep(0.2, 0.4, length(b * vec2(1.0, 1.15)));
  vec2 raw = vec2(p.x * 84.0, p.y * uLength * 3.7);
  meshHole = mix(meshHole, 0.28, smoothstep(0.3, 0.75, max(fwidth(raw.x), fwidth(raw.y))));
  return max(ribHole * z.x, meshHole * z.y);
}
// Smooth (b-spline) lookup, so the shine on the rubber has no steps in it. Row 0 is the top.
float rubber(vec2 q) {
  if (q.x <= 0.0 || q.y <= 0.0 || q.x >= 1.0 || q.y >= 1.0) return 0.0;
  vec2 p = vec2(q.x, 1.0 - q.y) * uGripSize - 0.5;
  vec2 f = fract(p); p -= f;
  vec2 f2 = f * f, f3 = f2 * f;
  vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0, w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
  vec2 w3 = f3 / 6.0, w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1, g1 = w2 + w3;
  vec2 a = (p - 0.5 + w1 / g0) / uGripSize, b = (p + 1.5 + w3 / g1) / uGripSize;
  return g0.y * (g0.x * texture2D(uGripHeight, a).r + g1.x * texture2D(uGripHeight, vec2(b.x, a.y)).r)
       + g1.y * (g0.x * texture2D(uGripHeight, vec2(a.x, b.y)).r + g1.x * texture2D(uGripHeight, b).r);
}
float patchHeight(vec2 p) { return texture2D(uRelief, vec2(p.x, 1.0 - p.y)).r; }
// Height of the surface in cm.
float height(vec2 p, vec2 q, vec3 at) {
  vec3 z = zones(p);
  float soft = rubber(q);
  float bare = 1.0 - smoothstep(0.3, 0.55, soft);
  float knit = texture2D(uKnit, p * vec2(168.0, uLength * 7.2)).r;
  float fluff = z.z > 0.01 ? noise(at * 7.5) * 0.55 + noise(at * 16.0 + 7.0) * 0.45 : 0.0;
  float h = rib(p.x) * z.x * 0.1;
  h += knit * mix(0.016, 0.007, z.z) * bare;
  h += z.z * (0.055 + fluff * 0.03 * bare);
  h -= holes(p, z) * 0.028;
  float welt = 1.0 - smoothstep(0.0, 0.0032, abs(p.y - uMarks.x));
  float seam = 1.0 - smoothstep(0.0, 0.0028, abs(p.y - uMarks.w));
  h -= welt * 0.05 + seam * 0.05;
  float sewn = patchHeight(p);
  h = mix(h, 0.1 + sewn * 0.16, smoothstep(0.08, 0.4, sewn));
  h += smoothstep(0.12, 1.0, soft) * 0.13;
  return h;
}
vec3 bumped(vec3 pos, vec3 n, float face) {
  vec2 px = dFdx(vWrap), py = dFdy(vWrap), qx = dFdx(vSole), qy = dFdy(vSole);
  float h = height(vWrap, vSole, vSpot);
  vec2 dH = vec2(height(vWrap + px, vSole + qx, vSpot + dFdx(vSpot)) - h, height(vWrap + py, vSole + qy, vSpot + dFdy(vSpot)) - h);
  vec3 sx = dFdx(pos), sy = dFdy(pos);
  vec3 r1 = cross(sy, n), r2 = cross(n, sx);
  float det = dot(sx, r1) * face;
  vec3 g = sign(det) * (dH.x * r1 + dH.y * r2);
  return normalize(abs(det) * n - g);
}
`;
  shader.fragmentShader = shader.fragmentShader
    .replace("#include <common>", head)
    .replace(
      "#include <map_fragment>",
      /* glsl */ `#include <map_fragment>
  float sewnOn = smoothstep(0.08, 0.35, patchHeight(vWrap));
  vec3 zone = zones(vWrap) * (1.0 - sewnOn);
  float knit = texture2D(uKnit, vWrap * vec2(168.0, uLength * 7.2)).r;
  // the light that does not reach down into the knit
  diffuseColor.rgb *= 1.0 - zone.x * pow(1.0 - rib(vWrap.x), 1.6) * 0.3;
  diffuseColor.rgb *= 1.0 - holes(vWrap, zone) * 0.36;
  diffuseColor.rgb *= mix(0.9 + 0.13 * knit, 1.0, max(zone.z * 0.6, sewnOn));
  // a shaded edge round the patch, where it sits on the sock
  diffuseColor.rgb *= 1.0 - 0.32 * smoothstep(0.0, 0.3, texture2D(uRelief, vec2(vWrap.x, 1.0 - vWrap.y), 3.5).r) * (1.0 - sewnOn);
  vec2 gripTwo = texture2D(uGrip, vSole).rg;
  float gripOn = smoothstep(0.3, 0.7, max(gripTwo.r, gripTwo.g));
  vec2 gripFar = texture2D(uGrip, vSole, 2.5).rg;
  // a soft contact edge where the rubber meets the fabric
  diffuseColor.rgb *= 1.0 - 0.28 * max(gripFar.r, gripFar.g) * (1.0 - gripOn);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(uGripColour, uGripText, step(gripTwo.r, gripTwo.g)), gripOn);`,
    )
    .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix(mix(roughnessFactor, 0.62, sewnOn), 0.3, gripOn);")
    .replace("#include <normal_fragment_maps>", "normal = bumped(vSmooth, normal, faceDirection);")
    .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n  material.sheenColor *= 1.0 - max(gripOn, sewnOn);\n  material.specularF90 *= mix(mix(0.15, 0.5, sewnOn), 1.0, gripOn); // knit does not reflect, rubber does");
}
