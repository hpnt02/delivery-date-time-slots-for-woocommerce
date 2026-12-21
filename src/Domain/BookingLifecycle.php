<?php
declare(strict_types=1);

namespace Flexa\Delivery\Domain;

use Flexa\Delivery\Support\Dates;
use Flexa\Delivery\Support\Settings;
use Flexa\Delivery\Support\SingletonTrait;
use WC_Order;

defined( 'ABSPATH' ) || exit;

/**
 * Keeps the bookings index in step with the life of an order.
 *
 * Without this the index only ever grows: an order cancelled, refunded or
 * trashed keeps occupying its slot for ever, so a capacity-limited slot reports
 * itself full while the van is empty. The order meta is deliberately left
 * alone — the customer's choice is part of the order record, and a cancelled
 * order should still show what had been booked. Only the capacity row goes.
 *
 * Restoration is the mirror image: bring an order back to a live status, or
 * untrash it, and its slot is claimed again from the meta that was never lost.
 */
final class BookingLifecycle {

	use SingletonTrait;

	public const CRON_HOOK = 'flexa_delivery/cron/cleanup';

	public function hooks(): void {
		add_action( self::CRON_HOOK, [ $this, 'run_cleanup' ] );
		add_action( 'init', [ $this, 'ensure_scheduled' ] );

		// One hook covers cancel, refund, failure and the return trip, because
		// WooCommerce routes every one of them through a status change.
		add_action( 'woocommerce_order_status_changed', [ $this, 'on_status_changed' ], 10, 4 );

		// Trashing does not change the status on HPOS, so it needs its own pair.
		add_action( 'wp_trash_post', [ $this, 'on_trashed' ] );
		add_action( 'untrash_post', [ $this, 'on_untrashed' ] );
		add_action( 'woocommerce_trash_order', [ $this, 'on_trashed' ] );
		add_action( 'woocommerce_untrash_order', [ $this, 'on_untrashed' ] );

		// Hard delete removes the meta too, so the row can never be rebuilt.
		add_action( 'before_delete_post', [ $this, 'on_deleted' ] );
		add_action( 'woocommerce_before_delete_order', [ $this, 'on_deleted' ] );
	}

	/** Schedules the sweep if it is not already on the calendar. */
	public function ensure_scheduled(): void {
		if ( ! wp_next_scheduled( self::CRON_HOOK ) ) {
			wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', self::CRON_HOOK );
		}
	}

	/** Daily sweep for rows whose order has vanished behind the plugin's back. */
	public function run_cleanup(): void {
		$removed = BookingRepository::prune_orphans();

		if ( $removed > 0 ) {
			/** Fires after the daily sweep removes rows for orders that no longer exist. */
			do_action( 'flexa_delivery/booking/pruned', $removed );
		}
	}

	/**
	 * Statuses in which an order no longer occupies its delivery slot.
	 *
	 * `pending` and `on-hold` are absent on purpose: an order awaiting payment
	 * has still reserved the van, and releasing it would let the slot be double
	 * sold while the customer is on the payment page.
	 *
	 * `checkout-draft` is present for the opposite reason: a draft is not an
	 * order yet, only the Checkout Block's scratch space, and it must never
	 * hold a place against the very shopper who is still filling it in. Listing
	 * it here also frees the draft rows written before that was fixed, the
	 * moment such an order changes status.
	 *
	 * @return string[]
	 */
	public static function released_statuses(): array {
		$statuses = [ 'cancelled', 'refunded', 'failed', 'trash', 'checkout-draft', 'draft' ];

		/** Filter the order statuses that free up a delivery slot. */
		return array_map( 'strval', (array) apply_filters( 'flexa_delivery/booking/released_statuses', $statuses ) );
	}

	/**
	 * @param int           $order_id Order that changed.
	 * @param string        $from     Previous status.
	 * @param string        $to       New status.
	 * @param WC_Order|null $order    Order object when WooCommerce supplies one.
	 */
	public function on_status_changed( int $order_id, string $from, string $to, $order = null ): void {
		unset( $from );

		$order = $order instanceof WC_Order ? $order : wc_get_order( $order_id );

		if ( ! $order instanceof WC_Order ) {
			return;
		}

		if ( in_array( $to, self::released_statuses(), true ) ) {
			$this->release( $order );

			return;
		}

		$this->restore( $order );
	}

