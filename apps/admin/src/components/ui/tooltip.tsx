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
					'fd:z-[160002] fd:max-w-xs fd:rounded-md fd:bg-slate-900 fd:px-2.5 fd:py-1.5',
					'fd:text-xs fd:text-white fd:shadow-md',
					'fd:dark:bg-slate-100 fd:dark:text-slate-900',
					'fd:data-[state=delayed-open]:animate-in fd:data-[state=closed]:animate-out',
					'fd:data-[state=delayed-open]:fade-in-0 fd:data-[state=closed]:fade-out-0',
					className
				) }
				{ ...props }
			/>
		</TooltipPrimitive.Portal>
	);
} );
TooltipContent.displayName = TooltipPrimitive.Content.displayName;

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
