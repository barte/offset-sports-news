import { describe, expect, it } from 'vitest';
import { isCurrentPath, isNewsRoot, NAV_ITEMS } from './nav';

describe('isNewsRoot', () => {
	it.each([
		['/', '/', true],
		['/offset', '/offset/', true],
		['/offset/', '/offset/', true],
		['/offset/article/', '/offset/', false],
		['/results/', '/', false]
	])('%s with root %s → %s', (path, root, expected) =>
		expect(isNewsRoot(path, root)).toBe(expected)
	);
});

describe('isCurrentPath', () => {
	it('matches News on the root and under /article, with a base path and trailing slashes', () => {
		expect(isCurrentPath('/offset/', '/offset/', '/offset/')).toBe(true);
		expect(isCurrentPath('/offset/article/x/', '/offset/', '/offset/')).toBe(true);
		expect(isCurrentPath('/article/x', '/', '/')).toBe(true);
		expect(isCurrentPath('/offset/results/', '/offset/', '/offset/')).toBe(false);
	});
	it('matches other items by exact path ignoring trailing slash', () => {
		expect(isCurrentPath('/offset/settings/', '/offset/settings', '/offset/')).toBe(true);
		expect(isCurrentPath('/offset/settings', '/offset/settings/', '/offset/')).toBe(true);
		expect(isCurrentPath('/offset/', '/offset/settings', '/offset/')).toBe(false);
	});
});

describe('NAV_ITEMS', () => {
	it('puts Watch between Results and Standings', () => {
		expect(NAV_ITEMS.map((item) => item.label)).toEqual([
			'News',
			'Results',
			'Watch',
			'Standings',
			'Settings'
		]);
		expect(NAV_ITEMS.find((item) => item.label === 'Watch')).toEqual({
			path: '/watch',
			label: 'Watch',
			icon: 'watch'
		});
	});
});
