import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2, Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import {
	Dialog,
	DialogTrigger,
	DialogContent,
	DialogHeader,
	DialogBody,
	DialogFooter,
	DialogTitle,
	DialogDescription,
	DialogClose,
} from '@/components/ui/dialog';
import { cn } from '@/lib/cn';
import { bootstrap } from '@/lib/api';
import { __, _n, sprintf } from '@/lib/i18n';
import { useHolidays, useHolidayCountries } from './useHolidays';

function readable( iso: string ): string {
	const [ y, m, d ] = iso.split( '-' ).map( Number );

	if ( ! y || ! m || ! d ) {
		return iso;
	}

	return new Date( Date.UTC( y, m - 1, d ) ).toLocaleDateString( undefined, {
		weekday: 'short',
		day: 'numeric',
		month: 'short',
		timeZone: 'UTC',
	} );
}

export interface ImportedHoliday {
	date: string;
	name: string;
	/** False for holidays that move year to year, like Easter. */
	fixed: boolean;
}

interface Props {
	/** Dates already blocked; these are shown as done, not offered again. */
	existing: string[];
	onAdd: ( holidays: ImportedHoliday[], everyYear: boolean ) => void;
}

/**
 * Bulk-add public holidays to the blocked list.
 *
 * The network request only happens once this dialog is open and a country is
 * chosen — the plugin contacts nothing on its own.
 */
