<?php
/**
 * Which dates and slots the calendar offers, and why checkout refuses a choice.
 */
declare(strict_types=1);

use Flexa\Delivery\Domain\Availability;
use Flexa\Delivery\Domain\Selection;
use Flexa\Delivery\Support\Dates;

defined( 'ABSPATH' ) || exit;

FD_Test::add(
	'window: today to max_days_ahead',
	static function (): void {
		FD_Test::configure( [ 'max_days_ahead' => 10 ] );
		$a = new Availability();

		FD_Test::true( $a->is_date_available( FD_Test::day( 2 ) ), 'a date inside the window is open' );
		FD_Test::true( $a->is_date_available( FD_Test::day( 10 ) ), 'the last day is open' );
		FD_Test::false( $a->is_date_available( FD_Test::day( 11 ) ), 'the day after the window is closed' );
		FD_Test::false( $a->is_date_available( FD_Test::day( -1 ) ), 'yesterday is closed' );
		FD_Test::false( $a->is_date_available( 'not-a-date' ), 'garbage is closed' );
		FD_Test::same( FD_Test::day( 10 ), $a->last_date(), 'last_date' );
	}
);

FD_Test::add(
	'lead time hides slots that start too soon',
	static function (): void {
		FD_Test::configure( [ 'min_lead_hours' => 24 * 3 ] );
		$a = new Availability();

		FD_Test::same( [], fd_slot_ids( $a, FD_Test::day( 1 ) ), 'nothing tomorrow under 72 hours notice' );
		FD_Test::false( $a->is_date_available( FD_Test::day( 1 ) ), 'tomorrow is closed' );
		FD_Test::same( [ 'morning', 'afternoon', 'evening' ], fd_slot_ids( $a, FD_Test::day( 5 ) ), 'every slot five days out' );
	}
);

FD_Test::add(
	'blocked weekdays, dates and yearly dates',
	static function (): void {
		$sunday  = FD_Test::next_weekday( 0 );
		$holiday = FD_Test::day( 4 );
		$yearly  = FD_Test::day( 6 );

		FD_Test::configure(
			[
				'blocked_weekdays'  => [ 0 ],
				'blocked_dates'     => [ $holiday ],
				'blocked_recurring' => [ substr( $yearly, 5 ) ],
			]
		);
		$a = new Availability();

		FD_Test::false( $a->is_date_available( $sunday ), 'a blocked weekday' );
		FD_Test::false( $a->is_date_available( $holiday ), 'a one-off holiday' );
		FD_Test::false( $a->is_date_available( $yearly ), 'a yearly holiday' );
		FD_Test::true( $a->is_date_available( FD_Test::next_weekday( 3 ) ), 'an ordinary Wednesday' );
	}
);

FD_Test::add(
	'slot weekdays, pinned slots and one-day slot blocks',
	static function (): void {
		$monday  = FD_Test::next_weekday( 1 );
		$tuesday = FD_Test::next_weekday( 2 );
		$pinned  = FD_Test::next_weekday( 4 );

		FD_Test::configure(
			[
				'time_slots'       => [
					FD_Test::slot( 'morning', 'Morning', '08:00', '11:00' ),
					FD_Test::slot( 'monday-late', 'Monday late', '19:00', '21:00', 0, [ 1 ] ),
					FD_Test::slot( 'special', 'Special', '10:00', '14:00', 0, [], [ $pinned ] ),
				],
				'slot_date_blocks' => [ $tuesday => [ 'morning' ] ],
			]
		);
		$a = new Availability();

		FD_Test::same( [ 'morning', 'monday-late' ], fd_slot_ids( $a, $monday ), 'Monday runs the weekday slot' );
		FD_Test::same( [], fd_slot_ids( $a, $tuesday ), 'the only Tuesday slot is blocked that day' );
		FD_Test::false( $a->is_date_available( $tuesday ), 'so Tuesday closes' );
		FD_Test::same( [ 'special' ], fd_slot_ids( $a, $pinned ), 'a pinned slot replaces the timetable on its date' );
	}
);

FD_Test::add(
	'slot capacity counts bookings',
	static function (): void {
		$date = FD_Test::free_day();

		FD_Test::configure(
			[
				'time_slots' => [
					FD_Test::slot( 'morning', 'Morning', '08:00', '11:00', 2 ),
					FD_Test::slot( 'evening', 'Evening', '18:00', '21:00' ),
				],
			]
		);

		FD_Test::book( new Selection( $date, 'morning' ) );
		FD_Test::same( [ 'morning', 'evening' ], fd_slot_ids( new Availability(), $date ), 'one of two places taken' );

		FD_Test::book( new Selection( $date, 'morning' ) );
		FD_Test::same( [ 'evening' ], fd_slot_ids( new Availability(), $date ), 'full slot drops out' );

		$error = ( new Availability() )->validate( new Selection( $date, 'morning' ) );
		FD_Test::same( 'flexa_delivery_slot_unavailable', is_wp_error( $error ) ? $error->get_error_code() : $error, 'checkout refuses the full slot' );
	}
);

FD_Test::add(
	'daily limit closes the date, pickups do not count',
	static function (): void {
		$date = FD_Test::free_day();
		FD_Test::configure( [ 'max_orders_per_day' => 2 ] );

		FD_Test::book( new Selection( $date, 'morning' ) );
		FD_Test::book( new Selection( $date, 'morning', 'pickup', 'store-a' ) );
		FD_Test::book( new Selection( $date, 'evening', 'pickup', 'store-a' ) );
		$a = new Availability();
		FD_Test::same( 1, $a->bookings_on( $date ), 'only the delivery counts' );
		FD_Test::true( $a->is_date_available( $date ), 'still open with one delivery' );

		FD_Test::book( new Selection( $date, 'evening' ) );
		FD_Test::false( ( new Availability() )->is_date_available( $date ), 'closed at two deliveries' );
		FD_Test::true( ( new Availability( null, 'pickup', 'store-a' ) )->is_date_available( $date ), 'pickup is not capped by the delivery limit' );
	}
);

