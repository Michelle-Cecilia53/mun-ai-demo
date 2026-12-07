import type * as THREE from "three";

// Satellite relief and ocean mask retain real coastlines while matching the brand palette.
export function createGlobeSurface(three: typeof THREE, images: ImageBitmap[]) {
  const [surface, normal, mask] = images;
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(mask, 0, 0, canvas.width, canvas.height);
  const water = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  ctx.drawImage(surface, 0, 0, canvas.width, canvas.height);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const land = Math.pow(1 - water[i] / 255, 2);
    const relief =
      (pixels.data[i] * 0.4 +
        pixels.data[i + 1] * 0.5 +
        pixels.data[i + 2] * 0.1) /
      255;
    const grain = Math.sin(i * 12.9898) * Math.cos(i * 0.017) * 3;
    const shade = 0.52 + relief * 0.9;
    const ocean = 0.75 + relief * 0.7;
    pixels.data[i] = land * (211 * shade + grain) + (1 - land) * 7 * ocean;
    pixels.data[i + 1] = land * (184 * shade + grain) + (1 - land) * 29 * ocean;
    pixels.data[i + 2] = land * (132 * shade + grain) + (1 - land) * 44 * ocean;
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.strokeStyle = "rgba(184, 162, 121, 0.22)";
  ctx.lineWidth = 0.7;
  for (let lon = -180; lon < 180; lon += 20) {
    const x = ((lon + 180) / 360) * canvas.width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let lat = -80; lat <= 80; lat += 20) {
    const y = ((90 - lat) / 180) * canvas.height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }
  const map = new three.CanvasTexture(canvas);
  map.colorSpace = three.SRGBColorSpace;
  map.anisotropy = 8;
  const reliefCanvas = document.createElement("canvas");
  reliefCanvas.width = normal.width;
  reliefCanvas.height = normal.height;
  reliefCanvas.getContext("2d")!.drawImage(normal, 0, 0);
  const normalMap = new three.CanvasTexture(reliefCanvas);
  normalMap.anisotropy = 8;
  return { map, normalMap };
}

