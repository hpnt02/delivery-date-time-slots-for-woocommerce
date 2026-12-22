<?php
/**
 * Real orders: a booking holds a place, cancelling frees it, restoring takes
 * it back and leaves a note when the slot is already full.
 */
declare(strict_types=1);

use Flexa\Delivery\Domain\Booking;
use Flexa\Delivery\Domain\BookingRepository;
use Flexa\Delivery\Domain\Selection;

defined( 'ABSPATH' ) || exit;

/** Order notes written by the plugin, newest first. */
function fd_notes( \WC_Order $order ): array {
	return array_map( static fn ( $note ) => (string) $note->content, wc_get_order_notes( [ 'order_id' => $order->get_id() ] ) );
}

FD_Test::add(
	'an order holds a place until it is cancelled',
	static function (): void {
		$selection = new Selection( FD_Test::free_day(), 'evening' );
		$order     = FD_Test::order( $selection );

		FD_Test::true( BookingRepository::has_row( $order->get_id() ), 'booked' );
		FD_Test::same( 1, BookingRepository::count_for_slot( $selection->date, 'evening' ), 'one in the slot' );

		$order->update_status( 'cancelled' );
		FD_Test::false( BookingRepository::has_row( $order->get_id() ), 'cancel frees the place' );
		FD_Test::true( $selection->equals( Booking::for_order( wc_get_order( $order->get_id() ) ) ), 'the order still says what was booked' );

		$order = wc_get_order( $order->get_id() );
		$order->update_status( 'processing' );
		FD_Test::true( BookingRepository::has_row( $order->get_id() ), 'reopening takes the place back' );
	}
);

FD_Test::add(
	'editing a cancelled order does not take a place',
	static function (): void {
		$order = FD_Test::order( new Selection( FD_Test::day( 5 ), 'evening' ), 'cancelled' );
		FD_Test::false( BookingRepository::has_row( $order->get_id() ), 'cancelled from the start' );

		Booking::save_to_order( $order, new Selection( FD_Test::day( 6 ), 'morning' ) );
		FD_Test::false( BookingRepository::has_row( $order->get_id() ), 'still no place after the edit' );
		FD_Test::same( FD_Test::day( 6 ), Booking::for_order( wc_get_order( $order->get_id() ) )?->date, 'but the new date is recorded' );
	}
);

FD_Test::add(
	'pickup stays a pickup when its date is cleared',
	static function (): void {
		$order = FD_Test::order( new Selection( FD_Test::day( 5 ), 'morning', 'pickup', 'store-a' ) );

		Booking::save_to_order( $order, null );
		$order = wc_get_order( $order->get_id() );

		FD_Test::false( BookingRepository::has_row( $order->get_id() ), 'the place is freed' );
		FD_Test::same( 'pickup', $order->get_meta( Booking::META_FULFILLMENT ), 'fulfillment kept' );
		FD_Test::same( 'store-a', $order->get_meta( Booking::META_LOCATION_ID ), 'store kept' );
		FD_Test::same( '', (string) $order->get_meta( Booking::META_DATE ), 'date removed' );
	}
);

FD_Test::add(
	'reopening into a full slot leaves a note',
	static function (): void {
		$date = FD_Test::free_day();
		FD_Test::configure(
			[
				'time_slots' => [ FD_Test::slot( 'evening', 'Evening', '18:00', '21:00', 1 ) ],
			]
		);

		$first = FD_Test::order( new Selection( $date, 'evening' ) );
		$first->update_status( 'cancelled' );

		FD_Test::order( new Selection( $date, 'evening' ) );

		$first = wc_get_order( $first->get_id() );
		$first->update_status( 'processing' );

		$over = array_filter( fd_notes( $first ), static fn ( string $note ) => str_contains( $note, 'is now over its limit: 2 orders for 1 places' ) );
		FD_Test::same( 1, count( $over ), 'one over-limit note' );
	}
);

FD_Test::add(
	'reopening within the limit stays quiet',
	static function (): void {
		FD_Test::configure( [ 'max_orders_per_day' => 5 ] );

		$order = FD_Test::order( new Selection( FD_Test::day( 5 ), 'evening' ) );
		$order->update_status( 'cancelled' );
		$order = wc_get_order( $order->get_id() );
		$order->update_status( 'processing' );

		$over = array_filter( fd_notes( $order ), static fn ( string $note ) => str_contains( $note, 'over' ) );
		FD_Test::same( 0, count( $over ), 'no note' );
	}
);