	public function on_trashed( $post_id ): void {
		$order = wc_get_order( (int) $post_id );

		if ( $order instanceof WC_Order ) {
			$this->release( $order );
		}
	}

	public function on_untrashed( $post_id ): void {
		$order = wc_get_order( (int) $post_id );

		if ( $order instanceof WC_Order ) {
			$this->restore( $order );
		}
	}

	public function on_deleted( $post_id ): void {
		$id = (int) $post_id;

		// Cannot go through wc_get_order(): by the time some delete paths fire,
		// the order is already unreadable. The index is keyed by id anyway.
		if ( $id > 0 ) {
			BookingRepository::delete( $id );
		}
	}

	/** Frees the slot but keeps the order's record of what was booked. */
	private function release( WC_Order $order ): void {
		if ( ! Booking::for_order( $order ) instanceof Selection ) {
			return;
		}

		BookingRepository::delete( $order->get_id() );

		/** Fires when an order stops occupying its delivery slot. */
		do_action( 'flexa_delivery/booking/released', $order->get_id(), $order );
	}

	/** Re-claims the slot from the meta that was never removed. Idempotent. */
	private function restore( WC_Order $order ): void {
		$selection = Booking::for_order( $order );

		if ( ! $selection instanceof Selection || Booking::is_draft( $order ) ) {
			return;
		}

		if ( BookingRepository::has_row( $order->get_id() ) ) {
			return;
		}

		BookingRepository::upsert( $order->get_id(), $selection );
		self::flag_over_capacity( $order, $selection );

		/** Fires when an order re-occupies its delivery slot. */
		do_action( 'flexa_delivery/booking/restored', $order->get_id(), $order );
	}

	/**
	 * Leave a note when the shop itself has overfilled a slot.
	 *
	 * Checkout can refuse a full slot, but an order brought back from
	 * cancelled, or moved by hand in the admin, is the shop's own decision and
	 * is not blocked. It should not pass unnoticed either: the note says which
	 * slot or day is now over its limit, so someone can move an order or plan
	 * an extra run.
	 */
	public static function flag_over_capacity( WC_Order $order, Selection $selection ): void {
		if ( $selection->date < Dates::today() ) {
			return;
		}

		$availability = new Availability( null, $selection->fulfillment, $selection->location_id );
		$slot         = '' !== $selection->slot_id ? $availability->find_slot( $selection->slot_id ) : null;
		$date_text    = Dates::format( $selection->date, (string) Settings::instance()->get( 'date_display_format', '' ) );
		$notes        = [];

		if ( $slot instanceof TimeSlot ) {
			$capacity = $availability->slot_capacity( $slot, $selection->date );
			$taken    = BookingRepository::count_for_slot( $selection->date, Fulfillment::capacity_slot_id( $selection ) );

			if ( $capacity > 0 && $taken > $capacity ) {
				$notes[] = sprintf(
					/* translators: 1: time slot name, 2: date, 3: orders booked, 4: the slot's limit. */
					__( '%1$s on %2$s is now over its limit: %3$d orders for %4$d places.', 'flexa-delivery' ),
					'' !== $slot->label ? $slot->label : $slot->id,
					$date_text,
					$taken,
					$capacity
				);
			}
		}

		$day_cap = $availability->max_orders_per_day();

		if ( $day_cap > 0 ) {
			$day = 0;
			foreach ( BookingRepository::slot_counts_between( $selection->date, $selection->date )[ $selection->date ] ?? [] as $key => $count ) {
				if ( ! str_starts_with( (string) $key, 'p:' ) ) {
					$day += (int) $count;
				}
			}

			if ( $day > $day_cap ) {
				$notes[] = sprintf(
					/* translators: 1: date, 2: deliveries booked, 3: the daily limit. */
					__( '%1$s is now over the daily limit: %2$d deliveries for %3$d.', 'flexa-delivery' ),
					$date_text,
					$day,
					$day_cap
				);
			}
		}

		foreach ( $notes as $note ) {
			$order->add_order_note( $note, 0, true );
		}
	}
}
