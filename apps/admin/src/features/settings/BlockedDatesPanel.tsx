import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { PanelProps } from './panel';
import { DatePicker } from '@/components/ui/date-picker';
import { Button } from '@/components/ui/button';
import { bootstrap } from '@/lib/api';
import { __, _n, sprintf } from '@/lib/i18n';
import { HolidayImportDialog } from './HolidayImportDialog';
import { SlotBlocksSection } from './SlotBlocksSection';
import { SpecialHoursSection } from './SpecialHoursSection';
import { BlockedDatesTable } from './BlockedDatesTable';
import type { BlockedRow } from './BlockedDatesTable';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function BlockedDatesPanel( props: PanelProps ) {
	const { draft, update } = props;
	const [ value, setValue ] = useState( '' );
	const [ error, setError ] = useState< string | null >( null );
	const [ everyYear, setEveryYear ] = useState( false );

	const dates = draft.blocked_dates ?? [];
	const recurring = draft.blocked_recurring ?? [];
	const labels = draft.blocked_labels ?? {};

	const add = () => {
		if ( ! ISO.test( value ) ) {
			setError( __( 'Pick a date first.' ) );

			return;
		}

		const key = everyYear ? value.slice( 5 ) : value;
		const list = everyYear ? recurring : dates;

		if ( list.includes( key ) ) {
			setError( __( 'That date is already blocked.' ) );

			return;
		}

		// Blocking 25 Dec 2027 when 12-25 already repeats is a row that says
		// nothing new and makes the table look duplicated.
		if ( ! everyYear && recurring.includes( key.slice( 5 ) ) ) {
			setError( __( 'That day is already closed every year.' ) );

			return;
		}

		setError( null );
		update(
			everyYear
				? { blocked_recurring: [ ...recurring, key ].sort() }
				: { blocked_dates: [ ...dates, key ].sort() }
		);
		setValue( '' );
	};

	const remove = ( key: string, isRecurring: boolean ) => {
		// The label goes with the row. Keeping it would resurrect a stale name
		// if the same date were blocked again for a different reason.
		const nextLabels = { ...labels };

		delete nextLabels[ key ];

		update(
			isRecurring
				? {
					blocked_recurring: recurring.filter( ( d ) => d !== key ),
					blocked_labels: nextLabels,
				  }
				: {
					blocked_dates: dates.filter( ( d ) => d !== key ),
					blocked_labels: nextLabels,
				  }
		);
	};

	const rename = ( key: string, label: string ) => {
		const next = { ...labels };

		if ( '' === label.trim() ) {
			delete next[ key ];
		} else {
			next[ key ] = label;
		}

		update( { blocked_labels: next } );
	};

	// Recurring closures first: they are the standing rule, and the dated ones
	// read as exceptions to it.
	const rows: BlockedRow[] = [
		...recurring.map( ( key ) => ( { key, label: labels[ key ] ?? '', recurring: true } ) ),
		...dates.map( ( key ) => ( { key, label: labels[ key ] ?? '', recurring: false } ) ),
	];

	const count = rows.length;

	return (
		<>
			<div className="fd:px-6 fd:py-5">
				<div className="fd:flex fd:items-baseline fd:justify-between fd:gap-4">
					<h3 className="fd:text-[0.875rem] fd:font-medium fd:text-slate-800 fd:dark:text-slate-100">
						{ __( 'Holidays and one-off closures' ) }
					</h3>
					{ count > 0 ? (
						<span className="fd:text-[0.75rem] fd:text-slate-400 fd:dark:text-slate-500">
							{ sprintf(
								/* translators: %d: number of blocked dates. */
								_n( '%d date', '%d dates', count ),
								count
							) }
						</span>
					) : null }
				</div>

				<p className="fd:mt-1 fd:max-w-[58ch] fd:text-[0.8125rem] fd:leading-relaxed fd:text-slate-500 fd:dark:text-slate-400">
					{ __( 'These dates are never selectable, whatever the weekday rules say.' ) }
				</p>

				<div className="fd:mt-4 fd:flex fd:items-center fd:gap-2">
					<DatePicker
						aria-label={ __( 'Date to block' ) }
						className="fd:w-48"
						value={ value }
						onChange={ ( next ) => {
							setValue( next );
							setError( null );
						} }
					/>
					<Button size="sm" variant="outline" onClick={ add }>
						<Plus aria-hidden="true" />
						{ __( 'Block date' ) }
					</Button>

					<HolidayImportDialog
						existing={ dates }
						onAdd={ ( imported, repeats ) => {
							// A moving holiday cannot be pinned to a month-day, so it lands in
							// the dated list even when the merchant asked for every year.
							const asRecurring = imported.filter( ( h ) => repeats && h.fixed );
							const repeatKeys = new Set( [
							...recurring,
							...asRecurring.map( ( h ) => h.date.slice( 5 ) ),
						] );

						// A date a yearly rule already covers would show up twice.
						const asDated = imported.filter(
							( h ) => ( ! repeats || ! h.fixed ) && ! repeatKeys.has( h.date.slice( 5 ) )
						);
							const names = { ...labels };
					
							asRecurring.forEach( ( h ) => {
								if ( h.name ) {
									names[ h.date.slice( 5 ) ] = h.name;
								}
							} );
							asDated.forEach( ( h ) => {
								if ( h.name ) {
									names[ h.date ] = h.name;
								}
							} );
					
							update( {
								blocked_dates: Array.from(
									new Set( [ ...dates, ...asDated.map( ( h ) => h.date ) ] )
								).sort(),
								blocked_recurring: Array.from(
									new Set( [ ...recurring, ...asRecurring.map( ( h ) => h.date.slice( 5 ) ) ] )
								).sort(),
								blocked_labels: names,
							} );
						} }
					/>
				</div>

				<label className="fd:mt-2 fd:flex fd:w-fit fd:cursor-pointer fd:items-center fd:gap-2 fd:text-[0.8125rem] fd:text-slate-600 fd:dark:text-slate-300">
					<input
						type="checkbox"
						className="fd-check fd:size-4 fd:cursor-pointer fd:accent-brand-600"
						checked={ everyYear }
						onChange={ ( event ) => setEveryYear( event.target.checked ) }
					/>
					{ __( 'Repeat every year' ) }
				</label>

				{ error ? (
					<p className="fd:mt-2 fd:text-[0.8125rem] fd:text-red-700 fd:dark:text-red-400">
						{ error }
					</p>
				) : null }

				{ count === 0 ? (
					/* Composed empty state rather than a bare dashed box: it says what
					   the screen is for and what to do next. */
					<div className="fd:mt-5 fd:rounded-lg fd:border fd:border-slate-200 fd:bg-slate-50/60 fd:px-5 fd:py-6 fd:text-center fd:dark:border-slate-800 fd:dark:bg-slate-800/30">
						<p className="fd:text-[0.875rem] fd:font-medium fd:text-slate-700 fd:dark:text-slate-200">
							{ __( 'No closures yet' ) }
						</p>
						<p className="fd:mx-auto fd:mt-1 fd:max-w-[42ch] fd:text-[0.8125rem] fd:leading-relaxed fd:text-slate-500 fd:dark:text-slate-400">
							{ __(
								'Add public holidays or the days your drivers are off, and customers will skip straight past them.'
							) }
						</p>
					</div>
				) : (
					<BlockedDatesTable rows={ rows } onRename={ rename } onRemove={ remove } />
				) }

				{ /* Locale note only matters once dates exist. */ }
				{ count > 0 ? (
					<p className="fd:mt-3 fd:text-[0.75rem] fd:text-slate-400 fd:dark:text-slate-500">
						{ sprintf(
							/* translators: %s: the site's configured date format. */
							__( 'Customers see these formatted as %s.' ),
							bootstrap.dateFormat
						) }
					</p>
				) : null }
			</div>

			<SpecialHoursSection { ...props } />

			<SlotBlocksSection { ...props } />
		</>
	);
}
