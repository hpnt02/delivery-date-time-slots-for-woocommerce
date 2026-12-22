import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
	CalendarDays,
	CalendarPlus,
	ChevronLeft,
	ChevronRight,
	ClipboardList,
	Clock,
	FileSpreadsheet,
	Loader2,
	MapPin,
	Package,
	Search,
	Store,
	Truck,
} from 'lucide-react';
import { AppHeader, type Destination } from '@/components/AppHeader';
import { Badge, type BadgeProps } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DatePicker } from '@/components/ui/date-picker';
import { bootstrap } from '@/lib/api';
import { cn } from '@/lib/cn';
import { __, _n, sprintf } from '@/lib/i18n';
import { weekdayShortNames } from '@/lib/week';
import { useOperations, type OperationOrder } from './useOperations';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Shift a Y-m-d date by whole days. Noon UTC keeps DST out of the sum. */
function shiftDate( date: string, days: number ): string {
	const d = new Date( `${ date }T12:00:00Z` );
	d.setUTCDate( d.getUTCDate() + days );
	return d.toISOString().slice( 0, 10 );
}

function weekday( date: string ): number {
	return new Date( `${ date }T12:00:00Z` ).getUTCDay();
}

function initialDate(): string {
	const fromUrl = new URLSearchParams( window.location.search ).get( 'date' ) ?? '';
	return DATE_RE.test( fromUrl ) ? fromUrl : bootstrap.today;
}

function statusTone( status: string ): BadgeProps[ 'tone' ] {
	if ( 'completed' === status ) {
		return 'success';
	}
	if ( 'processing' === status ) {
		return 'brand';
	}
	if ( [ 'cancelled', 'failed', 'refunded' ].includes( status ) ) {
		return 'danger';
	}
	if ( [ 'pending', 'on-hold' ].includes( status ) ) {
		return 'warn';
	}
	return 'neutral';
}

/** WooCommerce's own order: the life of an order, then the ways it ends early. */
const STATUS_ORDER = [ 'pending', 'on-hold', 'processing', 'completed', 'cancelled', 'refunded', 'failed' ];

function statusRank( status: string ): number {
	const i = STATUS_ORDER.indexOf( status );
	return i < 0 ? STATUS_ORDER.length : i;
}

const isActive = ( o: OperationOrder ) => o.active !== false;

/** Still counted, but someone has to chase them before they can go out. */
const NEEDS_ATTENTION = [ 'pending', 'on-hold', 'failed' ];

/** "2 cancelled", worded per status so the count reads as a phrase. */
function statusNote( status: string, label: string, count: number ): string {
	switch ( status ) {
		case 'pending':
			/* translators: %d: number of orders. */
			return sprintf( _n( '%d awaiting payment', '%d awaiting payment', count ), count );
		case 'on-hold':
			/* translators: %d: number of orders. */
			return sprintf( _n( '%d on hold', '%d on hold', count ), count );
		case 'failed':
			/* translators: %d: number of orders. */
			return sprintf( _n( '%d failed', '%d failed', count ), count );
		case 'cancelled':
			/* translators: %d: number of orders. */
			return sprintf( _n( '%d cancelled', '%d cancelled', count ), count );
		case 'refunded':
			/* translators: %d: number of orders. */
			return sprintf( _n( '%d refunded', '%d refunded', count ), count );
		default:
			/* translators: 1: number of orders, 2: order status name. */
			return sprintf( __( '%1$d %2$s' ), count, label );
	}
}

/** Most notes a stat card shows before folding the rest into "+N more". */
const MAX_NOTES = 3;

function exportHref( date: string, format: 'csv' | 'ics' ): string {
	return `${ bootstrap.exportUrl }&date=${ encodeURIComponent( date ) }&format=${ format }`;
}

