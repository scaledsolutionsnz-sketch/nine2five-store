/*
  The 3D side of the sock designer. Plain three.js, no framework, loaded only
  in the browser.
*/
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { drawGrip, drawWrap, gripHeight, GRIP_UNITS, hitPicture, type Design } from "./sock-art";
import { makeKnit } from "./sock-knit";
import { buildSock, ringMarks, RIBS, sockShape, THICK, type SockShape } from "./sock-shape";

export type View = "design" | "grip";
export type Angle = "hero" | "front" | "left" | "right" | "back" | "top" | "sole" | "current";
export type Fixed = Exclude<Angle, "current">;

const PIVOT = new THREE.Vector3(12.9, 11.4, 0.2);
const SOLE_PIVOT = new THREE.Vector3(13.1, 2, 0.4);
const FOV = 26;

/* polar is the tilt from straight up, azimuth is measured the way OrbitControls does */
interface Shot { polar: number; azimuth: number; target: THREE.Vector3; fitW: number; fitH: number }
const ANGLES: Record<Fixed, Shot> = {
  hero: { polar: 1.24, azimuth: Math.PI - 0.5, target: PIVOT, fitW: 29, fitH: 30 },
  front: { polar: 1.22, azimuth: Math.PI / 2, target: PIVOT, fitW: 25, fitH: 31 },
  left: { polar: 1.36, azimuth: Math.PI - 0.12, target: PIVOT, fitW: 29, fitH: 30 },
  right: { polar: 1.36, azimuth: 0.12, target: PIVOT, fitW: 29, fitH: 30 },
  back: { polar: 1.36, azimuth: -Math.PI / 2 - 0.35, target: PIVOT, fitW: 25, fitH: 30 },
  top: { polar: 0.86, azimuth: Math.PI / 2 + 0.42, target: new THREE.Vector3(12.6, 10, 0.3), fitW: 23, fitH: 34 },
  sole: { polar: 2.98, azimuth: Math.PI, target: SOLE_PIVOT, fitW: 29.5, fitH: 15 },
};

export interface SceneEvents {
  onPick(id: string): void; // a picture on the sock was pressed
  onMove(id: string, u: number, s: number): void;
  onTurn(): void; // the person is turning the sock by hand
  onTap(u: number, s: number): void; // they tapped a spot on it
}

