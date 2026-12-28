import * as THREE from 'three';
import { MOST, oysters } from './oysters';
import { dice, shell } from './shell';

/** 0 before `from`, 1 after `to`, and a soft way in between. */
export const done = (p: number, from: number, to: number) =>
  THREE.MathUtils.smootherstep(p, from, to);

const { sin, cos, min, max, PI } = Math;
const SIDE = PI / 3;
const RADIUS = 5;
const RING = 2.75;
const GLOW = 0x35aaff;

export type Plate = ReturnType<typeof createPlate>;

/**
 * The plate, with six sides like the sign outside the restaurant. Everything
 * depends on p, which is how far the visitor has scrolled: 0 is the closed
 * oyster, 1 the open one, 2 to 7 the six around it and 8 the whole plate.
 */
export function createPlate(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060708);
  scene.fog = new THREE.Fog(0x060708, 9, 27);
  scene.environment = room(renderer);
  scene.environmentIntensity = 0.7;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);

  const lamp = new THREE.SpotLight(0xfff0dc, 420, 0, 0.62, 0.7);
  lamp.position.set(-5, 11, -3);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  lamp.shadow.camera.near = 5;
  lamp.shadow.camera.far = 20;
  lamp.shadow.bias = -0.0004;
  lamp.shadow.normalBias = 0.02;
  lamp.shadow.radius = 5;
  scene.add(lamp, lamp.target);

  // The light that comes out of an oyster while it opens
  const inner = new THREE.PointLight(0x8fd4ff, 0, 5, 1.6);
  scene.add(inner);

  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.MeshPhysicalMaterial({
      map: marble(renderer),
      roughness: 0.28,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      envMapIntensity: 0.35,
    }),
  );
  table.rotation.x = -PI / 2;
  table.position.y = -1.1;
  table.receiveShadow = true;
  scene.add(table);

  const plate = new THREE.Group();
  scene.add(plate);

  // The tray, and the light that escapes under it like on the sign
  const lacquer = new THREE.MeshPhysicalMaterial({
    color: 0x08090b,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
  });
  const rim = hexagon(RADIUS);
  rim.holes.push(hexagon(RADIUS - 0.32));
  const wall = new THREE.Mesh(
    new THREE.ExtrudeGeometry(rim, {
      depth: 0.62,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      bevelSegments: 4,
    }),
    lacquer,
  );
  wall.rotation.x = -PI / 2;
  wall.position.y = -0.72;
  wall.castShadow = true;
  wall.receiveShadow = true;
  const leak = new THREE.Mesh(
    new THREE.ExtrudeGeometry(hexagon(RADIUS - 0.06), {
      depth: 0.1,
      bevelEnabled: false,
    }),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x6cc6ff).multiplyScalar(2.2),
    }),
  );
  leak.rotation.x = -PI / 2;
  leak.position.y = -0.88;
  const halo = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { color: { value: new THREE.Color(GLOW) } },
      vertexShader: `varying vec2 at;
        void main() { at = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying vec2 at; uniform vec3 color;
        void main() {
          vec2 q = abs(at);
          float far = max(q.y, q.x * .8660254 + q.y * .5) - ${(RADIUS * cos(PI / 6)).toFixed(4)};
          float light = exp(-max(far, 0.) * 2.1) * .55 * smoothstep(3., 1., far);
          gl_FragColor = vec4(color * light, 1.);
        }`,
    }),
  );
  halo.rotation.x = -PI / 2;
  halo.position.y = -1.09;
  const bed = new THREE.Mesh(
    new THREE.ShapeGeometry(hexagon(RADIUS - 0.3)),
    new THREE.MeshStandardMaterial({
      color: 0x04101a,
      emissive: GLOW,
      emissiveIntensity: 0.16,
      roughness: 0.6,
    }),
  );
  bed.rotation.x = -PI / 2;
  bed.position.y = -0.5;
  plate.add(wall, leak, halo, bed, ice());

  // The oysters
  const wet = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.32,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    sheen: 0.4,
    sheenColor: 0xfff2d8,
  });
  const stone = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.72,
    side: THREE.DoubleSide,
  });
  const nacre = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.24,
    clearcoat: 0.7,
    clearcoatRoughness: 0.15,
    iridescence: 0.8,
    iridescenceIOR: 1.6,
    iridescenceThicknessMinimum: 180,
    iridescenceThicknessMaximum: 420,
    side: THREE.DoubleSide,
  });
  const sea = new THREE.MeshPhysicalMaterial({
    color: 0xe8f6ff,
    transparent: true,
    opacity: 0.13,
    roughness: 0.03,
    depthWrite: false,
  });

  const shells = oysters.map((oyster, i) => {
    const parts = shell(oyster, i + 1);
    const group = new THREE.Group();
    const lid = new THREE.Group();
    const mesh = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
      const part = new THREE.Mesh(geometry, material);
      part.castShadow = material !== sea;
      part.receiveShadow = true;
      return part;
    };
    group.add(
      mesh(parts.cup, stone),
      mesh(parts.bowl, nacre),
      mesh(parts.flesh, wet),
      mesh(parts.water, sea),
      lid,
    );
    const top = [mesh(parts.lid, stone), mesh(parts.ceiling, nacre)];
    top.forEach((part) => (part.position.z = -parts.hinge));
    lid.position.z = parts.hinge;
    lid.add(...top);
    group.scale.setScalar(oyster.size);
    if (i) {
      // The hinge looks to the middle, so each one opens towards the visitor
      const angle = (i - 1) * SIDE;
      group.position.set(sin(angle) * RING, 0, cos(angle) * RING);
      group.rotation.y = angle;
    } else {
      group.position.y = 0.12;
      group.rotation.y = SIDE / 2;
    }
    plate.add(group);
    return { group, lid };
  });

  // One pearl on the ice for each oyster on the visitor's plate
  const pearls = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.085, 24, 16),
    new THREE.MeshPhysicalMaterial({
      color: 0xfffaf0,
      emissive: 0xcfe4f0,
      emissiveIntensity: 0.22,
      roughness: 0.16,
      clearcoat: 1,
      iridescence: 0.7,
      iridescenceIOR: 1.5,
    }),
    oysters.length * MOST,
  );
  pearls.castShadow = true;
  pearls.frustumCulled = false;
  plate.add(pearls);
  const wanted = oysters.map(() => 0);
  const fallen = oysters.map(() => Array<number>(MOST).fill(0));
  const spot = new THREE.Matrix4();

  function drop(i: number, n: number) {
    const t = fallen[i][n];
    const place = shells[i].group;
    // In a row along the edge of the shell, away from the hinge
    const angle = place.rotation.y + (n - (MOST - 1) / 2) * (i ? 0.165 : 0.155);
    const far = i ? 1.24 : 1.56;
    const high = -0.05 + (1 - t) ** 2 * 1.6;
    const small = t ? 1 : 0;
    spot.makeScale(small, small, small);
    spot.setPosition(
      place.position.x + sin(angle) * far * (i ? 0.92 : 0.86),
      high,
      place.position.z + cos(angle) * far,
    );
    pearls.setMatrixAt(i * MOST + n, spot);
  }
  oysters.forEach((_, i) => {
    for (let n = 0; n < MOST; n++) drop(i, n);
  });

  // Where the camera stands for each p: what it looks at (z), how much of the
  // world it has to show, how high it is (in degrees) and the turn of the plate.
  const views = [
    { z: 0, size: 3.7, high: 27, turn: -SIDE / 2 },
    { z: 0, size: 3.3, high: 50, turn: -SIDE / 2 },
    ...oysters.slice(1).map((_, i) => ({
      z: RING,
      size: 2.75,
      high: 47,
      turn: -i * SIDE,
    })),
    { z: 0, size: 10.4, high: 74, turn: -5.5 * SIDE },
  ];
  const free = { x: 0.5, y: 0.5, width: 1, height: 1 };

  function look(p: number, spin: number) {
    const i = min(views.length - 2, Math.floor(p));
    const t = done(p - i, 0, 1);
    const [a, b] = [views[i], views[i + 1]];
    const between = (key: keyof typeof a) => a[key] + (b[key] - a[key]) * t;
    // From one oyster to the next the camera steps back a little
    const back = i > 0 && i < 7 ? 1 + 0.22 * sin(t * PI) : 1;
    const view = 2 * Math.tan((camera.fov * PI) / 360);
    const fits = min(free.height, camera.aspect * free.width);
    const far = (between('size') * back) / view / fits;
    const high = (between('high') * PI) / 180;
    const z = between('z');
    plate.rotation.y = between('turn') + spin;
    camera.position.set(0, sin(high) * far, z + cos(high) * far);
    camera.lookAt(0, 0, z);
    lamp.target.position.set(0, 0, z * 0.6);
    const fog = scene.fog as THREE.Fog;
    fog.near = far + 4;
    fog.far = far + 10;
  }

  return {
    /** The part of the screen that the text leaves free, from 0 to 1. */
    resize(width: number, height: number, area: typeof free) {
      Object.assign(free, area);
      renderer.setPixelRatio(min(devicePixelRatio, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.setViewOffset(
        width,
        height,
        (0.5 - free.x) * width,
        (0.5 - free.y) * height,
        width,
        height,
      );
    },

    order(counts: number[]) {
      counts.forEach((count, i) => (wanted[i] = count));
    },

    /** Draws the plate, and says if something on it still moves. */
    draw(p: number, spin: number, seconds: number, calm: boolean) {
      let moving = false;
      look(p, spin);

      let shine = 0;
      shells.forEach(({ group, lid }, i) => {
        const t = i ? done(p, i + 0.35, i + 1) : done(p, 0.05, 0.95);
        const turn = min(1, t / 0.7);
        const lift = max(0, (t - 0.7) / 0.3);
        // The first one is already a little open, to let its light out
        lid.rotation.x = -((i ? 0 : 0.13) + turn * 1.35);
        lid.position.y = lift * lift * 7;
        lid.visible = lift < 1;
        const light = i
          ? sin(min(1, t * 1.05) * PI) * 5
          : 5 * (1 - lift) + 0.8 * (1 - done(p, 1, 1.6));
        if (light > shine) {
          shine = light;
          inner.position.set(0, 0.02, 0.1);
          group.updateWorldMatrix(true, false);
          group.localToWorld(inner.position);
        }
      });
      inner.intensity = shine;

      fallen.forEach((row, i) =>
        row.forEach((t, n) => {
          const to = n < wanted[i] ? 1 : 0;
          if (t === to) return;
          row[n] = to && !calm ? min(1, t + seconds * 2.6) : to;
          if (row[n] !== to) moving = true;
          drop(i, n);
          pearls.instanceMatrix.needsUpdate = true;
        }),
      );
      renderer.render(scene, camera);
      return moving;
    },
  };
}

function hexagon(radius: number) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++)
    shape.lineTo(cos(i * SIDE) * radius, sin(i * SIDE) * radius);
  shape.curves.shift();
  shape.closePath();
  return shape;
}

