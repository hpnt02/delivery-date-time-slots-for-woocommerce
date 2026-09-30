import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TooltipProvider } from '@/components/ui/tooltip';
import { bootstrap } from '@/lib/api';

/**
 * Module singleton, not created inside the component.
 *
 * More than one React root can mount on a single admin page; a per-component
 * QueryClient would give each root its own cache, so a save in one would leave
 * the other showing stale settings.
 */
const queryClient = new QueryClient( {
	defaultOptions: {
		queries: {
			refetchOnWindowFocus: false,
			staleTime: 30_000,
			retry: 1,
		},
	},
} );

export function AppProviders( { children }: { children: ReactNode } ) {
	return (
		<QueryClientProvider client={ queryClient }>
			<TooltipProvider delayDuration={ 200 }>
				<div data-theme={ bootstrap.adminTheme } className="ddts-themed">
					{ children }
				</div>
			</TooltipProvider>
		</QueryClientProvider>
	);
}
