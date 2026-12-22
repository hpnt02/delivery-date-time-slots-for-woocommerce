import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { DatePicker } from '@/components/ui/date-picker';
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
		<div className="fd:w-full">
			<div className="fd:flex fd:flex-wrap fd:items-center fd:gap-2">
				<DatePicker
					aria-label={ __( 'Date this slot runs on' ) }
					className="fd:w-48"
					value={ value }
					onChange={ setValue }
				/>
				<Button size="sm" variant="outline" onClick={ add }>
					<Plus aria-hidden="true" />
					{ __( 'Add date' ) }
				</Button>
			</div>

			{ dates.length > 0 ? (
				<ul className="fd:mt-2 fd:flex fd:flex-wrap fd:gap-1.5">
					{ dates.map( ( date ) => (
						<li key={ date }>
							<span className="fd:inline-flex fd:items-center fd:gap-1.5 fd:rounded-md fd:border fd:border-brand-200 fd:bg-brand-50 fd:py-0.5 fd:pl-2 fd:pr-1 fd:text-[0.75rem] fd:text-brand-800 fd:dark:border-brand-900 fd:dark:bg-brand-900/30 fd:dark:text-brand-200">
								<span>{ readable( date ) }</span>
								<button
									type="button"
									aria-label={ sprintf(
										/* translators: %s: a date this slot is pinned to. */
										__( 'Stop running on %s' ),
										readable( date )
									) }
									onClick={ () => onChange( dates.filter( ( d ) => d !== date ) ) }
									className="fd:flex fd:size-4 fd:cursor-pointer fd:items-center fd:justify-center fd:rounded fd:text-brand-500 fd:transition-colors fd:hover:bg-red-50 fd:hover:text-red-700 fd:focus-visible:outline-none fd:focus-visible:ring-2 fd:focus-visible:ring-brand-300 fd:dark:hover:bg-red-500/15 fd:dark:hover:text-red-300"
								>
									<X aria-hidden="true" className="fd:size-2.5" />
								</button>
							</span>
						</li>
					) ) }
				</ul>
			) : (
				/* An empty list is not "pinned to nothing" — the slot quietly falls
				   back to its weekday rules, which is not what the admin just asked
				   for. Say so rather than let it look configured. */
				<p className="fd:mt-2 fd:text-[0.75rem] fd:text-amber-700 fd:dark:text-amber-400">
					{ __( 'Add a date, or this slot keeps following the weekday rules.' ) }
				</p>
			) }
		</div>
	);
}
