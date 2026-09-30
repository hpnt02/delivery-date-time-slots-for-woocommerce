/**
 * DDTS delivery picker island.
 *
 * Framework-free on purpose: this same file is mounted by the classic checkout,
 * the shortcode, the Gutenberg block and the Elementor widget, and is wrapped
 * (not reimplemented) by the Checkout Block. One picker, one behaviour.
 *
 * The island never decides what is selectable — it renders whatever
 * /ddts/v1/availability returned. Server and UI therefore cannot disagree.
 */
( function () {
	'use strict';

	var settings = window.ddtsData || {};
	var hooks = window.wp && window.wp.hooks;

	var DAY_MS = 86400000;
	var availabilityPromise = null;
	// One auto-selection per page load. 'woocommerce_review_order_before_submit'
	// is an allowed mount point and sits inside the fragment update_checkout
	// replaces, so a remounted picker that preselected and committed again
	// would ask for another refresh, and so on.
	var autoCommitted = false;

	function t( key, fallback ) {
		return ( settings.i18n && settings.i18n[ key ] ) || fallback;
	}

	function request( path, options ) {
		var opts = options || {};
		var headers = { 'Content-Type': 'application/json' };

		if ( settings.nonce ) {
			headers[ 'X-WP-Nonce' ] = settings.nonce;
		}
		if ( settings.csrfToken ) {
			headers[ 'X-DDTS-CSRF' ] = settings.csrfToken;
		}

		return window
			.fetch( settings.restUrl + path, {
				method: opts.method || 'GET',
				credentials: 'same-origin',
				headers: headers,
				body: opts.body ? JSON.stringify( opts.body ) : undefined,
			} )
			.then( function ( response ) {
				return response.json().then( function ( json ) {
					if ( ! response.ok ) {
						var error = new Error( ( json && json.message ) || t( 'genericError', 'Something went wrong.' ) );
						error.code = json && json.code;
						throw error;
					}
					return json;
				} );
			} );
	}

	/** Shared across every picker on the page — the window is identical for all of them. */
	function getAvailability( force, selection ) {
		if ( ! availabilityPromise || force ) {
			var suffix = selection && selection.fulfillment === 'pickup' ? '?fulfillment=pickup&location_id=' + encodeURIComponent( selection.location_id || '' ) : '';
			availabilityPromise = request( '/availability' + suffix ).then( function ( data ) {
				if ( hooks ) {
					data = hooks.applyFilters( 'ddts.availability', data );
				}
				return data;
			} );
		}
		return availabilityPromise;
	}

	function parseDate( ymd ) {
		var parts = String( ymd ).split( '-' );
		// Construct in UTC so month arithmetic never crosses a DST boundary and
		// shifts the rendered grid by a day.
		return new Date( Date.UTC( +parts[ 0 ], +parts[ 1 ] - 1, +parts[ 2 ] ) );
	}

	function toYmd( date ) {
		var month = String( date.getUTCMonth() + 1 ).padStart( 2, '0' );
		var day = String( date.getUTCDate() ).padStart( 2, '0' );
		return date.getUTCFullYear() + '-' + month + '-' + day;
	}

	function monthKey( date ) {
		return date.getUTCFullYear() + '-' + String( date.getUTCMonth() + 1 ).padStart( 2, '0' );
	}

	function el( tag, className, text ) {
		var node = document.createElement( tag );
		if ( className ) {
			node.className = className;
		}
		if ( text !== undefined ) {
			node.textContent = text;
		}
		return node;
	}

	function Picker( root, options ) {
		this.root = root;
		this.options = options || {};
		// Controlled mode: the Checkout Block owns persistence, so the island
		// renders and reports but never writes to the session itself.
		this.controlled = !! this.options.controlled;
		this.data = null;
		this.selection = { date: '', slot_id: '', fulfillment: 'delivery', location_id: '' };
		this.cursor = null;
		this.error = '';
		this.busy = false;
		this.refocus = '';
	}

	Picker.prototype.init = function () {
		var self = this;

		this.root.classList.add( 'ddts-picker' );
		this.root.setAttribute( 'data-ddts-ready', 'loading' );
		this.renderLoading();

		var jobs = [];

		if ( ! this.controlled ) {
			jobs.push(
				request( '/selection' ).catch( function () {
					return { selection: null };
				} )
			);
		}

		return Promise.all( jobs )
			.then( function ( results ) {
				var stored = self.options.value || ( results[ 0 ] && results[ 0 ].selection );

				if ( stored && stored.date ) {
					self.selection = { date: stored.date, slot_id: stored.slot_id || '', fulfillment: stored.fulfillment || 'delivery', location_id: stored.location_id || '' };
				}
				return getAvailability( true, self.selection );
			} )
			.then( function ( data ) {
				self.data = data;

				// Opening on the first open date saves a click on the common path.
				// It only ever fills a blank: a shopper who already chose, or came
				// back to a stored choice, keeps it.
				var conf = settings.settings || {};
				var preselect = conf.autoSelectFirst && ! autoCommitted && ! self.selection.date && self.data.first_date;

				if ( preselect ) {
					autoCommitted = true;
					self.selection.date = self.data.first_date;
				}

				self.cursor = parseDate( self.selection.date || self.data.first_date || self.data.today );
				self.root.setAttribute( 'data-ddts-ready', 'true' );
				self.render();

				if ( preselect ) {
					self.commit();
				}

				if ( hooks ) {
					hooks.doAction( 'ddts.picker.ready', self );
				}
			} )
			.catch( function ( error ) {
				self.root.setAttribute( 'data-ddts-ready', 'error' );
				self.root.innerHTML = '';
				self.root.appendChild( el( 'p', 'ddts-error', error.message ) );
			} );
	};

	Picker.prototype.renderLoading = function () {
		this.root.innerHTML = '';
		this.root.appendChild( el( 'p', 'ddts-loading', t( 'loading', 'Loading delivery dates…' ) ) );
	};

	Picker.prototype.isSelectable = function ( ymd ) {
		return !! ( this.data && this.data.dates && this.data.dates[ ymd ] );
	};

	Picker.prototype.slotsFor = function ( ymd ) {
		var ids = ( this.data.dates && this.data.dates[ ymd ] ) || [];
		var slots = this.data.slots || {};
		return ids
			.map( function ( id ) {
				return slots[ id ];
			} )
			.filter( Boolean );
	};

	Picker.prototype.render = function () {
		this.root.innerHTML = '';

		if ( ! this.data || ! this.data.enabled ) {
			return;
		}

		this.root.appendChild( this.renderCalendar() );
		this.root.insertBefore( this.renderFulfillment(), this.root.firstChild );

		var slots = this.selection.date ? this.slotsFor( this.selection.date ) : [];

		if ( slots.length ) {
			this.root.appendChild( this.renderSlots( slots ) );
		}

		if ( this.error ) {
			this.root.appendChild( el( 'p', 'ddts-error', this.error ) );
		}

		this.root.appendChild( this.renderHiddenInputs() );
		this.restoreFocus();
	};

	Picker.prototype.renderFulfillment = function () {
		var self = this; var conf = settings.settings || {};
		if ( ! conf.pickupEnabled ) { return document.createDocumentFragment(); }
		var wrap = el( 'div', 'ddts-fulfillment' ); var select = document.createElement( 'select' );
		select.setAttribute( 'aria-label', 'Fulfilment option' );
		if ( conf.deliveryEnabled !== false ) { var delivery = document.createElement( 'option' ); delivery.value = 'delivery'; delivery.textContent = 'Delivery'; select.appendChild( delivery ); }
		( conf.pickupLocations || [] ).forEach( function ( location ) { var option = document.createElement( 'option' ); option.value = 'pickup:' + location.id; option.textContent = 'Pickup: ' + location.label; select.appendChild( option ); } );
		select.value = self.selection.fulfillment === 'pickup' ? 'pickup:' + self.selection.location_id : 'delivery';
		select.addEventListener( 'change', function () { var value = select.value.split( ':' ); self.selection.fulfillment = value[ 0 ]; self.selection.location_id = value[ 1 ] || ''; self.selection.date = ''; self.selection.slot_id = ''; getAvailability( true, self.selection ).then( function ( data ) { self.data = data; self.cursor = parseDate( data.first_date || data.today ); self.render(); } ); } );
		wrap.appendChild( select ); return wrap;
	};

	/**
	 * Hand focus back to the slot control a re-render just replaced.
	 *
	 * render() rebuilds the whole island from innerHTML, so the element that
	 * fired the change is gone by the time the new one is in the DOM. Without
	 * this a keyboard shopper cannot move from one slot to the next: the first
	 * arrow key selects, the re-render drops focus, and the second goes nowhere.
	 */
	Picker.prototype.restoreFocus = function () {
		var target = this.refocus;
		this.refocus = '';

		if ( 'slot' !== target ) {
			return;
		}

		var control =
			this.root.querySelector( '.ddts-slots__control' ) ||
			this.root.querySelector( '.ddts-slot input:checked' );

		if ( control ) {
			control.focus();
		}
	};

	Picker.prototype.renderCalendar = function () {
		var self = this;
		var wrap = el( 'div', 'ddts-calendar' );
		var head = el( 'div', 'ddts-calendar__head' );

		var prev = el( 'button', 'ddts-nav ddts-nav--prev' );
		prev.type = 'button';
		prev.setAttribute( 'aria-label', t( 'prevMonth', 'Previous month' ) );
		prev.innerHTML = '&#8249;';

		var next = el( 'button', 'ddts-nav ddts-nav--next' );
		next.type = 'button';
		next.setAttribute( 'aria-label', t( 'nextMonth', 'Next month' ) );
		next.innerHTML = '&#8250;';

		var first = parseDate( this.data.first_date || this.data.today );
		var last = parseDate( this.data.last_date );

		prev.disabled = monthKey( this.cursor ) <= monthKey( first );
		next.disabled = monthKey( this.cursor ) >= monthKey( last );

		prev.addEventListener( 'click', function () {
			self.cursor = new Date( Date.UTC( self.cursor.getUTCFullYear(), self.cursor.getUTCMonth() - 1, 1 ) );
			self.render();
		} );
		next.addEventListener( 'click', function () {
			self.cursor = new Date( Date.UTC( self.cursor.getUTCFullYear(), self.cursor.getUTCMonth() + 1, 1 ) );
			self.render();
		} );

		var title = el( 'span', 'ddts-calendar__title', this.monthLabel( this.cursor ) );
		title.setAttribute( 'aria-live', 'polite' );

		head.appendChild( prev );
		head.appendChild( title );
		head.appendChild( next );
		wrap.appendChild( head );
		wrap.appendChild( this.renderWeekdays() );
		wrap.appendChild( this.renderGrid() );

		return wrap;
	};

	Picker.prototype.monthLabel = function ( date ) {
		var names = settings.monthNames || [];
		return ( names[ date.getUTCMonth() ] || '' ) + ' ' + date.getUTCFullYear();
	};

	Picker.prototype.startOfWeek = function () {
		return parseInt( this.data.start_of_week, 10 ) || 0;
	};

	Picker.prototype.renderWeekdays = function () {
		var row = el( 'div', 'ddts-weekdays' );
		var names = settings.weekdayNames || [ 'S', 'M', 'T', 'W', 'T', 'F', 'S' ];
		var start = this.startOfWeek();

		for ( var i = 0; i < 7; i++ ) {
			var index = ( start + i ) % 7;
			var cell = el( 'span', 'ddts-weekday', names[ index ] );
			cell.setAttribute( 'aria-hidden', 'true' );
			row.appendChild( cell );
		}

		return row;
	};

	Picker.prototype.renderGrid = function () {
		var self = this;
		var grid = el( 'div', 'ddts-grid' );
		grid.setAttribute( 'role', 'grid' );

		var year = this.cursor.getUTCFullYear();
		var month = this.cursor.getUTCMonth();
		var firstOfMonth = new Date( Date.UTC( year, month, 1 ) );
		var daysInMonth = new Date( Date.UTC( year, month + 1, 0 ) ).getUTCDate();
		var lead = ( firstOfMonth.getUTCDay() - this.startOfWeek() + 7 ) % 7;

		for ( var pad = 0; pad < lead; pad++ ) {
			grid.appendChild( el( 'span', 'ddts-day ddts-day--pad' ) );
		}

		for ( var day = 1; day <= daysInMonth; day++ ) {
			( function ( dayNumber ) {
				var ymd = toYmd( new Date( Date.UTC( year, month, dayNumber ) ) );
				var selectable = self.isSelectable( ymd );
				var isSelected = self.selection.date === ymd;

				var button = el( 'button', 'ddts-day', String( dayNumber ) );
				button.type = 'button';
				button.setAttribute( 'data-date', ymd );
				button.disabled = ! selectable;

				if ( ymd === self.data.today ) {
					button.classList.add( 'is-today' );
				}
				if ( ! selectable ) {
					button.classList.add( 'is-disabled' );
				}
				if ( isSelected ) {
					button.classList.add( 'is-selected' );
					button.setAttribute( 'aria-current', 'date' );
				}

				button.addEventListener( 'click', function () {
					self.selectDate( ymd );
				} );

				grid.appendChild( button );
			} )( day );
		}

		return grid;
	};

	/**
	 * Radios or a dropdown, per the store's slot_input_style.
	 *
	 * 'auto' counts the slots offered on *this* date rather than the number
	 * configured: a store with twelve windows that only runs two on Sundays
	 * should still get radios on a Sunday.
	 */
	Picker.prototype.useDropdown = function ( slots ) {
		var conf = settings.settings || {};
		var style = conf.slotInputStyle || 'auto';

		if ( 'dropdown' === style ) {
			return true;
		}

		if ( 'radio' === style ) {
			return false;
		}

		var max = conf.slotRadioMax;

		return slots.length > ( typeof max === 'number' ? max : 5 );
	};

	Picker.prototype.renderSlots = function ( slots ) {
		var group = el( 'fieldset', 'ddts-slots' );
		var legend = el( 'legend', 'ddts-slots__legend', settings.slotLabel || t( 'slotLabel', 'Delivery time' ) );
		group.appendChild( legend );

		group.appendChild(
			this.useDropdown( slots )
				? this.renderSlotDropdown( slots )
				: this.renderSlotRadios( slots )
		);

		return group;
	};

	Picker.prototype.renderSlotRadios = function ( slots ) {
		var self = this;
		var list = el( 'div', 'ddts-slots__list' );

		slots.forEach( function ( slot ) {
			var id = 'ddts-slot-' + self.uid + '-' + slot.id;
			var option = el( 'label', 'ddts-slot' );
			option.setAttribute( 'for', id );

			var input = document.createElement( 'input' );
			input.type = 'radio';
			input.name = 'ddts-slot-' + self.uid;
			input.id = id;
			input.value = slot.id;
			input.checked = self.selection.slot_id === slot.id;
			input.addEventListener( 'change', function () {
				self.selectSlot( slot.id );
			} );

			if ( input.checked ) {
				option.classList.add( 'is-selected' );
			}

			option.appendChild( input );
			option.appendChild( el( 'span', 'ddts-slot__label', slot.label ) );
			list.appendChild( option );
		} );

		return list;
	};

	Picker.prototype.renderSlotDropdown = function ( slots ) {
		var self = this;
		var wrap = el( 'div', 'ddts-slots__select' );
		var select = document.createElement( 'select' );

		select.className = 'ddts-slots__control';
		select.id = 'ddts-slot-' + this.uid;
		// The legend names the fieldset, but a bare <select> inside it is not
		// labelled by that on every screen reader, so say it again here.
		select.setAttribute( 'aria-label', settings.slotLabel || t( 'slotLabel', 'Delivery time' ) );

		// An empty first option is what lets a shopper *leave* the field unset
		// when slots are optional; it is also the state the picker starts in.
		var placeholder = document.createElement( 'option' );
		placeholder.value = '';
		placeholder.textContent = t( 'slotPlaceholder', 'Choose a time…' );
		select.appendChild( placeholder );

		slots.forEach( function ( slot ) {
			var option = document.createElement( 'option' );
			option.value = slot.id;
			option.textContent = slot.label;
			option.selected = self.selection.slot_id === slot.id;
			select.appendChild( option );
		} );

		select.value = this.selection.slot_id || '';
		select.addEventListener( 'change', function () {
			self.selectSlot( select.value );
		} );

		wrap.appendChild( select );

		return wrap;
	};

	/**
	 * Mirror the selection into hidden inputs.
	 *
	 * The classic checkout does not read these — validation reads the session —
	 * but themes, tracking scripts and Pro add-ons frequently want the value
	 * inside the form, and they cost nothing to emit.
	 */
	Picker.prototype.renderHiddenInputs = function () {
		var wrap = el( 'div', 'ddts-values' );

		var date = document.createElement( 'input' );
		date.type = 'hidden';
		date.name = 'ddts_date';
		date.value = this.selection.date;

		var slot = document.createElement( 'input' );
		slot.type = 'hidden';
		slot.name = 'ddts_slot_id';
		slot.value = this.selection.slot_id;

		wrap.appendChild( date );
		wrap.appendChild( slot );

		return wrap;
	};

	Picker.prototype.selectDate = function ( ymd ) {
		if ( this.selection.date === ymd ) {
			return;
		}

		this.selection.date = ymd;

		// A slot id is only meaningful for the date it was offered on.
		var stillOffered = this.slotsFor( ymd ).some( function ( slot ) {
			return slot.id === this.selection.slot_id;
		}, this );

		if ( ! stillOffered ) {
			this.selection.slot_id = '';
		}

		this.error = '';
		this.render();
		this.commit();
	};

	Picker.prototype.selectSlot = function ( slotId ) {
		this.selection.slot_id = slotId;
		this.error = '';
		this.refocus = 'slot';
		this.render();
		this.commit();
	};

	/**
	 * Ask WooCommerce to work the totals out again.
	 *
	 * The delivery surcharge is added server-side from the session, so it has
	 * already changed by the time the POST above resolves — but nothing on the
	 * page knows that. Without this the shopper keeps seeing the surcharge for
	 * the date they just moved away from until a reload.
	 *
	 * Never rejects: a refresh that fails must not be reported as a selection
	 * that failed, because the selection was saved.
	 */
	function refreshTotals( picker ) {
		try {
			// The Checkout Block owns its own cart and passes the handler that
			// knows how to refresh it; see ddts-checkout-block.js.
			if ( typeof picker.options.onSaved === 'function' ) {
				var handled = picker.options.onSaved( picker.getSelection() );

				if ( handled && typeof handled.catch === 'function' ) {
					handled.catch( function () {} );
				}

				return;
			}

			if ( ! window.jQuery ) {
				return;
			}

			// Classic checkout and the cart page listen for different events, and a
			// picker can sit on either — or on a page with neither, where both are
			// simply ignored.
			var body = window.jQuery( document.body );

			body.trigger( 'update_checkout' );

			if ( document.querySelector( 'form.woocommerce-cart-form' ) ) {
				body.trigger( 'wc_update_cart' );
			}
		} catch ( e ) {
			// Deliberately swallowed, for the reason in the docblock.
		}
	}

	Picker.prototype.commit = function () {
		var self = this;
		var payload = { date: this.selection.date, slot_id: this.selection.slot_id, fulfillment: this.selection.fulfillment, location_id: this.selection.location_id };

		this.root.dispatchEvent(
			new CustomEvent( 'ddts:change', { detail: payload, bubbles: true } )
		);

		if ( hooks ) {
			hooks.doAction( 'ddts.picker.change', payload, this );
		}

		if ( typeof this.options.onChange === 'function' ) {
			this.options.onChange( payload );
		}

		if ( this.controlled ) {
			return Promise.resolve();
		}

		this.busy = true;
		this.root.classList.add( 'is-busy' );

		return request( '/selection', { method: 'POST', body: payload } )
			.then( function ( result ) {
				refreshTotals( self );

				return result;
			} )
			.catch( function ( error ) {
				self.error = error.message;
				// The window moved under the shopper (a slot filled up, or the
				// lead time rolled past). Re-pull rather than leave a stale grid.
				return getAvailability( true ).then( function ( data ) {
					self.data = data;
					if ( ! self.isSelectable( self.selection.date ) ) {
					self.selection = { date: '', slot_id: '', fulfillment: self.selection.fulfillment, location_id: self.selection.location_id };
					}
					self.render();
				} );
			} )
			.finally( function () {
				self.busy = false;
				self.root.classList.remove( 'is-busy' );
			} );
	};

	Picker.prototype.getSelection = function () {
		return { date: this.selection.date, slot_id: this.selection.slot_id };
	};

	Picker.prototype.setSelection = function ( value ) {
		this.selection = {
			date: ( value && value.date ) || '',
			slot_id: ( value && value.slot_id ) || '',
			fulfillment: ( value && value.fulfillment ) || 'delivery',
			location_id: ( value && value.location_id ) || '',
		};
		this.render();
	};

	Picker.prototype.setError = function ( message ) {
		this.error = message || '';
		this.render();
	};

	var uidCounter = 0;

	function mount( root, options ) {
		if ( ! root || root.ddtsPicker ) {
			return root && root.ddtsPicker;
		}

		var picker = new Picker( root, options );
		picker.uid = ++uidCounter;
		root.ddtsPicker = picker;
		picker.init();

		return picker;
	}

	function mountAll( scope ) {
		var nodes = ( scope || document ).querySelectorAll( '[data-ddts-picker]' );
		Array.prototype.forEach.call( nodes, function ( node ) {
			mount( node, {} );
		} );
	}

	window.DDTS = window.DDTS || {};
	window.DDTS.mount = mount;
	window.DDTS.mountAll = mountAll;
	window.DDTS.getAvailability = getAvailability;
	window.DDTS.request = request;

	if ( 'loading' === document.readyState ) {
		document.addEventListener( 'DOMContentLoaded', function () {
			mountAll();
		} );
	} else {
		mountAll();
	}

	// The classic checkout replaces its markup wholesale on every AJAX refresh,
	// which throws away the mounted picker; remount whatever reappeared.
	if ( window.jQuery ) {
		window.jQuery( document.body ).on( 'updated_checkout updated_cart_totals', function () {
			mountAll();
		} );
	}
	// DAY_MS is exported for add-ons doing their own date maths against the grid.
	window.DDTS.DAY_MS = DAY_MS;
} )();