export function OperationsPage( { onNavigate }: { onNavigate: ( target: Destination ) => void } ) {
	const [ date, setDate ] = useState( initialDate );
	const [ query, setQuery ] = useState( '' );
	const [ status, setStatus ] = useState( 'all' );
	const { data, isLoading, isError, error, isFetching } = useOperations( date );

	// Keep the address bar on the day being viewed, so a reload or a shared
	// link opens the same list.
	useEffect( () => {
		const url = new URL( window.location.href );
		url.searchParams.set( 'date', date );
		window.history.replaceState( null, '', url.toString() );
	}, [ date ] );

	const orders = useMemo( () => {
		const list = [ ...( data?.orders ?? [] ) ].sort(
			// Orders with no slot (any time) go last.
			( a, b ) => Number( ! a.slot ) - Number( ! b.slot ) || ( a.slotStart ?? '' ).localeCompare( b.slotStart ?? '' ) || a.slot.localeCompare( b.slot ) || a.id - b.id
		);
		const needle = query.trim().toLowerCase();
		const byStatus = 'all' === status ? list : list.filter( ( o ) => o.status === status );

		if ( ! needle ) {
			return byStatus;
		}

		return byStatus.filter( ( o ) =>
			[ o.number, o.customer, o.email, o.phone, o.slot, o.address, o.location ]
				.join( ' ' )
				.toLowerCase()
				.includes( needle )
		);
	}, [ data, query, status ] );

	const listed = data?.orders ?? [];
	// The numbers are about what goes out: a cancelled order is listed, not counted.
	const all = listed.filter( isActive );
	const pickups = all.filter( ( o ) => 'pickup' === o.fulfillment ).length;
	const slots = new Set( all.map( ( o ) => o.slot ).filter( Boolean ) ).size;

	const statusCounts = useMemo( () => {
		const counts = new Map< string, { label: string; count: number } >();
		for ( const o of listed ) {
			const entry = counts.get( o.status ) ?? { label: o.statusLabel, count: 0 };
			entry.count++;
			counts.set( o.status, entry );
		}
		return [ ...counts.entries() ].sort( ( a, b ) => statusRank( a[ 0 ] ) - statusRank( b[ 0 ] ) );
	}, [ listed ] );

	// Under the order count: what is not going out, and what may not yet.
	const notes = useMemo( () => {
		const inactive = new Set( listed.filter( ( o ) => ! isActive( o ) ).map( ( o ) => o.status ) );
		return statusCounts
			.filter( ( [ key ] ) => inactive.has( key ) || NEEDS_ATTENTION.includes( key ) )
			.map( ( [ key, entry ] ) => ( {
				key,
				text: statusNote( key, entry.label, entry.count ),
				warn: NEEDS_ATTENTION.includes( key ),
			} ) );
	}, [ listed, statusCounts ] );

	// A status filter that no longer matches anything on the new day resets.
	useEffect( () => {
		if ( 'all' !== status && data && ! listed.some( ( o ) => o.status === status ) ) {
			setStatus( 'all' );
		}
	}, [ data, listed, status ] );
	const today = data?.today ?? bootstrap.today;

	return (
		<div className="fd-canvas fd:min-h-screen fd:pb-12 fd:text-slate-900 fd:dark:text-slate-100">
			<AppHeader current="operations" onSelect={ onNavigate } />

			{ /* Page title and the downloads. */ }
			<div className="fd:mx-auto fd:flex fd:max-w-7xl fd:flex-wrap fd:items-start fd:justify-between fd:gap-4 fd:px-6 fd:pt-6 fd:pb-4">
				<div className="fd:space-y-1">
					<h1 className="fd:text-2xl fd:font-bold fd:text-slate-900 fd:dark:text-slate-50">
						{ __( 'Delivery operations' ) }
					</h1>
					<p className="fd:text-sm fd:text-slate-600 fd:dark:text-slate-400">
						{ __( 'Every order booked for one day, ready to pack, dispatch or hand to your drivers.' ) }
					</p>
				</div>

				<div className="fd:flex fd:flex-wrap fd:items-center fd:gap-2">
					<Button variant="outline" asChild>
						<a href={ exportHref( date, 'csv' ) }>
							<FileSpreadsheet aria-hidden="true" />
							{ __( 'Export CSV' ) }
						</a>
					</Button>
					<Button variant="outline" asChild>
						<a href={ exportHref( date, 'ics' ) }>
							<CalendarPlus aria-hidden="true" />
							{ __( 'Add to calendar (.ics)' ) }
						</a>
					</Button>
				</div>
			</div>

			<div className="fd:mx-auto fd:max-w-7xl fd:space-y-6 fd:px-6">
				{ /* Day picker: step, jump, or pick from the week strip. */ }
				<section className="fd:rounded-xl fd:border fd:border-slate-200 fd:bg-white fd:p-4 fd:shadow-sm fd:dark:border-slate-700 fd:dark:bg-slate-800">
					<div className="fd:flex fd:flex-wrap fd:items-center fd:gap-3">
						<div className="fd:flex fd:items-center fd:gap-1">
							<Button
								variant="outline"
								size="icon"
								className="fd:h-9 fd:w-9"
								aria-label={ __( 'Previous day' ) }
								onClick={ () => setDate( shiftDate( date, -1 ) ) }
							>
								<ChevronLeft aria-hidden="true" />
							</Button>
							<DatePicker
								aria-label={ __( 'Delivery date' ) }
								className="fd:w-48"
								value={ date }
								onChange={ ( next ) => DATE_RE.test( next ) && setDate( next ) }
							/>
							<Button
								variant="outline"
								size="icon"
								className="fd:h-9 fd:w-9"
								aria-label={ __( 'Next day' ) }
								onClick={ () => setDate( shiftDate( date, 1 ) ) }
							>
								<ChevronRight aria-hidden="true" />
							</Button>
						</div>
						<Button variant="ghost" onClick={ () => setDate( today ) } disabled={ date === today }>
							{ __( 'Today' ) }
						</Button>
						<div className="fd:ml-auto fd:flex fd:items-center fd:gap-2 fd:text-sm fd:font-medium fd:text-slate-700 fd:dark:text-slate-200">
							{ isFetching ? (
								<Loader2 aria-hidden="true" className="fd:size-4 fd:animate-spin fd:text-slate-400" />
							) : (
								<CalendarDays aria-hidden="true" className="fd:size-4 fd:text-slate-400" />
							) }
							{ data?.dateLabel ?? date }
						</div>
					</div>

					{ data?.week.length ? (
						<div className="fd:mt-4 fd:grid fd:grid-cols-7 fd:gap-2">
							{ data.week.map( ( day ) => {
								const active = day.date === date;
								const isToday = day.date === today;

								return (
									<button
										key={ day.date }
										type="button"
										onClick={ () => setDate( day.date ) }
										aria-pressed={ active }
										className={ cn(
											'fd:flex fd:cursor-pointer fd:flex-col fd:items-center fd:gap-0.5 fd:rounded-lg fd:border fd:px-2 fd:py-2 fd:transition-colors',
											active
												? 'fd:border-brand-500 fd:bg-brand-500 fd:text-white'
												: 'fd:border-slate-200 fd:bg-white fd:text-slate-700 fd:hover:border-brand-300 fd:hover:bg-brand-50/50 fd:dark:border-slate-700 fd:dark:bg-slate-900 fd:dark:text-slate-200'
										) }
									>
										<span
											className={ cn(
												'fd:text-xs',
												active ? 'fd:text-white/80' : 'fd:text-slate-500 fd:dark:text-slate-400'
											) }
										>
											{ weekdayShortNames()[ weekday( day.date ) ] ?? '' }
										</span>
										<span className="fd:text-lg fd:font-semibold fd:leading-none">
											{ Number( day.date.slice( 8 ) ) }
										</span>
										<span
											className={ cn(
												'fd:mt-1 fd:rounded-full fd:px-1.5 fd:text-[0.6875rem] fd:font-medium',
												active
													? 'fd:bg-white/20 fd:text-white'
													: day.count > 0
													? 'fd:bg-brand-50 fd:text-brand-700 fd:dark:bg-brand-500/15 fd:dark:text-brand-300'
													: 'fd:text-slate-400'
											) }
										>
											{ day.count }
										</span>
										{ isToday && ! active ? (
											<span className="fd:sr-only">{ __( 'Today' ) }</span>
										) : null }
									</button>
								);
							} ) }
						</div>
					) : null }
				</section>

				{ /* At-a-glance numbers for the selected day. */ }
				<div className="fd:grid fd:grid-cols-2 fd:gap-4 fd:lg:grid-cols-4">
					<Stat
						icon={ ClipboardList }
						label={ __( 'Orders' ) }
						value={ data ? all.length : null }
						note={
							notes.length > 0 ? (
								<StatusNotes notes={ notes } active={ status } onPick={ setStatus } />
							) : undefined
						}
					/>
					<Stat icon={ Truck } label={ __( 'Deliveries' ) } value={ data ? all.length - pickups : null } />
					<Stat icon={ Store } label={ __( 'Pickups' ) } value={ data ? pickups : null } />
					<Stat icon={ Clock } label={ __( 'Time slots in use' ) } value={ data ? slots : null } />
				</div>

				{ /* The dispatch list. */ }
				<section className="fd:overflow-hidden fd:rounded-xl fd:border fd:border-slate-200 fd:bg-white fd:shadow-sm fd:dark:border-slate-700 fd:dark:bg-slate-800">
					<div className="fd:flex fd:flex-wrap fd:items-center fd:gap-3 fd:border-b fd:border-slate-100 fd:bg-slate-50/60 fd:px-5 fd:py-4 fd:dark:border-slate-700 fd:dark:bg-white/5">
						<span
							aria-hidden="true"
							className="fd:flex fd:size-10 fd:shrink-0 fd:items-center fd:justify-center fd:rounded-lg fd:bg-brand-50 fd:text-brand-600 fd:dark:bg-brand-500/15 fd:dark:text-brand-300"
						>
							<Package className="fd:size-5" />
						</span>
						<div className="fd:min-w-0 fd:space-y-0.5">
							<h2 className="fd:text-base fd:font-semibold fd:text-slate-900 fd:dark:text-slate-50">
								{ __( 'Orders for this day' ) }
							</h2>
							<p className="fd:text-sm fd:text-slate-500 fd:dark:text-slate-400">
								{ __( 'Sorted by time slot. Click an order number to open it.' ) }
							</p>
						</div>
						<div className="fd:relative fd:ml-auto fd:w-full fd:sm:w-64">
							<Search
								aria-hidden="true"
								className="fd:pointer-events-none fd:absolute fd:left-2.5 fd:top-1/2 fd:size-4 fd:-translate-y-1/2 fd:text-slate-400"
							/>
							<Input
								type="search"
								// wp-admin pads search inputs unlayered; inline wins.
								style={ { paddingLeft: '2rem' } }
								placeholder={ __( 'Search orders' ) }
								aria-label={ __( 'Search orders' ) }
								value={ query }
								onChange={ ( e ) => setQuery( e.target.value ) }
							/>
						</div>
					</div>

					{ statusCounts.length > 1 ? (
						<div
							role="group"
							aria-label={ __( 'Filter by status' ) }
							className="fd:flex fd:flex-wrap fd:gap-1.5 fd:border-b fd:border-slate-100 fd:px-5 fd:py-3 fd:dark:border-slate-700"
						>
							{ [ [ 'all', { label: __( 'All' ), count: listed.length } ] as const, ...statusCounts ].map( ( [ key, entry ] ) => {
								const on = status === key;
								return (
									<button
										key={ key }
										type="button"
										aria-pressed={ on }
										onClick={ () => setStatus( key ) }
										className={ cn(
											'fd:inline-flex fd:cursor-pointer fd:items-center fd:gap-1.5 fd:rounded-full fd:border fd:border-solid fd:px-3 fd:py-1 fd:text-xs fd:font-medium fd:transition-colors',
											on
												? 'fd:border-brand-500 fd:bg-brand-500 fd:text-white'
												: 'fd:border-slate-200 fd:bg-white fd:text-slate-700 fd:hover:border-brand-300 fd:hover:bg-brand-50 fd:hover:text-brand-700 fd:dark:border-slate-700 fd:dark:bg-slate-900 fd:dark:text-slate-200'
										) }
									>
										{ entry.label }
										<span className={ cn( 'fd:tabular-nums', on ? 'fd:text-white/80' : 'fd:text-slate-400' ) }>
											{ entry.count }
										</span>
									</button>
								);
							} ) }
						</div>
					) : null }

					{ isError ? (
						<p className="fd:px-5 fd:py-8 fd:text-sm fd:text-red-700 fd:dark:text-red-300">
							{ __( 'Orders could not be loaded.' ) }{ ' ' }
							{ error instanceof Error ? error.message : '' }
						</p>
					) : isLoading ? (
						<div className="fd:flex fd:items-center fd:justify-center fd:gap-2 fd:px-5 fd:py-12 fd:text-sm fd:text-slate-500">
							<Loader2 aria-hidden="true" className="fd:size-4 fd:animate-spin" />
							{ __( 'Loading orders' ) }
						</div>
					) : orders.length === 0 ? (
						<EmptyState filtered={ listed.length > 0 } />
					) : (
						<OrdersTable orders={ orders } />
					) }

					{ data?.truncated ? (
						<p className="fd:border-t fd:border-slate-100 fd:px-5 fd:py-3 fd:text-xs fd:text-slate-500 fd:dark:border-slate-700">
							{ __( 'Only the first 500 orders are shown here. The CSV and calendar exports include every order.' ) }
						</p>
					) : null }
				</section>
			</div>
		</div>
	);
}

