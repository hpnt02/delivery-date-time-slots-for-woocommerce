import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Toast, ToastTone } from '@/types';

interface UiState {
	/** Persisted: which settings section the admin was last looking at. */
	activeTab: string;
	setActiveTab: ( tab: string ) => void;

	/** Ephemeral: never persisted, never server state. */
	toasts: Toast[];
	pushToast: ( tone: ToastTone, message: string ) => void;
	dismissToast: ( id: number ) => void;
}

let toastId = 0;

export const useUiStore = create< UiState >()(
	persist(
		( set ) => ( {
			activeTab: 'general',
			setActiveTab: ( tab ) => set( { activeTab: tab } ),

			toasts: [],
			pushToast: ( tone, message ) =>
				set( ( state ) => ( {
					toasts: [ ...state.toasts, { id: ++toastId, tone, message } ],
				} ) ),
			dismissToast: ( id ) =>
				set( ( state ) => ( { toasts: state.toasts.filter( ( t ) => t.id !== id ) } ) ),
		} ),
		{
			name: 'ddts:ui',
			// Only the tab survives a reload. Persisting the toast queue would
			// replay stale notices on every page load.
			partialize: ( state ) => ( { activeTab: state.activeTab } ),
		}
	)
);
