import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface SelectOption {
	value: string;
	label: string;
}

export interface SelectProps
	extends Omit< React.SelectHTMLAttributes< HTMLSelectElement >, 'children' > {
	options: SelectOption[];
}

/**
 * A native <select>, not Radix — same reasoning as Switch: no portal, no
 * wp-admin portal collision, and the OS picker on mobile for free.
 */
const Select = React.forwardRef< HTMLSelectElement, SelectProps >(
	( { className, options, ...props }, ref ) => (
		<div className="ddts:relative ddts:inline-flex ddts:w-full">
			<select
				ref={ ref }
				className={ cn(
					'ddts-control',
					'ddts:h-9 ddts:w-full ddts:appearance-none ddts:rounded-md ddts:pl-3 ddts:pr-8 ddts:text-sm',
					'ddts:disabled:cursor-not-allowed ddts:disabled:opacity-50',
					className
				) }
				{ ...props }
			>
				{ options.map( ( option ) => (
					<option key={ option.value } value={ option.value }>
						{ option.label }
					</option>
				) ) }
			</select>
			<ChevronDown
				aria-hidden="true"
				className="ddts:pointer-events-none ddts:absolute ddts:right-2 ddts:top-1/2 ddts:size-4 ddts:-translate-y-1/2 ddts:text-stone-400"
			/>
		</div>
	)
);
Select.displayName = 'Select';

export { Select };
