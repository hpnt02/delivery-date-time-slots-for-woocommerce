import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { PanelProps } from './panel';
import { Input } from '@/components/ui/input';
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
			<div className="ddts:px-6 ddts:py-5">
				<div className="ddts:flex ddts:items-baseline ddts:justify-between ddts:gap-4">
					<h3 className="ddts:text-[0.875rem] ddts:font-medium ddts:text-stone-800 ddts:dark:text-stone-100">
						{ __( 'Holidays and one-off closures' ) }
					</h3>
					{ count > 0 ? (
						<span className="ddts:text-[0.75rem] ddts:text-stone-400 ddts:dark:text-stone-500">
							{ sprintf(
								/* translators: %d: number of blocked dates. */
								_n( '%d date', '%d dates', count ),
								count
							) }
						</span>
					) : null }
				</div>

				<p className="ddts:mt-1 ddts:max-w-[58ch] ddts:text-[0.8125rem] ddts:leading-relaxed ddts:text-stone-500 ddts:dark:text-stone-400">
					{ __( 'These dates are never selectable, whatever the weekday rules say.' ) }
				</p>

				<div className="ddts:mt-4 ddts:flex ddts:items-center ddts:gap-2">
					<Input
						type="date"
						aria-label={ __( 'Date to block' ) }
						className="ddts:w-48"
						value={ value }
						onChange={ ( event ) => {
							setValue( event.target.value );
							setError( null );
						} }
						onKeyDown={ ( event ) => {
							if ( event.key === 'Enter' ) {
								event.preventDefault();
								add();
							}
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

				<label className="ddts:mt-2 ddts:flex ddts:w-fit ddts:cursor-pointer ddts:items-center ddts:gap-2 ddts:text-[0.8125rem] ddts:text-stone-600 ddts:dark:text-stone-300">
					<input
						type="checkbox"
						className="ddts-check ddts:size-4 ddts:cursor-pointer ddts:accent-brand-600"
						checked={ everyYear }
						onChange={ ( event ) => setEveryYear( event.target.checked ) }
					/>
					{ __( 'Repeat every year' ) }
				</label>

				{ error ? (
					<p className="ddts:mt-2 ddts:text-[0.8125rem] ddts:text-red-700 ddts:dark:text-red-400">
						{ error }
					</p>
				) : null }

				{ count === 0 ? (
					/* Composed empty state rather than a bare dashed box: it says what
					   the screen is for and what to do next. */
					<div className="ddts:mt-5 ddts:rounded-lg ddts:border ddts:border-stone-200 ddts:bg-stone-50/60 ddts:px-5 ddts:py-6 ddts:text-center ddts:dark:border-stone-800 ddts:dark:bg-stone-800/30">
						<p className="ddts:text-[0.875rem] ddts:font-medium ddts:text-stone-700 ddts:dark:text-stone-200">
							{ __( 'No closures yet' ) }
						</p>
						<p className="ddts:mx-auto ddts:mt-1 ddts:max-w-[42ch] ddts:text-[0.8125rem] ddts:leading-relaxed ddts:text-stone-500 ddts:dark:text-stone-400">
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
					<p className="ddts:mt-3 ddts:text-[0.75rem] ddts:text-stone-400 ddts:dark:text-stone-500">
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
