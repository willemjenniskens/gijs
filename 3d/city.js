// Procedural, instanced city on both sides of the road.
// The road is split into chunks. Each chunk is generated from its number, so the
// city is endless and a place looks the same every time you come back to it.
window.createCity = function (THREE, scene, renderer, road) {
  const CHUNK_LENGTH = 60;
  const CHUNKS_EACH_WAY = 4;       // enough to reach past the fog
  const LOT_LENGTH = 15;
  const FLOOR = 3;                 // meters; also the size of one window
  // Distance from the road center to the front of each row, and floor range.
  const ROWS = [
    { front: 13, floors: [2, 5] },
    { front: 30, floors: [3, 9] },
    { front: 47, floors: [6, 18] }
  ];

  // 2 x 2 window cells (so neighbouring windows differ): color, bump and
  // roughness (green) / metalness (blue) maps.
  const CELL = 128;
  function facadeMaterial({ wall, glass, frame = '#e9e6df', window: [x, y, w, h] }) {
    function texture(paint) {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = CELL * 2;
      const context = canvas.getContext('2d');
      const rect = (color, ...area) => {
        context.fillStyle = color;
        context.fillRect(...area);
      };
      for (const cx of [0, CELL]) {
        for (const cy of [0, CELL]) paint(rect, cx, cy);
      }
      const result = new THREE.CanvasTexture(canvas);
      result.wrapS = result.wrapT = THREE.RepeatWrapping;
      result.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return result;
    }

    const map = texture((rect, cx, cy) => {
      rect(wall, cx, cy, CELL, CELL);
      // Speckles so the wall is not one flat color.
      for (let i = 0; i < 500; i++) {
        rect(Math.random() < 0.5 ? 'rgba(0,0,0,0.09)' : 'rgba(255,255,255,0.09)',
          cx + Math.random() * CELL, cy + Math.random() * CELL, 4, 2);
      }
      const left = cx + x, top = cy + y;
      rect(frame, left - 4, top - 4, w + 8, h + 8);
      rect(glass, left, top, w, h);
      if (Math.random() < 0.7) rect('#d8cfb8', left, top, w, h * (0.15 + Math.random() * 0.4));   // blind
      rect(frame, left + w / 2 - 2, top, 4, h);                 // divider
      rect(frame, left - 8, top + h + 2, w + 16, 6);            // sill
      rect('rgba(0,0,0,0.3)', left - 6, top + h + 8, w + 12, 3); // shadow under the sill
    });
    map.colorSpace = THREE.SRGBColorSpace;

    // Slopes around each window make it look set into the wall.
    const normalMap = texture((rect, cx, cy) => {
      const left = cx + x, top = cy + y;
      rect('rgb(128,128,255)', cx, cy, CELL, CELL);
      rect('rgb(218,128,218)', left - 4, top, 4, h);
      rect('rgb(38,128,218)', left + w, top, 4, h);
      rect('rgb(128,38,218)', left, top - 4, w, 4);
      rect('rgb(128,218,218)', left - 8, top + h + 2, w + 16, 6);
    });

    const surface = texture((rect, cx, cy) => {
      rect('rgb(0, 220, 0)', cx, cy, CELL, CELL);
      rect('rgb(0, 25, 180)', cx + x, cy + y, w, h);
    });

    const material = new THREE.MeshStandardMaterial({
      map, normalMap, roughnessMap: surface, metalnessMap: surface, roughness: 1, metalness: 1
    });

    // Repeat the windows by the building's size instead of stretching them.
    material.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
        #include <uv_vertex>
        vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vec2 windowUv = uv * (abs(normal.x) > 0.5 ? size.zy : size.xy) / ${(FLOOR * 2).toFixed(1)};
        vMapUv = vNormalMapUv = vRoughnessMapUv = vMetalnessMapUv = windowUv;
      `);
    };
    return material;
  }

  const facades = [
    // brick, plaster, glass tower, office with window bands
    { material: facadeMaterial({ wall: '#a5583f', glass: '#27394a', window: [34, 26, 60, 74] }), tints: [0xffffff, 0xd9b8a8, 0xc9c9c9] },
    { material: facadeMaterial({ wall: '#ddd5c3', glass: '#31465a', window: [28, 30, 72, 66] }), tints: [0xffffff, 0xf2d9a6, 0xbfd4c4, 0xe8bcae] },
    { material: facadeMaterial({ wall: '#8d98a3', glass: '#4b7391', window: [4, 6, 120, 116] }), tints: [0xffffff, 0xb8e0e0, 0xb7c6f0] },
    { material: facadeMaterial({ wall: '#c4c7c9', glass: '#263845', window: [0, 34, 128, 62] }), tints: [0xffffff, 0xe0d2bd, 0xbcc8d4] }
  ];

  // All shapes have their origin at the bottom.
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const cylinder = new THREE.CylinderGeometry(0.5, 0.5, 1, 12).translate(0, 0.5, 0);
  const bush = new THREE.IcosahedronGeometry(0.5, 1).translate(0, 0.4, 0);

  const standard = settings => new THREE.MeshStandardMaterial(settings);
  // name: [shape, material, maximum number per chunk]
  const PARTS = {
    roofs: [box, standard({ color: 0x55585c, roughness: 0.9 }), 60],
    units: [box, standard({ color: 0xb8bec4, roughness: 0.4, metalness: 0.8 }), 80],
    trim: [box, standard({ roughness: 0.75 }), 800],          // ledges, balconies, benches
    metal: [box, standard({ color: 0x30353a, roughness: 0.45, metalness: 0.8 }), 700],
    awnings: [box, standard({ roughness: 0.85 }), 24],
    shops: [box, facadeMaterial({ wall: '#e4e4e4', glass: '#1d2b36', frame: '#3a3a3a', window: [9, 30, 110, 92] }), 24],
    tanks: [cylinder, standard({ color: 0x8a5a3b, roughness: 0.85 }), 24],
    bushes: [bush, standard({ color: 0x2f6b2c, roughness: 0.9, flatShading: true }), 40],
    lamps: [box, standard({ color: 0xfff4d0, emissive: 0xffe2a0, emissiveIntensity: 1.5 }), 8]
  };

  const maxBuildings = 2 * ROWS.length * (CHUNK_LENGTH / LOT_LENGTH);

  function instances(geometry, material, capacity) {
    const mesh = new THREE.InstancedMesh(geometry, material, capacity);
    mesh.setColorAt(0, new THREE.Color(0xffffff));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }

  const chunks = Array.from({ length: CHUNKS_EACH_WAY * 2 + 1 }, () => ({
    index: null,
    facades: facades.map(f => instances(box, f.material, maxBuildings * 2)),   // x2: tower tops
    ...Object.fromEntries(Object.entries(PARTS).map(([name, part]) => [name, instances(...part)]))
  }));

  // Small seeded random generator (mulberry32).
  function seededRandom(seed) {
    return () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  // A spot next to the road. offset: from the center line, s: along the road.
  const spot = (offset, s) => ({ ...road.point(s, offset), angle: road.angle(s) });

  // dx, y, dz are relative to the spot, turned with the road.
  function add(mesh, at, dx, y, dz, width, height, depth, tint = 0xffffff, tilt = 0) {
    const cos = Math.cos(at.angle), sin = Math.sin(at.angle);
    dummy.position.set(at.x + dx * cos + dz * sin, y, at.z - dx * sin + dz * cos);
    dummy.rotation.set(0, at.angle, tilt);
    dummy.scale.set(width, height, depth);
    dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count, dummy.matrix);
    mesh.setColorAt(mesh.count, color.set(tint));
    mesh.count++;
  }

  const TRIM_TINTS = [0xece7da, 0xbfb8aa, 0x8f8a82, 0xd9c3a5];
  const SHOP_TINTS = [0xb0503f, 0x3f8a72, 0x44668f, 0xe6d3a8, 0x8a8a8a];
  const AWNING_TINTS = [0xc0392b, 0x1f7a4d, 0x22538f, 0xe0a526, 0x6b3470];

  function building(chunk, random, side, row, s) {
    const pick = list => list[Math.floor(random() * list.length)];
    const { front, floors: [min, max] } = ROWS[row];
    const style = Math.floor(random() * facades.length);
    const width = pick([9, 12]);     // away from the road
    const length = pick([9, 12]);    // along the road
    const floors = min + Math.floor(random() * (max - min + 1));
    const height = floors * FLOOR;
    const at = spot(side * (front + width / 2 + random() * 2), s);
    const face = -side * width / 2;  // the wall facing the road
    const tint = pick(facades[style].tints);
    const trimTint = pick(TRIM_TINTS);
    const ledge = (y, w, l, thickness) => add(chunk.trim, at, 0, y, 0, w + 0.5, thickness, l + 0.5, trimTint);

    add(chunk.facades[style], at, 0, 0, 0, width, height, length, tint);
    ledge(height - 0.2, width, length, 0.4);
    add(chunk.roofs, at, 0, height + 0.2, 0, width - 0.2, 0.2, length - 0.2);

    // Shops on the ground floor, with a sign board and sometimes an awning.
    if (row < 2) {
      const shopTint = pick(SHOP_TINTS);
      add(chunk.shops, at, 0, 0, 0, width + 0.3, FLOOR, length + 0.3, shopTint);
      add(chunk.trim, at, 0, FLOOR, 0, width + 0.5, 0.6, length + 0.5, pick(AWNING_TINTS));
      if (random() < 0.65) {
        add(chunk.awnings, at, face - side * 0.7, 2.45, 0, 1.4, 0.12, length * 0.85, pick(AWNING_TINTS), side * 0.3);
      }
    }

    // Balconies on plaster and brick buildings, floor ledges on the others.
    if (style < 2 && row < 2 && random() < 0.7) {
      for (let floor = 2; floor < floors; floor++) {
        for (let dz = -length / 2 + 1.5; dz < length / 2; dz += 6) {
          add(chunk.trim, at, face - side * 0.45, floor * FLOOR, dz, 0.9, 0.15, 2.2, trimTint);
          add(chunk.metal, at, face - side * 0.87, floor * FLOOR + 1, dz, 0.07, 0.07, 2.2);
          for (const post of [-1.05, -0.35, 0.35, 1.05]) {
            add(chunk.metal, at, face - side * 0.87, floor * FLOOR + 0.15, dz + post, 0.05, 0.9, 0.05);
          }
        }
      }
    } else {
      for (let floor = 3; floor < floors; floor += 2) ledge(floor * FLOOR, width, length, 0.18);
    }

    // Tall buildings get a narrower top part.
    let roofWidth = width, roofLength = length, roofHeight = height + 0.4;
    if (floors >= 7 && random() < 0.6) {
      const extra = (1 + Math.floor(random() * 3)) * FLOOR;
      roofWidth = width - 3;
      roofLength = length - 3;
      add(chunk.facades[style], at, 0, roofHeight, 0, roofWidth, extra, roofLength, tint);
      roofHeight += extra;
      ledge(roofHeight - 0.2, roofWidth, roofLength, 0.4);
      add(chunk.roofs, at, 0, roofHeight + 0.2, 0, roofWidth - 0.2, 0.2, roofLength - 0.2);
      roofHeight += 0.4;
    }

    // Rooftop clutter: air conditioners, a water tank, an antenna.
    for (let i = 0; i < 1 + random() * 2; i++) {
      add(chunk.units, at, (random() - 0.5) * roofWidth / 2, roofHeight, (random() - 0.5) * roofLength / 2,
        0.8 + random() * 1.4, 0.5 + random(), 0.8 + random() * 1.4);
    }
    if (random() < 0.3) {
      const dx = side * roofWidth / 5, dz = roofLength / 5;
      for (const [lx, lz] of [[-0.8, -0.8], [-0.8, 0.8], [0.8, -0.8], [0.8, 0.8]]) {
        add(chunk.metal, at, dx + lx, roofHeight, dz + lz, 0.15, 1.5, 0.15);
      }
      add(chunk.tanks, at, dx, roofHeight + 1.5, dz, 2.4, 2.2, 2.4);
    }
    if (random() < 0.35) {
      const tall = 3 + random() * 4;
      add(chunk.metal, at, -side * roofWidth / 4, roofHeight, -roofLength / 4, 0.12, tall, 0.12);
      add(chunk.metal, at, -side * roofWidth / 4, roofHeight + tall * 0.8, -roofLength / 4, 1.2, 0.08, 0.08);
    }
  }

  // Lamp posts, benches and bushes on the pavement.
  function street(chunk, random, side, start) {
    for (let s = start + 10; s < start + CHUNK_LENGTH; s += 20) {
      const at = spot(side * 10.5, s);
      add(chunk.metal, at, 0, 0, 0, 0.18, 5.5, 0.18);
      add(chunk.metal, at, -side * 0.7, 5.4, 0, 1.6, 0.1, 0.1);
      add(chunk.metal, at, -side * 1.5, 5.3, 0, 0.7, 0.18, 0.35);
      add(chunk.lamps, at, -side * 1.5, 5.22, 0, 0.5, 0.08, 0.25);
    }
    for (let s = start + 3; s < start + CHUNK_LENGTH; s += 6) {
      const at = spot(side * 11.6, s);
      const choice = random();
      if (choice < 0.35) {
        const size = 0.7 + random() * 0.6;
        add(chunk.bushes, at, 0, 0, 0, size, size, size);
      } else if (choice < 0.55) {
        const wood = 0x9a6a3c;
        add(chunk.trim, at, 0, 0.45, 0, 0.5, 0.08, 1.8, wood);
        add(chunk.trim, at, side * 0.27, 0.65, 0, 0.08, 0.45, 1.8, wood);
        for (const dz of [-0.75, 0.75]) add(chunk.metal, at, 0, 0, dz, 0.45, 0.45, 0.08);
      }
    }
  }

  function fill(chunk, index) {
    const random = seededRandom(Math.imul(index, 2654435761));
    const meshes = [...chunk.facades, ...Object.keys(PARTS).map(name => chunk[name])];
    for (const mesh of meshes) mesh.count = 0;

    for (const side of [-1, 1]) {
      for (let row = 0; row < ROWS.length; row++) {
        for (let lot = 0; lot < CHUNK_LENGTH / LOT_LENGTH; lot++) {
          if (random() < 0.08) continue;   // an open spot now and then
          building(chunk, random, side, row, (index + (lot + 0.5) / (CHUNK_LENGTH / LOT_LENGTH)) * CHUNK_LENGTH);
        }
      }
      street(chunk, random, side, index * CHUNK_LENGTH);
    }

    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();   // used to skip chunks that are off screen
    }
    chunk.index = index;
  }

  return {
    // Call every frame with the car's position along the road.
    update(z) {
      const center = Math.floor(z / CHUNK_LENGTH);
      for (let i = center - CHUNKS_EACH_WAY; i <= center + CHUNKS_EACH_WAY; i++) {
        const chunk = chunks[((i % chunks.length) + chunks.length) % chunks.length];
        if (chunk.index !== i) fill(chunk, i);
      }
    }
  };
};
