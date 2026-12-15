import { describe, expect, it } from 'vitest';
import { trailingSlash } from './+layout';

describe('root layout config', () => {
	it('uses trailing slashes, which GitHub Pages needs', () => expect(trailingSlash).toBe('always'));
});
