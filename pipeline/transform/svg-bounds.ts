/** Axis-aligned bounds of SVG path data, and a logo cropper built on them. */

export interface Box {
	minX: number;
	minY: number;
	maxX: number;
	maxY: number;
}

const NUMBER = /[-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/y;
const COMMAND = /[MmLlHhVvCcSsQqTtAaZz]/;
const SEPARATOR = /[\s,]/;

class Scanner {
	#pos = 0;
	constructor(private readonly text: string) {}

	#skip(): void {
		while (this.#pos < this.text.length && SEPARATOR.test(this.text[this.#pos])) this.#pos++;
	}

	done(): boolean {
		this.#skip();
		return this.#pos >= this.text.length;
	}

	command(): string | null {
		this.#skip();
		const char = this.text[this.#pos];
		if (char === undefined || !COMMAND.test(char)) return null;
		this.#pos++;
		return char;
	}

	number(): number | null {
		this.#skip();
		NUMBER.lastIndex = this.#pos;
		const match = NUMBER.exec(this.text);
		if (match === null) return null;
		this.#pos += match[0].length;
		return Number(match[0]);
	}

	/** Arc flags are single 0/1 characters and may be packed without separators. */
	flag(): number | null {
		this.#skip();
		const char = this.text[this.#pos];
		if (char !== '0' && char !== '1') return null;
		this.#pos++;
		return Number(char);
	}

	numbers(count: number): number[] | null {
		const out: number[] = [];
		for (let i = 0; i < count; i++) {
			const value = this.number();
			if (value === null) return null;
			out.push(value);
		}
		return out;
	}
}

/** Parameters t in (0, 1) where a*t² + b*t + c = 0. */
function rootsInUnit(a: number, b: number, c: number): number[] {
	const roots: number[] = [];
	if (Math.abs(a) < 1e-12) {
		if (Math.abs(b) > 1e-12) roots.push(-c / b);
	} else {
		const disc = b * b - 4 * a * c;
		if (disc >= 0) {
			const sq = Math.sqrt(disc);
			roots.push((-b + sq) / (2 * a), (-b - sq) / (2 * a));
		}
	}
	return roots.filter((t) => t > 0 && t < 1);
}

function cubicAt(p0: number, p1: number, p2: number, p3: number, t: number): number {
	const u = 1 - t;
	return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

function cubicExtremes(p0: number, p1: number, p2: number, p3: number): number[] {
	return rootsInUnit(p3 - 3 * p2 + 3 * p1 - p0, 2 * (p2 - 2 * p1 + p0), p1 - p0);
}

function quadAt(p0: number, p1: number, p2: number, t: number): number {
	const u = 1 - t;
	return u * u * p0 + 2 * u * t * p1 + t * t * p2;
}

function angleBetween(ux: number, uy: number, vx: number, vy: number): number {
	return Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
}

/** Extreme points of an elliptical arc (SVG endpoint parameterization, spec F.6.5). */
function arcPoints(
	x1: number,
	y1: number,
	rxIn: number,
	ryIn: number,
	rotationDeg: number,
	largeArc: number,
	sweep: number,
	x2: number,
	y2: number
): [number, number][] {
	if (x1 === x2 && y1 === y2) return [];
	let rx = Math.abs(rxIn);
	let ry = Math.abs(ryIn);
	if (rx === 0 || ry === 0) return [[x2, y2]];
	const phi = (rotationDeg * Math.PI) / 180;
	const cos = Math.cos(phi);
	const sin = Math.sin(phi);
	const dx = (x1 - x2) / 2;
	const dy = (y1 - y2) / 2;
	const x1p = cos * dx + sin * dy;
	const y1p = -sin * dx + cos * dy;
	const lambda = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
	if (lambda > 1) {
		rx *= Math.sqrt(lambda);
		ry *= Math.sqrt(lambda);
	}
	const num = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
	const den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
	const coef = (largeArc !== sweep ? 1 : -1) * Math.sqrt(Math.max(0, num / den));
	const cxp = (coef * rx * y1p) / ry;
	const cyp = (-coef * ry * x1p) / rx;
	const cx = cos * cxp - sin * cyp + (x1 + x2) / 2;
	const cy = sin * cxp + cos * cyp + (y1 + y2) / 2;
	const theta1 = angleBetween(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
	let delta = angleBetween(
		(x1p - cxp) / rx,
		(y1p - cyp) / ry,
		(-x1p - cxp) / rx,
		(-y1p - cyp) / ry
	);
	if (!sweep && delta > 0) delta -= 2 * Math.PI;
	if (sweep && delta < 0) delta += 2 * Math.PI;

	const at = (theta: number): [number, number] => [
		cx + rx * cos * Math.cos(theta) - ry * sin * Math.sin(theta),
		cy + rx * sin * Math.cos(theta) + ry * cos * Math.sin(theta)
	];
	const points: [number, number][] = [[x2, y2]];
	const thetaX = Math.atan2(-ry * sin, rx * cos);
	const thetaY = Math.atan2(ry * cos, rx * sin);
	const lo = Math.min(theta1, theta1 + delta);
	const hi = Math.max(theta1, theta1 + delta);
	for (const base of [thetaX, thetaX + Math.PI, thetaY, thetaY + Math.PI]) {
		for (let k = -2; k <= 2; k++) {
			const theta = base + 2 * Math.PI * k;
			if (theta >= lo && theta <= hi) points.push(at(theta));
		}
	}
	return points;
}

/** Bounds of path data, or null when it cannot be read. Curves use their true extremes. */
export function pathBounds(d: string): Box | null {
	const scan = new Scanner(d);
	const box: Box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
	const include = (x: number, y: number): void => {
		box.minX = Math.min(box.minX, x);
		box.minY = Math.min(box.minY, y);
		box.maxX = Math.max(box.maxX, x);
		box.maxY = Math.max(box.maxY, y);
	};
	let x = 0;
	let y = 0;
	let startX = 0;
	let startY = 0;
	// The previous curve's last control point, for S/T reflection.
	let cubicCtrl: [number, number] | null = null;
	let quadCtrl: [number, number] | null = null;
	let command: string | null = null;

	while (!scan.done()) {
		const next = scan.command();
		if (next !== null) command = next;
		else if (command === null || command === 'z' || command === 'Z') return null;
		else if (command === 'M') command = 'L';
		else if (command === 'm') command = 'l';
		if (command === null) return null;
		if (box.minX === Infinity && command !== 'M' && command !== 'm') return null;

		const rel = command === command.toLowerCase();
		const ox = rel ? x : 0;
		const oy = rel ? y : 0;
		let nextCubic: [number, number] | null = null;
		let nextQuad: [number, number] | null = null;

		switch (command.toUpperCase()) {
			case 'M':
			case 'L': {
				const p = scan.numbers(2);
				if (p === null) return null;
				x = ox + p[0];
				y = oy + p[1];
				if (command === 'M' || command === 'm') {
					startX = x;
					startY = y;
				}
				include(x, y);
				break;
			}
			case 'H': {
				const v = scan.number();
				if (v === null) return null;
				x = ox + v;
				include(x, y);
				break;
			}
			case 'V': {
				const v = scan.number();
				if (v === null) return null;
				y = oy + v;
				include(x, y);
				break;
			}
			case 'C':
			case 'S': {
				const smooth = command.toUpperCase() === 'S';
				const p = scan.numbers(smooth ? 4 : 6);
				if (p === null) return null;
				const c1: [number, number] = smooth
					? cubicCtrl
						? [2 * x - cubicCtrl[0], 2 * y - cubicCtrl[1]]
						: [x, y]
					: [ox + p[0], oy + p[1]];
				const rest = smooth ? p : p.slice(2);
				const c2: [number, number] = [ox + rest[0], oy + rest[1]];
				const end: [number, number] = [ox + rest[2], oy + rest[3]];
				for (const t of cubicExtremes(x, c1[0], c2[0], end[0]))
					include(cubicAt(x, c1[0], c2[0], end[0], t), cubicAt(y, c1[1], c2[1], end[1], t));
				for (const t of cubicExtremes(y, c1[1], c2[1], end[1]))
					include(cubicAt(x, c1[0], c2[0], end[0], t), cubicAt(y, c1[1], c2[1], end[1], t));
				[x, y] = end;
				include(x, y);
				nextCubic = c2;
				break;
			}
			case 'Q':
			case 'T': {
				const smooth = command.toUpperCase() === 'T';
				const p = scan.numbers(smooth ? 2 : 4);
				if (p === null) return null;
				const c: [number, number] = smooth
					? quadCtrl
						? [2 * x - quadCtrl[0], 2 * y - quadCtrl[1]]
						: [x, y]
					: [ox + p[0], oy + p[1]];
				const rest = smooth ? p : p.slice(2);
				const end: [number, number] = [ox + rest[0], oy + rest[1]];
				for (const [a, b, e] of [
					[x, c[0], end[0]],
					[y, c[1], end[1]]
				]) {
					const den = a - 2 * b + e;
					if (Math.abs(den) > 1e-12) {
						const t = (a - b) / den;
						if (t > 0 && t < 1) include(quadAt(x, c[0], end[0], t), quadAt(y, c[1], end[1], t));
					}
				}
				[x, y] = end;
				include(x, y);
				nextQuad = c;
				break;
			}
			case 'A': {
				const radii = scan.numbers(3);
				const large = scan.flag();
				const sweep = scan.flag();
				const end = scan.numbers(2);
				if (radii === null || large === null || sweep === null || end === null) return null;
				const ex = ox + end[0];
				const ey = oy + end[1];
				for (const [px, py] of arcPoints(x, y, radii[0], radii[1], radii[2], large, sweep, ex, ey))
					include(px, py);
				x = ex;
				y = ey;
				break;
			}
			case 'Z': {
				x = startX;
				y = startY;
				break;
			}
			default:
				return null;
		}
		cubicCtrl = nextCubic;
		quadCtrl = nextQuad;
	}
	return box.minX === Infinity ? null : box;
}

const floorTenth = (v: number): number => Math.floor(v * 10 + 1e-6) / 10;
const ceilTenth = (v: number): number => Math.ceil(v * 10 - 1e-6) / 10;
const tenth = (v: number): string => String(Math.round(v * 10) / 10);

/** Margin around the artwork, as a share of its longer side. */
const CROP_MARGIN = 0.03;

/**
 * Crops a logo's viewBox to its artwork, so a small rendering shows the mark
 * instead of empty canvas. Handles only plain filled paths; anything else
 * (other elements, transforms, strokes, unreadable data) is returned unchanged.
 */
export function cropLogo(svg: string): string {
	const root = /<svg\b[^>]*>/.exec(svg);
	if (root === null || !/\sviewBox="[^"]*"/.test(root[0])) return svg;
	const elements = svg.match(/<[a-zA-Z][^\s/>]*/g) ?? [];
	if (elements.some((tag) => tag !== '<svg' && tag !== '<path')) return svg;
	if (/\btransform=|\bstroke/i.test(svg)) return svg;
	const paths = svg.match(/<path\b[^>]*>/g) ?? [];
	if (paths.length === 0) return svg;

	const box: Box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
	for (const tag of paths) {
		const d = /\sd="([^"]*)"/.exec(tag);
		const bounds = d === null ? null : pathBounds(d[1]);
		if (bounds === null) return svg;
		box.minX = Math.min(box.minX, bounds.minX);
		box.minY = Math.min(box.minY, bounds.minY);
		box.maxX = Math.max(box.maxX, bounds.maxX);
		box.maxY = Math.max(box.maxY, bounds.maxY);
	}
	const width = box.maxX - box.minX;
	const height = box.maxY - box.minY;
	if (!(width > 0 && height > 0)) return svg;

	const margin = CROP_MARGIN * Math.max(width, height);
	const x0 = floorTenth(box.minX - margin);
	const y0 = floorTenth(box.minY - margin);
	const x1 = ceilTenth(box.maxX + margin);
	const y1 = ceilTenth(box.maxY + margin);
	const viewBox = `${tenth(x0)} ${tenth(y0)} ${tenth(x1 - x0)} ${tenth(y1 - y0)}`;
	const croppedRoot = root[0].replace(/(\s)viewBox="[^"]*"/, `$1viewBox="${viewBox}"`);
	return svg.slice(0, root.index) + croppedRoot + svg.slice(root.index + root[0].length);
}
