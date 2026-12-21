<?php
declare(strict_types=1);

namespace Flexa\Delivery\Domain;

use WC_Order;

defined( 'ABSPATH' ) || exit;

/**
 * Reads and writes the selection.
 *
 * Before an order exists the choice lives in the WooCommerce session; that is
 * what makes a picker rendered by a shortcode on the cart page, by an Elementor
 * widget, or inside the Checkout Block all feed the same value into the order.
 * No front end ever posts the date as a checkout form field of its own.
 */
final class Booking {

	public const SESSION_KEY   = 'flexa_delivery_selection';
	public const CSRF_KEY      = 'flexa_delivery_csrf_token';
	public const META_DATE     = '_flexa_delivery_date';
	public const META_SLOT_ID  = '_flexa_delivery_slot_id';
	public const META_SLOT_TXT = '_flexa_delivery_slot_label';
	public const META_FULFILLMENT = '_flexa_delivery_fulfillment';
	public const META_LOCATION_ID = '_flexa_delivery_location_id';

	/*
	 * What the customer themselves booked, snapshotted once when the order was
	 * placed. META_DATE is overwritten by every later edit, so without this there
	 * is nothing on the order that separates the slot a shopper chose from the
	 * one the office moved them to — which is the only record either side has
	 * when they disagree about it months later.
	 */
	public const META_ORIGINAL_DATE = '_flexa_delivery_original_date';
	public const META_ORIGINAL_SLOT = '_flexa_delivery_original_slot_id';
	public const META_ORIGINAL_TXT  = '_flexa_delivery_original_slot_label';

	public static function session_get(): ?Selection {
		$session = self::session();

		if ( ! $session ) {
			return null;
		}

		$raw = $session->get( self::SESSION_KEY );

		return is_array( $raw ) ? Selection::from_array( $raw ) : null;
	}

	public static function session_set( ?Selection $selection ): void {
		$session = self::session();

		if ( ! $session ) {
			return;
		}

		if ( ! $selection instanceof Selection ) {
			$session->set( self::SESSION_KEY, null );
		} else {
			$session->set( self::SESSION_KEY, $selection->to_array() );
			self::ensure_session_cookie( $session );
		}

		/** Fires whenever the in-session selection changes. */
		do_action( 'flexa_delivery/selection/changed', $selection );
	}

	/**
	 * Take (or refresh) this session's hold on the selected date and slot.
	 *
	 * Called twice in a checkout's life: once when the shopper picks a date, and
	 * again as checkout is validated. The second call is what closes the
	 * overbooking window — the first hold lasts RESERVATION_TTL but the session
	 * choice outlives it, so a shopper who chose, wandered off and came back
	 * arrives holding nothing. Availability's capacity check is a plain SELECT
	 * with no lock, so two such shoppers can both read "one place left";
	 * BookingRepository::reserve() is where the count and the claim happen inside
	 * one critical section.
	 *
	 * @return bool False when the place has already gone.
	 */
	public static function reserve_session( Selection $selection, Availability $availability ): bool {
		[ $day_cap, $slot_cap ] = self::caps_for( $selection, $availability );

		// Nothing is capped, so there is no place to hold and no reason to need
		// an identifiable session. Checked before the owner lookup so an
		// uncapped store never fails a checkout over a missing session id.
		if ( $day_cap <= 0 && $slot_cap <= 0 ) {
			return true;
		}

		$owner = self::reservation_owner();

		if ( '' === $owner ) {
			return false;
		}

		$held = new Selection( $selection->date, Fulfillment::capacity_slot_id( $selection ) );

		return BookingRepository::reserve( $owner, $held, $day_cap, $slot_cap );
	}

