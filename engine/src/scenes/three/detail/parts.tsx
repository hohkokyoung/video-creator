import React, { useLayoutEffect, useMemo } from "react";
import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DodecahedronGeometry,
  Euler,
  InstancedMesh,
  Matrix4,
  MeshStandardMaterial,
  NormalBlending,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";
import { hash } from "../kit";

// The detailed sets are made of thousands of small parts. Drawing each as its own mesh would be slow, so a
// set fills a Parts list every frame (worked out only from the frame number) and PartsView draws each shape
// in one go.

type Shape = "box" | "cyl" | "blob" | "glass";
type Inst = { m: Matrix4; c: string };
export type R3 = [number, number, number];

const P = new Vector3();
const Q = new Quaternion();
const S = new Vector3();
const E = new Euler();

export class Parts {
  list: Record<Shape, Inst[]> = { box: [], cyl: [], blob: [], glass: [] };
  private cur = new Matrix4();
  // How far apart the parts being added have come, in metres: a wall or car in one piece is 0.
  private loose = 0;
  private n = 0;

  // Everything added inside fn is moved and turned together.
  at(pos: R3, rot: R3, fn: () => void, scale = 1) {
    const before = this.cur;
    this.cur = before.clone().multiply(new Matrix4().compose(P.set(...pos), Q.setFromEuler(E.set(...rot)), S.set(scale, scale, scale)));
    fn();
    this.cur = before;
  }

  // Everything added inside fn drifts apart by about `amount` metres.
  apart(amount: number, seed: number, fn: () => void) {
    const [l, n] = [this.loose, this.n];
    this.loose = Math.max(0, amount);
    this.n = seed * 97;
    fn();
    this.loose = l;
    this.n = n;
  }

  private add(shape: Shape, size: R3, pos: R3, rot: R3, c: string) {
    let [x, y, z] = pos;
    let [a, b, g] = rot;
    if (this.loose > 0) {
      const k = this.n++;
      const r = (i: number) => hash(k * 3.1 + i) - 0.5;
      x += r(1) * 2 * this.loose;
      y += r(2) * 1.4 * this.loose;
      z += r(3) * 2 * this.loose;
      a += r(4) * 3 * this.loose;
      b += r(5) * 3 * this.loose;
      g += r(6) * 3 * this.loose;
    }
    const m = new Matrix4().compose(P.set(x, y, z), Q.setFromEuler(E.set(a, b, g)), S.set(...size));
    this.list[shape].push({ m: m.premultiply(this.cur), c });
  }

  // A box by its width, height, depth and centre.
  box(w: number, h: number, d: number, x: number, y: number, z: number, c: string, rot: R3 = [0, 0, 0]) {
    this.add("box", [w, h, d], [x, y, z], rot, c);
  }
  // An upright cylinder by radius and height.
  cyl(r: number, h: number, x: number, y: number, z: number, c: string, rot: R3 = [0, 0, 0]) {
    this.add("cyl", [r, h, r], [x, y, z], rot, c);
  }
  blob(r: number | R3, x: number, y: number, z: number, c: string, rot: R3 = [0, 0, 0]) {
    this.add("blob", typeof r === "number" ? [r, r, r] : r, [x, y, z], rot, c);
  }
  glass(w: number, h: number, d: number, x: number, y: number, z: number, c = "#a9d3e6", rot: R3 = [0, 0, 0]) {
    this.add("glass", [w, h, d], [x, y, z], rot, c);
  }
}

const geometries = {
  box: () => new BoxGeometry(1, 1, 1),
  cyl: () => new CylinderGeometry(1, 1, 1, 10),
  blob: () => new DodecahedronGeometry(1, 0),
  glass: () => new BoxGeometry(1, 1, 1),
};

const color = new Color();

const ShapeView: React.FC<{ shape: Shape; items: Inst[]; max: number }> = ({ shape, items, max }) => {
  const mesh = useMemo(() => {
    const mat =
      shape === "glass"
        ? new MeshStandardMaterial({ roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.5, depthWrite: false })
        : new MeshStandardMaterial({ roughness: 0.85, flatShading: shape === "blob" });
    const m = new InstancedMesh(geometries[shape](), mat, max);
    m.castShadow = shape !== "glass";
    m.receiveShadow = shape !== "glass";
    m.frustumCulled = false;
    return m;
  }, [shape, max]);
  useLayoutEffect(() => {
    if (items.length > max) throw new Error(`Too many ${shape} parts: ${items.length} (room for ${max})`);
    items.forEach((it, i) => {
      mesh.setMatrixAt(i, it.m);
      mesh.setColorAt(i, color.set(it.c));
    });
    mesh.count = items.length;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }, [mesh, items, max, shape]);
  return <primitive object={mesh} />;
};

export const PartsView: React.FC<{ parts: Parts }> = ({ parts }) => (
  <>
    <ShapeView shape="box" items={parts.list.box} max={40000} />
    <ShapeView shape="cyl" items={parts.list.cyl} max={2500} />
    <ShapeView shape="blob" items={parts.list.blob} max={2500} />
    <ShapeView shape="glass" items={parts.list.glass} max={9000} />
  </>
);

// Soft round puffs that always face the camera: dust and smoke, with no hard edges.
export type Puff = { x: number; y: number; z: number; r: number; a: number; c: string };

export const PuffsView: React.FC<{ puffs: Puff[]; fov: number; glow?: boolean }> = ({ puffs, fov, glow }) => {
  const MAX = 1500;
  const { geo, mat } = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(MAX * 3), 3));
    g.setAttribute("tint", new BufferAttribute(new Float32Array(MAX * 4), 4));
    g.setAttribute("radius", new BufferAttribute(new Float32Array(MAX), 1));
    const m = new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: glow ? AdditiveBlending : NormalBlending,
      uniforms: { px: { value: 1 } },
      vertexShader: `attribute vec4 tint; attribute float radius; varying vec4 vTint; uniform float px;
        void main() { vTint = tint; vec4 mv = modelViewMatrix * vec4(position, 1.0);
          // A puff right at the lens would fill the screen, so it fades out there.
          vTint.a *= smoothstep(1.0, 4.0, -mv.z);
          gl_PointSize = min(radius * px / max(0.1, -mv.z), 900.0); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec4 vTint;
        void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = 1.0 - smoothstep(0.15, 1.0, d);
          gl_FragColor = vec4(vTint.rgb, vTint.a * a);
          #include <colorspace_fragment>
        }`,
    });
    return { geo: g, mat: m };
  }, [glow]);
  useLayoutEffect(() => {
    const pos = geo.attributes.position as BufferAttribute;
    const tint = geo.attributes.tint as BufferAttribute;
    const rad = geo.attributes.radius as BufferAttribute;
    const n = Math.min(MAX, puffs.length);
    for (let i = 0; i < n; i++) {
      const p = puffs[i];
      color.set(p.c);
      pos.setXYZ(i, p.x, p.y, p.z);
      tint.setXYZW(i, color.r, color.g, color.b, p.a);
      rad.setX(i, p.r * 2);
    }
    geo.setDrawRange(0, n);
    pos.needsUpdate = tint.needsUpdate = rad.needsUpdate = true;
    mat.uniforms.px.value = 1920 / (2 * Math.tan((fov * Math.PI) / 360));
  }, [geo, mat, puffs, fov]);
  return <points geometry={geo} material={mat} frustumCulled={false} />;
};
