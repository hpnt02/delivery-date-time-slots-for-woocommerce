import { useState } from 'react';
import { Plus, X, CalendarClock } from 'lucide-react';
import type { PanelProps } from './panel';
import { Input } from '@/components/ui/input';
import { TimePicker } from '@/components/ui/time-picker';
import { DatePicker } from '@/components/ui/date-picker';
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
		<div className="fd:border-t fd:border-slate-150 fd:px-6 fd:py-5 fd:dark:border-slate-800">
			<h3 className="fd:text-[0.875rem] fd:font-medium fd:text-slate-800 fd:dark:text-slate-100">
				{ __( 'Different hours on a date' ) }
			</h3>
			<p className="fd:mt-1 fd:max-w-[58ch] fd:text-[0.8125rem] fd:leading-relaxed fd:text-slate-500 fd:dark:text-slate-400">
				{ __(
					'For a holiday you still deliver on, but at different times. Hours added here replace the usual timetable on that date — the normal slots are not offered.'
				) }
			</p>

			<div className="fd:mt-4 fd:flex fd:flex-wrap fd:items-center fd:gap-2">
				<DatePicker
					aria-label={ __( 'Date these hours apply to' ) }
					className="fd:w-48"
					value={ date }
					onChange={ ( next ) => {
						setDate( next );
						setError( null );
					} }
				/>
				<TimePicker
					aria-label={ __( 'Opening time' ) }
					className="fd:w-36"
					value={ start }
					onChange={ ( value ) => setStart( value ) }
				/>
				<span aria-hidden="true" className="fd:text-slate-400">
					&ndash;
				</span>
				<TimePicker
					aria-label={ __( 'Closing time' ) }
					className="fd:w-36"
					value={ end }
					onChange={ ( value ) => setEnd( value ) }
				/>
				<Input
					type="text"
					aria-label={ __( 'Name for these hours' ) }
					placeholder={ __( 'Optional name, e.g. Christmas Eve' ) }
					className="fd:min-w-48 fd:flex-1"
					value={ label }
					onChange={ ( event ) => setLabel( event.target.value ) }
				/>
				<Button size="sm" variant="outline" onClick={ add }>
					<Plus aria-hidden="true" />
					{ __( 'Add hours' ) }
				</Button>
			</div>

			{ error ? (
				<p className="fd:mt-2 fd:text-[0.8125rem] fd:text-red-700 fd:dark:text-red-400">
					{ error }
				</p>
			) : null }

			{ special.length > 0 ? (
				<ul className="fd:mt-4 fd:flex fd:flex-col fd:gap-2">
					{ special.map( ( slot ) => (
						<li
							key={ slot.id }
							className="fd:flex fd:flex-wrap fd:items-center fd:gap-x-3 fd:gap-y-1.5 fd:rounded-lg fd:border fd:border-brand-200 fd:bg-brand-50/50 fd:px-3 fd:py-2.5 fd:dark:border-brand-900 fd:dark:bg-brand-900/20"
						>
							<CalendarClock
								aria-hidden="true"
								className="fd:size-4 fd:shrink-0 fd:text-brand-600 fd:dark:text-brand-300"
							/>
							<span className="fd:text-[0.8125rem] fd:font-medium fd:tabular-nums fd:text-slate-800 fd:dark:text-slate-100">
								{ slot.start } &ndash; { slot.end }
							</span>
							{ slot.label ? (
								<span className="fd:text-[0.8125rem] fd:text-slate-600 fd:dark:text-slate-300">
									{ slot.label }
								</span>
							) : null }
							<span className="fd:text-[0.75rem] fd:text-slate-500 fd:dark:text-slate-400">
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
								className="fd:ml-auto fd:flex fd:size-6 fd:cursor-pointer fd:items-center fd:justify-center fd:rounded fd:text-slate-400 fd:transition-colors fd:hover:bg-red-50 fd:hover:text-red-700 fd:focus-visible:outline-none fd:focus-visible:ring-2 fd:focus-visible:ring-brand-300 fd:dark:hover:bg-red-500/15 fd:dark:hover:text-red-300"
							>
								<X aria-hidden="true" className="fd:size-3.5" />
							</button>
						</li>
					) ) }
				</ul>
			) : null }

			{ /* These are ordinary slots underneath, so the full editor — capacity,
			     extra dates, renaming — is one tab away rather than rebuilt here. */ }
			<p className="fd:mt-3 fd:text-[0.75rem] fd:text-slate-400 fd:dark:text-slate-500">
				{ __( 'These are time slots pinned to a date.' ) }{ ' ' }
				<button
					type="button"
					onClick={ () => setActiveTab( 'slots' ) }
					className="fd:cursor-pointer fd:font-medium fd:text-brand-700 fd:underline-offset-2 fd:hover:underline fd:focus-visible:outline-none fd:focus-visible:ring-2 fd:focus-visible:ring-brand-300 fd:dark:text-brand-300"
				>
					{ __( 'Edit them on the Time slots tab' ) }
				</button>
			</p>
		</div>
	);
}
