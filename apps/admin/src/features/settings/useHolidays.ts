import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface Holiday {
	date: string;
	localName: string;
	name: string;
	/** False for holidays observed only in part of the country. */
	global: boolean;
	/** False for holidays that move year to year, like Easter. */
	fixed: boolean;
}

export interface HolidayResponse {
	country: string;
	year: number;
	cached: boolean;
	holidays: Holiday[];
}

export interface Country {
	code: string;
	name: string;
}

/**
 * Public holidays, fetched through the plugin's own proxy.
 *
 * `enabled` is deliberately caller-controlled: nothing should reach the network
 * until an administrator opens the import dialog and asks for a country.
 */
export function useHolidays( country: string, year: number, enabled: boolean ) {
	return useQuery< HolidayResponse >( {
		queryKey: [ 'holidays', country, year ],
		queryFn: () =>
			api.get< HolidayResponse >(
				`/holidays?country=${ encodeURIComponent( country ) }&year=${ year }`
			),
		enabled: enabled && country.length === 2,
		// The server already caches for a week; no need to refetch on remount.
		staleTime: 60 * 60 * 1000,
		retry: false,
	} );
}

export function useHolidayCountries( enabled: boolean ) {
	return useQuery< { countries: Country[] } >( {
		queryKey: [ 'holiday-countries' ],
		queryFn: () => api.get< { countries: Country[] } >( '/holidays/countries' ),
		enabled,
		staleTime: 24 * 60 * 60 * 1000,
		retry: false,
	} );
}
