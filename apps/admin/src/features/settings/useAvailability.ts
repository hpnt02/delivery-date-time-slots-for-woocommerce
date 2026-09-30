import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface Calendar {
	enabled: boolean;
	date_required: boolean;
	slot_required: boolean;
	slots_enabled: boolean;
	today: string;
	cutoff_time: string;
	cutoff_passed: boolean;
	earliest_date: string;
	first_date: string;
	last_date: string;
	start_of_week: number;
	blocked_weekdays: number[];
	max_per_day: number;
	slots: Record< string, { id: string; label: string; start: string; end: string; weekdays: number[]; capacity: number } >;
	/** Y-m-d => open slot ids. A date absent from the map is not selectable. */
	dates: Record< string, string[] >;
}

export const AVAILABILITY_KEY = [ 'availability' ] as const;

/**
 * The same payload the storefront picker consumes.
 *
 * Reusing the public route rather than adding an admin-only mirror is what
 * guarantees the preview cannot drift from what customers actually see.
 */
export function useAvailability() {
	return useQuery< Calendar >( {
		queryKey: AVAILABILITY_KEY,
		queryFn: () => api.get< Calendar >( '/availability' ),
	} );
}
