import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { TilesRenderer } from '3d-tiles-renderer/three';
import { GoogleCloudAuthPlugin, ReorientationPlugin, GLTFExtensionsPlugin } from '3d-tiles-renderer/plugins';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { Group, Mesh, Raycaster, Vector3 } from 'three';
import { KARACHI_ORIGIN } from '../sim/karachiRoads';
import type { Hit, Vec, WorldQuery } from '../sim/world';

export type CityStatus = 'loading' | 'ready' | 'unavailable' | 'practice';
// Runtime-only queries; never export or store Google's mesh data.
export class MeshQuery implements WorldQuery {
  private caster = new Raycaster();
  private origin = new Vector3();
  private direction = new Vector3();
  constructor(private group: Group) {}
  ray(o: Vec, d: Vec, max: number): Hit | null {
    this.origin.set(o.x, o.y, o.z); this.direction.set(d.x, d.y, d.z).normalize();
    this.caster.set(this.origin, this.direction); this.caster.near = .015; this.caster.far = max;
    const hit = this.caster.intersectObject(this.group, true)[0];
    if (!hit || !hit.face || !(hit.object instanceof Mesh)) return null;
    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    // Surface may have inward-wound triangles; orient against the incoming ray.
    if (normal.dot(this.direction) > 0) normal.negate();
    return { point: { x: hit.point.x, y: hit.point.y, z: hit.point.z }, normal: { x: normal.x, y: normal.y, z: normal.z }, distance: hit.distance };
  }
}

export function KarachiTiles({ quality, onReady, onStatus, onAttribution }: {
  quality: 'balanced' | 'high'; onReady: (query: WorldQuery) => void;
  onStatus: (s: CityStatus) => void; onAttribution: (text: string) => void;
}) {
  const { camera, gl, scene } = useThree();
  const tilesRef = useRef<TilesRenderer | null>(null);
  const initialized = useRef(false);
  useEffect(() => {
    const key = import.meta.env['VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY'];
    if (!key) { onStatus('unavailable'); return; }
    onStatus('loading');
    const channel = import.meta.env['VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID'] ?? '';
    const tiles = new TilesRenderer(`https://tile.googleapis.com/v1/3dtiles/root.json?key=${encodeURIComponent(key)}&channel=${encodeURIComponent(channel)}`);
    const draco = new DRACOLoader(); draco.setDecoderPath('/draco/');
    tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: key, autoRefreshToken: false, useRecommendedSettings: true }));
    tiles.registerPlugin(new ReorientationPlugin({ lat: KARACHI_ORIGIN.lat * Math.PI / 180, lon: KARACHI_ORIGIN.lon * Math.PI / 180, height: 0 }));
    tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco }));
    tiles.errorTarget = quality === 'high' ? 6 : 14;
    tiles.setCamera(camera); tiles.setResolutionFromRenderer(camera, gl);
    scene.add(tiles.group); tilesRef.current = tiles; initialized.current = false;
    const query = new MeshQuery(tiles.group);
    let stopped = false;
    const fail = () => { if (!initialized.current) { stopped = true; onStatus('unavailable'); } };
    tiles.addEventListener('load-error', fail);
    // A session may succeed but contain no tall 3D buildings at this Karachi location.
    // Do not relabel an invented skyline as Google's Karachi.
    const timer = window.setTimeout(fail, 45000);
    const interval = window.setInterval(() => {
      if (stopped || initialized.current) return;
      tiles.group.updateMatrixWorld(true);
      const hit = query.ray({ x: 0, y: 850, z: 0 }, { x: 0, y: -1, z: 0 }, 1000);
      if (hit && hit.point.y > 40) {
        initialized.current = true; window.clearTimeout(timer); onReady(query); onStatus('ready');
      }
    }, 650);
    return () => { stopped = true; window.clearTimeout(timer); window.clearInterval(interval); scene.remove(tiles.group); tiles.dispose(); tilesRef.current = null; };
  }, [camera, gl, scene, onReady, onStatus, quality]);
  useFrame(() => {
    const tiles = tilesRef.current;
    if (!tiles) return;
    tiles.setResolutionFromRenderer(camera, gl); tiles.update();
    const credits: { type: string; value: unknown }[] = [];
    tiles.getAttributions(credits);
    const text = credits.filter(c => c.type === 'string').map(c => String(c.value)).join(' · ');
    onAttribution(text);
  });
  return null;
}