// ES-20A — ENERGY turned to every side, photographed once from its own 3D model.
//
//   node art/blender/energy_poses.mjs <output.png> [chrome]
//
// The battlefield used to render orbi-foton.glb live and copy a WebGL canvas into
// the 2D one on every frame, which makes phones wait for the graphics card. The
// pose only depends on where ENERGY looks, so all of them fit in one sheet:
// 13 yaws x 7 pitches, same model, camera and lights, four times oversampled.
// Convert with art/blender/pack_energy_poses.py.
//
// ES-20B: ORBI_HERO=1 bakes one large portrait instead, for the menus.
import { createServer } from "node:http";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("../..", import.meta.url));
const [, , output = "energy-poses.png", chrome = process.env.ORBI_CHROME_PATH] = process.argv;
const hero = process.env.ORBI_HERO === "1";
const [COLUMNS, ROWS, CELL] = hero ? [1, 1, 900] : [13, 7, 144];
// Wider than the live camera, so the antenna is never cut when ENERGY looks up.
const MARGIN = 1.2;

const page = `
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
const CELL = ${CELL}, SCALE = ${hero ? 2 : 4}, COLUMNS = ${COLUMNS}, ROWS = ${ROWS};
window.bake = async () => {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(1);
  renderer.setSize(CELL * SCALE, CELL * SCALE, false);
  const scene = new THREE.Scene();
  // Metal needs something to reflect: a dim studio, on top of the approved lights.
  const studio = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = studio;
  scene.environmentIntensity = 0.42;
  const camera = new THREE.PerspectiveCamera(2 * Math.atan(Math.tan(31 * Math.PI / 360) * ${MARGIN}) * 180 / Math.PI, 1, 0.1, 100);
  scene.add(new THREE.HemisphereLight(0xa5f3fc, 0x050712, 1.9));
  const light = (color, power, x, y, z) => { const it = new THREE.DirectionalLight(color, power); it.position.set(x, y, z); scene.add(it); };
  light(0xfbbf24, 3.5, 2.2, 2.6, 3.2);
  light(0x67e8f9, 4.2, -2.7, 1.2, -2.4);
  const violet = new THREE.PointLight(0x8b5cf6, 8, 5, 1.8);
  violet.position.set(0.2, -1, 1.3);
  scene.add(violet);
  const root = new THREE.Group();
  scene.add(root);
  const { scene: model } = await new GLTFLoader().loadAsync("/orbi-foton.glb");
  const bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  model.position.sub(bounds.getCenter(new THREE.Vector3()));
  model.scale.setScalar(1.72 / Math.max(size.x, size.y, size.z));
  root.add(model);
  const sheet = document.createElement("canvas");
  sheet.width = CELL * COLUMNS;
  sheet.height = CELL * ROWS;
  const ink = sheet.getContext("2d");
  const half = document.createElement("canvas");
  half.width = half.height = CELL * 2;
  const soft = half.getContext("2d");
  ink.imageSmoothingQuality = soft.imageSmoothingQuality = "high";
  for (let row = 0; row < ROWS; row += 1) for (let column = 0; column < COLUMNS; column += 1) {
    const dx = ${hero ? "-0.12" : "column / (COLUMNS - 1) * 2 - 1"}, dy = ${hero ? "-0.18" : "row / (ROWS - 1) * 2 - 1"};
    root.rotation.set(-0.08 - dy * 0.34, 0.42 + dx * 0.72, 0.04 - dx * dy * 0.08);
    camera.position.set(dx * 0.035, 0.04 - dy * 0.02, 4);
    camera.lookAt(0, 0.02, 0);
    renderer.render(scene, camera);
    soft.clearRect(0, 0, CELL * 2, CELL * 2);
    soft.drawImage(renderer.domElement, 0, 0, CELL * 2, CELL * 2);
    ink.drawImage(half, column * CELL, row * CELL, CELL, CELL);
  }
  return sheet.toDataURL("image/png");
};`;

const { outputFiles } = await build({
  stdin: { contents: page, resolveDir: root, loader: "js" }, bundle: true, write: false, format: "iife",
});
const files = {
  "/": ["text/html", "<!doctype html><script src='/bake.js'></script>"],
  "/bake.js": ["text/javascript", outputFiles[0].text],
  "/orbi-foton.glb": ["model/gltf-binary", await readFile(`${root}/public/assets/orbi-foton.glb`)],
};
const server = createServer((request, response) => {
  const file = files[request.url];
  response.writeHead(file ? 200 : 404, { "content-type": file?.[0] ?? "text/plain" });
  response.end(file?.[1]);
}).listen(0);
const browser = await chromium.launch({
  ...(chrome ? { executablePath: chrome } : {}),
  args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
try {
  const tab = await browser.newPage();
  tab.on("pageerror", (error) => console.error(String(error)));
  await tab.goto(`http://127.0.0.1:${server.address().port}/`);
  const data = await tab.evaluate(() => window.bake());
  await writeFile(output, Buffer.from(data.split(",")[1], "base64"));
  console.log(output);
} finally {
  await browser.close();
  server.close();
}
