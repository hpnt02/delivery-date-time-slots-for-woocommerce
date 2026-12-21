import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { bootstrap } from '@/lib/api';
import { cn } from '@/lib/cn';
import { __ } from '@/lib/i18n';
import { weekOrder } from '@/lib/week';
import { Popover, usePopoverState } from './popover';

/**
 * Date field with a calendar in the Flexa style.
 *
 * Replaces <input type="date">, whose pop-up calendar is drawn by the browser
 * and cannot be styled. Values stay Y-m-d strings, the same as before.
 */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Noon UTC keeps every calculation clear of DST and timezone edges.
const toDate = ( ymd: string ) => new Date( `${ ymd }T12:00:00Z` );
const toYmd = ( d: Date ) => d.toISOString().slice( 0, 10 );
const addDays = ( ymd: string, n: number ) => {
	const d = toDate( ymd );
	d.setUTCDate( d.getUTCDate() + n );
	return toYmd( d );
};
const monthOf = ( ymd: string ) => ymd.slice( 0, 7 );
const addMonths = ( ym: string, n: number ) => {
	const d = toDate( `${ ym }-01` );
	d.setUTCMonth( d.getUTCMonth() + n );
	return toYmd( d ).slice( 0, 7 );
};

/** The site language from <html lang>, so month and day names follow wp-admin. */
function locale(): string {
	return document.documentElement.lang || 'en-US';
}

