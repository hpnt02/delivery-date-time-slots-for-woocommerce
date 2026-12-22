import type { AdminBootstrap } from '@/types';

declare global {
	interface Window {
		flexaDeliveryAdmin?: AdminBootstrap;
	}
}

const fallback: AdminBootstrap = {
	restUrl: '',
	nonce: '',
	mountId: 'fd-admin-root',
	adminTheme: 'light',
	weekdays: [],
	weekdaysShort: [],
	weekdaysInitial: [],
	dateFormat: 'F j, Y',
	startOfWeek: 0,
	schema: [],
	storeCountry: 'US',
	view: 'settings',
	today: new Date().toISOString().slice( 0, 10 ),
	pages: { settings: '', operations: '' },
	exportUrl: '',
};

export const bootstrap: AdminBootstrap = window.flexaDeliveryAdmin ?? fallback;

export class ApiError extends Error {
	constructor(
		message: string,
		public readonly code: string = 'flexa_delivery_error',
		public readonly status: number = 0
	) {
		super( message );
		this.name = 'ApiError';
	}
}

async function request< T >( path: string, init: RequestInit = {} ): Promise< T > {
	const response = await fetch( `${ bootstrap.restUrl }${ path }`, {
		...init,
		credentials: 'same-origin',
		headers: {
			'Content-Type': 'application/json',
			'X-WP-Nonce': bootstrap.nonce,
			...( init.headers ?? {} ),
		},
	} );

	// A REST error still returns JSON with code/message; surface that rather than
	// a bare status so the UI can show what WordPress actually objected to.
	const payload = ( await response.json().catch( () => null ) ) as
		| ( T & { code?: string; message?: string } )
		| null;

	if ( ! response.ok ) {
		throw new ApiError(
			payload?.message ?? 'Request failed.',
			payload?.code ?? 'flexa_delivery_error',
			response.status
		);
	}

	return payload as T;
}

export const api = {
	get: < T >( path: string ) => request< T >( path ),
	post: < T >( path: string, body: unknown ) =>
		request< T >( path, { method: 'POST', body: JSON.stringify( body ) } ),
};
