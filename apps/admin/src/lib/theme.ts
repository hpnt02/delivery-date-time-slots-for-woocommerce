import { bootstrap } from '@/lib/api';

/**
 * The theme currently applied to the app wrapper.
 *
 * Radix portals mount on document.body, outside `.ddts-themed`, which breaks the
 * `[data-theme="dark"] *` selector chain — every `ddts:dark:*` class inside a
 * dialog, popover or tooltip would silently no-op. Each portaled *Content stamps
 * this value on its own root so the chain is re-established.
 */
export function useEffectiveTheme(): 'light' | 'dark' {
	return bootstrap.adminTheme === 'dark' ? 'dark' : 'light';
}
