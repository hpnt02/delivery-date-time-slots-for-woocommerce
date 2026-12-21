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
 * `fd-check` marker — the track's focus ring is driven by `peer-focus-visible`
 * and needs the focus state that the marker would suppress.
 */
const Switch = React.forwardRef< HTMLInputElement, SwitchProps >(
	( { className, checked, onCheckedChange, disabled, label, ...props }, ref ) => (
		<label
			className={ cn(
				'fd:relative fd:inline-flex fd:items-center',
				disabled ? 'fd:cursor-not-allowed fd:opacity-60' : 'fd:cursor-pointer',
				className
			) }
		>
			<input
				ref={ ref }
				type="checkbox"
				role="switch"
				className="fd:peer fd:sr-only"
				checked={ checked }
				disabled={ disabled }
				aria-label={ label }
				onChange={ ( event ) => onCheckedChange( event.target.checked ) }
				{ ...props }
			/>
			<span
				aria-hidden="true"
				className={ cn(
					'fd:h-5 fd:w-9 fd:rounded-full fd:bg-slate-300 fd:transition-colors',
					'fd:peer-checked:bg-brand-600 fd:dark:bg-slate-600',
					'fd:peer-focus-visible:ring-2 fd:peer-focus-visible:ring-brand-500 fd:peer-focus-visible:ring-offset-1'
				) }
			/>
			<span
				aria-hidden="true"
				className={ cn(
					'fd:pointer-events-none fd:absolute fd:left-0.5 fd:h-4 fd:w-4 fd:rounded-full',
					'fd:bg-white fd:shadow fd:transition-transform fd:peer-checked:translate-x-4'
				) }
			/>
		</label>
	)
);
Switch.displayName = 'Switch';

export { Switch };
