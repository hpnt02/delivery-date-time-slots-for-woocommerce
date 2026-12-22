/**
 * Checkout Block wrapper.
 *
 * This does NOT reimplement the picker — it mounts the same island the classic
 * checkout uses and lets it write to the WooCommerce session through
 * /flexa-delivery/v1/selection. The Store API hook then validates that session server-side,
 * so the block and the classic checkout enforce one identical rule set.
 *
 * Written against the globals WooCommerce already prints (wc.blocksCheckout,
 * wp.element, wp.i18n) rather than importing @woocommerce/blocks-checkout, which
 * keeps the plugin free of a JavaScript build step for the storefront.
 */
( function () {
	'use strict';

	var wc = window.wc || {};
	var blocksCheckout = wc.blocksCheckout;
	var element = window.wp && window.wp.element;
	var i18n = window.wp && window.wp.i18n;

	if ( ! blocksCheckout || ! blocksCheckout.registerCheckoutBlock || ! element ) {
		return;
	}

	var createElement = element.createElement;
	var useRef = element.useRef;
	var useEffect = element.useEffect;
	var useState = element.useState;

	var __ = i18n ? i18n.__ : function ( text ) {
		return text;
	};

	var settings = window.flexaDeliveryData || {};

	/*
	 * Hold the order while a new choice is being saved and the cart re-totalled.
	 * A paid slot adds a fee on the server; until the block's cart has caught
	 * up, its total is short by that fee, and placing the order in that window
	 * was refused by WooCommerce with "The order total changed".
	 *
	 * A shopper who presses Place order during that second or two is not
	 * turned away: the checkout's validation step waits for the save to settle
	 * and then carries on by itself, with the button showing it is busy.
	 * Only where that event is missing (old WooCommerce) does a hidden
	 * validation error block the click instead.
	 */
	var HOLD_ID = 'flexa-delivery-updating';
	var holds = 0;
	var holdTimer = null;
	var waiters = [];
	var awaitOnSubmit = false;

	function validationStore() {
		var data = window.wp && window.wp.data;

		return data && data.dispatch ? data.dispatch( 'wc/store/validation' ) : null;
	}

	/*
	 * Ask the Store API for the recalculated cart.
	 *
	 * extensionCartUpdate() would do it in one call, but it writes the
	 * response's addresses over the shopper's, and a name or email typed while
	 * the request was out has not reached the server yet, so it comes back
	 * blank. receiveCartContents() takes the totals, fees and shipping rates and
	 * leaves the address form alone.
	 */
	function refreshCart() {
		var data = window.wp && window.wp.data;
		var cart = data && data.dispatch ? data.dispatch( 'wc/store/cart' ) : null;
		var apiFetch = window.wp && window.wp.apiFetch;

		if ( apiFetch && cart && typeof cart.receiveCartContents === 'function' ) {
			return apiFetch( {
				path: '/wc/store/v1/cart/extensions',
				method: 'POST',
				data: { namespace: 'flexa-delivery', data: {} },
				cache: 'no-store',
			} ).then( function ( response ) {
				cart.receiveCartContents( response );
			} );
		}

		if ( typeof blocksCheckout.extensionCartUpdate === 'function' ) {
			return Promise.resolve( blocksCheckout.extensionCartUpdate( { namespace: 'flexa-delivery', data: {} } ) );
		}

		return null;
	}

	function holdCheckout() {
		var store = validationStore();

		holds++;

		if ( ! awaitOnSubmit && store && store.setValidationErrors ) {
			var errors = {};
			errors[ HOLD_ID ] = { message: __( 'Updating your delivery fee, one moment…', 'flexa-delivery' ), hidden: true };
			store.setValidationErrors( errors );
		}

		// Never strand the shopper if a request is lost without settling.
		clearTimeout( holdTimer );
		holdTimer = setTimeout( function () {
			holds = 1;
			releaseCheckout();
		}, 20000 );
	}

	function releaseCheckout() {
		holds = Math.max( 0, holds - 1 );

		if ( holds > 0 ) {
			return;
		}

		clearTimeout( holdTimer );

		var store = validationStore();

		if ( store && store.clearValidationError ) {
			store.clearValidationError( HOLD_ID );
		}

		var settled = waiters;
		waiters = [];
		settled.forEach( function ( resolve ) {
			resolve( true );
		} );
	}

	/** Resolves once no save is in flight. */
	function whenSettled() {
		return 0 === holds
			? Promise.resolve( true )
			: new Promise( function ( resolve ) {
				waiters.push( resolve );
			} );
	}

	function DeliveryField( props ) {
		var containerRef = useRef( null );
		var stateRef = useRef( { date: '', slot_id: '' } );
		var validation = props.checkoutExtensionData;
		var setState = useState( 0 )[ 1 ];
		// Inner checkout blocks are not handed eventRegistration; WooCommerce
		// exposes the same events globally for them.
		var events = wc.blocksCheckoutEvents && wc.blocksCheckoutEvents.checkoutEvents;
		var registration = props.eventRegistration || events;

		useEffect( function () {
			if ( ! registration || typeof registration.onCheckoutValidation !== 'function' ) {
				return undefined;
			}

			awaitOnSubmit = true;

			var unsubscribe = registration.onCheckoutValidation( whenSettled );

			return function () {
				awaitOnSubmit = false;

				if ( typeof unsubscribe === 'function' ) {
					unsubscribe();
				}
			};
		}, [] );

		useEffect( function () {
			var node = containerRef.current;

			if ( ! node || ! window.FlexaDelivery ) {
				return undefined;
			}

			var picker = window.FlexaDelivery.mount( node, {
				onChange: function ( value ) {
					holdCheckout();
					stateRef.current = value;
					// Re-render so the parent block reflects the choice; the island
					// owns its own DOM, this only refreshes the surrounding chrome.
					setState( function ( n ) {
						return n + 1;
					} );
				},
				// The block's cart is a client-side cache, so a fee the server has
				// just recalculated is invisible to it. extensionCartUpdate posts to
				// /cart/extensions for the 'flexa-delivery' namespace StoreApi registers, and
				// the response carries the refreshed totals.
				onSaved: function () {
					var request = refreshCart();

					if ( ! request ) {
						releaseCheckout();
						return undefined;
					}

					return request.then( releaseCheckout, function ( error ) {
						releaseCheckout();
						throw error;
					} );
				},
				onSaveFailed: releaseCheckout,
			} );

			return function () {
				if ( picker && node ) {
					node.flexaDeliveryPicker = null;
				}
			};
		}, [] );

		// The editor preview has no session and no REST nonce worth spending;
		// show a static placeholder instead of a live calendar.
		if ( props.isEditor ) {
			return createElement(
				'div',
				{ className: 'fd-field fd-field--checkout is-editor-preview' },
				createElement( 'p', { className: 'fd-field__label' }, settings.dateLabel || __( 'Delivery date', 'flexa-delivery' ) ),
				createElement(
					'p',
					{ className: 'fd-loading' },
					__( 'The delivery calendar renders here at checkout.', 'flexa-delivery' )
				)
			);
		}

		return createElement(
			'div',
			{ className: 'fd-field fd-field--checkout' },
			createElement(
				'p',
				{ className: 'fd-field__label' },
				settings.dateLabel || __( 'Delivery date', 'flexa-delivery' ),
				settings.settings && settings.settings.dateRequired
					? createElement( 'abbr', { className: 'required', title: __( 'required', 'flexa-delivery' ) }, '*' )
					: null
			),
			createElement( 'div', { ref: containerRef } ),
			validation ? null : null
		);
	}

	blocksCheckout.registerCheckoutBlock( {
		metadata: {
			name: 'flexa-delivery/checkout-delivery',
			parent: [ 'woocommerce/checkout-fields-block' ],
			title: __( 'Delivery date & time', 'flexa-delivery' ),
			category: 'woocommerce',
			attributes: {
				lock: {
					type: 'object',
					default: { remove: false, move: false },
				},
			},
		},
		component: DeliveryField,
	} );
} )();
