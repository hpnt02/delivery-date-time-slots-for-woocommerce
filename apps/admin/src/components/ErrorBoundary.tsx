import { Component, type ErrorInfo, type ReactNode } from 'react';
import { __ } from '@/lib/i18n';

interface Props {
	children: ReactNode;
}

interface State {
	error: Error | null;
}

/**
 * Turns a crash into a message instead of a blank screen.
 *
 * Without this, any uncaught error tears down the React root and the settings
 * page renders as empty white — indistinguishable from a broken install, a
 * failed enqueue or a permissions problem. Showing the actual error is the
 * difference between a five-minute fix and a bug report that says "nothing
 * appears".
 */
export class ErrorBoundary extends Component< Props, State > {
	state: State = { error: null };

	static getDerivedStateFromError( error: Error ): State {
		return { error };
	}

	componentDidCatch( error: Error, info: ErrorInfo ): void {
		// eslint-disable-next-line no-console
		console.error( '[Flexa Delivery] admin crashed', error, info.componentStack );
	}

	render() {
		const { error } = this.state;

		if ( ! error ) {
			return this.props.children;
		}

		return (
			<div className="fd:m-6 fd:max-w-2xl fd:rounded-lg fd:border fd:border-red-200 fd:bg-red-50 fd:px-5 fd:py-4 fd:dark:border-red-500/30 fd:dark:bg-red-500/10">
				<h2 className="fd:text-[0.9375rem] fd:font-semibold fd:text-red-900 fd:dark:text-red-200">
					{ __( 'The delivery settings screen hit an error.' ) }
				</h2>
				<p className="fd:mt-1 fd:text-[0.8125rem] fd:leading-relaxed fd:text-red-800/85 fd:dark:text-red-300/85">
					{ __(
						'Your settings are unaffected. Reload the page; if it keeps happening, the details below identify the cause.'
					) }
				</p>

				<pre className="fd:mt-3 fd:max-h-48 fd:overflow-auto fd:rounded fd:bg-white/70 fd:p-3 fd:font-mono fd:text-[0.75rem] fd:text-red-900 fd:dark:bg-black/30 fd:dark:text-red-200">
					{ error.message }
				</pre>

				<button
					type="button"
					onClick={ () => window.location.reload() }
					className="fd-press fd:mt-3 fd:cursor-pointer fd:rounded-md fd:bg-red-700 fd:px-3 fd:py-1.5 fd:text-[0.8125rem] fd:font-medium fd:text-white fd:hover:bg-red-800"
				>
					{ __( 'Reload' ) }
				</button>
			</div>
		);
	}
}
