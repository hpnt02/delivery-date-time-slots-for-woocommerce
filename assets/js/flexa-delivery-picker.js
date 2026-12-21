/**
 * Flexa Delivery picker island.
 *
 * Framework-free on purpose: this same file is mounted by the classic checkout,
 * the shortcode, the Gutenberg block and the Elementor widget, and is wrapped
 * (not reimplemented) by the Checkout Block. One picker, one behaviour.
 *
 * The island never decides what is selectable — it renders whatever
 * /flexa-delivery/v1/availability returned. Server and UI therefore cannot disagree.
 */
( function () {
	'use strict';

	var settings = window.flexaDeliveryData || {};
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

	function conf() {
		return settings.settings || {};
	}

	/** 'plugin': our chooser drives WooCommerce shipping. 'woocommerce': we follow it. */
	function wooMode() {
		return conf().fulfillmentMode === 'woocommerce';
	}

	function isPickupRate( rateId ) {
		return /^(local_pickup|pickup_location|flexa_delivery_pickup)\b/.test( String( rateId || '' ) );
	}

	/**
	 * Whether the shipping method chosen in WooCommerce is a pickup: true,
	 * false, or null when the page shows no shipping choice at all.
	 */
	function chosenShippingIsPickup() {
		var input = document.querySelector( 'input[name^="shipping_method"]:checked' ) ||
			document.querySelector( 'input[name^="shipping_method"][type="hidden"]' ) ||
			document.querySelector( 'select[name^="shipping_method"]' );

		if ( input ) {
			return isPickupRate( input.value );
		}

		var data = window.wp && window.wp.data;
		var cart = data && data.select && data.select( 'wc/store/cart' );

		if ( cart && typeof cart.getShippingRates === 'function' ) {
			var packages = cart.getShippingRates() || [];
			var rates = ( packages[ 0 ] && packages[ 0 ].shipping_rates ) || [];
			var chosen = rates.filter( function ( rate ) {
				return rate.selected;
			} )[ 0 ];

			if ( chosen ) {
				return isPickupRate( chosen.method_id || chosen.rate_id );
			}
		}

		return null;
	}

	function firstLocationId() {
		var locations = conf().pickupLocations || [];
		return ( locations[ 0 ] && locations[ 0 ].id ) || '';
	}

	function request( path, options ) {
		var opts = options || {};
		var headers = { 'Content-Type': 'application/json' };

		if ( settings.nonce ) {
			headers[ 'X-WP-Nonce' ] = settings.nonce;
		}
		if ( settings.csrfToken ) {
			headers[ 'X-Flexa-Delivery-CSRF' ] = settings.csrfToken;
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
					data = hooks.applyFilters( 'flexa_delivery.availability', data );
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

		this.root.classList.add( 'fd-picker' );
		this.root.setAttribute( 'data-fd-ready', 'loading' );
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
				} else if ( results[ 0 ] && results[ 0 ].fulfillment ) {
					// The chooser's value from before a date was picked.
					self.selection.fulfillment = results[ 0 ].fulfillment[ 0 ] || 'delivery';
					self.selection.location_id = results[ 0 ].fulfillment[ 1 ] || '';
				}

				// The server has already squared this with the current settings
				// (pickup switched off, a store removed); a dated choice it would
				// now refuse starts over rather than look valid.
				var allowed = results[ 0 ] && results[ 0 ].fulfillment;

				if ( ! wooMode() && allowed && ( allowed[ 0 ] !== self.selection.fulfillment || ( allowed[ 0 ] === 'pickup' && allowed[ 1 ] !== self.selection.location_id ) ) ) {
					self.selection = { date: '', slot_id: '', fulfillment: allowed[ 0 ], location_id: allowed[ 1 ] || '' };
				}

				if ( wooMode() ) {
					var pickup = chosenShippingIsPickup();

					if ( null !== pickup && pickup !== ( self.selection.fulfillment === 'pickup' ) ) {
						self.selection = { date: '', slot_id: '', fulfillment: pickup ? 'pickup' : 'delivery', location_id: pickup ? firstLocationId() : '' };
					}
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
				self.root.setAttribute( 'data-fd-ready', 'true' );
				self.render();

				if ( preselect ) {
					self.commit();
				}

				if ( hooks ) {
					hooks.doAction( 'flexa_delivery.picker.ready', self );
				}
			} )
			.catch( function ( error ) {
				self.root.setAttribute( 'data-fd-ready', 'error' );
				self.root.innerHTML = '';
				self.root.appendChild( el( 'p', 'fd-error', error.message ) );
			} );
	};

	Picker.prototype.renderLoading = function () {
		this.root.innerHTML = '';
		this.root.appendChild( el( 'p', 'fd-loading', t( 'loading', 'Loading delivery dates…' ) ) );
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

		this.root.appendChild( this.renderFulfillment() );

		// With the Delivery / Pickup choice on top, the field heading asks the
		// question and the date gets its own caption right above the calendar.
		if ( this.hasChooser() ) {
			var caption = el( 'p', 'fd-date-caption', this.selection.fulfillment === 'pickup' ? ( settings.pickupDateLabel || 'Pickup date' ) : ( settings.dateLabel || 'Delivery date' ) );
			if ( conf().dateRequired ) {
				var mark = el( 'abbr', 'required', '*' );
				mark.setAttribute( 'title', t( 'required', 'required' ) );
				caption.appendChild( mark );
			}
			this.root.appendChild( caption );
		}

		var calendar = this.renderCalendar();
		if ( this.stale ) {
			calendar.classList.add( 'is-stale' );
		}
		this.root.appendChild( calendar );
		this.renderHeading();
		applyAddressMode( this );

		var slots = this.selection.date ? this.slotsFor( this.selection.date ) : [];

		if ( slots.length && ! this.stale ) {
			this.root.appendChild( this.renderSlots( slots ) );
		}

		if ( this.error ) {
			this.root.appendChild( el( 'p', 'fd-error', this.error ) );
		}

		this.root.appendChild( this.renderHiddenInputs() );
		this.restoreFocus();
	};

	var ICONS = {
		delivery: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h11v9H3z"/><path d="M14 9h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
		pickup: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10l1.5-5h13L20 10"/><path d="M4 10h16v1.5a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0z"/><path d="M5 13.5V20h14v-6.5"/><path d="M10 20v-4h4v4"/></svg>',
	};

	/** The two big Delivery / Pickup choices are shown. */
	Picker.prototype.hasChooser = function () {
		var options = conf();
		return ! wooMode() && !! options.pickupEnabled && options.deliveryEnabled !== false && ( options.pickupLocations || [] ).length > 0;
	};

	/** One radio card; real radio inputs give arrow-key navigation for free. */
	Picker.prototype.choiceCard = function ( className, name, value, checked, title, hint, icon ) {
		var self = this;
		var label = el( 'label', className + ( checked ? ' is-selected' : '' ) );
		var input = document.createElement( 'input' );

		input.type = 'radio';
		input.name = name;
		input.value = value;
		input.checked = checked;
		input.className = 'fd-sr-only';
		input.addEventListener( 'change', function () {
			var parts = value.split( ':' );
			self.refocus = 'fulfillment';
			self.setFulfillment( parts[ 0 ], parts[ 1 ] || '', true );
		} );

		label.appendChild( input );

		if ( icon ) {
			var mark = el( 'span', 'fd-choice__icon' );
			mark.innerHTML = icon;
			label.appendChild( mark );
		}

		var text = el( 'span', 'fd-choice__text' );
		text.appendChild( el( 'span', 'fd-choice__title', title ) );
		if ( hint ) {
			text.appendChild( el( 'span', 'fd-choice__hint', hint ) );
		}
		label.appendChild( text );

		return label;
	};

	/**
	 * "Delivery or pickup", then the store to collect from.
	 *
	 * Plugin mode: the one place the shopper decides; saving it makes the server
	 * narrow WooCommerce's shipping options to match. WooCommerce mode: the
	 * shipping options decide, so only the store part is left.
	 */
	Picker.prototype.renderFulfillment = function () {
		var self = this;
		var options = conf();
		var locations = options.pickupLocations || [];
		var pickup = self.selection.fulfillment === 'pickup';
		var wrap = el( 'div', 'fd-fulfillment' );
		var uid = 'fd-' + ( self.uid || 0 );

		if ( self.hasChooser() ) {
			var group = el( 'div', 'fd-choice' );
			group.setAttribute( 'role', 'radiogroup' );
			group.setAttribute( 'aria-label', t( 'fulfillment', 'Delivery or pickup' ) );
			group.appendChild( self.choiceCard( 'fd-choice__option', uid + '-how', 'delivery', ! pickup, t( 'deliveryChoice', 'Delivery' ), t( 'deliveryHint', 'To your address' ), ICONS.delivery ) );
			group.appendChild( self.choiceCard( 'fd-choice__option', uid + '-how', 'pickup:' + ( self.selection.location_id || firstLocationId() ), pickup, t( 'pickupChoice', 'Pickup' ), t( 'pickupHint', 'Collect from our store' ), ICONS.pickup ) );
			wrap.appendChild( group );
		} else if ( ! wooMode() && ! options.pickupEnabled ) {
			return document.createDocumentFragment();
		}

		if ( pickup && locations.length ) {
			var stores = el( 'div', 'fd-stores' );
			var caption = el( 'p', 'fd-fulfillment__label', t( 'pickupLocation', 'Pickup location' ) );
			caption.id = uid + '-stores';
			stores.setAttribute( 'role', locations.length > 1 ? 'radiogroup' : 'group' );
			stores.setAttribute( 'aria-labelledby', caption.id );

			locations.forEach( function ( location ) {
				var current = location.id === self.selection.location_id || ( locations.length === 1 );

				if ( locations.length === 1 ) {
					// Nothing to choose; the shopper still needs to know where.
					var card = el( 'div', 'fd-store is-selected is-static' );
					var text = el( 'span', 'fd-choice__text' );
					text.appendChild( el( 'span', 'fd-choice__title', location.label ) );
					if ( location.address ) {
						text.appendChild( el( 'span', 'fd-choice__hint', location.address ) );
					}
					card.appendChild( text );
					stores.appendChild( card );
					return;
				}

				stores.appendChild( self.choiceCard( 'fd-store', uid + '-store', 'pickup:' + location.id, current, location.label, location.address || '', '' ) );
			} );

			wrap.appendChild( caption );
			wrap.appendChild( stores );
		}

		return wrap.childNodes.length ? wrap : document.createDocumentFragment();
	};

	/**
	 * Switch between delivery and pickup (or between stores). Drops the chosen
	 * date, since another store or a courier has other dates and times.
	 *
	 * @param {boolean} save Tell the server now, so the shipping options and
	 *                       totals follow before a date is picked.
	 */
	Picker.prototype.setFulfillment = function ( fulfillment, locationId, save ) {
		var self = this;

		if ( fulfillment === 'pickup' && ! locationId ) {
			locationId = firstLocationId();
		}
		if ( fulfillment !== 'pickup' ) {
			locationId = '';
		}
		if ( self.selection.fulfillment === fulfillment && self.selection.location_id === locationId ) {
			return;
		}

		self.selection = { date: '', slot_id: '', fulfillment: fulfillment, location_id: locationId };
		self.error = '';
		// Show the new choice at once; the calendar waits, dimmed, for its dates.
		self.stale = true;
		self.render();

		getAvailability( true, self.selection ).then( function ( data ) {
			self.data = data;
			self.stale = false;
			self.cursor = parseDate( data.first_date || data.today );
			self.render();
		} );

		if ( ! save || self.controlled ) {
			return;
		}

		var payload = { date: '', slot_id: '', fulfillment: fulfillment, location_id: locationId };

		if ( typeof self.options.onChange === 'function' ) {
			self.options.onChange( payload );
		}

		request( '/selection', { method: 'POST', body: payload } )
			.then( function () {
				refreshTotals( self );
			} )
			.catch( function ( error ) {
				if ( typeof self.options.onSaveFailed === 'function' ) {
					self.options.onSaveFailed( error );
				}
			} );
	};

	/** The field heading says "Pickup date" while the shopper is collecting. */
	Picker.prototype.renderHeading = function () {
		var field = this.root.closest ? this.root.closest( '.fd-field' ) : null;
		var label = field && field.querySelector( '.fd-field__label' );
		var text = label && label.firstChild;

		if ( ! text || text.nodeType !== 3 ) {
			return;
		}
		if ( ! label.hasAttribute( 'data-fd-label' ) ) {
			label.setAttribute( 'data-fd-label', text.nodeValue );
		}

		var wanted = this.hasChooser()
			? t( 'chooseHeading', 'How would you like to get your order?' )
			: ( this.selection.fulfillment === 'pickup' ? ( settings.pickupDateLabel || label.getAttribute( 'data-fd-label' ) ) : label.getAttribute( 'data-fd-label' ) );

		// The question has no single required answer; the date caption carries the mark.
		var abbr = label.querySelector( 'abbr' );
		if ( abbr ) {
			abbr.hidden = this.hasChooser();
		}

		// Keep any whitespace around the words, the PHP template has some.
		var current = text.nodeValue.trim();
		text.nodeValue = current ? text.nodeValue.replace( current, wanted.trim() ) : wanted.trim();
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

		if ( 'fulfillment' === target ) {
			var choice = this.root.querySelector( '.fd-fulfillment input:checked' );
			if ( choice ) {
				choice.focus();
			}
			return;
		}

		if ( 'slot' !== target ) {
			return;
		}

		var control =
			this.root.querySelector( '.fd-slots__control' ) ||
			this.root.querySelector( '.fd-slot input:checked' );

		if ( control ) {
			control.focus();
		}
	};

	Picker.prototype.renderCalendar = function () {
		var self = this;
		var wrap = el( 'div', 'fd-calendar' );
		var head = el( 'div', 'fd-calendar__head' );

		var prev = el( 'button', 'fd-nav fd-nav--prev' );
		prev.type = 'button';
		prev.setAttribute( 'aria-label', t( 'prevMonth', 'Previous month' ) );
		prev.innerHTML = '&#8249;';

		var next = el( 'button', 'fd-nav fd-nav--next' );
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

		var title = el( 'span', 'fd-calendar__title', this.monthLabel( this.cursor ) );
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
		var row = el( 'div', 'fd-weekdays' );
		var names = settings.weekdayNames || [ 'S', 'M', 'T', 'W', 'T', 'F', 'S' ];
		var start = this.startOfWeek();

		for ( var i = 0; i < 7; i++ ) {
			var index = ( start + i ) % 7;
			var cell = el( 'span', 'fd-weekday', names[ index ] );
			cell.setAttribute( 'aria-hidden', 'true' );
			row.appendChild( cell );
		}

		return row;
	};

	Picker.prototype.renderGrid = function () {
		var self = this;
		var grid = el( 'div', 'fd-grid' );
		grid.setAttribute( 'role', 'grid' );

		var year = this.cursor.getUTCFullYear();
		var month = this.cursor.getUTCMonth();
		var firstOfMonth = new Date( Date.UTC( year, month, 1 ) );
		var daysInMonth = new Date( Date.UTC( year, month + 1, 0 ) ).getUTCDate();
		var lead = ( firstOfMonth.getUTCDay() - this.startOfWeek() + 7 ) % 7;

		for ( var pad = 0; pad < lead; pad++ ) {
			grid.appendChild( el( 'span', 'fd-day fd-day--pad' ) );
		}

		for ( var day = 1; day <= daysInMonth; day++ ) {
			( function ( dayNumber ) {
				var ymd = toYmd( new Date( Date.UTC( year, month, dayNumber ) ) );
				var selectable = self.isSelectable( ymd );
				var isSelected = self.selection.date === ymd;

				var button = el( 'button', 'fd-day', String( dayNumber ) );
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
		var group = el( 'fieldset', 'fd-slots' );
		var legend = el( 'legend', 'fd-slots__legend', this.slotCaption() );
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
		var list = el( 'div', 'fd-slots__list' );

		slots.forEach( function ( slot ) {
			var id = 'fd-slot-' + self.uid + '-' + slot.id;
			var option = el( 'label', 'fd-slot' );
			option.setAttribute( 'for', id );

			var input = document.createElement( 'input' );
			input.type = 'radio';
			input.name = 'fd-slot-' + self.uid;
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
			option.appendChild( el( 'span', 'fd-slot__label', slot.label ) );
			list.appendChild( option );
		} );

		return list;
	};

	Picker.prototype.renderSlotDropdown = function ( slots ) {
		var self = this;
		var wrap = el( 'div', 'fd-slots__select' );
		var select = document.createElement( 'select' );

		select.className = 'fd-slots__control';
		select.id = 'fd-slot-' + this.uid;
		// The legend names the fieldset, but a bare <select> inside it is not
		// labelled by that on every screen reader, so say it again here.
		select.setAttribute( 'aria-label', this.slotCaption() );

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
		var wrap = el( 'div', 'fd-values' );

		var date = document.createElement( 'input' );
		date.type = 'hidden';
		date.name = 'flexa_delivery_date';
		date.value = this.selection.date;

		var slot = document.createElement( 'input' );
		slot.type = 'hidden';
		slot.name = 'flexa_delivery_slot_id';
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
			// knows how to refresh it; see fd-checkout-block.js.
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
			new CustomEvent( 'fd:change', { detail: payload, bubbles: true } )
		);

		if ( hooks ) {
			hooks.doAction( 'flexa_delivery.picker.change', payload, this );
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

				if ( typeof self.options.onSaveFailed === 'function' ) {
					self.options.onSaveFailed( error );
				}
				// The window moved under the shopper (a slot filled up, or the
				// lead time rolled past). Re-pull rather than leave a stale grid.
				// Keep the pickup context, or the grid falls back to delivery slots.
				return getAvailability( true, self.selection ).then( function ( data ) {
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

	Picker.prototype.slotCaption = function () {
		if ( this.selection.fulfillment === 'pickup' ) {
			return t( 'pickupSlotLabel', 'Pickup time' );
		}
		return settings.slotLabel || t( 'slotLabel', 'Delivery time' );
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
		if ( ! root || root.flexaDeliveryPicker ) {
			return root && root.flexaDeliveryPicker;
		}

		var picker = new Picker( root, options );
		picker.uid = ++uidCounter;
		root.flexaDeliveryPicker = picker;
		picker.init();

		return picker;
	}

	/*
	 * A shopper collecting from a store types no delivery address.
	 *
	 * The page gets an `fd-is-pickup` class and the stylesheet hides the street,
	 * city and postcode fields. The Checkout Block still validates the fields it
	 * hides, so they are filled with the store's address (which is also what the
	 * server writes to the order); whatever the shopper had typed is put back if
	 * they switch to delivery.
	 */
	var ADDRESS_KEYS = [ 'address_1', 'address_2', 'city', 'state', 'postcode', 'country' ];
	var addressState = { applied: false, saved: null, title: null };

	function applyAddressMode( picker ) {
		var onCheckout = document.querySelector( '.wc-block-checkout, form.woocommerce-checkout' );

		if ( ! onCheckout || picker.controlledAddress === false ) {
			return;
		}

		var pickup = picker.selection.fulfillment === 'pickup';
		var store = conf().storeAddress || null;
		var location = ( conf().pickupLocations || [] ).filter( function ( item ) {
			return item.id === picker.selection.location_id;
		} )[ 0 ];

		document.body.classList.toggle( 'fd-is-pickup', pickup );

		// Classic: the billing details are all that is left; no second address.
		var shipToOther = document.getElementById( 'ship-to-different-address-checkbox' );
		if ( pickup && shipToOther && shipToOther.checked ) {
			shipToOther.checked = false;
			if ( window.jQuery ) {
				window.jQuery( shipToOther ).trigger( 'change' );
			}
		}

		var data = window.wp && window.wp.data;
		var cart = data && data.select && data.select( 'wc/store/cart' );

		if ( ! cart || typeof cart.getCustomerData !== 'function' || ! document.querySelector( '.wc-block-checkout' ) ) {
			return;
		}

		var title = document.querySelector( '.wc-block-checkout__shipping-fields .wc-block-components-checkout-step__title' );
		if ( title ) {
			if ( null === addressState.title ) {
				addressState.title = title.textContent;
			}
			title.textContent = pickup ? t( 'pickupContact', 'Who is collecting?' ) : addressState.title;
		}

		var current = cart.getCustomerData().shippingAddress || {};
		var dispatch = data.dispatch( 'wc/store/cart' );

		if ( pickup && store ) {
			var target = {
				address_1: ( location && ( location.address || location.label ) ) || store.address_1 || '',
				address_2: '',
				city: store.city || '',
				state: store.state || '',
				postcode: store.postcode || '',
				country: store.country || current.country || '',
			};

			if ( ! addressState.applied ) {
				addressState.saved = {};
				ADDRESS_KEYS.forEach( function ( key ) {
					addressState.saved[ key ] = current[ key ] || '';
				} );
				addressState.applied = true;
			}

			var differs = ADDRESS_KEYS.some( function ( key ) {
				return ( current[ key ] || '' ) !== target[ key ];
			} );

			if ( differs ) {
				dispatch.setShippingAddress( Object.assign( {}, current, target ) );
			}

			var checkout = data.dispatch( 'wc/store/checkout' );
			if ( checkout && typeof checkout.setUseShippingAsBilling === 'function' && ! data.select( 'wc/store/checkout' ).getUseShippingAsBilling() ) {
				checkout.setUseShippingAsBilling( true );
			}
		} else if ( ! pickup && addressState.applied ) {
			dispatch.setShippingAddress( Object.assign( {}, current, addressState.saved ) );
			addressState.applied = false;
		}
	}

	/** WooCommerce mode: follow the shipping method the shopper chose. */
	function syncFromShipping() {
		if ( ! wooMode() ) {
			return;
		}

		var pickup = chosenShippingIsPickup();

		if ( null === pickup ) {
			return;
		}

		Array.prototype.forEach.call( document.querySelectorAll( '.fd-picker' ), function ( node ) {
			var picker = node.flexaDeliveryPicker;

			if ( picker && picker.data ) {
				// A dated choice made for the other method is dropped on the server too,
				// so its held capacity is released straight away.
				picker.setFulfillment( pickup ? 'pickup' : 'delivery', pickup ? picker.selection.location_id : '', !! picker.selection.date );
			}
		} );
	}

	function mountAll( scope ) {
		var nodes = ( scope || document ).querySelectorAll( '[data-fd-picker]' );
		Array.prototype.forEach.call( nodes, function ( node ) {
			mount( node, {} );
		} );
	}

	window.FlexaDelivery = window.FlexaDelivery || {};
	window.FlexaDelivery.mount = mount;
	window.FlexaDelivery.mountAll = mountAll;
	window.FlexaDelivery.getAvailability = getAvailability;
	window.FlexaDelivery.request = request;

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
			syncFromShipping();
		} );
	}

	// Classic checkout: react to the radio itself rather than wait for
	// WooCommerce's order review round trip, which can take seconds.
	document.addEventListener( 'change', function ( event ) {
		var target = event.target;

		if ( target && target.name && 0 === String( target.name ).indexOf( 'shipping_method' ) ) {
			syncFromShipping();
		}
	} );

	// Checkout Block: the cart store changes whenever the shopper picks another
	// shipping option. Only react when the chosen rate itself changed.
	if ( window.wp && window.wp.data && typeof window.wp.data.subscribe === 'function' ) {
		var lastPickup = null;

		window.wp.data.subscribe( function () {
			if ( ! wooMode() ) {
				return;
			}

			var pickup = chosenShippingIsPickup();

			if ( pickup !== lastPickup ) {
				lastPickup = pickup;
				syncFromShipping();
			}
		} );
	}
	// DAY_MS is exported for add-ons doing their own date maths against the grid.
	window.FlexaDelivery.DAY_MS = DAY_MS;
} )();
