import * as React from 'react';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { cn } from '@/lib/cn';
import { useEffectiveTheme } from '@/lib/theme';

const TooltipProvider = TooltipPrimitive.Provider;
const Tooltip = TooltipPrimitive.Root;
const TooltipTrigger = TooltipPrimitive.Trigger;

/** Stamps data-theme for the same portal reason documented in dialog.tsx. */
const TooltipContent = React.forwardRef<
	React.ElementRef< typeof TooltipPrimitive.Content >,
	React.ComponentPropsWithoutRef< typeof TooltipPrimitive.Content >
>( ( { className, sideOffset = 6, ...props }, ref ) => {
	const theme = useEffectiveTheme();

	return (
		<TooltipPrimitive.Portal>
			<TooltipPrimitive.Content
				ref={ ref }
				data-theme={ theme }
				sideOffset={ sideOffset }
				className={ cn(
					'ddts:z-[160002] ddts:max-w-xs ddts:rounded-md ddts:bg-stone-900 ddts:px-2.5 ddts:py-1.5',
					'ddts:text-xs ddts:text-white ddts:shadow-md',
					'ddts:dark:bg-stone-100 ddts:dark:text-stone-900',
					'ddts:data-[state=delayed-open]:animate-in ddts:data-[state=closed]:animate-out',
					'ddts:data-[state=delayed-open]:fade-in-0 ddts:data-[state=closed]:fade-out-0',
					className
				) }
				{ ...props }
			/>
		</TooltipPrimitive.Portal>
	);
} );
TooltipContent.displayName = TooltipPrimitive.Content.displayName;

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