FD_Test::add(
	'pickup stores: allowed slots and store capacity',
	static function (): void {
		$date = FD_Test::free_day();

		FD_Test::same( [ 'morning', 'afternoon', 'evening' ], fd_slot_ids( new Availability( null, 'pickup', 'store-a' ), $date ), 'Store A offers every slot' );
		FD_Test::same( [ 'morning' ], fd_slot_ids( new Availability( null, 'pickup', 'store-b' ), $date ), 'Store B offers its own slots only' );

		// Store B takes one pickup per slot, and a delivery in the same slot is not a pickup.
		FD_Test::book( new Selection( $date, 'morning' ) );
		FD_Test::same( [ 'morning' ], fd_slot_ids( new Availability( null, 'pickup', 'store-b' ), $date ), 'a delivery does not use the store place' );

		FD_Test::book( new Selection( $date, 'morning', 'pickup', 'store-a' ) );
		FD_Test::same( [ 'morning' ], fd_slot_ids( new Availability( null, 'pickup', 'store-b' ), $date ), 'another store does not use it either' );

		FD_Test::book( new Selection( $date, 'morning', 'pickup', 'store-b' ) );
		FD_Test::same( [], fd_slot_ids( new Availability( null, 'pickup', 'store-b' ), $date ), 'full after its own pickup' );

		$error = ( new Availability( null, 'pickup', 'store-b' ) )->validate( new Selection( FD_Test::day( 4 ), 'evening', 'pickup', 'store-b' ) );
		FD_Test::same( 'flexa_delivery_slot_unavailable', is_wp_error( $error ) ? $error->get_error_code() : $error, 'a slot the store does not run' );
	}
);

FD_Test::add(
	'validate: required fields and wording',
	static function (): void {
		$a    = new Availability();
		$date = FD_Test::free_day();

		$error = $a->validate( null );
		FD_Test::same( 'flexa_delivery_date_required', is_wp_error( $error ) ? $error->get_error_code() : $error, 'no date' );

		$error = $a->validate( new Selection( $date ) );
		FD_Test::same( 'flexa_delivery_slot_required', is_wp_error( $error ) ? $error->get_error_code() : $error, 'no slot at checkout' );
		FD_Test::true( true === $a->validate( new Selection( $date ), true ), 'no slot yet while picking' );

		$error = ( new Availability( null, 'pickup', 'store-a' ) )->validate( new Selection( $date, '', 'pickup', 'store-a' ) );
		FD_Test::same( 'Please choose a pickup time.', is_wp_error( $error ) ? $error->get_error_message() : $error, 'pickup wording' );

		$error = $a->validate( new Selection( FD_Test::day( 400 ), 'morning' ) );
		FD_Test::same( 'flexa_delivery_date_unavailable', is_wp_error( $error ) ? $error->get_error_code() : $error, 'outside the window' );

		FD_Test::true( true === $a->validate( new Selection( $date, 'evening' ) ), 'a good choice passes' );

		FD_Test::configure( [ 'date_required' => false ] );
		FD_Test::true( true === ( new Availability() )->validate( null ), 'optional date may be left empty' );
	}
);

FD_Test::add(
	'validate: fulfillment switched off',
	static function (): void {
		$date = FD_Test::free_day();

		FD_Test::configure( [ 'pickup_enabled' => false ] );
		$error = ( new Availability( null, 'pickup', 'store-a' ) )->validate( new Selection( $date, 'morning', 'pickup', 'store-a' ) );
		FD_Test::same( 'flexa_delivery_invalid_fulfillment', is_wp_error( $error ) ? $error->get_error_code() : $error, 'pickup while pickup is off' );

		FD_Test::configure( [ 'delivery_enabled' => false ] );
		$error = ( new Availability() )->validate( new Selection( $date, 'morning' ) );
		FD_Test::same( 'flexa_delivery_invalid_fulfillment', is_wp_error( $error ) ? $error->get_error_code() : $error, 'delivery while delivery is off' );

		$error = ( new Availability( null, 'pickup', 'nowhere' ) )->validate( new Selection( $date, 'morning', 'pickup', 'nowhere' ) );
		FD_Test::same( 'flexa_delivery_invalid_fulfillment', is_wp_error( $error ) ? $error->get_error_code() : $error, 'a store that does not exist' );
	}
);

FD_Test::add(
	'calendar payload lists open dates with their slots',
	static function (): void {
		$sunday = FD_Test::next_weekday( 0 );
		FD_Test::configure( [ 'blocked_weekdays' => [ 0 ], 'max_days_ahead' => 14 ] );

		$calendar = ( new Availability() )->calendar();
		$dates    = (array) ( $calendar['dates'] ?? [] );

		FD_Test::false( isset( $dates[ $sunday ] ), 'blocked Sunday is absent' );
		FD_Test::true( isset( $dates[ FD_Test::next_weekday( 3 ) ] ), 'a Wednesday is present' );
		FD_Test::true( max( array_keys( $dates ) ) <= FD_Test::day( 14 ), 'nothing past the window' );
		FD_Test::same( Dates::today(), $calendar['today'] ?? '', 'today is reported in store time' );
	}
);