	/**
	 * Effective day and slot caps for a selection.
	 *
	 * @return array{0:int,1:int}
	 */
	private static function caps_for( Selection $selection, Availability $availability ): array {
		$slot_cap = 0;

		if ( $selection->has_slot() ) {
			$slot     = $availability->find_slot( $selection->slot_id );
			$slot_cap = $slot ? $availability->slot_capacity( $slot, $selection->date ) : 0;
		}

		$location = 'pickup' === $selection->fulfillment ? Fulfillment::location( $selection->location_id ) : null;

		if ( is_array( $location ) && (int) $location['capacity'] > 0 ) {
			$slot_cap = (int) $location['capacity'];
		}

		$day_cap = 'pickup' === $selection->fulfillment ? 0 : $availability->max_orders_per_day();

		return [ max( 0, $day_cap ), max( 0, $slot_cap ) ];
	}

	public static function session_clear(): void {
		BookingRepository::release_reservation( self::reservation_owner() );
		self::session_set( null );
	}

	/** A hashed session id is enough to identify a hold and stores no raw token. */
	public static function reservation_owner(): string {
		$session = self::session();
		if ( ! $session || ! method_exists( $session, 'get_customer_id' ) ) {
			return '';
		}

		$id = (string) $session->get_customer_id();
		return '' === $id ? '' : hash( 'sha256', $id );
	}

	/** Per-WooCommerce-session token for the public selection write endpoint. */
	public static function csrf_token(): string {
		$session = self::session();
		if ( ! $session ) { return ''; }
		$token = (string) $session->get( self::CSRF_KEY );
		if ( '' === $token ) {
			$token = wp_generate_password( 48, false, false );
			$session->set( self::CSRF_KEY, $token );
			self::ensure_session_cookie( $session );
		}
		return $token;
	}

	public static function valid_csrf_token( string $token ): bool {
		$session = self::session();
		$stored = $session ? (string) $session->get( self::CSRF_KEY ) : '';
		return '' !== $stored && '' !== $token && hash_equals( $stored, $token );
	}

	public static function for_order( WC_Order|int|null $order ): ?Selection {
		$order = $order instanceof WC_Order ? $order : ( $order ? wc_get_order( $order ) : null );

		if ( ! $order instanceof WC_Order ) {
			return null;
		}

		$date = (string) $order->get_meta( self::META_DATE );

		if ( '' === $date ) {
			return null;
		}

		return new Selection( $date, (string) $order->get_meta( self::META_SLOT_ID ), (string) $order->get_meta( self::META_FULFILLMENT ) ?: 'delivery', (string) $order->get_meta( self::META_LOCATION_ID ) );
	}

	/**
	 * Persist onto an order.
	 *
	 * Uses the CRUD setters rather than update_post_meta() so the write lands in
	 * the HPOS order tables when they are authoritative.
	 *
	 * The human-readable slot label is snapshotted alongside the id: an admin who
	 * later renames or deletes "09:00–12:00" must not silently rewrite what a
	 * customer was promised on an order placed months ago.
	 */
	public static function save_to_order( WC_Order $order, ?Selection $selection, bool $save = true ): void {
		if ( ! $selection instanceof Selection ) {
			self::delete_from_order( $order, $save );

			return;
		}

		/** Filter the selection immediately before it is written to an order. */
		$selection = apply_filters( 'flexa_delivery/booking/before_save', $selection, $order );

		if ( ! $selection instanceof Selection ) {
			return;
		}

		$slot  = $selection->has_slot() ? ( new Availability() )->find_slot( $selection->slot_id ) : null;
		$label = $slot instanceof TimeSlot ? $slot->display_label() : '';

		$order->update_meta_data( self::META_DATE, $selection->date );
		$order->update_meta_data( self::META_SLOT_ID, $selection->slot_id );
		$order->update_meta_data( self::META_SLOT_TXT, $label );
		$order->update_meta_data( self::META_FULFILLMENT, $selection->fulfillment );
		$order->update_meta_data( self::META_LOCATION_ID, $selection->location_id );

		if ( $save ) {
			$order->save();
		}

		// A draft order must not occupy a place. The Store API hands this hook a
		// checkout-draft that already has an id, so the index write below used to
		// land immediately; if the shopper then hit an address error, their own
		// draft sat in the bookings table and locked them out of retrying. The
		// order_processed hooks call sync_index() once the order is real, which
		// is where the row belongs. A cancelled or refunded order keeps its
		// record but no place, even when someone edits its date afterwards.
		if ( ! self::is_draft( $order ) && ! in_array( $order->get_status(), BookingLifecycle::released_statuses(), true ) ) {
			BookingRepository::upsert( $order->get_id(), $selection );
		}

		/** Fires after a delivery selection is stored on an order. */
		do_action( 'flexa_delivery/booking/saved', $order->get_id(), $selection->date, $selection->slot_id, $order );
	}