export class SockScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 1, 300);
  private controls: OrbitControls;
  private touch: THREE.Mesh; // a light copy of the sock, only for finding the pointer
  private key: THREE.DirectionalLight;
  private shadow: THREE.Mesh;
  private wrap = document.createElement("canvas");
  private relief = document.createElement("canvas");
  private grip = document.createElement("canvas");
  private wrapTex: THREE.CanvasTexture;
  private reliefTex: THREE.CanvasTexture;
  private gripTex: THREE.CanvasTexture;
  private heightTex: THREE.DataTexture;
  private uniforms: Record<string, THREE.IUniform>;
  private insideMat: THREE.MeshPhysicalMaterial;
  private design: Design;
  private font: string;
  private view: View = "design";
  private spin = false;
  private move: { t: number; from: { p: number; a: number; d: number; tgt: THREE.Vector3 }; to: { p: number; a: number; d: number; tgt: THREE.Vector3 } } | null = null;
  private raf = 0;
  private dirty = true;
  private room = 1; // how much of the height is clear of the buttons, set by padding on the host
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
    this.renderer.toneMapping = THREE.NoToneMapping; // keeps picked colours true
    const el = this.renderer.domElement;
    el.style.cssText = "position:absolute;inset:0;width:100%;height:100%;outline:none;touch-action:none;cursor:grab";
    el.setAttribute("aria-hidden", "true");
    host.appendChild(el);

    /* the studio: big soft boxes, plus one lamp that stays to the left of the viewer */
    let env = studio(this.renderer);
    const key = (this.key = new THREE.DirectionalLight(new THREE.Color(1, 0.98, 0.953), 0.62 * Math.PI));
    key.castShadow = true;
    key.shadow.mapSize.setScalar(small ? 1024 : 2048);
    key.shadow.radius = 16;
    key.shadow.blurSamples = small ? 10 : 20;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.08;
    Object.assign(key.shadow.camera, { left: -26, right: 26, top: 28, bottom: -26, near: 1, far: 120 });
    key.target.position.set(PIVOT.x, 0, 0);
    this.scene.add(key, key.target);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;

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

    const knit = makeKnit(this.renderer, Math.min(small ? 2048 : 4096, this.renderer.capabilities.maxTextureSize));
    this.cleanups.push(() => { knit.dispose(); env.dispose(); });

    this.uniforms = {
      uGrip: { value: this.gripTex },
      uGripHeight: { value: this.heightTex },
      uGripSize: { value: new THREE.Vector2(hw, hh) },
      uGripColour: { value: new THREE.Color(design.grip.colour) },
      uGripText: { value: new THREE.Color(design.colours.sole) },
      uRelief: { value: this.reliefTex },
      uShade: { value: knit.shade },
    };

    const cloth = {
      normalMap: knit.bumps, normalScale: new THREE.Vector2(0.8, 0.8), roughness: 0.95, sheen: 0.25, sheenRoughness: 0.8, sheenColor: new THREE.Color(1, 1, 1),
      envMap: env.texture, envMapIntensity: 1.12, specularIntensity: 0.25,
    };
    const fabric = new THREE.MeshPhysicalMaterial({ ...cloth, map: this.wrapTex, color: new THREE.Color(...COTTON) });
    fabric.onBeforeCompile = (shader) => patchFabric(shader, this.uniforms);
    const sock = new THREE.Mesh(sockGeometry(small ? buildSock(RIBS * 8, 300) : buildSock(RIBS * 14, 520)), fabric);
    sock.castShadow = sock.receiveShadow = true;
    this.scene.add(sock);
    this.touch = new THREE.Mesh(sockGeometry(sockShape()), new THREE.MeshBasicMaterial());
    this.touch.updateMatrixWorld();

    this.insideMat = new THREE.MeshPhysicalMaterial({ ...cloth, map: knit.shade, envMapIntensity: 0.6 });
    const inside = new THREE.Mesh(sockGeometry(buildSock(RIBS * 7, 160, THICK, 6), true), this.insideMat);
    inside.receiveShadow = true;
    this.scene.add(inside);

    /* phones can take the graphics card away from a page in the background, which wipes the knit and the studio */
    const restored = () => {
      env = studio(this.renderer);
      fabric.envMap = this.insideMat.envMap = env.texture;
      knit.draw();
      this.dirty = true;
    };
    el.addEventListener("webglcontextrestored", restored);
    this.cleanups.push(() => el.removeEventListener("webglcontextrestored", restored));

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
      this.events.onTurn();
    });
    this.controls.addEventListener("end", () => { el.style.cursor = "grab"; });
    this.controls.addEventListener("change", () => { this.dirty = true; });

    this.bindPictureDrag();
    this.bindTap();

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
    this.insideMat.color.set(design.colours.cuff).multiply(new THREE.Color(0.788, 0.78, 0.761));
    const wrapKey = JSON.stringify([design.colours, design.deepCuff, design.size, design.pictures.map((p) => ({ ...p, img: 0, art: 0, file: 0 }))]);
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

  private fit(a: { fitW: number; fitH: number }, aspect = this.camera.aspect, room = this.room) {
    const t = Math.tan((FOV * Math.PI) / 360);
    return Math.max(a.fitH / 2 / t / room, a.fitW / 2 / (t * aspect)) + 5;
  }

  private place(a: Shot) {
    this.controls.target.copy(a.target);
    this.camera.position.copy(a.target).add(new THREE.Vector3().setFromSphericalCoords(this.fit(a), a.polar, a.azimuth));
    this.camera.lookAt(a.target);
    this.limitZoom(a);
    this.dirty = true;
  }

  private limitZoom(a: { fitW: number; fitH: number }) {
    const d = this.fit(a);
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
      to: { p: a.polar, a: az, d: this.fit(a), tgt: a.target },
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

  /** Off when the designer sits inside a page, so the mouse wheel scrolls the page instead. */
  setWheelZoom(on: boolean) {
    this.controls.enableZoom = on;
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
    const a = ANGLES[this.view === "grip" ? "sole" : "hero"], old = this.fit(a);
    const pad = getComputedStyle(this.host), top = parseFloat(pad.paddingTop) || 0, bottom = parseFloat(pad.paddingBottom) || 0;
    this.renderer.setSize(w, h, false);
    this.room = Math.max((h - top - bottom) / h, 0.3);
    this.camera.setViewOffset(w, h, 0, (bottom - top) / 2, w, h); // the sock sits in the middle of the clear part
    const k = this.fit(a) / old;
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
    this.draw(this.camera, this.controls.target);
  };

  private draw(cam: THREE.PerspectiveCamera, target: THREE.Vector3) {
    cam.updateMatrixWorld();
    // the lamp sits high on the viewer's left, and drops below the floor when they look at the sole
    const d = cam.position.clone().sub(target).normalize();
    const lamp = this.key.position.copy(d).multiplyScalar(28).addScaledVector(new THREE.Vector3(d.z, 0, -d.x).normalize(), -34);
    lamp.y = THREE.MathUtils.lerp(-30, Math.max(34, lamp.y + 20), THREE.MathUtils.smoothstep(cam.position.y, -10, 6));
    lamp.x += PIVOT.x;
    (this.shadow.material as THREE.Material).opacity = THREE.MathUtils.smoothstep(d.y, 0, 0.22); // seen edge on, the floor shadow would be a hard line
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
      this.events.onTurn();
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

  private bindTap() {
    const el = this.renderer.domElement;
    let from: { x: number; y: number; at: number } | null = null;
    el.addEventListener("pointerdown", (e) => { from = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY, at: e.timeStamp } : null; });
    el.addEventListener("pointerup", (e) => {
      if (!from || Math.hypot(e.clientX - from.x, e.clientY - from.y) > 6 || e.timeStamp - from.at > 500) return;
      const at = this.pick(e.clientX, e.clientY);
      if (at) this.events.onTap(at.u, at.s);
    });
  }

  /* ── pictures ── */

  /** Renders one picture. With no background the canvas is see through. */
  picture(angle: Angle, width: number, height: number, background?: string): HTMLCanvasElement {
    this.paint();
    const cam = new THREE.PerspectiveCamera(FOV, width / height, 1, 300);
    const target = angle === "current" ? this.controls.target : ANGLES[angle].target;
    if (angle === "current") {
      const a = ANGLES[this.view === "grip" ? "sole" : "hero"];
      const k = this.fit(a, cam.aspect, 1) / this.fit(a);
      const off = this.camera.position.clone().sub(this.controls.target).multiplyScalar(k);
      cam.position.copy(this.controls.target).add(off);
      cam.quaternion.copy(this.camera.quaternion);
    } else {
      const a = ANGLES[angle];
      cam.position.copy(a.target).add(new THREE.Vector3().setFromSphericalCoords(this.fit(a, cam.aspect, 1), a.polar, a.azimuth));
      cam.lookAt(a.target);
    }
    const ratio = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(Math.max(1, Math.min(2, 4000 / Math.max(width, height)))); // render large, then shrink for clean edges
    this.renderer.setSize(width, height, false);
    this.shadow.visible = !!background; // no floor shadow on the white factory sheet
    this.draw(cam, target);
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
    this.draw(this.camera, this.controls.target);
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

function sockGeometry({ rows, cols, points, angles, s, sole, soleEnd, girth }: SockShape, inside = false): THREE.BufferGeometry {
  const n = (rows + 1) * (cols + 1);
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), knit = new Float32Array(n * 2), onSole = new Float32Array(n * 2);
  const mouldW = soleEnd; // cm covered by the mould artwork, margin included
  const mouldH = (mouldW * GRIP_UNITS.h) / GRIP_UNITS.w;
  const mid = soleEnd * 0.5 - 1.4; // a little back, so the grip reaches right under the heel
  for (let r = 0, i = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++, i++) {
      const u = c / cols;
      pos.set(points[r][c], i * 3);
      uv.set([u, 1 - s[r]], i * 2);
      knit.set([angles[r][c] / (Math.PI * 2) + 0.5, s[r]], i * 2);
      // Seen from below with the toe at the left, so the text reads the right way up.
      onSole.set([0.5 - (sole[r] - mid) / mouldW, 0.5 + ((0.5 - u) * girth[r]) / mouldH], i * 2);
    }
  const index = new Uint32Array(rows * cols * 6);
  for (let r = 0, i = 0; r < rows; r++)
    for (let c = 0; c < cols; c++, i += 6) {
      const a = r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1;
      index.set(inside ? [a, b, d, b, e, d] : [a, d, b, b, d, e], i);
    }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setAttribute("uv1", new THREE.BufferAttribute(knit, 2));
  geo.setAttribute("aSole", new THREE.BufferAttribute(onSole, 2));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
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
  if (!inside) for (let c = 0; c <= cols; c++) nor.setXYZ(rows * (cols + 1) + c, 1, 0, 0); // the tip of the toe is one point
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
  const cx = 13;
  const side: Array<[number, number]> = [], other: Array<[number, number]> = [];
  for (let r = Math.round(ringMarks()[6] * rows); r <= rows; r++) {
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
  m.position.set(cx, -0.1, 0);
  return m;
}

/* ───────────────────────── fabric ───────────────────────── */

const COTTON = [0.965, 0.961, 0.949] as const; // clean white cotton is a touch warm

/** Soft boxes for soft fabric light. */
function studio(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const room = new THREE.Scene();
  room.background = new THREE.Color(0.36, 0.36, 0.365);
  for (const [x, y, z, w, h, bright] of [[-6, 7, 5, 7, 6, 2.1], [7, 4, -5, 4, 7, 1.3], [0, -8, 2, 6, 4, 0.75]]) {
    const box = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(bright, bright, bright), side: THREE.DoubleSide }));
    box.position.set(x, y, z);
    box.lookAt(0, 0, 0);
    room.add(box);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, 0.035);
  pmrem.dispose();
  room.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose(); } });
  return env;
}

