// Story tree: Quaternius "Trees" (CC0, see ASSETS.md). Growth = model swap + scale per stage.
// Each story is a small light in the canopy: amber personal, green world, grey translucent held for review.
import { Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, useGLTF } from "@react-three/drei";
import { useReducedMotion } from "motion/react";
import * as THREE from "three";
import type { Stage } from "@/api";
import URL from "@/assets/trees.glb?url";

export type LeafKind = "personal" | "world" | "held";
export interface LeafSpec { id: number; kind: LeafKind }

const MODEL: Record<Stage, { node: string; size: number }> = {
  seed: { node: "NormalTree_5", size: 1.2 },
  sprout: { node: "NormalTree_5", size: 1.7 },
  sapling: { node: "NormalTree_5", size: 2.4 },
  young_tree: { node: "NormalTree_4", size: 3.1 },
  tree: { node: "NormalTree_2", size: 3.7 },
  ancient: { node: "NormalTree_1", size: 4.3 },
};
const COLOR: Record<LeafKind, string> = { personal: "#F2A54A", world: "#8BE08B", held: "#9aa09c" };

const hash = (n: number) => {
  let h = (n * 2654435761) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 2246822519) >>> 0; h ^= h >>> 13;
  return h >>> 0;
};

/** Clone one tree from the pack, stand it up, put its base at the origin and scale to `size` units tall. */
function useTree(stage: Stage) {
  const { nodes } = useGLTF(URL);
  return useMemo(() => {
    const { node, size } = MODEL[stage];
    const src = nodes[node];
    const obj = src.clone(true);
    obj.position.set(0, 0, 0);
    obj.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(obj);
    const dim = box.getSize(new THREE.Vector3());
    if (dim.z > dim.y * 1.2) { obj.rotation.x = -Math.PI / 2; obj.updateMatrixWorld(true); box = new THREE.Box3().setFromObject(obj); }
    const h = box.max.y - box.min.y;
    const k = size / h;
    obj.scale.multiplyScalar(k);
    obj.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(obj);
    const c = box.getCenter(new THREE.Vector3());
    obj.position.set(-c.x, -box.min.y, -c.z);
    obj.updateMatrixWorld(true);
    obj.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; } });

    // candidate positions for story lights: vertices on the outside of the canopy
    let leaves: THREE.Mesh | null = null;
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh && !leaves && [m.material].flat().some((mat) => /leaf|leaves/i.test(mat.name))) leaves = m;
    });
    const spots: THREE.Vector3[] = [];
    if (leaves) {
      const lm = leaves as THREE.Mesh;
      const pos = lm.geometry.attributes.position;
      const centre = new THREE.Box3().setFromObject(lm).getCenter(new THREE.Vector3());
      const step = Math.max(1, Math.floor(pos.count / 400));
      for (let i = 0; i < pos.count; i += step) {
        const v = new THREE.Vector3().fromBufferAttribute(pos, i).applyMatrix4(lm.matrixWorld);
        // push slightly outward so lights sit on the surface, not inside the foliage
        spots.push(v.add(v.clone().sub(centre).multiplyScalar(0.14)));
      }
    }
    return { obj, spots };
  }, [nodes, stage]);
}

function StoryLights({ spots, leaves, still }: { spots: THREE.Vector3[]; leaves: LeafSpec[]; still: boolean }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const born = useRef(new Map<number, number>());
  const first = useRef(true);
  useEffect(() => { first.current = false; }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    leaves.forEach((l, i) => {
      const m = refs.current[i];
      if (!m) return;
      if (!born.current.has(l.id)) born.current.set(l.id, first.current || still ? -10 : t);
      const g = Math.min(1, (t - born.current.get(l.id)!) / 1.2);
      const e = 1 - Math.pow(1 - g, 3);
      m.scale.setScalar(e * (1 + Math.sin(g * Math.PI) * 0.4));
    });
  });
  if (!spots.length) return null;
  return (
    <group>
      {leaves.map((l, i) => {
        const p = spots[hash(l.id) % spots.length];
        const held = l.kind === "held";
        return (
          <mesh key={l.id} ref={(m) => { refs.current[i] = m; }} position={p} scale={still ? 1 : 0}>
            <sphereGeometry args={[0.065, 16, 12]} />
            <meshStandardMaterial color={COLOR[l.kind]} emissive={COLOR[l.kind]} emissiveIntensity={held ? 0.15 : 0.9} transparent={held} opacity={held ? 0.45 : 1} />
          </mesh>
        );
      })}
    </group>
  );
}

