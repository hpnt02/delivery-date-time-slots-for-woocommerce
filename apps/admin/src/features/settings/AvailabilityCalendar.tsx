import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/cn';
import { weekOrder, weekStart } from '@/lib/week';
import { __ } from '@/lib/i18n';
import type { Calendar } from './useAvailability';

/**
 * The customer's calendar, rendered for the merchant.
 *
 * Built in UTC throughout: a delivery date is a calendar date, and doing month
 * arithmetic in local time shifts the whole grid by a day for anyone east or
 * west of the server. Same rule the PHP side follows.
 */

function ymd( date: Date ): string {
	return date.toISOString().slice( 0, 10 );
}

function monthKey( date: Date ): string {
	return ymd( date ).slice( 0, 7 );
}

function parse( iso: string ): Date {
	const [ y, m, d ] = iso.split( '-' ).map( Number );

	return new Date( Date.UTC( y ?? 1970, ( m ?? 1 ) - 1, d ?? 1 ) );
}

interface Props {
	data: Calendar;
	selected: string;
	onSelect: ( date: string ) => void;
}

export function AvailabilityCalendar( { data, selected, onSelect }: Props ) {
	const anchor = data.first_date || data.today;
	const [ cursor, setCursor ] = useState( () => {
		const start = parse( anchor );

		return new Date( Date.UTC( start.getUTCFullYear(), start.getUTCMonth(), 1 ) );
	} );

	const first = parse( data.first_date || data.today );
	const last = parse( data.last_date );

	const atStart = monthKey( cursor ) <= monthKey( first );
	const atEnd = monthKey( cursor ) >= monthKey( last );

	const weekdayInitials = useMemo( () => {
		// 2024-01-07 is a Sunday, so index 0 lines up with WordPress' convention.
		return Array.from( { length: 7 }, ( _, i ) =>
			new Date( Date.UTC( 2024, 0, 7 + i ) ).toLocaleDateString( undefined, {
				weekday: 'narrow',
				timeZone: 'UTC',
			} )
		);
	}, [] );

	const startOfWeek = weekStart( data.start_of_week );
	const order = weekOrder( data.start_of_week );

	const year = cursor.getUTCFullYear();
	const month = cursor.getUTCMonth();
	const daysInMonth = new Date( Date.UTC( year, month + 1, 0 ) ).getUTCDate();
	const lead = ( new Date( Date.UTC( year, month, 1 ) ).getUTCDay() - startOfWeek + 7 ) % 7;

	const monthLabel = cursor.toLocaleDateString( undefined, {
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC',
	} );

	const shift = ( delta: number ) =>
		setCursor( ( c ) => new Date( Date.UTC( c.getUTCFullYear(), c.getUTCMonth() + delta, 1 ) ) );

	return (
		<div>
			<div className="ddts:mb-2.5 ddts:flex ddts:items-center ddts:justify-between ddts:gap-2">
				<button
					type="button"
					onClick={ () => shift( -1 ) }
					disabled={ atStart }
					aria-label={ __( 'Previous month' ) }
					className="ddts-press ddts:flex ddts:size-6 ddts:cursor-pointer ddts:items-center ddts:justify-center ddts:rounded ddts:text-stone-400 ddts:hover:bg-stone-100 ddts:hover:text-stone-700 ddts:disabled:pointer-events-none ddts:disabled:opacity-30 ddts:focus-visible:outline-none ddts:focus-visible:ring-2 ddts:focus-visible:ring-brand-300 ddts:dark:hover:bg-stone-800 ddts:dark:hover:text-stone-200"
				>
					<ChevronLeft aria-hidden="true" className="ddts:size-4" />
				</button>

				<span
					aria-live="polite"
					className="ddts:text-[0.8125rem] ddts:font-medium ddts:text-stone-700 ddts:dark:text-stone-200"
				>
					{ monthLabel }
				</span>

				<button
					type="button"
					onClick={ () => shift( 1 ) }
					disabled={ atEnd }
					aria-label={ __( 'Next month' ) }
					className="ddts-press ddts:flex ddts:size-6 ddts:cursor-pointer ddts:items-center ddts:justify-center ddts:rounded ddts:text-stone-400 ddts:hover:bg-stone-100 ddts:hover:text-stone-700 ddts:disabled:pointer-events-none ddts:disabled:opacity-30 ddts:focus-visible:outline-none ddts:focus-visible:ring-2 ddts:focus-visible:ring-brand-300 ddts:dark:hover:bg-stone-800 ddts:dark:hover:text-stone-200"
				>
					<ChevronRight aria-hidden="true" className="ddts:size-4" />
				</button>
			</div>

			<div className="ddts:grid ddts:grid-cols-7 ddts:gap-0.5">
				{ order.map( ( day ) => (
					<span
						key={ day }
						aria-hidden="true"
						className="ddts:pb-1 ddts:text-center ddts:text-[0.625rem] ddts:font-medium ddts:uppercase ddts:tracking-wider ddts:text-stone-400 ddts:dark:text-stone-600"
					>
						{ weekdayInitials[ day ] }
					</span>
				) ) }

				{ Array.from( { length: lead } ).map( ( _, i ) => (
					<span key={ `pad-${ i }` } />
				) ) }

				{ Array.from( { length: daysInMonth } ).map( ( _, i ) => {
					const iso = ymd( new Date( Date.UTC( year, month, i + 1 ) ) );
					const open = Boolean( data.dates[ iso ] );
					const slotCount = data.dates[ iso ]?.length ?? 0;
					const isToday = iso === data.today;
					const isSelected = iso === selected;

					return (
						<button
							key={ iso }
							type="button"
							onClick={ () => open && onSelect( iso ) }
							disabled={ ! open }
							aria-pressed={ isSelected }
							aria-label={ iso }
							className={ cn(
								'ddts-press ddts:relative ddts:flex ddts:aspect-square ddts:items-center ddts:justify-center',
								'ddts:rounded-md ddts:text-[0.75rem] ddts:tabular-nums',
								'ddts:focus-visible:outline-none ddts:focus-visible:ring-2 ddts:focus-visible:ring-brand-400',
								! open &&
									'ddts:cursor-not-allowed ddts:text-stone-300 ddts:line-through ddts:decoration-stone-300 ddts:dark:text-stone-700 ddts:dark:decoration-stone-700',
								open &&
									! isSelected &&
									'ddts:cursor-pointer ddts:bg-brand-50 ddts:font-medium ddts:text-brand-800 ddts:hover:bg-brand-100 ddts:dark:bg-brand-700/20 ddts:dark:text-brand-200 ddts:dark:hover:bg-brand-700/30',
								isSelected &&
									'ddts:cursor-pointer ddts:bg-brand-700 ddts:font-semibold ddts:text-white ddts:dark:bg-brand-500 ddts:dark:text-stone-950'
							) }
						>
							{ i + 1 }

							{ isToday && ! isSelected ? (
								<span
									aria-hidden="true"
									className="ddts:absolute ddts:inset-0 ddts:rounded-md ddts:ring-1 ddts:ring-inset ddts:ring-stone-400 ddts:dark:ring-stone-500"
								/>
							) : null }

							{ /* A dot marks days that still carry a slot, so a date-only
							     day is visibly different from a fully-booked-out one. */ }
							{ open && slotCount > 0 ? (
								<span
									aria-hidden="true"
									className={ cn(
										'ddts:absolute ddts:bottom-0.5 ddts:size-0.5 ddts:rounded-full',
										isSelected ? 'ddts:bg-white/70' : 'ddts:bg-brand-500/60'
									) }
								/>
							) : null }
						</button>
					);
				} ) }
			</div>
		</div>
	);
}
