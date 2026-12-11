import sanitizeHtml from 'sanitize-html';

const HTTPS = /^https:\/\//i;
const NON_TEXT_TAGS = [
	'script',
	'style',
	'textarea',
	'option',
	'iframe',
	'noscript',
	'video',
	'audio'
];

export function sanitizeArticleHtml(html: string): string {
	// Per call: one image counter per open link, so an <a> holding an <img> at any depth is detected.
	const imagesInOpenLinks: number[] = [];
	return sanitizeHtml(html, {
		allowedTags: [
			'p',
			'br',
			'strong',
			'b',
			'em',
			'i',
			'h2',
			'h3',
			'h4',
			'ul',
			'ol',
			'li',
			'blockquote',
			'figure',
			'figcaption',
			'img',
			'a',
			'table',
			'thead',
			'tbody',
			'tr',
			'th',
			'td'
		],
		allowedAttributes: { a: ['href', 'rel', 'target'], img: ['src', 'alt', 'referrerpolicy'] },
		allowedSchemes: ['https'],
		allowProtocolRelative: false,
		nonTextTags: NON_TEXT_TAGS,
		transformTags: {
			img: (tagName, attribs): sanitizeHtml.Tag => {
				if (imagesInOpenLinks.length > 0) imagesInOpenLinks[imagesInOpenLinks.length - 1]++;
				return { tagName, attribs: { ...attribs, referrerpolicy: 'no-referrer' } };
			},
			a: (tagName, attribs): sanitizeHtml.Tag => {
				imagesInOpenLinks.push(0);
				const plain: sanitizeHtml.Attributes = {};
				const href = attribs.href?.trim() ?? '';
				if (!HTTPS.test(href)) return { tagName, attribs: plain };
				return {
					tagName,
					attribs: { href, rel: 'noopener noreferrer nofollow', target: '_blank' }
				};
			}
		},
		exclusiveFilter: (frame) => {
			// A link wrapping an image is a related-article card: drop it with its text.
			if (frame.tag === 'a') return (imagesInOpenLinks.pop() ?? 0) > 0;
			return frame.tag === 'img' && !HTTPS.test(frame.attribs.src?.trim() ?? '');
		}
	});
}

const NAMED: Record<string, string> = {
	amp: '&',
	lt: '<',
	gt: '>',
	quot: '"',
	apos: "'",
	nbsp: ' ',
	hellip: '…',
	rsquo: '’',
	lsquo: '‘',
	rdquo: '”',
	ldquo: '“',
	ndash: '–',
	mdash: '—'
};

function fromCodePoint(n: number, original: string): string {
	try {
		return String.fromCodePoint(n);
	} catch {
		return original;
	}
}

function decodeEntities(text: string): string {
	return text.replace(
		/&(?:#(\d+)|#[xX]([0-9a-fA-F]+)|([a-zA-Z]+));/g,
		(m: string, dec?: string, hex?: string, name?: string) => {
			if (dec) return fromCodePoint(parseInt(dec, 10), m);
			if (hex) return fromCodePoint(parseInt(hex, 16), m);
			return (name !== undefined ? NAMED[name] : undefined) ?? m;
		}
	);
}

/** Strips all tags (and the contents of script-like tags), decodes entities, collapses whitespace. */
export function toPlainText(html: string): string {
	const spaced = html.replace(
		/<\/?(?:p|br|div|li|ul|ol|h[1-6]|blockquote|figure|figcaption|tr|td|th|table)\b[^>]*>/gi,
		' '
	);
	const stripped = sanitizeHtml(spaced, {
		allowedTags: [],
		allowedAttributes: {},
		nonTextTags: NON_TEXT_TAGS
	});
	return decodeEntities(stripped).replace(/\s+/g, ' ').trim();
}

/** At most `maxChars` characters, ellipsis included; cuts on a whole word. */
export function toSummary(html: string, maxChars = 300): string {
	const text = toPlainText(html);
	if (text.length <= maxChars) return text;
	const room = maxChars - 1;
	const cut = text.slice(0, room + 1);
	const lastSpace = cut.lastIndexOf(' ');
	const head = lastSpace > 0 && text[room] !== ' ' ? cut.slice(0, lastSpace) : text.slice(0, room);
	return head.trimEnd() + '…';
}
