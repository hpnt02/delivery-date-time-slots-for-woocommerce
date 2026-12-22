import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { __, sprintf } from '@/lib/i18n';
import type { DeliverySettings } from '@/types';

const DISMISS_KEY = 'fd:setup-dismissed';

interface Step {
	id: string;
	label: string;
	done: boolean;
	/** Section that fixes this step. */
	tab: string;
}

/**
 * "Finish setting up" strip, shown until the essentials are in place or the
 * admin hides it. Reads the saved settings, not the draft, so a step only
 * ticks once the change is actually live.
 */
export function SetupChecklist( {
	settings,
	onGo,
}: {
	settings: DeliverySettings;
	onGo: ( tab: string ) => void;
} ) {
	const [ dismissed, setDismissed ] = useState( () => {
		try {
			return window.localStorage.getItem( DISMISS_KEY ) === '1';
		} catch {
			return false;
		}
	} );

	const steps: Step[] = [
		{ id: 'enabled', label: __( 'Picker enabled' ), done: settings.enabled, tab: 'general' },
		{
			id: 'days',
			label: __( 'Delivery days' ),
			done: ( settings.blocked_weekdays ?? [] ).length < 7,
			tab: 'availability',
		},
		{
			id: 'slots',
			label: __( 'Add time slots' ),
			// Date-only shops have nothing to add here.
			done: ! settings.slots_enabled || ( settings.time_slots ?? [] ).length > 0,
			tab: 'slots',
		},
		{
			id: 'holidays',
			label: __( 'Add closed days' ),
			done: ( settings.blocked_dates ?? [] ).length + ( settings.blocked_recurring ?? [] ).length > 0,
			tab: 'blocked',
		},
	];

	const doneCount = steps.filter( ( s ) => s.done ).length;

	if ( dismissed || doneCount === steps.length ) {
		return null;
	}

	const hide = () => {
		setDismissed( true );
		try {
			window.localStorage.setItem( DISMISS_KEY, '1' );
		} catch {
			// Private mode: it simply comes back next visit.
		}
	};

	return (
		<div className="fd:mb-6 fd:flex fd:flex-wrap fd:items-center fd:gap-4 fd:rounded-xl fd:border fd:border-amber-200 fd:bg-amber-50 fd:px-5 fd:py-4 fd:dark:border-amber-500/30 fd:dark:bg-amber-500/10">
			<div className="fd:leading-tight">
				<div className="fd:text-sm fd:font-semibold fd:text-amber-900 fd:dark:text-amber-200">
					{ __( 'Finish setting up delivery' ) }
				</div>
				<div className="fd:mt-0.5 fd:text-xs fd:text-amber-800/80 fd:dark:text-amber-300/80">
					{ sprintf(
						/* translators: 1: steps done, 2: total steps. */
						__( '%1$d of %2$d done' ),
						doneCount,
						steps.length
					) }
				</div>
			</div>

			<div className="fd:ml-auto fd:flex fd:flex-wrap fd:gap-2">
				{ steps.map( ( step ) =>
					step.done ? (
						<span
							key={ step.id }
							className="fd:inline-flex fd:items-center fd:gap-1.5 fd:rounded-full fd:border fd:border-solid fd:border-emerald-200 fd:bg-emerald-50 fd:px-2.5 fd:py-1 fd:text-xs fd:font-medium fd:text-emerald-700 fd:dark:border-emerald-500/30 fd:dark:bg-emerald-500/10 fd:dark:text-emerald-300"
						>
							<Check aria-hidden="true" className="fd:size-3.5" />
							{ step.label }
						</span>
					) : (
						<button
							key={ step.id }
							type="button"
							onClick={ () => onGo( step.tab ) }
							className={ cn(
								'fd:inline-flex fd:cursor-pointer fd:items-center fd:gap-1.5 fd:rounded-full fd:border fd:border-solid fd:border-amber-300 fd:bg-white fd:px-2.5 fd:py-1 fd:text-xs fd:font-medium fd:text-amber-900 fd:transition-colors',
								'fd:hover:border-amber-500 fd:dark:border-amber-500/40 fd:dark:bg-transparent fd:dark:text-amber-200'
							) }
						>
							<span aria-hidden="true" className="fd:size-1.5 fd:rounded-full fd:bg-amber-500" />
							{ step.label }
						</button>
					)
				) }
			</div>

			<button
				type="button"
				onClick={ hide }
				aria-label={ __( 'Hide setup checklist' ) }
				className="fd:cursor-pointer fd:rounded-md fd:border-0 fd:bg-transparent fd:p-1 fd:text-amber-800/60 fd:hover:bg-amber-100 fd:hover:text-amber-900 fd:dark:text-amber-300/60"
			>
				<X aria-hidden="true" className="fd:size-4" />
			</button>
		</div>
	);
}
