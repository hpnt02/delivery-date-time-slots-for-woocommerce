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
			<div className="fd:mb-2.5 fd:flex fd:items-center fd:justify-between fd:gap-2">
				<button
					type="button"
					onClick={ () => shift( -1 ) }
					disabled={ atStart }
					aria-label={ __( 'Previous month' ) }
					className="fd-press fd:flex fd:size-6 fd:cursor-pointer fd:items-center fd:justify-center fd:rounded fd:text-slate-400 fd:hover:bg-slate-100 fd:hover:text-slate-700 fd:disabled:pointer-events-none fd:disabled:opacity-30 fd:focus-visible:outline-none fd:focus-visible:ring-2 fd:focus-visible:ring-brand-300 fd:dark:hover:bg-slate-800 fd:dark:hover:text-slate-200"
				>
					<ChevronLeft aria-hidden="true" className="fd:size-4" />
				</button>

				<span
					aria-live="polite"
					className="fd:text-[0.8125rem] fd:font-medium fd:text-slate-700 fd:dark:text-slate-200"
				>
					{ monthLabel }
				</span>

				<button
					type="button"
					onClick={ () => shift( 1 ) }
					disabled={ atEnd }
					aria-label={ __( 'Next month' ) }
					className="fd-press fd:flex fd:size-6 fd:cursor-pointer fd:items-center fd:justify-center fd:rounded fd:text-slate-400 fd:hover:bg-slate-100 fd:hover:text-slate-700 fd:disabled:pointer-events-none fd:disabled:opacity-30 fd:focus-visible:outline-none fd:focus-visible:ring-2 fd:focus-visible:ring-brand-300 fd:dark:hover:bg-slate-800 fd:dark:hover:text-slate-200"
				>
					<ChevronRight aria-hidden="true" className="fd:size-4" />
				</button>
			</div>

			<div className="fd:grid fd:grid-cols-7 fd:gap-0.5">
				{ order.map( ( day ) => (
					<span
						key={ day }
						aria-hidden="true"
						className="fd:pb-1 fd:text-center fd:text-[0.625rem] fd:font-medium fd:uppercase fd:tracking-wider fd:text-slate-400 fd:dark:text-slate-600"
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
								'fd-press fd:relative fd:flex fd:aspect-square fd:items-center fd:justify-center',
								'fd:rounded-md fd:text-[0.75rem] fd:tabular-nums',
								'fd:focus-visible:outline-none fd:focus-visible:ring-2 fd:focus-visible:ring-brand-400',
								! open &&
									'fd:cursor-not-allowed fd:text-slate-300 fd:line-through fd:decoration-slate-300 fd:dark:text-slate-700 fd:dark:decoration-slate-700',
								open &&
									! isSelected &&
									'fd:cursor-pointer fd:bg-brand-50 fd:font-medium fd:text-brand-800 fd:hover:bg-brand-100 fd:dark:bg-brand-700/20 fd:dark:text-brand-200 fd:dark:hover:bg-brand-700/30',
								isSelected &&
									'fd:cursor-pointer fd:bg-brand-700 fd:font-semibold fd:text-white fd:dark:bg-brand-500 fd:dark:text-slate-950'
							) }
						>
							{ i + 1 }

							{ isToday && ! isSelected ? (
								<span
									aria-hidden="true"
									className="fd:absolute fd:inset-0 fd:rounded-md fd:ring-1 fd:ring-inset fd:ring-slate-400 fd:dark:ring-slate-500"
								/>
							) : null }

							{ /* A dot marks days that still carry a slot, so a date-only
							     day is visibly different from a fully-booked-out one. */ }
							{ open && slotCount > 0 ? (
								<span
									aria-hidden="true"
									className={ cn(
										'fd:absolute fd:bottom-0.5 fd:size-0.5 fd:rounded-full',
										isSelected ? 'fd:bg-white/70' : 'fd:bg-brand-500/60'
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
