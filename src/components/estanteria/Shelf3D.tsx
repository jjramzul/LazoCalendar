"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { buildShelf, R, type Built } from "@/lib/estanteria/shelfBuild";
import { BASE_Y } from "@/lib/estanteria/art";

/** Recuadro de la habitación (390 x 844) que ocupa el canvas. 1 unidad 3D = 1 px de la habitación. */
export const BOX = { x: 60, y: 170, w: 270, h: 620 };

type Props = {
  gifts: number; overrides: Record<string, string>; editing: boolean; paused?: boolean;
  onGift: (index: number, x: number, y: number) => void;
  onSlot: (slot: string, kind: string | null) => void;
  onGiftEdit?: (index: number) => void;
  onEmpty: () => void;
};

export default function Shelf3D({ gifts, overrides, editing, paused = false, onGift, onSlot, onGiftEdit, onEmpty }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ rebuild: () => void } | null>(null);
  const cb = useRef({ onGift, onSlot, onGiftEdit, onEmpty });
  const cur = useRef({ gifts, overrides, editing, paused });
  useEffect(() => { cb.current = { onGift, onSlot, onGiftEdit, onEmpty }; cur.current.editing = editing; cur.current.paused = paused; }, [onGift, onSlot, onGiftEdit, onEmpty, editing, paused]);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "width:100%;height:100%;display:block";
    el.appendChild(canvas);
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(3, Math.max(2, window.devicePixelRatio || 1)));
    const scene = new THREE.Scene();
    const E = Math.asin(0.15), cos = Math.cos(E);
    const cam = new THREE.OrthographicCamera(-BOX.w / 2, BOX.w / 2, BOX.h / 2, -BOX.h / 2, 300, 1500);
    const ty = (BASE_Y - (BOX.y + BOX.h / 2)) / cos;
    cam.position.set(0, ty + Math.sin(E) * 900, cos * 900);
    cam.lookAt(0, ty, 0);
    const d1 = new THREE.DirectionalLight(0xffffff, 2.2); d1.position.set(-120, 260, 320);
    const d2 = new THREE.DirectionalLight(0xffd9a8, 0.8); d2.position.set(220, 80, 140);
    scene.add(new THREE.AmbientLight(0xfff4e6, 1.5), d1, d2);

    let built: Built | null = null, rot = 0.6, vel = 0.035, raf = 0, alive = true, visible = true;
    const mount = () => {
      if (built) { scene.remove(built.group); built.dispose(); }
      built = buildShelf(cur.current.gifts, cur.current.overrides); built.group.rotation.y = rot; scene.add(built.group);
    };
    mount();
    api.current = { rebuild: mount };

    const resize = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0) renderer.setSize(r.width, r.height, false);
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(el);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; }); io.observe(el);

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) vel = 0;
    let drag = false, lastX = 0, moved = 0, t0 = 0, lastT = 0, idleAt = performance.now();
    const loop = () => {
      if (!alive) return;
      raf = requestAnimationFrame(loop);
      if (!visible) return;
      if (!drag) { rot += vel; vel *= 0.94; if (Math.abs(vel) < 0.0004) vel = 0; if (!reduce && !cur.current.editing && !cur.current.paused) { const k = Math.max(0, Math.min(1, (performance.now() - idleAt - 3000) / 1500)); rot += 0.0009 * k; } }
      if (built) built.group.rotation.y = rot;
      renderer.render(scene, cam);
    };
    loop();

    const toScene = (ev: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return { nx: ((ev.clientX - r.left) / r.width) * 2 - 1, ny: -(((ev.clientY - r.top) / r.height) * 2 - 1), k: BOX.w / r.width };
    };
    const slotOf = (o: THREE.Object3D | null) => { while (o && o.userData.slot === undefined) o = o.parent; return o ? (o.userData.slot as string) : null; };
    const down = (ev: PointerEvent) => {
      if (cur.current.editing && built) {
        const { nx, ny } = toScene(ev), ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2(nx, ny), cam);
        if (!ray.intersectObject(built.group, true).length) {
          // fuera de la estantería: el toque es para el objeto de decoración que quede debajo
          const tgt = document.elementsFromPoint(ev.clientX, ev.clientY).map((e) => e.closest("[data-lz-item]")).find(Boolean);
          if (tgt) tgt.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, clientX: ev.clientX, clientY: ev.clientY, pointerId: ev.pointerId, pointerType: ev.pointerType, isPrimary: ev.isPrimary, button: ev.button, buttons: ev.buttons }));
          else {
            const gar = document.elementsFromPoint(ev.clientX, ev.clientY).map((e) => e.closest("[data-lz-garland]")).find(Boolean);
            if (gar) gar.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
            else cb.current.onEmpty();
          }
          return;
        }
      }
      drag = true; lastX = ev.clientX; moved = 0; t0 = performance.now(); lastT = t0; vel = 0; idleAt = t0;
      canvas.setPointerCapture(ev.pointerId);
    };
    const move = (ev: PointerEvent) => {
      if (!drag) return;
      const r = el.getBoundingClientRect(), dx = ev.clientX - lastX, k = BOX.w / r.width;
      const d = (dx * k) / R * 1.0; rot += d; moved += Math.abs(dx);
      const now = performance.now(), dt = Math.max(8, now - lastT);
      vel = (d / dt) * 16; lastX = ev.clientX; lastT = now; idleAt = now;
    };
    const up = (ev: PointerEvent) => {
      if (!drag) return;
      drag = false; idleAt = performance.now();
      if (performance.now() - lastT > 90) vel = 0;
      if (moved < 7 && performance.now() - t0 < 400 && built && cur.current.editing) {
        const { nx, ny } = toScene(ev), ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2(nx, ny), cam);
        const first = ray.intersectObject(built.group, true)[0], sid = first ? slotOf(first.object) : null, info = sid ? built.slotInfo.get(sid) : null;
        if (sid && info && !info.gift) cb.current.onSlot(sid, info.kind);
        else if (sid && info?.gift && cb.current.onGiftEdit) {
          let o: THREE.Object3D | null = first.object;
          while (o && o.userData.index === undefined) o = o.parent;
          if (o) cb.current.onGiftEdit(o.userData.index as number); else cb.current.onEmpty();
        } else cb.current.onEmpty();
      } else if (moved < 7 && performance.now() - t0 < 400 && built) {
        const { nx, ny } = toScene(ev), ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2(nx, ny), cam);
        const hit = ray.intersectObjects(built.gifts, true)[0];
        if (hit) {
          let o: THREE.Object3D | null = hit.object;
          while (o && o.userData.index === undefined) o = o.parent;
          if (o) {
            const p = new THREE.Vector3(); o.getWorldPosition(p); p.y += 30; p.project(cam);
            cb.current.onGift(o.userData.index as number, BOX.x + ((p.x + 1) / 2) * BOX.w, BOX.y + ((1 - p.y) / 2) * BOX.h);
          }
        }
      }
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", up);
    const stuck = () => { if (drag) { drag = false; idleAt = performance.now(); } };
    canvas.addEventListener("lostpointercapture", stuck);
    window.addEventListener("blur", stuck);

    return () => {
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up); canvas.removeEventListener("pointercancel", up);
      canvas.removeEventListener("lostpointercapture", stuck); window.removeEventListener("blur", stuck);
      if (built) built.dispose();
      renderer.dispose(); canvas.remove(); api.current = null;
    };
  }, []);

  useEffect(() => { cur.current.gifts = gifts; cur.current.overrides = overrides; api.current?.rebuild(); }, [gifts, overrides]);

  return (
    <div
      ref={host}
      aria-label="Estantería giratoria de regalos"
      style={{
        position: "absolute", left: `${(BOX.x / 390) * 100}%`, top: `${(BOX.y / 844) * 100}%`,
        width: `${(BOX.w / 390) * 100}%`, height: `${(BOX.h / 844) * 100}%`,
        pointerEvents: "auto", touchAction: "none", cursor: "grab",
      }}
    />
  );
}