function Stat( {
	icon: Icon,
	label,
	value,
	note,
}: {
	icon: typeof Truck;
	label: string;
	value: number | null;
	note?: ReactNode;
} ) {
	return (
		<div className="fd:flex fd:items-center fd:gap-3 fd:rounded-xl fd:border fd:border-slate-200 fd:bg-white fd:px-4 fd:py-3 fd:shadow-sm fd:dark:border-slate-700 fd:dark:bg-slate-800">
			<span
				aria-hidden="true"
				className="fd:flex fd:size-10 fd:shrink-0 fd:items-center fd:justify-center fd:rounded-lg fd:bg-slate-100 fd:text-slate-600 fd:dark:bg-white/10 fd:dark:text-slate-300"
			>
				<Icon className="fd:size-5" />
			</span>
			<div className="fd:min-w-0 fd:leading-tight">
				<div className="fd:text-2xl fd:font-semibold fd:text-slate-900 fd:dark:text-slate-50">{ value ?? '–' }</div>
				<div className="fd:text-xs fd:text-slate-500 fd:dark:text-slate-400">{ label }</div>
				{ note ? <div className="fd:mt-1">{ note }</div> : null }
			</div>
		</div>
	);
}

/**
 * "1 awaiting payment", "2 cancelled"… under the order count.
 *
 * Orange for orders someone still has to chase, grey for those that are
 * finished with. Each filters the list below to that status.
 */