/** Puts the design on the cotton: colours and stitched pictures, sewn patches, and the rubber grip. */
function patchFabric(shader: THREE.WebGLProgramParametersWithUniforms, uniforms: Record<string, THREE.IUniform>) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>
attribute vec2 aSole;
uniform sampler2D uRelief;
uniform sampler2D uGripHeight;
varying vec2 vSole;
varying vec2 vWrap;
varying vec3 vSmooth;`)
    .replace("#include <uv_vertex>", "#include <uv_vertex>\nvSole = aSole;\nvWrap = vec2(uv.x, 1.0 - uv.y);\nvSmooth = (modelViewMatrix * vec4(position, 1.0)).xyz;")
    // patches and rubber really do stand off the sock, so they show along its edges
    .replace("#include <begin_vertex>", `#include <begin_vertex>
float raised = 0.05 * smoothstep(0.08, 0.35, texture2D(uRelief, uv).r);
if (aSole.x > 0.0 && aSole.y > 0.0 && aSole.x < 1.0 && aSole.y < 1.0) raised += 0.1 * smoothstep(0.25, 0.9, texture2D(uGripHeight, vec2(aSole.x, 1.0 - aSole.y)).r);
transformed += normal * raised;`);

  const head = /* glsl */ `
#include <common>
varying vec2 vSole;
varying vec2 vWrap;
varying vec3 vSmooth;
uniform sampler2D uGrip;
uniform sampler2D uShade;
uniform sampler2D uRelief;
uniform sampler2D uGripHeight;
uniform vec2 uGripSize;
uniform vec3 uGripColour;
uniform vec3 uGripText;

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
// How far patches and rubber stand up, in cm.
float height(vec2 p, vec2 q) {
  float sewn = patchHeight(p);
  return smoothstep(0.08, 0.4, sewn) * (0.1 + sewn * 0.16) + smoothstep(0.1, 1.0, rubber(q)) * 0.17;
}
vec3 bumped(vec3 pos, vec3 n, float face) {
  float h = height(vWrap, vSole);
  vec2 dH = vec2(height(vWrap + dFdx(vWrap), vSole + dFdx(vSole)) - h, height(vWrap + dFdy(vWrap), vSole + dFdy(vSole)) - h);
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
  diffuseColor.rgb *= mix(texture2D(uShade, vNormalMapUv).rgb, vec3(0.97), sewnOn);
  // a shaded edge round the patch, where it sits on the sock
  diffuseColor.rgb *= 1.0 - 0.32 * smoothstep(0.0, 0.3, texture2D(uRelief, vec2(vWrap.x, 1.0 - vWrap.y), 3.5).r) * (1.0 - sewnOn);
  vec2 gripTwo = texture2D(uGrip, vSole).rg;
  float gripOn = smoothstep(0.3, 0.7, max(gripTwo.r, gripTwo.g));
  vec2 gripFar = texture2D(uGrip, vSole, 2.5).rg;
  // a soft contact edge where the rubber meets the fabric
  diffuseColor.rgb *= 1.0 - 0.42 * max(gripFar.r, gripFar.g) * (1.0 - gripOn);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(uGripColour, uGripText, step(gripTwo.r, gripTwo.g)), gripOn);`,
    )
    .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix(mix(roughnessFactor, 0.62, sewnOn), 0.26, gripOn);")
    .replace("#include <normal_fragment_maps>", /* glsl */ `
  vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0;
  mapN.xy *= normalScale * (1.0 - max(gripOn, sewnOn));
  normal = bumped(vSmooth, normalize(tbn * mapN), faceDirection);`)
    .replace("#include <lights_physical_fragment>", /* glsl */ `#include <lights_physical_fragment>
  // the pale haze on white cotton would turn black into grey, so dark yarn gets less of it
  float pale = smoothstep(0.0, 0.4, dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)));
  material.sheenColor *= (1.0 - max(gripOn, sewnOn)) * mix(0.42, 1.0, pale);
  material.specularColor *= mix(0.6, 1.0, pale);
  material.specularColor = mix(material.specularColor, vec3(0.045), gripOn); // rubber shines, cotton does not
  material.specularF90 = mix(material.specularF90, 1.0, gripOn);`);
}
