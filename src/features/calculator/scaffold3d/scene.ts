/**
 * Сцена Three.js: одна InstancedMesh на тип елемента, малює кадр лише коли
 * щось змінилось. React сюди тільки передає розкладку й вибраний тип.
 */
import {
  AmbientLight, Box3, BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, Float32BufferAttribute, GridHelper, Group,
  HemisphereLight, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, PerspectiveCamera,
  PlaneGeometry, Raycaster, Scene, SRGBColorSpace, Sprite, SpriteMaterial, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { ELEMENT_ORDER, type ElementId } from '@/domain/scaffold'
import { FRAME_W, JACK_H, WALL_GAP, type Placed, type Spot } from '@/domain/layout3d'
import { toWorld, type Place } from '@/domain/arrange3d'
import { elementGeometry } from './meshes'
import { ELEMENT_COLOR } from './colors'

export type ViewId = 'iso' | 'front' | 'side' | 'top'

export interface SceneWall {
  id: string
  /** Підпис над стіною, коли їх кілька. */
  label: string
  active: boolean
  height: number
  length: number
  /** Стіна, як ввів менеджер, до округлення. */
  wallHeight: number
  wallLength: number
  items: Record<ElementId, Placed>
  place: Place
}

export interface SceneData {
  walls: SceneWall[]
  /** Кілька стін: підписи замість розмірних ліній, клік вибирає стіну. */
  many: boolean
  /** Стіни складені в споруду: непрозорі, щоб задні ряди не просвічували. */
  building: boolean
  gap: { from: { x: number; z: number }; to: { x: number; z: number } } | null
  /** Кадр для КП: без сітки на землі, схема на все поле. */
  print?: boolean
}

/** Що під курсором: елемент (null — сама стіна) і чия це стіна. */
export interface Hit {
  wallId: string
  element: ElementId | null
}

export interface ScaffoldScene {
  setData: (d: SceneData) => void
  setFocus: (id: ElementId | null) => void
  setView: (v: ViewId) => void
  zoom: (factor: number) => void
  /** Поточний вид картинкою PNG на прозорому тлі. */
  capture: () => string
  dispose: () => void
}

const DIR: Record<ViewId, Vector3> = {
  iso: new Vector3(-0.62, 0.42, 1),
  front: new Vector3(0, 0, 1),
  side: new Vector3(-1, 0, 0.0001),
  top: new Vector3(0, 1, 0.0001),
}
const num = (n: number) => n.toLocaleString('uk-UA', { maximumFractionDigits: 2 })

/** `labelScale` збільшує підписи, коли кадр більший за місце, де його покажуть. */
export function createScene(canvas: HTMLCanvasElement, onPick: (hit: Hit | null) => void, pixelRatio = Math.min(window.devicePixelRatio, 2), labelScale = 1): ScaffoldScene {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(pixelRatio)
  const scene = new Scene()
  const camera = new PerspectiveCamera(32, 1, 0.1, 2000)
  const controls = new OrbitControls(camera, canvas)
  controls.enableDamping = false
  controls.maxPolarAngle = Math.PI / 2 + 0.02

  scene.add(new AmbientLight('#ffffff', 0.9), new HemisphereLight('#ffffff', '#b9b2aa', 1.1))
  const sun = new DirectionalLight('#ffffff', 2)
  sun.position.set(-4, 8, 10)
  scene.add(sun)

  let root = new Group()
  scene.add(root)
  let data: SceneData | null = null
  let view: ViewId | null = 'iso'
  let focus: ElementId | null = null
  let meshes: InstancedMesh[] = []
  let planes: Mesh[] = []
  let labels: { sprite: Sprite; aspect: number }[] = []
  let frame = 0
  let alive = true

  const render = () => {
    if (frame || !alive) return
    frame = requestAnimationFrame(() => {
      frame = 0
      renderer.render(scene, camera)
    })
  }
  controls.addEventListener('change', render)
  // Після ручного повороту зміна розмірів не повертає камеру до готового виду.
  controls.addEventListener('start', () => (view = null))

  /** Межі всіх стін із запасом під розмірні лінії або підписи. */
  function bounds(d: SceneData): Box3 {
    const box = new Box3()
    const [low, side, top] = d.many ? [-0.3, 0, 1.5] : [-0.9, 1.4, 0.55]
    for (const w of d.walls)
      for (const along of [-side, Math.max(w.length, w.wallLength)])
        for (const out of [-WALL_GAP, FRAME_W]) {
          const p = toWorld(w.place, along, out)
          box.expandByPoint(new Vector3(p.x, low, p.z))
          box.expandByPoint(new Vector3(p.x, Math.max(w.height, w.wallHeight) + top, p.z))
        }
    return box
  }

  function fit(dir: Vector3) {
    if (!data) return
    const box = bounds(data)
    if (box.isEmpty()) return
    const c = box.getCenter(new Vector3())
    const d = dir.clone().normalize()
    const right = new Vector3(0, 1, 0).cross(d).normalize()
    const up = d.clone().cross(right)
    const ty = Math.tan((camera.fov * Math.PI) / 360)
    const tx = ty * camera.aspect
    let dist = 0
    for (const x of [box.min.x, box.max.x])
      for (const y of [box.min.y, box.max.y])
        for (const z of [box.min.z, box.max.z]) {
          const v = new Vector3(x, y, z).sub(c)
          dist = Math.max(dist, v.dot(d) + Math.abs(v.dot(right)) / tx, v.dot(d) + Math.abs(v.dot(up)) / ty)
        }
    camera.position.copy(c).addScaledVector(d, dist * (data.many && !data.print ? 1.25 : 1.05))
    controls.target.copy(c)
    controls.minDistance = 1.5
    controls.maxDistance = dist * 3
    controls.update()
    render()
  }

  function label(text: string, at: Vector3, to: Group, dark = false) {
    const k = 2
    const font = `600 ${13 * k}px Inter, sans-serif`
    const cv = document.createElement('canvas')
    const ctx = cv.getContext('2d')!
    ctx.font = font
    cv.width = Math.ceil(ctx.measureText(text).width) + 12 * k
    cv.height = 20 * k
    ctx.font = font
    ctx.fillStyle = dark ? '#0c0a09' : 'rgba(255,255,255,.92)'
    ctx.beginPath()
    ctx.roundRect(0, 0, cv.width, cv.height, 4 * k)
    ctx.fill()
    ctx.fillStyle = dark ? '#ffffff' : '#0c0a09'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, 6 * k, cv.height / 2 + k)
    const map = new CanvasTexture(cv)
    map.colorSpace = SRGBColorSpace
    const sprite = new Sprite(new SpriteMaterial({ map, depthTest: false, sizeAttenuation: false }))
    sprite.position.copy(at)
    sprite.renderOrder = dark ? 11 : 10
    to.add(sprite)
    labels.push({ sprite, aspect: cv.width / cv.height })
  }

  function sizeLabels() {
    const h = canvas.clientHeight || 1
    const s = ((20 * labelScale) / h) * 2 * Math.tan((camera.fov * Math.PI) / 360)
    for (const l of labels) l.sprite.scale.set(s * l.aspect, s, 1)
  }

  function lines(points: number[], color: string, to: Group) {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(points, 3))
    to.add(new LineSegments(g, new LineBasicMaterial({ color })))
  }

  function instances(id: ElementId, spots: Spot[], ghost: boolean, to: Group): InstancedMesh | null {
    if (!spots.length) return null
    const material = ghost
      ? new MeshBasicMaterial({ color: '#d1352b', transparent: true, opacity: 0.85, depthWrite: false })
      : new MeshLambertMaterial({ color: new Color(ELEMENT_COLOR[id]) })
    const mesh = new InstancedMesh(elementGeometry(id), material, spots.length)
    const m = new Matrix4()
    spots.forEach((s, i) => mesh.setMatrixAt(i, m.makeTranslation(s.x, s.y, s.z)))
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
    mesh.userData.id = id
    to.add(mesh)
    return mesh
  }

  function clear() {
    root.traverse((o) => {
      if (o instanceof InstancedMesh) {
        ;(o.material as MeshLambertMaterial).dispose()
        o.dispose() // геометрія елементів спільна, лишається в кеші
      } else if (o instanceof Sprite) {
        o.material.map?.dispose()
        o.material.dispose()
      } else if (o instanceof Mesh || o instanceof LineSegments) {
        o.geometry.dispose()
        ;(o.material as MeshBasicMaterial).dispose()
      }
    })
    scene.remove(root)
    root = new Group()
    scene.add(root)
    meshes = []
    planes = []
    labels = []
  }

  function applyFocus() {
    for (const mesh of meshes) {
      const id = mesh.userData.id as ElementId
      const m = mesh.material as MeshLambertMaterial
      const dim = focus != null && focus !== id
      m.transparent = dim
      m.opacity = dim ? 0.12 : 1
      m.depthWrite = !dim
      m.needsUpdate = true
    }
    render()
  }

  function addWall(d: SceneWall, many: boolean, building: boolean) {
    const g = new Group()
    g.userData.wallId = d.id
    // Рівень землі під цією стіною у її координатах; у світі земля завжди y = 0.
    const ground = d.items.jack.placed.length || d.items.jack.missing.length ? -JACK_H : 0
    g.position.set(d.place.x, -ground, d.place.z)
    g.rotation.y = (d.place.turn * Math.PI) / 2
    root.add(g)
    for (const id of ELEMENT_ORDER) {
      const mesh = instances(id, d.items[id].placed, false, g)
      if (mesh) meshes.push(mesh)
      instances(id, d.items[id].missing, true, g)
    }

    // Стіна фактичного розміру: видно, скільки лишилось поза лісами після округлення.
    const wall = new Mesh(
      new PlaneGeometry(d.wallLength, d.wallHeight),
      new MeshLambertMaterial({ color: '#d9d3cc', side: DoubleSide, transparent: !building, opacity: building ? 1 : 0.75 }),
    )
    wall.position.set(d.wallLength / 2, ground + d.wallHeight / 2, -WALL_GAP)
    g.add(wall)
    planes.push(wall)
    const z = -WALL_GAP
    const [l, t] = [d.wallLength, ground + d.wallHeight]
    lines([0, ground, z, l, ground, z, l, ground, z, l, t, z, l, t, z, 0, t, z, 0, t, z, 0, ground, z], '#a8a29e', g)

    if (many) {
      label(d.label, new Vector3(d.length / 2, Math.max(d.height, t) + 0.9, FRAME_W / 2), g, d.active)
      return
    }
    // Розмірні лінії самих лісів.
    const y = ground - 0.02
    const zf = FRAME_W + 0.6
    const xl = -0.7
    lines([0, y, zf, d.length, y, zf, 0, y, zf - 0.2, 0, y, zf + 0.2, d.length, y, zf - 0.2, d.length, y, zf + 0.2], '#0c0a09', g)
    lines([xl, 0, FRAME_W, xl, d.height, FRAME_W, xl - 0.2, 0, FRAME_W, xl + 0.2, 0, FRAME_W, xl - 0.2, d.height, FRAME_W, xl + 0.2, d.height, FRAME_W], '#0c0a09', g)
    label(`${num(d.length)} м`, new Vector3(d.length / 2, y, zf), g)
    label(`${num(d.height)} м`, new Vector3(xl, d.height / 2, FRAME_W), g)
  }

  function setData(d: SceneData) {
    data = d
    clear()
    for (const w of d.walls) addWall(w, d.many, d.building)
    const box = bounds(d)
    if (!box.isEmpty() && !d.print) {
      const s = box.getSize(new Vector3())
      const c = box.getCenter(new Vector3())
      const size = Math.ceil((Math.max(s.x, s.y, s.z) + 8) / 3) * 3
      const grid = new GridHelper(size, size, '#d6d1cb', '#e5e1dc')
      grid.position.set(c.x, -0.005, c.z)
      root.add(grid)
    }
    if (d.gap) {
      const { from, to } = d.gap
      const top = Math.max(...d.walls.map((w) => w.wallHeight))
      lines([from.x, 0.02, from.z, to.x, 0.02, to.z, from.x, 0, from.z, from.x, top, from.z, to.x, 0, to.z, to.x, top, to.z], '#d1352b', root)
    }
    sizeLabels()
    applyFocus()
    if (view) fit(DIR[view])
    else render()
  }

  /* Клік по елементу вибирає його тип, на схемі кількох стін — стіну; перетягування не рахується кліком. */
  const ray = new Raycaster()
  let down: [number, number] | null = null
  const onDown = (e: PointerEvent) => (down = [e.clientX, e.clientY])
  const onUp = (e: PointerEvent) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return
    const r = canvas.getBoundingClientRect()
    // Труби тонкі: якщо під курсором порожньо, шукаємо навколо в межах 6 px.
    let hit
    for (const [dx, dy] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3], [6, 0], [-6, 0], [0, 6], [0, -6]]) {
      ray.setFromCamera(new Vector2(((e.clientX + dx - r.left) / r.width) * 2 - 1, -((e.clientY + dy - r.top) / r.height) * 2 + 1), camera)
      hit = ray.intersectObjects(data?.many ? [...meshes, ...planes] : meshes, false)[0]
      if (hit) break
    }
    onPick(hit ? { wallId: hit.object.parent!.userData.wallId as string, element: (hit.object.userData.id as ElementId | undefined) ?? null } : null)
  }
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas.parentElement!
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    sizeLabels()
    if (view) fit(DIR[view])
    render()
  }
  const ro = new ResizeObserver(resize)
  ro.observe(canvas.parentElement!)
  resize()

  return {
    setData,
    setFocus: (id) => {
      focus = id
      applyFocus()
    },
    setView: (v) => {
      view = v
      fit(DIR[v])
    },
    zoom: (f) => {
      view = null
      const v = camera.position.clone().sub(controls.target)
      v.setLength(Math.min(controls.maxDistance, Math.max(controls.minDistance, v.length() * f)))
      camera.position.copy(controls.target).add(v)
      controls.update()
      render()
    },
    capture: () => {
      renderer.render(scene, camera)
      return canvas.toDataURL('image/png')
    },
    dispose: () => {
      alive = false
      cancelAnimationFrame(frame)
      ro.disconnect()
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      controls.dispose()
      clear()
      renderer.dispose()
    },
  }
}

/** Схема картинкою для друку: сцена за межами екрана, один кадр і прибрати. Подвійна щільність. */
export function snapshot(data: SceneData, width: number, height: number): string {
  const host = document.createElement('div')
  host.style.cssText = `position:fixed;left:-99999px;top:0;width:${width * 2}px;height:${height * 2}px`
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'width:100%;height:100%'
  host.append(canvas)
  document.body.append(host)
  let scene: ScaffoldScene | null = null
  try {
    scene = createScene(canvas, () => {}, 1, 2)
    scene.setData(data)
    return scene.capture()
  } finally {
    scene?.dispose()
    canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()
    host.remove()
  }
}
