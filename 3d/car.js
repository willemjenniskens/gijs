// A GT race car built from simple shapes. The nose points toward -Z.
// u = distance forward from the middle of the car, y = height, x = right.
window.createCar = function (THREE, { paint, addPaintUVs }) {
  const WHEEL_RADIUS = 0.36;
  const car = new THREE.Group();

  const standard = settings => new THREE.MeshStandardMaterial(settings);

  function canvasTexture(size, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    draw(canvas.getContext('2d'));
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  const weave = canvasTexture(64, context => {
    for (let x = 0; x < 8; x++) {
      for (let y = 0; y < 8; y++) {
        context.fillStyle = (x + y) % 4 < 2 ? '#3b3e42' : '#131416';
        context.fillRect(x * 8, y * 8, 8, 8);
      }
    }
  });
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.repeat.set(4, 4);

  const carbon = new THREE.MeshPhysicalMaterial({ map: weave, metalness: 0.4, roughness: 0.45, clearcoat: 0.8 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x0d1a24, metalness: 0.7, roughness: 0.04, clearcoat: 1 });
  const white = new THREE.MeshPhysicalMaterial({ color: 0xf2f2f2, roughness: 0.35, clearcoat: 1 });
  const rubber = standard({ color: 0x121212, roughness: 0.88 });
  const chrome = standard({ color: 0xdfe3e8, metalness: 1, roughness: 0.18 });
  const gunmetal = standard({ color: 0x3a3e44, metalness: 0.9, roughness: 0.35 });
  const black = standard({ color: 0x08090a, roughness: 0.7 });
  const yellow = standard({ color: 0xffc400, roughness: 0.4, metalness: 0.3 });
  const headlight = standard({ color: 0xffffff, emissive: 0xfff2c0, emissiveIntensity: 1.2, roughness: 0.1 });
  const taillight = standard({ color: 0x700000, emissive: 0xff0000, emissiveIntensity: 0.6, roughness: 0.15 });

  function add(geometry, material, x = 0, y = 0, u = 0, parent = car) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, -u);
    mesh.castShadow = mesh.receiveShadow = true;
    if (material === paint) addPaintUVs(geometry);
    parent.add(mesh);
    return mesh;
  }
  const box = (width, height, length, material, x, y, u, parent) =>
    add(new THREE.BoxGeometry(width, height, length), material, x, y, u, parent);

  // Narrows the nose and the tail.
  const taper = u => 1 - 0.14 * THREE.MathUtils.smoothstep(u, 1.3, 2.3)
    - 0.05 * THREE.MathUtils.smoothstep(-u, 1.6, 2.2);

  // A side view outline, given a width.
  function extrude(shape, width, material, bevel = 0.04, x = 0) {
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: width - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 16
    });
    geometry.translate(0, 0, -(width / 2 - bevel));
    geometry.rotateY(Math.PI / 2);
    const position = geometry.attributes.position;
    for (let i = 0; i < position.count; i++) {
      position.setX(i, (position.getX(i) + x) * taper(-position.getZ(i)));
    }
    geometry.computeVertexNormals();
    return add(geometry, material);
  }
  const outline = points => new THREE.Shape(points.map(([u, y]) => new THREE.Vector2(u, y)));

  // ---- Body with wheel arches ----
  const body = new THREE.Shape();
  body.moveTo(-2.15, 0.24);
  body.lineTo(-1.86, 0.24);
  body.absarc(-1.4, 0.34, 0.47, Math.PI, 0, true);
  body.lineTo(0.93, 0.24);
  body.absarc(1.4, 0.34, 0.47, Math.PI, 0, true);
  for (const point of [[2.2, 0.22], [2.26, 0.4], [1.9, 0.68], [1.45, 0.85], [0.75, 0.86],
    [-0.9, 0.9], [-1.45, 0.93], [-2.1, 0.9], [-2.17, 0.72]]) body.lineTo(...point);
  extrude(body, 1.94, paint, 0.05);

  // ---- Cockpit and roof ----
  extrude(outline([[0.8, 0.86], [0.05, 1.24], [-0.55, 1.26], [-1.3, 0.9]]), 1.34, glass, 0.05);
  extrude(outline([[0.1, 1.24], [-0.02, 1.3], [-0.58, 1.32], [-1.5, 0.94], [-1.2, 0.93], [-0.55, 1.25]]),
    1.38, paint, 0.03);
  box(0.36, 0.13, 0.55, carbon, 0, 1.39, -0.38);             // air scoop
  box(0.28, 0.07, 0.02, black, 0, 1.4, -0.1);
  for (const side of [-1, 1]) {                             // window pillars
    box(0.05, 0.05, 0.86, carbon, side * 0.66, 1.07, 0.43).rotation.x = -0.47;
  }

  // ---- Racing stripes following the top of the car ----
  // lift: how far the rounded edge of the part below sticks out above its outline.
  const stripes = [
    { lift: 0.05, line: [[2.27, 0.41], [1.9, 0.69], [1.45, 0.86], [0.8, 0.87]] },
    { lift: 0.03, line: [[0.1, 1.24], [-0.02, 1.3], [-0.58, 1.32], [-1.5, 0.94]] },
    { lift: 0.05, line: [[-1.5, 0.93], [-2.11, 0.9]] }
  ];
  for (const { lift, line } of stripes) {
    const bottom = line.map(([u, y]) => [u, y + lift - 0.01]);
    const top = line.map(([u, y]) => [u, y + lift + 0.015]).reverse();
    for (const x of [-0.3, 0.3]) extrude(outline([...bottom, ...top]), 0.17, white, 0.004, x);
  }

  // ---- Race number on both doors ----
  const number = standard({
    roughness: 0.4, transparent: true,
    map: canvasTexture(256, context => {
      context.fillStyle = '#f4f4f4';
      context.beginPath();
      context.arc(128, 128, 120, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#111';
      context.font = 'bold 170px Arial';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText('7', 128, 140);
    })
  });
  for (const side of [-1, 1]) {
    add(new THREE.PlaneGeometry(0.55, 0.55), number, side * 0.978, 0.58, -0.05).rotation.y = side * Math.PI / 2;
  }

  // ---- Aerodynamics ----
  box(1.86, 0.05, 0.42, carbon, 0, 0.17, 2.14);              // front splitter
  box(2.0, 0.07, 0.4, carbon, 0, 1.3, -2.08).rotation.x = -0.12;   // rear wing
  box(2.0, 0.03, 0.16, paint, 0, 1.36, -2.28).rotation.x = -0.4;
  for (const side of [-1, 1]) {
    box(0.05, 0.34, 0.6, carbon, side * 1.02, 1.29, -2.12);  // wing end plates
    box(0.06, 0.44, 0.14, gunmetal, side * 0.5, 1.08, -1.98).rotation.x = 0.15;
    box(0.14, 0.11, 1.8, carbon, side * 0.95, 0.24, 0);      // side skirts
    box(0.04, 0.16, 0.4, black, side * 0.976, 0.55, -0.72);  // side air intake
    box(0.05, 0.035, 0.16, chrome, side * 0.98, 0.78, -0.42);  // door handle
    box(0.22, 0.04, 0.06, carbon, side * 0.86, 0.95, 0.55);  // mirror arm
    box(0.2, 0.13, 0.14, paint, side * 1.04, 0.99, 0.55);
    box(0.17, 0.1, 0.01, chrome, side * 1.04, 0.99, 0.475);
    box(0.36, 0.015, 0.45, black, side * 0.52, 0.915, 1.08);   // hood vents
    for (const u of [0.95, 1.08, 1.21]) box(0.32, 0.02, 0.04, gunmetal, side * 0.52, 0.93, u);
    const lamp = box(0.34, 0.06, 0.28, headlight, side * 0.56, 0.66, 2.02);
    lamp.rotation.x = -0.66;
    for (const u of [1.4, -1.4]) {                           // wheel arch trim
      add(new THREE.TorusGeometry(0.47, 0.035, 8, 24, Math.PI), carbon,
        side * 0.975 * taper(u), 0.34, u).rotation.y = Math.PI / 2;
    }
  }

  // ---- Front and rear ends ----
  box(1.0, 0.11, 0.04, black, 0, 0.31, 2.31);                // grille
  for (const y of [0.29, 0.34]) box(0.96, 0.012, 0.02, chrome, 0, y, 2.335);
  box(1.6, 0.3, 0.04, black, 0, 0.56, -2.21);                // rear panel
  box(1.5, 0.05, 0.03, taillight, 0, 0.73, -2.225);
  for (const side of [-1, 1]) {
    box(0.3, 0.11, 0.04, taillight, side * 0.62, 0.62, -2.225);
    const pipe = add(new THREE.CylinderGeometry(0.085, 0.085, 0.2, 16, 1, true), chrome, side * 0.26, 0.45, -2.26);
    pipe.rotation.x = Math.PI / 2;
    add(new THREE.CircleGeometry(0.08, 16), black, side * 0.26, 0.45, -2.23).rotation.y = 0;
  }
  box(1.7, 0.05, 0.36, carbon, 0, 0.24, -2.08);              // diffuser
  for (const x of [-0.6, -0.3, 0, 0.3, 0.6]) box(0.025, 0.14, 0.36, carbon, x, 0.18, -2.1);

  // ---- Wheels ----
  const tread = new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.34, 32, 1, true).rotateZ(Math.PI / 2);
  const sidewall = new THREE.RingGeometry(0.25, WHEEL_RADIUS, 32).rotateY(Math.PI / 2);
  const stripe = new THREE.TorusGeometry(0.305, 0.008, 6, 32).rotateY(Math.PI / 2);
  const lip = new THREE.TorusGeometry(0.25, 0.018, 8, 32).rotateY(Math.PI / 2);
  const barrel = new THREE.CylinderGeometry(0.245, 0.245, 0.32, 32, 1, true).rotateZ(Math.PI / 2);
  const disc = new THREE.CylinderGeometry(0.21, 0.21, 0.03, 32).rotateZ(Math.PI / 2);
  const nut = new THREE.CylinderGeometry(0.055, 0.055, 0.07, 6).rotateZ(Math.PI / 2);
  const doubleSided = standard({ color: 0x2b2e33, metalness: 0.8, roughness: 0.4, side: THREE.DoubleSide });
  const sidewallMaterial = standard({ color: 0x161616, roughness: 0.8, side: THREE.DoubleSide });

  const wheels = [];
  for (const u of [1.4, -1.4]) {
    for (const side of [-1, 1]) {
      const pivot = new THREE.Group();     // steers
      const spin = new THREE.Group();      // rolls
      pivot.position.set(side * 0.96, WHEEL_RADIUS, -u);
      pivot.add(spin);
      car.add(pivot);
      const part = (geometry, material, x) => add(geometry, material, x, 0, 0, spin);

      part(tread, rubber, 0);
      for (const x of [-0.17, 0.17]) part(sidewall, sidewallMaterial, x);
      part(stripe, yellow, side * 0.173);
      part(barrel, doubleSided, 0);
      part(lip, chrome, side * 0.168);
      part(disc, gunmetal, side * 0.02);
      for (let i = 0; i < 5; i++) {
        const spoke = new THREE.Group();
        spoke.rotation.x = i / 5 * Math.PI * 2;
        spin.add(spoke);
        for (const z of [-0.028, 0.028]) {
          const bar = box(0.035, 0.22, 0.026, chrome, side * 0.14, 0.135, 0, spoke);
          bar.position.z = z;
        }
      }
      part(nut, taillight, side * 0.17);
      box(0.06, 0.1, 0.16, yellow, side * 0.065, 0.02, -0.17, pivot);   // brake caliper
      wheels.push({ pivot, spin, front: u > 0 });
    }
  }

  return {
    group: car,
    // speed in m/s, steer -1 (right) .. 1 (left)
    update(speed, steer, braking, handbrake, dt) {
      taillight.emissiveIntensity = braking ? 3 : 0.6;
      for (const { pivot, spin, front } of wheels) {
        const locked = handbrake && !front;   // the handbrake stops the rear wheels
        if (!locked) spin.rotation.x = (spin.rotation.x - speed / WHEEL_RADIUS * dt) % (Math.PI * 2);
        if (front) pivot.rotation.y = steer * 0.4;
      }
    }
  };
};
