/*
  The 3D side of the sock designer. Plain three.js, no framework, loaded only
  in the browser.
*/
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { drawGrip, drawWrap, gripHeight, GRIP_UNITS, hitLogo, type Design } from "./sock-art";
import { sockShape } from "./sock-shape";

export type View = "design" | "grip";
export type Angle = "left" | "right" | "back" | "sole" | "current";

const RIBS = 46;
const PIVOT = new THREE.Vector3(11.9, 11.9, 0);
const SOLE_PIVOT = new THREE.Vector3(12.3, 2.5, 0);
const FOV = 26;

/* polar is the tilt from straight up, azimuth is measured the way OrbitControls does */
const ANGLES: Record<Exclude<Angle, "current">, { polar: number; azimuth: number; target: THREE.Vector3; fitW: number; fitH: number }> = {
  left: { polar: 1.33, azimuth: Math.PI - 0.28, target: PIVOT, fitW: 28.5, fitH: 32 },
  right: { polar: 1.33, azimuth: 0.28, target: PIVOT, fitW: 28.5, fitH: 32 },
  back: { polar: 1.36, azimuth: -Math.PI / 2 - 0.35, target: PIVOT, fitW: 28.5, fitH: 32 },
  sole: { polar: 2.98, azimuth: Math.PI, target: SOLE_PIVOT, fitW: 28.5, fitH: 15 },
};

export interface SceneEvents {
  onLogoMove(u: number, s: number): void;
  onSpin(): void; // the person turned the sock by hand
}

