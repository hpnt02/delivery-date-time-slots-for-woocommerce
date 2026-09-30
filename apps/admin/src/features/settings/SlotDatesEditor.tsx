import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { __, sprintf } from '@/lib/i18n';

interface Props {
	dates: string[];
	onChange: ( dates: string[] ) => void;
}

/** "24 Dec 2026" — the same shape the blocked-date chips use. */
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
 * The dates one slot is pinned to.
 *
 * A slot with dates runs on those and nothing else, and on those dates it is
 * the only slot offered — which is what makes "on the 24th we only run
 * 10:00–14:00" a single slot rather than a block on every other one.
 */
export function SlotDatesEditor( { dates, onChange }: Props ) {
	const [ value, setValue ] = useState( '' );

	const add = () => {
		if ( ! /^\d{4}-\d{2}-\d{2}$/.test( value ) || dates.includes( value ) ) {
			return;
		}

		onChange( [ ...dates, value ].sort() );
		setValue( '' );
	};

	return (
		<div className="ddts:w-full">
			<div className="ddts:flex ddts:flex-wrap ddts:items-center ddts:gap-2">
				<Input
					type="date"
					aria-label={ __( 'Date this slot runs on' ) }
					className="ddts:w-44"
					value={ value }
					onChange={ ( event ) => setValue( event.target.value ) }
				/>
				<Button size="sm" variant="outline" onClick={ add }>
					<Plus aria-hidden="true" />
					{ __( 'Add date' ) }
				</Button>
			</div>

			{ dates.length > 0 ? (
				<ul className="ddts:mt-2 ddts:flex ddts:flex-wrap ddts:gap-1.5">
					{ dates.map( ( date ) => (
						<li key={ date }>
							<span className="ddts:inline-flex ddts:items-center ddts:gap-1.5 ddts:rounded-md ddts:border ddts:border-brand-200 ddts:bg-brand-50 ddts:py-0.5 ddts:pl-2 ddts:pr-1 ddts:text-[0.75rem] ddts:text-brand-800 ddts:dark:border-brand-900 ddts:dark:bg-brand-900/30 ddts:dark:text-brand-200">
								<span>{ readable( date ) }</span>
								<button
									type="button"
									aria-label={ sprintf(
										/* translators: %s: a date this slot is pinned to. */
										__( 'Stop running on %s' ),
										readable( date )
									) }
									onClick={ () => onChange( dates.filter( ( d ) => d !== date ) ) }
									className="ddts:flex ddts:size-4 ddts:cursor-pointer ddts:items-center ddts:justify-center ddts:rounded ddts:text-brand-500 ddts:transition-colors ddts:hover:bg-red-50 ddts:hover:text-red-700 ddts:focus-visible:outline-none ddts:focus-visible:ring-2 ddts:focus-visible:ring-brand-300 ddts:dark:hover:bg-red-500/15 ddts:dark:hover:text-red-300"
								>
									<X aria-hidden="true" className="ddts:size-2.5" />
								</button>
							</span>
						</li>
					) ) }
				</ul>
			) : (
				/* An empty list is not "pinned to nothing" — the slot quietly falls
				   back to its weekday rules, which is not what the admin just asked
				   for. Say so rather than let it look configured. */
				<p className="ddts:mt-2 ddts:text-[0.75rem] ddts:text-amber-700 ddts:dark:text-amber-400">
					{ __( 'Add a date, or this slot keeps following the weekday rules.' ) }
				</p>
			) }
		</div>
	);
}