export function HolidayImportDialog( { existing, onAdd }: Props ) {
	const [ open, setOpen ] = useState( false );
	const [ country, setCountry ] = useState( bootstrap.storeCountry || 'US' );
	const [ year, setYear ] = useState( new Date().getFullYear() );
	const [ picked, setPicked ] = useState< string[] >( [] );
	const [ everyYear, setEveryYear ] = useState( false );
	const existingRef = useRef( existing );
	existingRef.current = existing;

	const countries = useHolidayCountries( open );
	const holidays = useHolidays( country, year, open );

	// Memoised: `?? []` would hand back a brand-new array on every render, and
	// the effect below depends on this value. That combination re-ran the effect
	// on every render, which set state, which re-rendered — an infinite loop that
	// tore down the whole admin app.
	const rows = useMemo( () => holidays.data?.holidays ?? [], [ holidays.data ] );

	// Pre-tick the national holidays that are not blocked yet; regional ones are
	// left for the merchant to opt into, since they do not apply everywhere.
	// Keyed on the fetched payload only: re-seeding whenever `existing` changes
	// would fight the merchant's own ticking.
	useEffect( () => {
		if ( ! open ) {
			return;
		}

		setPicked(
			rows.filter( ( h ) => h.global && ! existingRef.current.includes( h.date ) ).map( ( h ) => h.date )
		);
	}, [ rows, open ] );

	const countryOptions = useMemo( () => {
		const list = countries.data?.countries ?? [];

		return list.length > 0
			? list.map( ( c ) => ( { value: c.code, label: `${ c.name } (${ c.code })` } ) )
			: [ { value: country, label: country } ];
	}, [ countries.data, country ] );

	const thisYear = new Date().getFullYear();
	const yearOptions = [ thisYear, thisYear + 1, thisYear + 2 ].map( ( y ) => ( {
		value: String( y ),
		label: String( y ),
	} ) );

	const toggle = ( date: string ) =>
		setPicked( ( current ) =>
			current.includes( date ) ? current.filter( ( d ) => d !== date ) : [ ...current, date ]
		);

	const confirm = () => {
		onAdd(
			picked.map( ( date ) => {
				const row = rows.find( ( h ) => h.date === date );

				return {
					date,
					name: row?.localName || row?.name || '',
					// Absent on a payload cached before this field existed; treating
					// that as "moves" is the safe way round, since it only warns.
					fixed: row?.fixed ?? false,
				};
			} ),
			everyYear
		);
		setOpen( false );
	};

	// Only fixed-date holidays repeat on the same month-day. Easter and the
	// Mondays that follow it move, so pinning them to 04-03 would close the
	// wrong day every year after this one.
	const movable = picked.filter( ( date ) => {
		const row = rows.find( ( h ) => h.date === date );

		return row ? ! row.fixed : false;
	} );

	return (
		<Dialog open={ open } onOpenChange={ setOpen }>
			<DialogTrigger asChild>
				<Button size="sm" variant="outline">
					<Globe aria-hidden="true" />
					{ __( 'Import holidays' ) }
				</Button>
			</DialogTrigger>

			<DialogContent className="ddts:max-w-xl">
				<DialogHeader>
					<DialogTitle>{ __( 'Import public holidays' ) }</DialogTitle>
					<DialogDescription>
						{ __(
							'Fetched from the Nager.Date public holiday service when you pick a country. Nothing is sent about your store.'
						) }
					</DialogDescription>
				</DialogHeader>

				<DialogBody className="ddts:max-h-[60vh] ddts:overflow-y-auto">
					<div className="ddts:flex ddts:flex-wrap ddts:gap-4">
						<div className="ddts:min-w-52 ddts:flex-1">
							<Label htmlFor="ddts-holiday-country" className="ddts:mb-1.5">
								{ __( 'Country' ) }
							</Label>
							<Select
								id="ddts-holiday-country"
								value={ country }
								disabled={ countries.isLoading }
								onChange={ ( e ) => setCountry( e.target.value ) }
								options={ countryOptions }
							/>
						</div>

						<div className="ddts:w-28">
							<Label htmlFor="ddts-holiday-year" className="ddts:mb-1.5">
								{ __( 'Year' ) }
							</Label>
							<Select
								id="ddts-holiday-year"
								value={ String( year ) }
								onChange={ ( e ) => setYear( Number( e.target.value ) ) }
								options={ yearOptions }
							/>
						</div>
					</div>

					<div className="ddts:mt-4">
						{ holidays.isLoading ? (
							<p className="ddts:flex ddts:items-center ddts:gap-2 ddts:py-6 ddts:text-[0.8125rem] ddts:text-stone-500">
								<Loader2 aria-hidden="true" className="ddts:size-4 ddts:animate-spin" />
								{ __( 'Fetching holidays…' ) }
							</p>
						) : holidays.isError ? (
							<p className="ddts:rounded-md ddts:border ddts:border-red-200 ddts:bg-red-50 ddts:px-3 ddts:py-2.5 ddts:text-[0.8125rem] ddts:text-red-800 ddts:dark:border-red-500/30 ddts:dark:bg-red-500/10 ddts:dark:text-red-200">
								{ holidays.error instanceof Error
									? holidays.error.message
									: __( 'Could not load holidays.' ) }
							</p>
						) : rows.length === 0 ? (
							<p className="ddts:py-6 ddts:text-center ddts:text-[0.8125rem] ddts:text-stone-500">
								{ __( 'No holidays listed for that country and year.' ) }
							</p>
						) : (
							<ul className="ddts:flex ddts:flex-col ddts:gap-0.5">
								{ rows.map( ( holiday ) => {
									const already = existing.includes( holiday.date );
									const checked = already || picked.includes( holiday.date );

									return (
										<li key={ `${ holiday.date }-${ holiday.name }` }>
											<label
												className={ cn(
													'ddts:flex ddts:items-center ddts:gap-3 ddts:rounded-md ddts:px-2 ddts:py-2 ddts:text-[0.8125rem]',
													already
														? 'ddts:opacity-55'
														: 'ddts:cursor-pointer ddts:hover:bg-stone-50 ddts:dark:hover:bg-stone-800/50'
												) }
											>
												<input
													type="checkbox"
													className="ddts-check ddts:size-4 ddts:shrink-0 ddts:accent-brand-600"
													checked={ checked }
													disabled={ already }
													onChange={ () => toggle( holiday.date ) }
												/>

												<span className="ddts:w-28 ddts:shrink-0 ddts:tabular-nums ddts:text-stone-500 ddts:dark:text-stone-400">
													{ readable( holiday.date ) }
												</span>

												<span className="ddts:min-w-0 ddts:flex-1 ddts:truncate ddts:text-stone-800 ddts:dark:text-stone-100">
													{ holiday.localName || holiday.name }
												</span>

												{ already ? (
													<span className="ddts:shrink-0 ddts:text-[0.6875rem] ddts:text-stone-400">
														{ __( 'already blocked' ) }
													</span>
												) : ! holiday.global ? (
													<span className="ddts:shrink-0 ddts:rounded ddts:bg-amber-100 ddts:px-1.5 ddts:py-0.5 ddts:text-[0.6875rem] ddts:text-amber-800 ddts:dark:bg-amber-500/15 ddts:dark:text-amber-300">
														{ __( 'regional' ) }
													</span>
												) : null }
											</label>
										</li>
									);
								} ) }
							</ul>
						) }
					</div>
				</DialogBody>
				<div className="ddts:border-t ddts:border-stone-150 ddts:px-6 ddts:py-3.5 ddts:dark:border-stone-800">
					<label className="ddts:flex ddts:cursor-pointer ddts:items-start ddts:gap-2.5">
						<input
							type="checkbox"
							className="ddts-check ddts:mt-0.5 ddts:size-4 ddts:shrink-0 ddts:cursor-pointer ddts:accent-brand-600"
							checked={ everyYear }
							onChange={ ( event ) => setEveryYear( event.target.checked ) }
						/>
						<span>
							<span className="ddts:block ddts:text-[0.8125rem] ddts:font-medium ddts:text-stone-800 ddts:dark:text-stone-100">
								{ __( 'Close these every year' ) }
							</span>
							<span className="ddts:mt-0.5 ddts:block ddts:text-[0.75rem] ddts:leading-relaxed ddts:text-stone-500 ddts:dark:text-stone-400">
								{ __(
									'Blocks the day and month rather than this one date, so you do not have to import next year.'
								) }
							</span>
				
							{ /* The one case where "every year" is simply wrong. Warn instead of
							     blocking: the merchant may still want the fixed ones repeated. */ }
							{ everyYear && movable.length > 0 ? (
								<span className="ddts:mt-1.5 ddts:block ddts:text-[0.75rem] ddts:leading-relaxed ddts:text-amber-700 ddts:dark:text-amber-400">
									{ sprintf(
										/* translators: %d: number of holidays that move each year. */
										_n(
											'%d of these moves each year, so it will be added for this year only.',
											'%d of these move each year, so they will be added for this year only.',
											movable.length
										),
										movable.length
									) }
								</span>
							) : null }
						</span>
					</label>
				</div>

				<DialogFooter>
					<DialogClose asChild>
						<Button variant="ghost" size="sm">
							{ __( 'Cancel' ) }
						</Button>
					</DialogClose>
					<Button size="sm" onClick={ confirm } disabled={ picked.length === 0 }>
						<Download aria-hidden="true" />
						{ sprintf(
							/* translators: %d: number of dates being added. */
							_n( 'Block %d date', 'Block %d dates', picked.length ),
							picked.length
						) }
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