export class SockScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 1, 300);
  private controls: OrbitControls;
  private sock: THREE.Mesh;
  private lights = new THREE.Group();
  private shadow: THREE.Mesh;
  private wrap = document.createElement("canvas");
  private grip = document.createElement("canvas");
  private wrapTex: THREE.CanvasTexture;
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
  private drag: { du: number; ds: number; mirror: boolean } | null = null;
  private wrapKey = "";
  private gripKey = "";
  private wrapPending = false;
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
    this.scene.environmentIntensity = 0.3;
    room.dispose();
    pmrem.dispose();
    this.cleanups.push(() => env.dispose());

    /* studio lights that follow the camera, so the sole is lit as well as the leg */
    const key = new THREE.DirectionalLight(0xffffff, 1.75);
    key.position.set(-13, 13, 20);
    const fill = new THREE.DirectionalLight(0xffffff, 0.42);
    fill.position.set(18, 2, 14);
    const rim = new THREE.DirectionalLight(0xffffff, 0.7);
    rim.position.set(6, 14, -20);
    for (const l of [key, fill, rim]) this.lights.add(l, l.target);
    this.scene.add(this.lights);

    this.wrap.width = small ? 1024 : 2048;
    this.wrap.height = small ? 1536 : 3072;
    this.grip.width = small ? 1600 : 2560;
    this.grip.height = Math.round((this.grip.width * GRIP_UNITS.h) / GRIP_UNITS.w);
    const aniso = this.renderer.capabilities.getMaxAnisotropy();
    this.wrapTex = new THREE.CanvasTexture(this.wrap);
    this.wrapTex.colorSpace = THREE.SRGBColorSpace;
    this.wrapTex.anisotropy = aniso;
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
      uGripColour: { value: new THREE.Color(design.colours.grip) },
      uKnit: { value: knit },
      uMarks: { value: new THREE.Vector4(marks.cuff, marks.ribEnd, marks.heelEnd, marks.toe) },
      uLength: { value: length },
    };

    const geo = sockGeometry();
    const fabric = new THREE.MeshPhysicalMaterial({ color: 0xf1f1f1, map: this.wrapTex, roughness: 0.94, sheen: 0.1, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xffffff) });
    fabric.onBeforeCompile = (shader) => patchFabric(shader, this.uniforms);
    this.sock = new THREE.Mesh(geo, fabric);
    this.scene.add(this.sock);

    this.insideMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide });
    this.scene.add(new THREE.Mesh(geo, this.insideMat));
    this.liningMat = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide, vertexColors: true });
    const lining = new THREE.Mesh(liningGeometry(), this.liningMat);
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

    this.bindLogoDrag();

    const ro = new ResizeObserver(() => this.resize());
    ro.observe(host);
    const io = new IntersectionObserver(([e]) => { this.visible = e.isIntersecting; if (this.visible) this.dirty = true; });
    io.observe(host);
    this.cleanups.push(() => { ro.disconnect(); io.disconnect(); });

    this.update(design);
    this.resize();
    this.place("left");
    this.raf = requestAnimationFrame(this.tick);
  }

  /* ── design ── */

  update(design: Design) {
    this.design = design;
    this.uniforms.uGripColour.value.set(design.colours.grip);
    this.liningMat.color.set(design.colours.cuff);
    this.insideMat.color.set(design.colours.body).multiplyScalar(0.16);
    const { grip: _grip, ...knitted } = design.colours;
    void _grip;
    const l = design.logo;
    const wrapKey = JSON.stringify([knitted, design.stripes, l && [l.img.src.length, l.file.name, l.file.size, l.u, l.s, l.width, l.rotate, l.both]]);
    if (wrapKey !== this.wrapKey) {
      this.wrapKey = wrapKey;
      this.wrapPending = true; // painted once per frame, however fast the slider moves
    }
    const gripKey = JSON.stringify([design.pattern, design.patternSize, design.soleText]);
    if (gripKey !== this.gripKey) {
      this.gripKey = gripKey;
      drawGrip(this.grip, design, "#ffffff", this.font);
      this.gripTex.needsUpdate = true;
      const size = this.uniforms.uGripSize.value as THREE.Vector2;
      (this.heightTex.image.data as Uint8Array).set(gripHeight(this.grip, size.x).data.subarray(0, size.x * size.y));
      this.heightTex.needsUpdate = true;
    }
    this.dirty = true;
  }

  private paintWrap() {
    this.wrapPending = false;
    drawWrap(this.wrap.getContext("2d")!, this.wrap.width, this.wrap.height, this.design);
    this.wrapTex.needsUpdate = true;
  }

  /* ── camera ── */

  private fit(a: { fitW: number; fitH: number }, aspect: number) {
    const t = Math.tan((FOV * Math.PI) / 360);
    return Math.max(a.fitH / 2 / t, a.fitW / 2 / (t * aspect)) + 5;
  }

  private place(angle: Exclude<Angle, "current">) {
    const a = ANGLES[angle];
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

  setView(view: View) {
    if (view === this.view && view === "grip") return;
    this.view = view;
    this.controls.autoRotate = this.spin && view === "design";
    this.glide(view === "grip" ? "sole" : "left");
  }

  /** Swings the camera round to a set angle. */
  glide(angle: Exclude<Angle, "current">) {
    const a = ANGLES[angle];
    if (this.calm) { this.place(angle); return; }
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
    const a = ANGLES[this.view === "grip" ? "sole" : "left"];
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
      if (m.t === 1) { this.move = null; this.limitZoom(ANGLES[this.view === "grip" ? "sole" : "left"]); }
      this.dirty = true;
    } else {
      this.controls.update(dt); // marks the frame dirty itself when something moved
    }
    if (this.wrapPending) { this.paintWrap(); this.dirty = true; }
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

  /* ── dragging the logo on the sock ── */

  private ray = new THREE.Raycaster();

  /** Where on the sock a screen point lands. */
  pick(clientX: number, clientY: number): { u: number; s: number } | null {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, 1 - ((clientY - r.top) / r.height) * 2), this.camera);
    const hit = this.ray.intersectObject(this.sock, false)[0];
    return hit?.uv ? { u: hit.uv.x, s: 1 - hit.uv.y } : null;
  }

  private bindLogoDrag() {
    const el = this.renderer.domElement;
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      const at = this.pick(e.clientX, e.clientY);
      const l = this.design.logo;
      const hit = at && hitLogo(l, at.u, at.s);
      if (!at || !l || !hit) return;
      e.stopImmediatePropagation(); // keep the sock still while the logo moves
      el.setPointerCapture(e.pointerId);
      const mirror = hit === "mirror";
      this.drag = { du: (mirror ? 1 - at.u : at.u) - l.u, ds: at.s - l.s, mirror };
      this.move = null;
      el.style.cursor = "move";
      if (this.spin) this.events.onSpin();
    };
    const move = (e: PointerEvent) => {
      if (!this.drag) {
        if (e.pointerType === "mouse" && !e.buttons && this.design.logo) {
          const at = this.pick(e.clientX, e.clientY);
          el.style.cursor = at && hitLogo(this.design.logo, at.u, at.s) ? "move" : "grab";
        }
        return;
      }
      const at = this.pick(e.clientX, e.clientY);
      if (!at) return;
      const u = (this.drag.mirror ? 1 - at.u : at.u) - this.drag.du;
      this.events.onLogoMove(((u % 1) + 1) % 1, THREE.MathUtils.clamp(at.s - this.drag.ds, 0.03, 0.95));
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
    if (this.wrapPending) this.paintWrap();
    const cam = new THREE.PerspectiveCamera(FOV, width / height, 1, 300);
    if (angle === "current") {
      const a = ANGLES[this.view === "grip" ? "sole" : "left"];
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
    this.wrapTex.dispose();
    this.gripTex.dispose();
    this.heightTex.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

/* ───────────────────────── geometry ───────────────────────── */

function sockGeometry(): THREE.BufferGeometry {
  const { rows, cols, points, s, sole, soleEnd, girth } = sockShape();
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
  for (let i = 1; i <= 8; i++) steps.push({ inset: T * 2 + i * 0.02, y: -i * 0.7, shade: Math.max(0.75 - i * 0.085, 0.1) });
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

function floorShadow(): THREE.Mesh {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.scale(1, 0.5);
  const g = ctx.createRadialGradient(256, 256, 20, 256, 256, 250);
  g.addColorStop(0, "rgba(0,0,0,0.6)");
  g.addColorStop(0.55, "rgba(0,0,0,0.26)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(33, 15),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, toneMapped: false }),
  );
  m.rotation.x = -Math.PI / 2; // one sided, so it vanishes when you look from below
  m.position.set(12.4, -0.12, 0);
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
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", "#include <common>\nattribute vec2 aSole;\nvarying vec2 vSole;\nvarying vec2 vWrap;")
    .replace("#include <uv_vertex>", "#include <uv_vertex>\nvSole = aSole;\nvWrap = vec2(uv.x, 1.0 - uv.y);");

  const head = /* glsl */ `
#include <common>
varying vec2 vSole;
varying vec2 vWrap;
uniform sampler2D uGrip;
uniform sampler2D uKnit;
uniform sampler2D uGripHeight;
uniform vec2 uGripSize;
uniform vec3 uGripColour;
uniform vec4 uMarks; // cuff, end of ribs, end of heel, toe
uniform float uLength;

// 1 on top of a rib, 0 in the groove. w is how strong the ribbing is here.
vec2 ribs(vec2 p) {
  float leg = 1.0 - smoothstep(uMarks.y - 0.012, uMarks.y + 0.012, p.y);
  float mid = mix(uMarks.z, uMarks.w, 0.32);
  float top = smoothstep(0.2, 0.235, abs(p.x - 0.5));
  float arch = smoothstep(0.052, 0.04, abs(p.y - mid)) * top * 0.55;
  float w = max(leg, arch);
  float r = 0.5 + 0.5 * cos(p.x * 6.2831853 * ${RIBS.toFixed(1)});
  return vec2(pow(r, 0.55), w);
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
// Height of the surface in cm.
float height(vec2 p, vec2 q) {
  vec2 r = ribs(p);
  float h = r.x * r.y * 0.075;
  float soft = rubber(q);
  h += texture2D(uKnit, p * vec2(170.0, uLength * 7.2)).r * 0.017 * (1.0 - smoothstep(0.3, 0.55, soft));
  float groove = 1.0 - smoothstep(0.0, 0.0035, abs(p.y - uMarks.x));
  h -= groove * 0.05;
  h += smoothstep(0.12, 1.0, soft) * 0.13;
  return h;
}
vec3 bumped(vec3 pos, vec3 n, float face) {
  vec2 px = dFdx(vWrap), py = dFdy(vWrap), qx = dFdx(vSole), qy = dFdy(vSole);
  float h = height(vWrap, vSole);
  vec2 dH = vec2(height(vWrap + px, vSole + qx) - h, height(vWrap + py, vSole + qy) - h);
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
  vec2 rb = ribs(vWrap);
  float knit = texture2D(uKnit, vWrap * vec2(170.0, uLength * 7.2)).r;
  diffuseColor.rgb *= 1.0 - rb.y * (1.0 - rb.x) * 0.3;
  diffuseColor.rgb *= 0.86 + 0.2 * knit;
  float gripRaw = texture2D(uGrip, vSole).a;
  float gripOn = smoothstep(0.3, 0.7, gripRaw);
  // a soft contact edge where the rubber meets the fabric
  diffuseColor.rgb *= 1.0 - 0.28 * texture2D(uGrip, vSole, 2.5).a * (1.0 - gripOn);
  diffuseColor.rgb = mix(diffuseColor.rgb, uGripColour, gripOn);`,
    )
    .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.3, gripOn);")
    .replace("#include <normal_fragment_maps>", "normal = bumped(-vViewPosition, normal, faceDirection);")
    .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n  material.sheenColor *= 1.0 - gripOn;\n  material.specularF90 *= mix(0.15, 1.0, gripOn); // knit does not reflect, rubber does");
}
