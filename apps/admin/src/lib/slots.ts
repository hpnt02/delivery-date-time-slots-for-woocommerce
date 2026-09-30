export interface SlotRange {
	start: string;
	end: string;
}

export interface GenerateOptions {
	/** Window start, HH:MM. */
	from: string;
	/** Window end, HH:MM. The last slot never runs past this. */
	to: string;
	/** Length of each slot, in minutes. */
	duration: number;
	/** Idle minutes between one slot ending and the next beginning. */
	gap: number;
}

export type GenerateError =
	| 'invalid_time'
	| 'end_before_start'
	| 'duration_too_small'
	| 'negative_gap'
	| 'does_not_fit'
	| 'too_many';

export interface GenerateResult {
	slots: SlotRange[];
	error: GenerateError | null;
}

/** A day of slots is already unusable long before this; the cap stops a typo. */
export const MAX_GENERATED = 48;

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

export function toMinutes( time: string ): number {
	const [ h, m ] = time.split( ':' ).map( Number );

	return ( h ?? 0 ) * 60 + ( m ?? 0 );
}

export function toTime( minutes: number ): string {
	const h = Math.floor( minutes / 60 );
	const m = minutes % 60;

	return `${ String( h ).padStart( 2, '0' ) }:${ String( m ).padStart( 2, '0' ) }`;
}

/**
 * Lay slots across a window: 09:00–17:00, 90 minutes each, 15 minutes apart.
 *
 * Kept free of React and of translation so the arithmetic can be tested on its
 * own — off-by-one errors here produce slots that overrun closing time, which is
 * a promise to a customer the store cannot keep.
 */
export function generateSlots( { from, to, duration, gap }: GenerateOptions ): GenerateResult {
	const empty = ( error: GenerateError ): GenerateResult => ( { slots: [], error } );

	if ( ! TIME.test( from ) || ! TIME.test( to ) ) {
		return empty( 'invalid_time' );
	}

	if ( ! Number.isFinite( duration ) || duration < 1 ) {
		return empty( 'duration_too_small' );
	}

	if ( ! Number.isFinite( gap ) || gap < 0 ) {
		return empty( 'negative_gap' );
	}

	const open = toMinutes( from );
	const close = toMinutes( to );

	if ( close <= open ) {
		return empty( 'end_before_start' );
	}

	if ( open + duration > close ) {
		return empty( 'does_not_fit' );
	}

	const slots: SlotRange[] = [];

	for ( let cursor = open; cursor + duration <= close; cursor += duration + gap ) {
		slots.push( { start: toTime( cursor ), end: toTime( cursor + duration ) } );

		if ( slots.length > MAX_GENERATED ) {
			return empty( 'too_many' );
		}
	}

	return { slots, error: null };
}

/** Mirrors the id PHP derives, so a generated slot collides predictably. */
export function slotId( start: string, end: string ): string {
	return `${ start }${ end }`.replace( /[^0-9]/g, '' );
}
