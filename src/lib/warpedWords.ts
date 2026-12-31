import * as THREE from 'three';
import { surfaceGLSL } from './noiseMaterial';

const RADIUS = 1.8; // of the undisplaced sphere
// How much of the surface's movement reaches the letters: barely any at rest, more under the cursor.
const REST = 0.45;
const HOVER = 1.1;
const PAD = 12; // px around each word, room for the italic overhang

// Draws every [data-warp] text over the sphere, pushed by the same bumps that shape its surface.
// The real text stays in the page (selectable, read aloud), just without its fill.
export function createWarpedWords(scene: THREE.Scene, sphere: THREE.Mesh, surface: THREE.ShaderMaterial) {
	const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	const elements = reduceMotion ? [] : Array.from(document.querySelectorAll<HTMLElement>('[data-warp]'));
	const geometry = new THREE.PlaneGeometry(1, 1, 64, 20);

	const shared = {
		// Same objects as the sphere's, so time and cursor are always in step.
		uTime: surface.uniforms.uTime,
		uPointer: surface.uniforms.uPointer,
		uPointerStrength: surface.uniforms.uPointerStrength,
		uToSphere: { value: new THREE.Matrix3() },
		uCenter: { value: sphere.position },
		uCursor: { value: new THREE.Vector2() }, // on the plane of the words
		uCursorStrength: { value: 0 },
		uEdge: { value: RADIUS }, // radius of the sphere's outline on the plane of the words
	};

	const words = elements.map((element) => {
		const texture = new THREE.CanvasTexture(document.createElement('canvas'));
		texture.generateMipmaps = false;
		texture.minFilter = THREE.LinearFilter;
		const mesh = new THREE.Mesh(
			geometry,
			new THREE.ShaderMaterial({
				transparent: true,
				depthTest: false,
				uniforms: { ...shared, uText: { value: texture }, uColor: { value: new THREE.Color() } },
				vertexShader: `
					${surfaceGLSL}
					uniform mat3 uToSphere;
					uniform vec3 uCenter;
					uniform float uEdge;
					uniform vec2 uCursor;
					uniform float uCursorStrength;
					varying vec2 vUv;

					void main() {
						vUv = uv;
						vec4 world = modelMatrix * vec4(position, 1.0);

						// Point of the sphere behind this one. Slightly flattened toward the outline, where the
						// real surface turns away so fast that the letters would fold over themselves.
						vec2 p = (world.xy - uCenter.xy) / uEdge;
						float r = length(p);
						vec3 normal = normalize(vec3(p, sqrt(max(1.4 - r * r, 0.04))));

						float influence;
						float height = surfaceHeight(uToSphere * normal * ${RADIUS.toFixed(1)}, influence);
						float reach = 1.0 - smoothstep(1.0, 1.8, r); // the push dies out away from the sphere
						float touch = uCursorStrength * (1.0 - smoothstep(0.0, 1.0, distance(world.xy, uCursor)));
						float push = height * mix(${REST.toFixed(2)}, ${HOVER.toFixed(2)}, touch) + touch * 0.08;
						world.xy += normal.xy * push * reach;

						gl_Position = projectionMatrix * viewMatrix * world;
					}
				`,
				fragmentShader: `
					uniform sampler2D uText;
					uniform vec3 uColor;
					varying vec2 vUv;
					void main() {
						gl_FragColor = vec4(uColor, texture2D(uText, vUv).a);
					}
				`,
			})
		);
		mesh.renderOrder = 1;
		mesh.frustumCulled = false;
		scene.add(mesh);
		return { element, mesh, texture };
	});

	// Paints the text piece by piece where the page laid it out, so line breaks come for free.
	// Spaced-out text goes letter by letter: not every canvas supports letter-spacing.
	function paint(ctx: CanvasRenderingContext2D, element: HTMLElement, origin: DOMRect, style: CSSStyleDeclaration) {
		const pieces = style.letterSpacing === 'normal' ? /\S+/g : /\S/g;
		const range = document.createRange();
		const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) {
			const node = walker.currentNode;
			for (const match of node.textContent!.matchAll(pieces)) {
				range.setStart(node, match.index!);
				range.setEnd(node, match.index! + match[0].length);
				const rect = range.getBoundingClientRect();
				const text = style.textTransform === 'uppercase' ? match[0].toUpperCase() : match[0];
				ctx.fillText(text, PAD + rect.left - origin.left, PAD + rect.top - origin.top + ctx.measureText(text).fontBoundingBoxAscent);
			}
		}
	}

	// Paints each text again and places it exactly over its element.
	function layout(view: HTMLCanvasElement, camera: THREE.PerspectiveCamera) {
		const viewRect = view.getBoundingClientRect();
		const distance = camera.position.z;
		const unitsPerPx = (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / viewRect.height;
		shared.uEdge.value = (RADIUS * distance) / Math.sqrt(distance ** 2 - RADIUS ** 2);
		const ratio = Math.min(window.devicePixelRatio, 3);

		for (const { element, mesh, texture } of words) {
			const rect = element.getBoundingClientRect();
			const width = rect.width + PAD * 2;
			const height = rect.height + PAD * 2;
			const canvas = texture.image as HTMLCanvasElement;
			canvas.width = Math.ceil(width * ratio);
			canvas.height = Math.ceil(height * ratio);

			const style = getComputedStyle(element);
			const ctx = canvas.getContext('2d')!;
			ctx.scale(ratio, ratio);
			ctx.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
			ctx.fillStyle = '#fff';
			paint(ctx, element, rect, style);
			// No conversion: the shader writes sRGB values straight to the screen.
			mesh.material.uniforms.uColor.value.setStyle(style.color, THREE.LinearSRGBColorSpace);
			texture.dispose(); // the size may have changed
			texture.needsUpdate = true;

			mesh.scale.set(width * unitsPerPx, height * unitsPerPx, 1);
			mesh.position.set(
				(rect.left + rect.width / 2 - viewRect.left - viewRect.width / 2) * unitsPerPx,
				-(rect.top + rect.height / 2 - viewRect.top - viewRect.height / 2) * unitsPerPx,
				0
			);
			element.style.setProperty('-webkit-text-fill-color', 'transparent');
		}
	}

	function update(cursorX: number, cursorY: number, active: boolean) {
		shared.uCursor.value.set(cursorX, cursorY);
		shared.uCursorStrength.value = THREE.MathUtils.lerp(shared.uCursorStrength.value, active ? 1 : 0, 0.08);
		sphere.updateMatrixWorld();
		shared.uToSphere.value.setFromMatrix4(sphere.matrixWorld).transpose(); // a rotation: transpose = inverse
	}

	return { layout, update };
}
