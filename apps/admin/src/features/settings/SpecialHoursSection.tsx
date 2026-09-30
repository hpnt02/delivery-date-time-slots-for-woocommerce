import { useState } from 'react';
import { Plus, X, CalendarClock } from 'lucide-react';
import type { PanelProps } from './panel';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useUiStore } from '@/lib/store';
import { __, sprintf } from '@/lib/i18n';

/** "24 Dec 2026" — the shape used by every other date chip on this screen. */
function readable( iso: string ): string {
	const [ y, m, d ] = iso.split( '-' ).map( Number );

	if ( ! y || ! m || ! d ) {
		return iso;
	}

	return new Date( Date.UTC( y, m - 1, d ) ).toLocaleDateString( undefined, {
		day: 'numeric',
		month: 'short',
		year: 'numeric',
		timeZone: 'UTC',
	} );
}

/**
 * Special opening hours for one date.
 *
 * The underlying feature is a time slot pinned to dates, and it is editable in
 * full on the Time slots tab. It is surfaced here as well because a merchant
 * asking "what happens at Christmas?" comes to this screen, not to the slot
 * editor — the first build put it only on the slot row, where nobody found it.
 *
 * Both entry points write the same `time_slots` array; nothing is duplicated.
 */
export function SpecialHoursSection( { draft, update }: PanelProps ) {
	const setActiveTab = useUiStore( ( s ) => s.setActiveTab );

	const [ date, setDate ] = useState( '' );
	const [ start, setStart ] = useState( '10:00' );
	const [ end, setEnd ] = useState( '14:00' );
	const [ label, setLabel ] = useState( '' );
	const [ error, setError ] = useState< string | null >( null );

	const slots = draft.time_slots ?? [];
	const special = slots.filter( ( slot ) => ( slot.dates ?? [] ).length > 0 );

	const add = () => {
		if ( ! /^\d{4}-\d{2}-\d{2}$/.test( date ) ) {
			setError( __( 'Pick the date these hours apply to.' ) );

			return;
		}

		if ( start >= end ) {
			setError( __( 'The end time has to be after the start time.' ) );

			return;
		}

		if ( ( draft.blocked_dates ?? [] ).includes( date ) ) {
			setError( __( 'That date is closed completely, above. Unblock it first.' ) );

			return;
		}

		const id = `special-${ date.replace( /-/g, '' ) }-${ start.replace( ':', '' ) }`;

		if ( slots.some( ( slot ) => slot.id === id ) ) {
			setError( __( 'Those hours already exist on that date.' ) );

			return;
		}

		setError( null );
		update( {
			time_slots: [
				...slots,
				{ id, label, start, end, enabled: true, weekdays: [], dates: [ date ], capacity: 0 },
			],
		} );
		setDate( '' );
		setLabel( '' );
	};

	const remove = ( id: string ) => {
		update( { time_slots: slots.filter( ( slot ) => slot.id !== id ) } );
	};

	return (
		<div className="ddts:border-t ddts:border-stone-150 ddts:px-6 ddts:py-5 ddts:dark:border-stone-800">
			<h3 className="ddts:text-[0.875rem] ddts:font-medium ddts:text-stone-800 ddts:dark:text-stone-100">
				{ __( 'Different hours on a date' ) }
			</h3>
			<p className="ddts:mt-1 ddts:max-w-[58ch] ddts:text-[0.8125rem] ddts:leading-relaxed ddts:text-stone-500 ddts:dark:text-stone-400">
				{ __(
					'For a holiday you still deliver on, but at different times. Hours added here replace the usual timetable on that date — the normal slots are not offered.'
				) }
			</p>

			<div className="ddts:mt-4 ddts:flex ddts:flex-wrap ddts:items-center ddts:gap-2">
				<Input
					type="date"
					aria-label={ __( 'Date these hours apply to' ) }
					className="ddts:w-44"
					value={ date }
					onChange={ ( event ) => {
						setDate( event.target.value );
						setError( null );
					} }
				/>
				<Input
					type="time"
					step={ 60 }
					aria-label={ __( 'Opening time' ) }
					className="ddts:w-36"
					value={ start }
					onChange={ ( event ) => setStart( event.target.value ) }
				/>
				<span aria-hidden="true" className="ddts:text-stone-400">
					&ndash;
				</span>
				<Input
					type="time"
					step={ 60 }
					aria-label={ __( 'Closing time' ) }
					className="ddts:w-36"
					value={ end }
					onChange={ ( event ) => setEnd( event.target.value ) }
				/>
				<Input
					type="text"
					aria-label={ __( 'Name for these hours' ) }
					placeholder={ __( 'Optional name, e.g. Christmas Eve' ) }
					className="ddts:min-w-48 ddts:flex-1"
					value={ label }
					onChange={ ( event ) => setLabel( event.target.value ) }
				/>
				<Button size="sm" variant="outline" onClick={ add }>
					<Plus aria-hidden="true" />
					{ __( 'Add hours' ) }
				</Button>
			</div>

			{ error ? (
				<p className="ddts:mt-2 ddts:text-[0.8125rem] ddts:text-red-700 ddts:dark:text-red-400">
					{ error }
				</p>
			) : null }

			{ special.length > 0 ? (
				<ul className="ddts:mt-4 ddts:flex ddts:flex-col ddts:gap-2">
					{ special.map( ( slot ) => (
						<li
							key={ slot.id }
							className="ddts:flex ddts:flex-wrap ddts:items-center ddts:gap-x-3 ddts:gap-y-1.5 ddts:rounded-lg ddts:border ddts:border-brand-200 ddts:bg-brand-50/50 ddts:px-3 ddts:py-2.5 ddts:dark:border-brand-900 ddts:dark:bg-brand-900/20"
						>
							<CalendarClock
								aria-hidden="true"
								className="ddts:size-4 ddts:shrink-0 ddts:text-brand-600 ddts:dark:text-brand-300"
							/>
							<span className="ddts:text-[0.8125rem] ddts:font-medium ddts:tabular-nums ddts:text-stone-800 ddts:dark:text-stone-100">
								{ slot.start } &ndash; { slot.end }
							</span>
							{ slot.label ? (
								<span className="ddts:text-[0.8125rem] ddts:text-stone-600 ddts:dark:text-stone-300">
									{ slot.label }
								</span>
							) : null }
							<span className="ddts:text-[0.75rem] ddts:text-stone-500 ddts:dark:text-stone-400">
								{ ( slot.dates ?? [] ).map( readable ).join( ', ' ) }
							</span>

							<button
								type="button"
								aria-label={ sprintf(
									/* translators: %s: a time range. */
									__( 'Remove the special hours %s' ),
									`${ slot.start }–${ slot.end }`
								) }
								onClick={ () => remove( slot.id ) }
								className="ddts:ml-auto ddts:flex ddts:size-6 ddts:cursor-pointer ddts:items-center ddts:justify-center ddts:rounded ddts:text-stone-400 ddts:transition-colors ddts:hover:bg-red-50 ddts:hover:text-red-700 ddts:focus-visible:outline-none ddts:focus-visible:ring-2 ddts:focus-visible:ring-brand-300 ddts:dark:hover:bg-red-500/15 ddts:dark:hover:text-red-300"
							>
								<X aria-hidden="true" className="ddts:size-3.5" />
							</button>
						</li>
					) ) }
				</ul>
			) : null }

			{ /* These are ordinary slots underneath, so the full editor — capacity,
			     extra dates, renaming — is one tab away rather than rebuilt here. */ }
			<p className="ddts:mt-3 ddts:text-[0.75rem] ddts:text-stone-400 ddts:dark:text-stone-500">
				{ __( 'These are time slots pinned to a date.' ) }{ ' ' }
				<button
					type="button"
					onClick={ () => setActiveTab( 'slots' ) }
					className="ddts:cursor-pointer ddts:font-medium ddts:text-brand-700 ddts:underline-offset-2 ddts:hover:underline ddts:focus-visible:outline-none ddts:focus-visible:ring-2 ddts:focus-visible:ring-brand-300 ddts:dark:text-brand-300"
				>
					{ __( 'Edit them on the Time slots tab' ) }
				</button>
			</p>
		</div>
	);
}