export function createGlobeNetwork(three: typeof THREE) {
  const network = new three.Group();
  const resources: { dispose(): void }[] = [];
  const cities = [
    [48.86, 2.35],
    [51.51, -0.13],
    [40.71, -74],
    [38.9, -77.04],
    [34.05, -118.24],
    [37.77, -122.42],
    [43.65, -79.38],
    [19.43, -99.13],
    [-23.55, -46.63],
    [-22.91, -43.17],
    [-34.6, -58.38],
    [4.71, -74.07],
    [52.52, 13.4],
    [41.9, 12.5],
    [40.42, -3.7],
    [50.85, 4.35],
    [55.75, 37.62],
    [41.01, 28.98],
    [30.04, 31.24],
    [-1.29, 36.82],
    [6.52, 3.38],
    [-26.2, 28.04],
    [33.57, -7.59],
    [14.69, -17.45],
    [25.2, 55.27],
    [28.61, 77.21],
    [19.08, 72.88],
    [1.35, 103.82],
    [39.9, 116.4],
    [31.23, 121.47],
    [22.32, 114.17],
    [35.68, 139.69],
    [37.57, 126.98],
    [13.76, 100.5],
    [-6.21, 106.85],
    [14.6, 120.98],
    [-33.87, 151.21],
    [-37.81, 144.96],
    [-36.85, 174.76],
    [59.33, 18.07],
  ];
  const point = (lat: number, lon: number) => {
    const phi = three.MathUtils.degToRad(lat);
    const theta = three.MathUtils.degToRad(lon);
    return new three.Vector3(
      Math.cos(phi) * Math.cos(theta),
      Math.sin(phi),
      -Math.cos(phi) * Math.sin(theta),
    );
  };
  const hubs = cities.map(([lat, lon]) => point(lat, lon));
  const positions: number[] = [];
  const sizes: number[] = [];
  const lines: number[] = [];
  let seed = 2026;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const arc = (a: THREE.Vector3, b: THREE.Vector3, height: number) => {
    let prev = a.clone().multiplyScalar(1.006);
    for (let step = 1; step <= 48; step++) {
      const t = step / 48;
      const next = a
        .clone()
        .lerp(b, t)
        .normalize()
        .multiplyScalar(1.006 + Math.sin(t * Math.PI) * height);
      lines.push(...prev.toArray(), ...next.toArray());
      prev = next;
    }
  };
  hubs.forEach((hub, index) => {
    positions.push(...hub.clone().multiplyScalar(1.009).toArray());
    sizes.push(1);
    const [lat, lon] = cities[index];
    for (let j = 0; j < 24; j++) {
      const local = point(
        lat + (random() - 0.5) * 5,
        lon + (random() - 0.5) * 7,
      );
      positions.push(...local.clone().multiplyScalar(1.008).toArray());
      sizes.push(0.35 + random() * 0.35);
      arc(hub, local, 0.001);
    }
    const neighbors = hubs
      .map((other, i) => ({ i, distance: hub.distanceTo(other) }))
      .filter((item) => item.i > index && item.distance < 1.6)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, 3);
    neighbors.forEach(({ i, distance }) =>
      arc(hub, hubs[i], distance > 0.7 ? 0.1 : 0.04),
    );
  });
  const pointGeometry = new three.BufferGeometry();
  pointGeometry.setAttribute(
    "position",
    new three.Float32BufferAttribute(positions, 3),
  );
  pointGeometry.setAttribute(
    "strength",
    new three.Float32BufferAttribute(sizes, 1),
  );
  const pointMaterial = new three.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: three.AdditiveBlending,
    uniforms: { pixelRatio: { value: Math.min(window.devicePixelRatio, 2) } },
    vertexShader: `attribute float strength;
      uniform float pixelRatio; varying float glow;
      void main() { vec4 p = modelViewMatrix * vec4(position, 1.0);
        glow = strength; gl_PointSize = (5.0 + strength * 7.0) * pixelRatio;
        gl_Position = projectionMatrix * p; }`,
    fragmentShader: `varying float glow;
      void main() { float r = length(gl_PointCoord - vec2(0.5)) * 2.0;
        float halo = pow(max(0.0, 1.0-r), 3.0);
        float core = 1.0-smoothstep(0.02, 0.18, r);
        gl_FragColor = vec4(mix(vec3(0.25,0.8,0.83), vec3(0.92,1.0,0.92),core),
          (halo * 0.65 + core * 0.8) * glow); }`,
  });
  network.add(new three.Points(pointGeometry, pointMaterial));
  const lineGeometry = new three.BufferGeometry();
  lineGeometry.setAttribute(
    "position",
    new three.Float32BufferAttribute(lines, 3),
  );
  const lineMaterial = new three.LineBasicMaterial({
    color: "#64c7c3",
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  network.add(new three.LineSegments(lineGeometry, lineMaterial));
  const atmosphereGeometry = new three.SphereGeometry(1.015, 96, 64);
  const atmosphereMaterial = new three.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: three.AdditiveBlending,
    vertexShader: `varying vec3 n; varying vec3 v;
      void main() { vec4 p = modelViewMatrix * vec4(position,1.0);
        n=normalize(normalMatrix * normal); v=normalize(-p.xyz);
        gl_Position=projectionMatrix * p; }`,
    fragmentShader: `varying vec3 n; varying vec3 v;
      void main() { float rim=pow(1.0-max(dot(normalize(n),normalize(v)),0.0),4.0);
        vec3 color=mix(vec3(0.16,0.48,0.60),vec3(0.84,0.65,0.32),smoothstep(-0.4,0.7,n.y));
        gl_FragColor=vec4(color,rim*0.4); }`,
  });
  network.add(new three.Mesh(atmosphereGeometry, atmosphereMaterial));
  resources.push(
    pointGeometry,
    pointMaterial,
    lineGeometry,
    lineMaterial,
    atmosphereGeometry,
    atmosphereMaterial,
  );
  return {
    network,
    dispose: () => resources.forEach((resource) => resource.dispose()),
  };
}