/** Crushed ice, lit from under it. */
function ice() {
  const random = dice(29);
  const chip = new THREE.IcosahedronGeometry(1, 0);
  const points = chip.attributes.position;
  const moved = new Map<string, number>();
  for (let i = 0; i < points.count; i++) {
    const [x, y, z] = [points.getX(i), points.getY(i), points.getZ(i)];
    const key = [x, y, z].map((v) => v.toFixed(2)).join();
    if (!moved.has(key)) moved.set(key, 0.65 + random() * 0.6);
    const k = moved.get(key)!;
    points.setXYZ(i, x * k, y * k, z * k);
  }
  chip.computeVertexNormals();

  // No ice inside the shells
  const covered = (x: number, z: number) =>
    oysters.some(({ size }, i) => {
      const angle = (i - 1) * SIDE;
      const u = x - (i ? sin(angle) * RING : 0);
      const v = z - (i ? cos(angle) * RING : 0);
      return Math.hypot(u, v) < 0.68 * size;
    });

  const places: THREE.Matrix4[] = [];
  const colors: THREE.Color[] = [];
  const turn = new THREE.Euler();
  const edge = (RADIUS - 0.42) * cos(PI / 6);
  while (places.length < 4200) {
    const x = (random() * 2 - 1) * RADIUS;
    const z = (random() * 2 - 1) * RADIUS;
    const far = max(Math.abs(z), Math.abs(x) * cos(PI / 6) + Math.abs(z) * 0.5);
    if (far > edge) continue;
    if (covered(x, z)) continue;
    const size = 0.05 + random() ** 2 * 0.13;
    turn.set(random() * 6, random() * 6, random() * 6);
    const deep = random();
    const matrix = new THREE.Matrix4().makeRotationFromEuler(turn);
    matrix.scale(new THREE.Vector3(size, size * 0.8, size));
    matrix.setPosition(x, -0.44 + deep * 0.26, z);
    places.push(matrix);
    // The deeper it lies, the bluer it is
    colors.push(
      new THREE.Color(0x2a7fb8).lerp(
        new THREE.Color(0xf4fbff),
        deep ** 1.5 * 0.8,
      ),
    );
  }
  const clear = new THREE.MeshPhysicalMaterial({
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    flatShading: true,
    transparent: true,
    depthWrite: false,
    envMapIntensity: 2.2,
    emissive: 0xa8dcff,
    emissiveIntensity: 0.3,
  });
  // Clear from the front and white from the side, like real ice
  clear.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float side = 1. - abs(dot(normal, normalize(vViewPosition)));
      diffuseColor.a = mix(.07, .7, side * side);
      diffuseColor.a = max(diffuseColor.a, min(1., dot(outgoingLight, vec3(.3)) * .8));
      #include <opaque_fragment>`,
    );
  };
  const chips = new THREE.InstancedMesh(chip, clear, places.length);
  places.forEach((matrix, i) => {
    chips.setMatrixAt(i, matrix);
    chips.setColorAt(i, colors[i]);
  });
  chips.receiveShadow = true;
  return chips;
}

