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
			'ddts:block ddts:text-sm ddts:font-medium ddts:leading-none ddts:text-stone-800 ddts:dark:text-stone-100',
			'ddts:peer-disabled:cursor-not-allowed ddts:peer-disabled:opacity-70',
			className
		) }
		{ ...props }
	/>
) );
Label.displayName = LabelPrimitive.Root.displayName;

export { Label };