/** Frame the current tree: small stages get a closer camera, so the seedling is never lost in empty space. */
function CameraRig({ size, still }: { size: number; still: boolean }) {
  const camera = useThree((st) => st.camera);
  const look = useRef(new THREE.Vector3(0, size * 0.45, 0));
  const snapped = useRef(false);
  useFrame((_, dt) => {
    const pos = new THREE.Vector3(0, size * 0.72 + 0.35, size * 1.9 + 2.1);
    const tgt = new THREE.Vector3(0, size * 0.45, 0);
    const k = still || !snapped.current ? 1 : Math.min(1, dt * 2.2);
    snapped.current = true;
    camera.position.lerp(pos, k);
    look.current.lerp(tgt, k);
    camera.lookAt(look.current);
  });
  return null;
}

function Scene({ stage, leaves, still }: { stage: Stage; leaves: LeafSpec[]; still: boolean }) {
  const { obj, spots } = useTree(stage);
  const group = useRef<THREE.Group>(null);
  const grow = useRef(still ? 1 : 0.86);
  useEffect(() => { grow.current = still ? 1 : 0.86; }, [obj, still]);
  useFrame(({ clock }, dt) => {
    const g = group.current;
    if (!g) return;
    grow.current += (1 - grow.current) * Math.min(1, dt * 2.5);
    g.scale.setScalar(grow.current);
    if (!still) {
      const t = clock.elapsedTime;
      g.rotation.z = Math.sin(t * 0.55) * 0.012; // a calm breeze, nothing more
      g.rotation.y = Math.sin(t * 0.12) * 0.25;
    }
  });
  return (
    <group ref={group}>
      <primitive object={obj} />
      <StoryLights spots={spots} leaves={leaves} still={still} />
    </group>
  );
}

export default function Tree3D({ stage, leaves, label, className }: { stage: Stage; leaves: LeafSpec[]; label: string; className?: string }) {
  const still = !!useReducedMotion();
  const count = leaves.length;
  return (
    <div role="img" aria-label={`${label}: ${stage.replace("_", " ")}, ${count} ${count === 1 ? "story" : "stories"}`} className={className}>
      <Canvas
        aria-hidden="true"
        frameloop={still ? "demand" : "always"}
        dpr={[1, 2]}
        camera={{ position: [0, 2.3, 7.6], fov: 36 }}
                gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      >
        <hemisphereLight args={["#dbeaff", "#2b1e12", 1.3]} />
        <directionalLight position={[4, 7, 5]} intensity={2.2} color="#fff1dc" />
        <directionalLight position={[-4, 3, -5]} intensity={1.4} color="#F2A54A" />
        <pointLight position={[-3.5, 2, 3]} intensity={14} distance={12} color="#3FA9FF" />
        <CameraRig size={MODEL[stage].size} still={still} />
        {/* soil mound is outside Suspense so the scene is never blank while the model loads */}
        <mesh position={[0, -0.03, 0]} scale={[MODEL[stage].size * 0.42 + 0.3, 0.12, MODEL[stage].size * 0.42 + 0.3]}>
          <sphereGeometry args={[1, 48, 24]} />
          <meshStandardMaterial color="#3b2a1b" roughness={1} />
        </mesh>
        <Suspense fallback={null}>
          <Scene stage={stage} leaves={leaves} still={still} />
        </Suspense>
        <ContactShadows position={[0, 0, 0]} opacity={0.7} scale={6} blur={2.2} far={4} resolution={512} frames={still ? 1 : Infinity} />
      </Canvas>
    </div>
  );
}

useGLTF.preload(URL);