/** What the wet and shiny things reflect: a dark room with a few lamps. */
function room(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0d10);
  const random = dice(7);
  const add = (
    color: number,
    power: number,
    size: [number, number],
    at: [number, number, number],
  ) => {
    const light = new THREE.Mesh(
      new THREE.PlaneGeometry(...size),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(color).multiplyScalar(power),
        side: THREE.DoubleSide,
      }),
    );
    light.position.set(...at);
    light.lookAt(0, 0, 0);
    scene.add(light);
  };
  add(0xfff1de, 9, [5, 2.2], [-4, 7, -5]);
  add(0xcfeaff, 4, [1.2, 6], [8, 3, 1]);
  add(0xffd9a0, 3, [6, 0.5], [0, 3, -9]);
  add(0xbfe4ff, 1.5, [8, 3], [0, 8, 6]);
  for (let i = 0; i < 40; i++) {
    const angle = random() * 2 * PI;
    add(
      0xffc46b,
      22,
      [0.12, 0.12],
      [cos(angle) * 8, 2 + random() * 5, sin(angle) * 8],
    );
  }
  const maker = new THREE.PMREMGenerator(renderer);
  const { texture } = maker.fromScene(scene, 0.015);
  maker.dispose();
  return texture;
}

/** Black marble with pieces and veins of gold, like the wall at the entrance. */
function marble(renderer: THREE.WebGLRenderer) {
  const target = new THREE.WebGLRenderTarget(2048, 2048, {
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    wrapS: THREE.RepeatWrapping,
    wrapT: THREE.RepeatWrapping,
    anisotropy: 8,
    colorSpace: THREE.SRGBColorSpace,
  });
  const scene = new THREE.Scene();
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      vertexShader: `varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: `varying vec2 at;
        vec2 hash(vec2 p, float n) {
          p = mod(p, n);
          return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
        }
        float soft(vec2 p, float n) {
          p *= n; vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(hash(i, n).x, hash(i + vec2(1, 0), n).x, f.x),
                     mix(hash(i + vec2(0, 1), n).x, hash(i + vec2(1, 1), n).x, f.x), f.y);
        }
        // Distance to the edge of the nearest piece, and the name of the piece
        vec3 pieces(vec2 p, float n) {
          p *= n; vec2 cell = floor(p), f = fract(p), near, name; float best = 9.;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
            vec2 g = vec2(x, y), r = g + hash(cell + g, n) - f;
            if (dot(r, r) < best) { best = dot(r, r); near = r; name = cell + g; }
          }
          float edge = 9.;
          for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
            vec2 g = vec2(x, y), r = g + hash(cell + g, n) - f;
            if (dot(r - near, r - near) > .0001) edge = min(edge, dot((near + r) * .5, normalize(r - near)));
          }
          return vec3(edge, hash(name, n));
        }
        void main() {
          vec2 bend = vec2(soft(at, 24.), soft(at + .37, 24.)) * .03 + vec2(soft(at, 96.), soft(at + .71, 96.)) * .008;
          vec3 big = pieces(at + bend, 11.), small = pieces(at + bend * 1.4, 37.);
          float grain = soft(at, 180.) * .5 + soft(at, 420.) * .5;
          vec3 color = mix(vec3(.014, .013, .012), vec3(.045, .04, .032), small.y * grain);
          vec3 gold = mix(vec3(.30, .20, .075), vec3(.55, .45, .27), grain);
          color = mix(color, gold * (.35 + .65 * grain), step(.86, small.y) * smoothstep(.02, .09, small.x) * .75);
          color = mix(color, gold * .8, step(.9, big.z) * smoothstep(.03, .07, big.x) * (.3 + .5 * soft(at, 60.)));
          float vein = smoothstep(.035, 0., small.x) * smoothstep(.45, .8, soft(at, 18.));
          vein = max(vein, smoothstep(.022, 0., big.x) * soft(at + .2, 30.));
          color = mix(color, gold, vein * .8);
          gl_FragColor = vec4(color, 1.);
          #include <colorspace_fragment>
        }`,
    }),
  );
  scene.add(quad);
  renderer.setRenderTarget(target);
  renderer.render(scene, new THREE.Camera());
  renderer.setRenderTarget(null);
  target.texture.repeat.set(4, 4);
  return target.texture;
}