function StatusNotes( {
	notes,
	active,
	onPick,
}: {
	notes: { key: string; text: string; warn: boolean }[];
	active: string;
	onPick: ( status: string ) => void;
} ) {
	const shown = notes.slice( 0, MAX_NOTES );
	const rest = notes.slice( MAX_NOTES );

	return (
		<div className="fd:flex fd:flex-wrap fd:items-center fd:gap-x-3 fd:gap-y-0.5 fd:text-xs">
			{ shown.map( ( n ) => (
				<button
					key={ n.key }
					type="button"
					aria-pressed={ active === n.key }
					onClick={ () => onPick( active === n.key ? 'all' : n.key ) }
					title={ __( 'Show only these orders' ) }
					className={ cn(
						'fd:inline-flex fd:cursor-pointer fd:items-center fd:gap-1.5 fd:rounded fd:border-0 fd:bg-transparent fd:p-0 fd:text-xs fd:underline-offset-2 fd:hover:underline fd:focus-visible:underline fd:focus-visible:outline-none',
						n.warn ? 'fd:text-amber-700 fd:dark:text-amber-300' : 'fd:text-slate-500 fd:dark:text-slate-400',
						active === n.key && 'fd:font-semibold fd:underline'
					) }
				>
					<span
						aria-hidden="true"
						className={ cn( 'fd:size-1.5 fd:shrink-0 fd:rounded-full', n.warn ? 'fd:bg-amber-500' : 'fd:bg-slate-400' ) }
					/>
					{ n.text }
				</button>
			) ) }
			{ rest.length > 0 ? (
				<span
					className="fd:cursor-help fd:text-slate-500 fd:dark:text-slate-400"
					title={ rest.map( ( n ) => n.text ).join( ', ' ) }
				>
					{ sprintf(
						/* translators: %d: number of further order statuses not listed. */
						_n( '+%d more', '+%d more', rest.length ),
						rest.length
					) }
				</span>
			) : null }
		</div>
	);
}

