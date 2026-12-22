import * as React from 'react';
import * as LabelPrimitive from '@radix-ui/react-label';
import { cn } from '@/lib/cn';

/**
 * Radix renders an inline <label>. A label-over-input stack relying on
 * `space-y-*` collapses because the gap sits on an inline box — hence the
 * explicit `block` in the base classes.
 */
const Label = React.forwardRef<
	React.ElementRef< typeof LabelPrimitive.Root >,
	React.ComponentPropsWithoutRef< typeof LabelPrimitive.Root >
>( ( { className, ...props }, ref ) => (
	<LabelPrimitive.Root
		ref={ ref }
		className={ cn(
			'fd:block fd:text-sm fd:font-medium fd:leading-none fd:text-slate-800 fd:dark:text-slate-100',
			'fd:peer-disabled:cursor-not-allowed fd:peer-disabled:opacity-70',
			className
		) }
		{ ...props }
	/>
) );
Label.displayName = LabelPrimitive.Root.displayName;

export { Label };
