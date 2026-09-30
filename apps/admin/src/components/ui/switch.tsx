import * as React from 'react';
import { cn } from '@/lib/cn';

export interface SwitchProps
	extends Omit< React.InputHTMLAttributes< HTMLInputElement >, 'type' | 'onChange' > {
	checked: boolean;
	onCheckedChange: ( checked: boolean ) => void;
	label?: string;
}

/**
 * A native checkbox, not Radix.
 *
 * Native means no portal, which means no wp-admin collision for the control this
 * settings screen uses most. The hidden input is deliberately NOT given the
 * `ddts-check` marker — the track's focus ring is driven by `peer-focus-visible`
 * and needs the focus state that the marker would suppress.
 */
const Switch = React.forwardRef< HTMLInputElement, SwitchProps >(
	( { className, checked, onCheckedChange, disabled, label, ...props }, ref ) => (
		<label
			className={ cn(
				'ddts:relative ddts:inline-flex ddts:items-center',
				disabled ? 'ddts:cursor-not-allowed ddts:opacity-60' : 'ddts:cursor-pointer',
				className
			) }
		>
			<input
				ref={ ref }
				type="checkbox"
				role="switch"
				className="ddts:peer ddts:sr-only"
				checked={ checked }
				disabled={ disabled }
				aria-label={ label }
				onChange={ ( event ) => onCheckedChange( event.target.checked ) }
				{ ...props }
			/>
			<span
				aria-hidden="true"
				className={ cn(
					'ddts:h-5 ddts:w-9 ddts:rounded-full ddts:bg-stone-300 ddts:transition-colors',
					'ddts:peer-checked:bg-brand-600 ddts:dark:bg-stone-600',
					'ddts:peer-focus-visible:ring-2 ddts:peer-focus-visible:ring-brand-500 ddts:peer-focus-visible:ring-offset-1'
				) }
			/>
			<span
				aria-hidden="true"
				className={ cn(
					'ddts:pointer-events-none ddts:absolute ddts:left-0.5 ddts:h-4 ddts:w-4 ddts:rounded-full',
					'ddts:bg-white ddts:shadow ddts:transition-transform ddts:peer-checked:translate-x-4'
				) }
			/>
		</label>
	)
);
Switch.displayName = 'Switch';

export { Switch };
