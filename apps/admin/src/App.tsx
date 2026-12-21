import { useCallback, useEffect, useState } from 'react';
import { AppProviders } from '@/app/providers';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Toaster } from '@/components/Toaster';
import type { Destination } from '@/components/AppHeader';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { OperationsPage } from '@/features/operations/OperationsPage';
import { TABS } from '@/features/settings/tabs';
import { bootstrap } from '@/lib/api';
import { useUiStore } from '@/lib/store';

type View = 'operations' | 'settings';

/** Keep ?tab= in the address bar so a reload or bookmark reopens the same tab. */
function syncUrl( view: View ) {
	const url = new URL( window.location.href );
	url.searchParams.set( 'tab', view );
	if ( 'settings' === view ) {
		url.searchParams.delete( 'date' );
	}
	window.history.replaceState( null, '', url.toString() );
}

export function App() {
	const [ view, setView ] = useState< View >( bootstrap.view );
	// Each screen mounts on first visit and then stays mounted, so switching
	// tabs keeps unsaved settings and the chosen delivery day.
	const [ visited, setVisited ] = useState< Record< View, boolean > >( {
		operations: 'operations' === bootstrap.view,
		settings: 'settings' === bootstrap.view,
	} );
	const setActiveTab = useUiStore( ( s ) => s.setActiveTab );

	useEffect( () => syncUrl( view ), [ view ] );

	const navigate = useCallback(
		( target: Destination ) => {
			const next: View = 'operations' === target ? 'operations' : 'settings';

			if ( 'operations' !== target ) {
				const current = TABS.find( ( t ) => t.id === useUiStore.getState().activeTab );
				// Re-clicking the group already open keeps the section; another
				// group opens on its first section.
				if ( current?.group !== target ) {
					setActiveTab( TABS.find( ( t ) => t.group === target )!.id );
				}
			}

			setVisited( ( v ) => ( { ...v, [ next ]: true } ) );
			setView( next );
			window.scrollTo( { top: 0 } );
		},
		[ setActiveTab ]
	);

	return (
		<AppProviders>
			{ /* Inside the providers so the fallback still gets the theme wrapper,
			     and so a crash in one screen cannot blank the page. */ }
			<ErrorBoundary>
				{ visited.operations ? (
					<div hidden={ 'operations' !== view }>
						<OperationsPage onNavigate={ navigate } />
					</div>
				) : null }
				{ visited.settings ? (
					<div hidden={ 'settings' !== view }>
						<SettingsPage active={ 'settings' === view } onNavigate={ navigate } />
					</div>
				) : null }
			</ErrorBoundary>
			<Toaster />
		</AppProviders>
	);
}
