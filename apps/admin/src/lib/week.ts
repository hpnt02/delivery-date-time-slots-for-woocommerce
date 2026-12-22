import { bootstrap } from '@/lib/api';

/**
 * Which weekday the week starts on, 0 = Sunday.
 *
 * Single source for every week-shaped control in the app. The value comes from
 * WordPress' own Settings → General → "Week Starts On", so the plugin never
 * disagrees with the rest of wp-admin.
 *
 * @param override Value from a REST payload, when the caller has one.
 */
export function weekStart( override?: number ): number {
	const raw = Number.isInteger( override ) ? ( override as number ) : bootstrap.startOfWeek;
	const value = Number( raw );

	// A missing or malformed value must not produce NaN: every weekday index is
	// derived from this, so one bad number empties the whole grid.
	return Number.isInteger( value ) && value >= 0 && value <= 6 ? value : 0;
}

/** The seven weekday indices in display order, e.g. [1,2,3,4,5,6,0] for Monday. */
export function weekOrder( override?: number ): number[] {
	const start = weekStart( override );

	return Array.from( { length: 7 }, ( _, i ) => ( start + i ) % 7 );
}

const FALLBACK_WEEKDAYS = [
	'Sunday',
	'Monday',
	'Tuesday',
	'Wednesday',
	'Thursday',
	'Friday',
	'Saturday',
];

/** Localised weekday names indexed 0 = Sunday, matching WordPress. */
export function weekdayNames(): string[] {
	return bootstrap.weekdays.length === 7 ? bootstrap.weekdays : FALLBACK_WEEKDAYS;
}

/**
 * Localised abbreviations ("Mon", "T2"), 0 = Sunday.
 *
 * Taken from WordPress rather than cut from the full name: slicing "Thứ hai"
 * and "Thứ ba" leaves the same "Thứ" for both.
 */
export function weekdayShortNames(): string[] {
	const short = bootstrap.weekdaysShort ?? [];

	return short.length === 7 ? short : weekdayNames().map( ( name ) => name.slice( 0, 3 ) );
}

/** Localised one-letter forms ("M"), 0 = Sunday, for the tightest controls. */
export function weekdayInitials(): string[] {
	const initials = bootstrap.weekdaysInitial ?? [];

	return initials.length === 7 ? initials : weekdayNames().map( ( name ) => name.slice( 0, 1 ) );
}