function EmptyState( { filtered }: { filtered: boolean } ) {
	return (
		<div className="fd:flex fd:flex-col fd:items-center fd:gap-2 fd:px-5 fd:py-14 fd:text-center">
			<span
				aria-hidden="true"
				className="fd:flex fd:size-12 fd:items-center fd:justify-center fd:rounded-full fd:bg-slate-100 fd:text-slate-400 fd:dark:bg-white/10"
			>
				<CalendarDays className="fd:size-6" />
			</span>
			<p className="fd:text-sm fd:font-semibold fd:text-slate-800 fd:dark:text-slate-100">
				{ filtered ? __( 'No orders match your search.' ) : __( 'No deliveries scheduled for this date.' ) }
			</p>
			{ filtered ? null : (
				<p className="fd:max-w-sm fd:text-sm fd:text-slate-500 fd:dark:text-slate-400">
					{ __( 'Orders show up here once a customer picks this date at checkout. Use the week strip to check other days.' ) }
				</p>
			) }
		</div>
	);
}

function OrdersTable( { orders }: { orders: OperationOrder[] } ) {
	const th =
		'fd:px-5 fd:py-2.5 fd:text-left fd:text-xs fd:font-medium fd:text-slate-500 fd:dark:text-slate-400';
	const td = 'fd:px-5 fd:py-3 fd:align-top';

	return (
		<div className="fd:overflow-x-auto">
			<table className="fd:w-full fd:border-collapse fd:text-sm">
				<thead className="fd:border-b fd:border-slate-100 fd:dark:border-slate-700">
					<tr>
						<th className={ th }>{ __( 'Order' ) }</th>
						<th className={ th }>{ __( 'Customer' ) }</th>
						<th className={ th }>{ __( 'Time slot' ) }</th>
						<th className={ th }>{ __( 'Delivery or pickup' ) }</th>
						<th className={ th }>{ __( 'Status' ) }</th>
						<th className={ cn( th, 'fd:text-right' ) }>{ __( 'Total' ) }</th>
					</tr>
				</thead>
				<tbody className="fd:divide-y fd:divide-slate-100 fd:dark:divide-slate-700">
					{ orders.map( ( o ) => (
						<tr
							key={ o.id }
							className={ cn(
								'fd:hover:bg-slate-50/70 fd:dark:hover:bg-white/5',
								// Still listed so nobody sends it out by mistake, but clearly off the run.
								! isActive( o ) && 'fd:bg-slate-50/60 fd:text-slate-400 fd:[&_td:not(:nth-child(5))]:opacity-60 fd:dark:bg-white/[0.02]'
							) }
						>
							<td className={ td }>
								<a
									href={ o.editUrl }
									className="fd:font-semibold fd:text-brand-600 fd:no-underline fd:hover:underline fd:dark:text-brand-300"
								>
									#{ o.number }
								</a>
								<div className="fd:text-xs fd:text-slate-500 fd:dark:text-slate-400">
									{ sprintf(
										/* translators: %d: number of items in the order. */
										_n( '%d item', '%d items', o.items ),
										o.items
									) }
								</div>
							</td>
							<td className={ td }>
								<div className="fd:font-medium fd:text-slate-900 fd:dark:text-slate-100">{ o.customer }</div>
								<div className="fd:text-xs fd:text-slate-500 fd:dark:text-slate-400">
									{ [ o.phone, o.email ].filter( Boolean ).join( ' · ' ) }
								</div>
							</td>
							<td className={ td }>
								{ o.slot ? (
									<span className="fd:inline-flex fd:items-center fd:gap-1.5 fd:text-slate-800 fd:dark:text-slate-200">
										<Clock aria-hidden="true" className="fd:size-3.5 fd:text-slate-400" />
										<span className={ cn( ! isActive( o ) && 'fd:line-through' ) }>{ o.slot }</span>
									</span>
								) : (
									<span className="fd:text-slate-400">{ __( 'Any time' ) }</span>
								) }
							</td>
							<td className={ td }>
								<Badge tone={ 'pickup' === o.fulfillment ? 'neutral' : 'brand' }>
									{ 'pickup' === o.fulfillment ? (
										<Store aria-hidden="true" className="fd:size-3" />
									) : (
										<Truck aria-hidden="true" className="fd:size-3" />
									) }
									{ 'pickup' === o.fulfillment ? __( 'Pickup' ) : __( 'Delivery' ) }
								</Badge>
								{ o.location || o.address ? (
									<div className="fd:mt-1 fd:flex fd:max-w-xs fd:items-start fd:gap-1 fd:text-xs fd:text-slate-500 fd:dark:text-slate-400">
										<MapPin aria-hidden="true" className="fd:mt-0.5 fd:size-3 fd:shrink-0" />
										{ o.location || o.address }
									</div>
								) : null }
							</td>
							<td className={ td }>
								<Badge tone={ statusTone( o.status ) }>{ o.statusLabel }</Badge>
							</td>
							<td className={ cn( td, 'fd:text-right fd:font-medium fd:tabular-nums' ) }>{ o.total }</td>
						</tr>
					) ) }
				</tbody>
			</table>
		</div>
	);
}
