import { NeutralToneMapping, PCFShadowMap } from 'three'
import { Canvas } from '@react-three/fiber'
import Scene from './Scene'

// Loaded after the text, so the page can be read before the 3D arrives.
export default function Stage(props) {
  return <Canvas dpr={[1, 1.5]} shadows={{ type: PCFShadowMap }} camera={{ fov: 35, position: [0, 0, 12] }} gl={{ alpha: true, antialias: true, toneMapping: NeutralToneMapping }}><Scene {...props} /></Canvas>
}