function formatLong( ymd: string ): string {
	try {
		return new Intl.DateTimeFormat( locale(), { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' } ).format( toDate( ymd ) );
	} catch {
		return ymd;
	}
}

function formatMonth( ym: string ): string {
	try {
		return new Intl.DateTimeFormat( locale(), { month: 'long', year: 'numeric', timeZone: 'UTC' } ).format( toDate( `${ ym }-01` ) );
	} catch {
		return ym;
	}
}

function weekdayShort( day: number ): string {
	// 2024-09-01 was a Sunday; day 0 = Sunday, the same as WordPress.
	try {
		return new Intl.DateTimeFormat( locale(), { weekday: 'short', timeZone: 'UTC' } ).format( toDate( `2024-09-0${ 1 + day }` ) );
	} catch {
		return String( day );
	}
}

export interface DatePickerProps {
	value: string;
	onChange: ( value: string ) => void;
	'aria-label'?: string;
	placeholder?: string;
	className?: string;
	/** Earliest selectable date, Y-m-d. */
	min?: string;
	/** Show a Clear action. */
	clearable?: boolean;
	disabled?: boolean;
}

export function DatePicker( {
	value,
	onChange,
	placeholder,
	className,
	min,
	clearable = false,
	disabled = false,
	...rest
}: DatePickerProps ) {
	const today = bootstrap.today;
	const valid = DATE_RE.test( value ) ? value : '';
	const { open, setOpen, anchor, close } = usePopoverState< HTMLButtonElement >();
	const [ month, setMonth ] = useState( monthOf( valid || today ) );
	const [ focus, setFocus ] = useState( valid || today );
	const [ panel, setPanel ] = useState< HTMLDivElement | null >( null );

	const order = useMemo( () => weekOrder(), [] );

	const openPanel = () => {
		const start = valid || today;
		setMonth( monthOf( start ) );
		setFocus( start );
		setOpen( true );
	};

	// Keep keyboard focus on the focused day as it moves.
	useEffect( () => {
		if ( open ) {
			panel?.querySelector< HTMLButtonElement >( `[data-day="${ focus }"]` )?.focus( { preventScroll: true } );
		}
	}, [ open, focus, month, panel ] );

	const pick = ( ymd: string ) => {
		if ( min && ymd < min ) {
			return;
		}
		onChange( ymd );
		close( true );
	};

	const moveFocus = ( ymd: string ) => {
		setFocus( ymd );
		setMonth( monthOf( ymd ) );
	};

	const onGridKey = ( e: React.KeyboardEvent ) => {
		const steps: Record< string, number > = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };

		if ( e.key in steps ) {
			e.preventDefault();
			moveFocus( addDays( focus, steps[ e.key ]! ) );
		} else if ( 'PageUp' === e.key || 'PageDown' === e.key ) {
			e.preventDefault();
			const d = toDate( focus );
			d.setUTCMonth( d.getUTCMonth() + ( 'PageUp' === e.key ? -1 : 1 ) );
			moveFocus( toYmd( d ) );
		}
	};

	// Six rows starting on the site's first day of the week.
	const days = useMemo( () => {
		const first = `${ month }-01`;
		const lead = ( toDate( first ).getUTCDay() - order[ 0 ]! + 7 ) % 7;
		const start = addDays( first, -lead );
		return Array.from( { length: 42 }, ( _, i ) => addDays( start, i ) );
	}, [ month, order ] );

	return (
		<>
			<button
				ref={ anchor }
				type="button"
				disabled={ disabled }
				aria-haspopup="dialog"
				aria-expanded={ open }
				aria-label={ rest[ 'aria-label' ] ? `${ rest[ 'aria-label' ] }${ valid ? `: ${ formatLong( valid ) }` : '' }` : undefined }
				onClick={ () => ( open ? close( true ) : openPanel() ) }
				className={ cn(
					'fd-control',
					'fd:inline-flex fd:h-9 fd:w-full fd:cursor-pointer fd:items-center fd:gap-2 fd:rounded-md fd:px-3 fd:text-left fd:text-sm',
					'fd:disabled:cursor-not-allowed fd:disabled:opacity-50',
					open && 'fd-control-open',
					className
				) }
			>
				<CalendarDays aria-hidden="true" className="fd:size-4 fd:shrink-0 fd:text-slate-400" />
				<span className={ cn( 'fd:min-w-0 fd:flex-1 fd:truncate', ! valid && 'fd:text-slate-400' ) }>
					{ valid ? formatLong( valid ) : placeholder ?? __( 'Pick a date' ) }
				</span>
			</button>

			<Popover
				open={ open }
				anchor={ anchor }
				onClose={ close }
				role="dialog"
				aria-label={ rest[ 'aria-label' ] ?? __( 'Choose a date' ) }
				className="fd:w-72 fd:p-3"
			>
						<div ref={ setPanel }>
							<div className="fd:mb-2 fd:flex fd:items-center fd:justify-between">
								<button
									type="button"
									aria-label={ __( 'Previous month' ) }
									onClick={ () => setMonth( addMonths( month, -1 ) ) }
									className="fd:flex fd:size-8 fd:cursor-pointer fd:items-center fd:justify-center fd:rounded-md fd:border-0 fd:bg-transparent fd:text-slate-500 fd:hover:bg-brand-100 fd:hover:text-brand-700 fd:dark:hover:bg-white/10"
								>
									<ChevronLeft aria-hidden="true" className="fd:size-4" />
								</button>
								<div aria-live="polite" className="fd:text-sm fd:font-semibold fd:capitalize">
									{ formatMonth( month ) }
								</div>
								<button
									type="button"
									aria-label={ __( 'Next month' ) }
									onClick={ () => setMonth( addMonths( month, 1 ) ) }
									className="fd:flex fd:size-8 fd:cursor-pointer fd:items-center fd:justify-center fd:rounded-md fd:border-0 fd:bg-transparent fd:text-slate-500 fd:hover:bg-brand-100 fd:hover:text-brand-700 fd:dark:hover:bg-white/10"
								>
									<ChevronRight aria-hidden="true" className="fd:size-4" />
								</button>
							</div>

							<div role="grid" onKeyDown={ onGridKey } className="fd:grid fd:grid-cols-7 fd:gap-0.5">
								{ order.map( ( d ) => (
									<div
										key={ d }
										role="columnheader"
										className="fd:pb-1 fd:text-center fd:text-[0.6875rem] fd:font-medium fd:text-slate-400"
									>
										{ weekdayShort( d ) }
									</div>
								) ) }
								{ days.map( ( ymd ) => {
									const outside = monthOf( ymd ) !== month;
									const selected = ymd === valid;
									const isToday = ymd === today;
									const blocked = !! min && ymd < min;

									return (
										<button
											key={ ymd }
											type="button"
											role="gridcell"
											data-day={ ymd }
											tabIndex={ ymd === focus ? 0 : -1 }
											aria-selected={ selected }
											aria-current={ isToday ? 'date' : undefined }
											aria-label={ formatLong( ymd ) }
											disabled={ blocked }
											onClick={ () => pick( ymd ) }
											className={ cn(
												'fd:relative fd:flex fd:h-9 fd:cursor-pointer fd:items-center fd:justify-center fd:rounded-md fd:border-0 fd:text-sm fd:tabular-nums fd:transition-colors',
												'fd:focus-visible:outline-none fd:focus-visible:ring-2 fd:focus-visible:ring-brand-500',
												selected
													? 'fd:bg-brand-600 fd:font-semibold fd:text-white fd:hover:bg-brand-700'
													: cn(
															'fd:bg-transparent fd:hover:bg-brand-100 fd:hover:text-brand-700 fd:dark:hover:bg-brand-500/25',
															outside ? 'fd:text-slate-300 fd:dark:text-slate-600' : 'fd:text-slate-700 fd:dark:text-slate-200',
															isToday && 'fd:font-semibold fd:text-brand-600 fd:dark:text-brand-300'
													  ),
												blocked && 'fd:cursor-not-allowed fd:text-slate-300 fd:line-through fd:hover:bg-transparent'
											) }
										>
											{ Number( ymd.slice( 8 ) ) }
											{ isToday && ! selected ? (
												<span
													aria-hidden="true"
													className="fd:absolute fd:bottom-1 fd:size-1 fd:rounded-full fd:bg-brand-500"
												/>
											) : null }
										</button>
									);
								} ) }
							</div>

							<div className="fd:mt-2 fd:flex fd:items-center fd:justify-between fd:border-0 fd:border-t fd:border-solid fd:border-slate-100 fd:pt-2 fd:dark:border-slate-700">
								{ clearable && valid ? (
									<button
										type="button"
										onClick={ () => {
											onChange( '' );
											close( true );
										} }
										className="fd:cursor-pointer fd:rounded-md fd:border-0 fd:bg-transparent fd:px-2 fd:py-1 fd:text-[0.8125rem] fd:font-medium fd:text-slate-500 fd:hover:bg-brand-100 fd:hover:text-brand-700 fd:dark:hover:bg-white/10"
									>
										{ __( 'Clear' ) }
									</button>
								) : (
									<span />
								) }
								<button
									type="button"
									disabled={ !! min && today < min }
									onClick={ () => pick( today ) }
									className="fd:cursor-pointer fd:rounded-md fd:border-0 fd:bg-transparent fd:px-2 fd:py-1 fd:text-[0.8125rem] fd:font-medium fd:text-brand-600 fd:hover:bg-brand-100 fd:disabled:opacity-40 fd:dark:text-brand-300 fd:dark:hover:bg-brand-500/25"
								>
									{ __( 'Today' ) }
								</button>
							</div>
						</div>
			</Popover>
		</>
	);
}
