import * as THREE from 'three'
import url from './assets/hospital.glb?url'

// The hospital is y-up, 15.2 units in radius, with its light baked into the textures: no lights or shadows to pay for.
export const RADIUS = 15.2, MIC = [0, 3.1, 0], MIC_R = 1.35, BARS = 48
/** Fetched on its own, only when the visitor gets near it. */
export async function loadHospital(gl, camera, scene) {
  const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')])
  const { scene: model } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url)
  model.traverse(o => { if (o.isMesh) { o.raycast = () => {}; if (o.material.map) { o.material.map.anisotropy = 4; gl.initTexture(o.material.map) } if (o.material.isMeshBasicMaterial) o.material.toneMapped = false } })
  await gl.compileAsync(model, camera, scene)
  return model
}
export const bar = () => new THREE.CapsuleGeometry(0.11, 1, 4, 10)
/** Height of bar n at time t. mode: 0 waiting, 1 listening, 2 written. */
export const level = (n, t) => { const a = n / BARS * Math.PI * 2; return 0.35 + 1.5 * Math.abs(Math.sin(a * 3 + t * 5.2) * Math.sin(a * 5 - t * 3.1)) * (0.55 + 0.45 * Math.sin(t * 7.3 + a)) }
