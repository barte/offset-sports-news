<script lang="ts">
	import type { NavIconName } from '../nav';

	let { name }: { name: NavIconName } = $props();
</script>

<svg
	width="22"
	height="22"
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width="1.8"
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	{#if name === 'news'}
		<path d="M4 5h12v14H6a2 2 0 0 1-2-2z" />
		<path d="M16 9h4v8a2 2 0 0 1-2 2h-2" />
		<path d="M7 9h6M7 12h6M7 15h4" />
	{:else if name === 'results'}
		<rect x="3" y="6" width="18" height="12" rx="2" />
		<path d="M12 6v12M6.5 12h2M15.5 12h2" />
	{:else if name === 'watch'}
		<rect x="3" y="4" width="18" height="13" rx="2" />
		<path d="M8 21h8M12 17v4" />
		<path d="M10.5 8.5v5l4-2.5z" />
	{:else if name === 'standings'}
		<path d="M4 6h2M4 12h2M4 18h2" />
		<path d="M9 6h11M9 12h11M9 18h11" />
	{:else if name === 'trades'}
		<path d="M4 8h15l-3.5-3.5" />
		<path d="M20 16H5l3.5 3.5" />
	{:else}
		<path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
		<circle cx="16" cy="7" r="2" />
		<circle cx="8" cy="17" r="2" />
	{/if}
</svg>
