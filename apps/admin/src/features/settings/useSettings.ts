import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from '@/lib/api';
import { useUiStore } from '@/lib/store';
import { __ } from '@/lib/i18n';
import type { DeliverySettings, SettingsResponse } from '@/types';

export const SETTINGS_KEY = [ 'settings' ] as const;

export function useSettings() {
	return useQuery< SettingsResponse >( {
		queryKey: SETTINGS_KEY,
		queryFn: () => api.get< SettingsResponse >( '/settings' ),
	} );
}

/**
 * Saves a *partial* payload — only the fields that differ from what was loaded.
 *
 * PHP merges over the stored blob, so sending the whole object would let a stale
 * field silently revert a change another admin made in the meantime.
 */
export function useSaveSettings() {
	const queryClient = useQueryClient();
	const pushToast = useUiStore( ( s ) => s.pushToast );

	return useMutation( {
		mutationFn: ( partial: Partial< DeliverySettings > ) =>
			api.post< SettingsResponse >( '/settings', partial ),
		onSuccess: ( data ) => {
			queryClient.setQueryData( SETTINGS_KEY, data );
			pushToast( 'success', __( 'Settings saved.' ) );
		},
		onError: ( error: ApiError ) => {
			pushToast( 'error', error.message );
		},
		onSettled: () => {
			void queryClient.invalidateQueries( { queryKey: SETTINGS_KEY } );
		},
	} );
}

export function useResetSettings() {
	const queryClient = useQueryClient();
	const pushToast = useUiStore( ( s ) => s.pushToast );

	return useMutation( {
		mutationFn: ( confirm: string ) =>
			api.post< SettingsResponse >( '/settings/reset', { confirm } ),
		onSuccess: ( data ) => {
			queryClient.setQueryData( SETTINGS_KEY, data );
			pushToast( 'success', __( 'Settings reset to defaults.' ) );
		},
		onError: ( error: ApiError ) => {
			pushToast( 'error', error.message );
		},
	} );
}

/** Shallow-compares draft against loaded and returns only what changed. */
export function diffSettings(
	loaded: DeliverySettings,
	draft: DeliverySettings
): Partial< DeliverySettings > {
	const partial: Partial< DeliverySettings > = {};

	( Object.keys( draft ) as Array< keyof DeliverySettings > ).forEach( ( key ) => {
		const a = loaded[ key ];
		const b = draft[ key ];

		// Arrays and the time-slot list need a structural compare; everything
		// else in the schema is a scalar.
		const changed =
			typeof a === 'object' || typeof b === 'object'
				? JSON.stringify( a ) !== JSON.stringify( b )
				: a !== b;

		if ( changed ) {
			Object.assign( partial, { [ key ]: b } );
		}
	} );

	return partial;
}
