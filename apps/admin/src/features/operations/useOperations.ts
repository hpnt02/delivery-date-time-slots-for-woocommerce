import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export interface OperationOrder {
	id: number;
	number: string;
	editUrl: string;
	customer: string;
	email: string;
	phone: string;
	slot: string;
	/** "HH:MM" the slot starts at, or empty when the slot is unknown. */
	slotStart?: string;
	fulfillment: 'delivery' | 'pickup';
	location: string;
	address: string;
	status: string;
	statusLabel: string;
	/** False once cancelled, refunded or failed: listed, but not going out. */
	active?: boolean;
	total: string;
	items: number;
}

export interface OperationsDay {
	date: string;
	dateLabel: string;
	today: string;
	orders: OperationOrder[];
	/** More bookings exist than the screen shows; the exports still have all. */
	truncated: boolean;
	week: { date: string; count: number }[];
}

export function useOperations( date: string ) {
	return useQuery< OperationsDay >( {
		queryKey: [ 'operations', date ],
		queryFn: () => api.get< OperationsDay >( `/operations?date=${ encodeURIComponent( date ) }` ),
		// Keep the old day on screen while the next one loads, so stepping
		// through dates does not flash an empty table.
		placeholderData: keepPreviousData,
		staleTime: 15_000,
	} );
}
