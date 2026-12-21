import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { useEffectiveTheme } from '@/lib/theme';

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
	React.ElementRef< typeof DialogPrimitive.Overlay >,
	React.ComponentPropsWithoutRef< typeof DialogPrimitive.Overlay >
>( ( { className, ...props }, ref ) => (
	<DialogPrimitive.Overlay
		ref={ ref }
		className={ cn(
			// Above the admin bar (99999) and the collapsed admin menu.
			'fd:fixed fd:inset-0 fd:z-[160001] fd:bg-black/50',
			'fd:data-[state=open]:animate-in fd:data-[state=closed]:animate-out',
			'fd:data-[state=open]:fade-in-0 fd:data-[state=closed]:fade-out-0',
			className
		) }
		{ ...props }
	/>
) );
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

/**
 * Portaled content re-stamps data-theme.
 *
 * Radix mounts this on document.body, outside `.fd-themed`, so without the
 * stamp every `fd:dark:*` class inside the dialog silently no-ops. Setting it
 * here means no call site ever has to think about it.
 */
const DialogContent = React.forwardRef<
	React.ElementRef< typeof DialogPrimitive.Content >,
	React.ComponentPropsWithoutRef< typeof DialogPrimitive.Content >
>( ( { className, children, onEscapeKeyDown, ...props }, ref ) => {
	const theme = useEffectiveTheme();

	return (
		<DialogPrimitive.Portal>
			<DialogOverlay />
			<DialogPrimitive.Content
				ref={ ref }
				data-theme={ theme }
				className={ cn(
					'fd:fixed fd:left-1/2 fd:top-1/2 fd:z-[160002] fd:w-full fd:max-w-lg',
					'fd:-translate-x-1/2 fd:-translate-y-1/2',
					'fd:gap-0 fd:p-0 fd:rounded-lg fd:border fd:border-slate-200 fd:bg-white fd:shadow-lg',
					'fd:dark:border-slate-800 fd:dark:bg-slate-900',
					'fd:data-[state=open]:animate-in fd:data-[state=closed]:animate-out',
					'fd:data-[state=open]:zoom-in-95 fd:data-[state=closed]:zoom-out-95',
					className
				) }
				{ ...props }
				onEscapeKeyDown={ ( event ) => {
					// Esc with a picker open closes the picker only, not the dialog.
					if ( document.querySelector( '.fd-popover' ) ) {
						event.preventDefault();
					}
					onEscapeKeyDown?.( event );
				} }
			>
				{ children }
				<DialogPrimitive.Close
					className={ cn(
						'fd:absolute fd:right-4 fd:top-4 fd:rounded-sm fd:opacity-60 fd:transition-opacity',
						'fd:hover:opacity-100 fd:focus-visible:outline-none fd:focus-visible:ring-2 fd:focus-visible:ring-brand-500'
					) }
				>
					<X aria-hidden="true" className="fd:size-4" />
					<span className="fd:sr-only">Close</span>
				</DialogPrimitive.Close>
			</DialogPrimitive.Content>
		</DialogPrimitive.Portal>
	);
} );
DialogContent.displayName = DialogPrimitive.Content.displayName;

/** Head card / body card / footer — a single stacked header reads cramped. */
const DialogHeader = ( { className, ...props }: React.HTMLAttributes< HTMLDivElement > ) => (
	<div
		className={ cn(
			'fd:flex fd:flex-col fd:gap-1.5 fd:border-b fd:border-slate-200 fd:px-6 fd:py-4 fd:dark:border-slate-800',
			className
		) }
		{ ...props }
	/>
);
DialogHeader.displayName = 'DialogHeader';

const DialogBody = ( { className, ...props }: React.HTMLAttributes< HTMLDivElement > ) => (
	<div className={ cn( 'fd:px-6 fd:py-5', className ) } { ...props } />
);
DialogBody.displayName = 'DialogBody';

const DialogFooter = ( { className, ...props }: React.HTMLAttributes< HTMLDivElement > ) => (
	<div
		className={ cn(
			'fd:flex fd:items-center fd:justify-end fd:gap-2 fd:border-t fd:border-slate-200 fd:px-6 fd:py-4 fd:dark:border-slate-800',
			className
		) }
		{ ...props }
	/>
);
DialogFooter.displayName = 'DialogFooter';

const DialogTitle = React.forwardRef<
	React.ElementRef< typeof DialogPrimitive.Title >,
	React.ComponentPropsWithoutRef< typeof DialogPrimitive.Title >
>( ( { className, ...props }, ref ) => (
	<DialogPrimitive.Title
		ref={ ref }
		className={ cn(
			'fd:text-base fd:font-semibold fd:text-slate-900 fd:dark:text-slate-50',
			className
		) }
		{ ...props }
	/>
) );
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
	React.ElementRef< typeof DialogPrimitive.Description >,
	React.ComponentPropsWithoutRef< typeof DialogPrimitive.Description >
>( ( { className, ...props }, ref ) => (
	<DialogPrimitive.Description
		ref={ ref }
		className={ cn( 'fd:text-sm fd:text-slate-500 fd:dark:text-slate-400', className ) }
		{ ...props }
	/>
) );
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
	Dialog,
	DialogTrigger,
	DialogClose,
	DialogContent,
	DialogHeader,
	DialogBody,
	DialogFooter,
	DialogTitle,
	DialogDescription,
};