	/**
	 * Is this order still a checkout draft rather than a placed order?
	 *
	 * WooCommerce creates a `checkout-draft` order as soon as the Checkout Block
	 * starts talking to the Store API, long before the shopper has paid or even
	 * passed address validation.
	 */
	public static function is_draft( WC_Order $order ): bool {
		if ( ! self::status_is_draft( $order->get_status() ) ) {
			return false;
		}

		// The object can lag storage. The Store API moves the order out of draft
		// and only then fires the hook that brings us here, sometimes handing over
		// the pre-transition copy. Confirm against the datastore before refusing to
		// index what is by now a real order — a missed row would under-count
		// capacity, which is the worse way to be wrong.
		$fresh = $order->get_id() > 0 ? wc_get_order( $order->get_id() ) : null;

		return ! $fresh instanceof WC_Order || self::status_is_draft( $fresh->get_status() );
	}

	/** @param string $status Order status without the wc- prefix. */
	private static function status_is_draft( string $status ): bool {
		$draft = [ 'checkout-draft', 'draft', 'auto-draft' ];

		/** Filter the statuses treated as "not yet a real order" for capacity. */
		$draft = array_map( 'strval', (array) apply_filters( 'flexa_delivery/booking/draft_statuses', $draft ) );

		return in_array( $status, $draft, true );
	}

	/**
	 * Snapshot what the customer booked, once and once only.
	 *
	 * Runs when an order is finalised, which is the last moment its delivery meta
	 * is still purely the shopper's own choice. Every later write — a shop
	 * manager rescheduling by phone, a bulk edit — goes through save_to_order()
	 * and overwrites META_DATE, so this is the only copy that survives it.
	 *
	 * Write-once by design: re-running it must never let an edit rewrite history.
	 */
	public static function remember_original( WC_Order|int|null $order ): void {
		$order = $order instanceof WC_Order ? $order : ( $order ? wc_get_order( $order ) : null );

		if ( ! $order instanceof WC_Order || $order->get_id() <= 0 ) {
			return;
		}

		// Already recorded, or there is nothing to record.
		if ( '' !== (string) $order->get_meta( self::META_ORIGINAL_DATE ) ) {
			return;
		}

		$date = (string) $order->get_meta( self::META_DATE );

		if ( '' === $date ) {
			return;
		}

		$order->update_meta_data( self::META_ORIGINAL_DATE, $date );
		$order->update_meta_data( self::META_ORIGINAL_SLOT, (string) $order->get_meta( self::META_SLOT_ID ) );
		$order->update_meta_data( self::META_ORIGINAL_TXT, (string) $order->get_meta( self::META_SLOT_TXT ) );
		$order->save();

		/** Fires once, after the customer's own choice is snapshotted onto an order. */
		do_action( 'flexa_delivery/booking/original_recorded', $order->get_id(), $date, $order );
	}

	/**
	 * What the customer booked, as recorded at checkout.
	 *
	 * Deliberately not a Selection: only the date, the slot and the label the
	 * shopper was shown are snapshotted, and a Selection would invent a
	 * fulfillment value that then compares unequal against the live one.
	 *
	 * @return array{date:string,slot_id:string,label:string}|null Null on orders
	 *         placed before this was recorded, which must not be read as "nothing
	 *         changed".
	 */
	public static function original_for_order( WC_Order $order ): ?array {
		$date = (string) $order->get_meta( self::META_ORIGINAL_DATE );

		if ( '' === $date ) {
			return null;
		}

		return [
			'date'    => $date,
			'slot_id' => (string) $order->get_meta( self::META_ORIGINAL_SLOT ),
			'label'   => (string) $order->get_meta( self::META_ORIGINAL_TXT ),
		];
	}

	public static function delete_from_order( WC_Order $order, bool $save = true ): void {
		// The original snapshot is not touched. An order whose booking was removed
		// is exactly when "but I booked Saturday morning" comes up, so the record
		// of what the customer chose has to outlive the booking itself.
		//
		// Only the when goes. Delivery or pickup, and which store, is still how
		// the order is fulfilled; dropping it turned a pickup into a delivery as
		// soon as someone gave the order a new date.
		$order->delete_meta_data( self::META_DATE );
		$order->delete_meta_data( self::META_SLOT_ID );
		$order->delete_meta_data( self::META_SLOT_TXT );

		if ( $save ) {
			$order->save();
		}

		BookingRepository::delete( $order->get_id() );

		/** Fires after a delivery selection is removed from an order. */
		do_action( 'flexa_delivery/booking/deleted', $order->get_id(), $order );
	}

	/**
	 * Bring the bookings index in line with what the order actually carries.
	 *
	 * Needed because save_to_order() often runs at woocommerce_checkout_create_order,
	 * where the order has no id yet and the indexed write is a no-op. Callers run
	 * this once the order is persisted; it is idempotent.
	 */
	public static function sync_index( WC_Order|int|null $order ): void {
		$order = $order instanceof WC_Order ? $order : ( $order ? wc_get_order( $order ) : null );

		if ( ! $order instanceof WC_Order || $order->get_id() <= 0 ) {
			return;
		}

		$selection = self::for_order( $order );

		if ( $selection instanceof Selection && ! self::is_draft( $order ) ) {
			BookingRepository::upsert( $order->get_id(), $selection );
		} else {
			BookingRepository::delete( $order->get_id() );
		}
	}

	/** The stored label, falling back to the live slot definition for older rows. */
	public static function slot_label_for_order( WC_Order $order ): string {
		$label = (string) $order->get_meta( self::META_SLOT_TXT );

		if ( '' !== $label ) {
			return $label;
		}

		$slot_id = (string) $order->get_meta( self::META_SLOT_ID );

		if ( '' === $slot_id ) {
			return '';
		}

		$slot = ( new Availability() )->find_slot( $slot_id );

		return $slot instanceof TimeSlot ? $slot->display_label() : '';
	}

	/**
	 * Force WooCommerce to issue a session cookie.
	 *
	 * WC_Session_Handler only persists a guest's session on shutdown when
	 * has_session() is true, and that is false until something has already set
	 * the cookie — normally adding to cart. A shopper who picks a delivery date
	 * before adding anything would otherwise get a 200 from the write and an
	 * empty session on the very next request.
	 *
	 * @param \WC_Session $session Active session handler.
	 */
	private static function ensure_session_cookie( \WC_Session $session ): void {
		if ( ! method_exists( $session, 'has_session' ) || ! method_exists( $session, 'set_customer_session_cookie' ) ) {
			return;
		}

		if ( ! $session->has_session() ) {
			$session->set_customer_session_cookie( true );
		}
	}

	private static function session(): ?\WC_Session {
		if ( ! function_exists( 'WC' ) ) {
			return null;
		}

		$wc = WC();

		return isset( $wc->session ) && $wc->session instanceof \WC_Session ? $wc->session : null;
	}
}
