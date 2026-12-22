<?php
/**
 * A small test harness that runs inside a real WordPress + WooCommerce site.
 *
 * No PHPUnit and no separate test database: the suites drive the plugin's own
 * classes through WP-CLI, with settings swapped in through the
 * `flexa_delivery/settings` filter so the saved options are never touched.
 * Anything a test writes (booking rows, orders) is removed again by cleanup().
 *
 * Run from the plugin folder:  wp eval-file tests/run.php
 */
declare(strict_types=1);

use Flexa\Delivery\Domain\BookingRepository;
use Flexa\Delivery\Support\Dates;
use Flexa\Delivery\Support\Settings;

defined( 'ABSPATH' ) || exit;

final class FD_Test {

	/** @var array<int,array{0:string,1:callable}> */
	private static array $tests = [];

	private static int $passed = 0;

	/** @var string[] */
	private static array $failures = [];

	private static string $current = '';

	/** @var array<string,mixed> */
	private static array $override = [];

	/** @var int[] Fake order ids whose booking rows a test inserted. */
	private static array $rows = [];

	/** @var int[] Real orders a test created. */
	private static array $orders = [];

	public static function add( string $name, callable $test ): void {
		self::$tests[] = [ $name, $test ];
	}

	public static function run(): bool {
		add_filter( 'flexa_delivery/settings', [ self::class, 'apply_override' ], PHP_INT_MAX );

		foreach ( self::$tests as [ $name, $test ] ) {
			self::$current = $name;
			self::configure( [] );

			try {
				$test();
			} catch ( \Throwable $e ) {
				self::$failures[] = sprintf( '%s: %s in %s:%d', $name, $e->getMessage(), basename( $e->getFile() ), $e->getLine() );
			}

			self::cleanup();
		}

		remove_filter( 'flexa_delivery/settings', [ self::class, 'apply_override' ], PHP_INT_MAX );
		Settings::instance()->flush();

		foreach ( self::$failures as $failure ) {
			echo 'FAIL  ' . $failure . "\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- CLI output.
		}

		printf( "\n%d assertions passed, %d failed, %d tests.\n", self::$passed, count( self::$failures ), count( self::$tests ) );

		return [] === self::$failures;
	}

	/**
	 * A predictable shop: three slots every day, delivery and two pickup
	 * stores, no notice, no cut-off, no caps, no fees. Tests change only what
	 * they are about.
	 *
	 * @param array<string,mixed> $changes
	 */
	public static function configure( array $changes ): void {
		self::$override = array_merge(
			[
				'enabled'            => true,
				'date_required'      => true,
				'slots_enabled'      => true,
				'slot_required'      => true,
				'require_shipping'   => true,
				'min_lead_hours'     => 0,
				'cutoff_time'        => '',
				'max_days_ahead'     => 365,
				'max_orders_per_day' => 0,
				'blocked_weekdays'   => [],
				'blocked_dates'      => [],
				'blocked_recurring'  => [],
				'slot_date_blocks'   => [],
				'time_slots'         => [
					self::slot( 'morning', 'Morning', '08:00', '11:00' ),
					self::slot( 'afternoon', 'Afternoon', '14:00', '17:00' ),
					self::slot( 'evening', 'Evening', '18:00', '21:00' ),
				],
				'slot_fees'          => [],
				'weekday_fees'       => [],
				'fees_on_pickup'     => false,
				'delivery_rules'     => [],
				'delivery_enabled'   => true,
				'pickup_enabled'     => true,
				'fulfillment_mode'   => 'plugin',
				'pickup_locations'   => [
					[ 'id' => 'store-a', 'label' => 'Store A', 'address' => '1 Main St', 'slot_ids' => [], 'capacity' => 0 ],
					[ 'id' => 'store-b', 'label' => 'Store B', 'address' => '', 'slot_ids' => [ 'morning' ], 'capacity' => 1 ],
				],
			],
			$changes
		);
		Settings::instance()->flush();
	}

	/**
	 * @param array<string,mixed> $resolved
	 * @return array<string,mixed>
	 */
	public static function apply_override( array $resolved ): array {
		return array_merge( $resolved, self::$override );
	}

	/**
	 * @param int[]    $weekdays
	 * @param string[] $dates
	 * @return array<string,mixed>
	 */
	public static function slot( string $id, string $label, string $start, string $end, int $capacity = 0, array $weekdays = [], array $dates = [] ): array {
		return compact( 'id', 'label', 'start', 'end', 'capacity', 'weekdays', 'dates' ) + [ 'enabled' => true ];
	}

	/** Today plus $days, in store time. */
	public static function day( int $days ): string {
		return Dates::now()->modify( sprintf( '+%d days', $days ) )->format( Dates::FORMAT );
	}

	/**
	 * A date with no bookings on it yet, so capacity tests start from zero on
	 * a site that already has orders.
	 */
	public static function free_day( int $min = 3 ): string {
		for ( $i = $min; $i < 365; $i++ ) {
			$date = self::day( $i );
			if ( [] === ( BookingRepository::slot_counts_between( $date, $date )[ $date ] ?? [] )
				&& [] === ( BookingRepository::reservation_slot_counts_between( $date, $date )[ $date ] ?? [] ) ) {
				return $date;
			}
		}
		return self::day( $min );
	}

	/** The first date at least $min days ahead that falls on $weekday (0 = Sunday). */
	public static function next_weekday( int $weekday, int $min = 2 ): string {
		for ( $i = $min; $i < $min + 7; $i++ ) {
			$date = self::day( $i );
			if ( Dates::weekday( $date ) === $weekday ) {
				return $date;
			}
		}
		return self::day( $min );
	}

	/** Occupy a place without an order: a booking row under a fake order id. */
	public static function book( \Flexa\Delivery\Domain\Selection $selection ): void {
		$id           = 990000000 + count( self::$rows ) + 1;
		self::$rows[] = $id;
		BookingRepository::upsert( $id, $selection );
	}

	public static function order( \Flexa\Delivery\Domain\Selection $selection, string $status = 'processing' ): \WC_Order {
		$order = wc_create_order();
		$order->set_billing_email( 'fd-test@example.com' );
		$order->set_billing_first_name( 'Test' );
		$order->save();
		\Flexa\Delivery\Domain\Booking::save_to_order( $order, $selection );
		$order->set_status( $status );
		$order->save();
		self::$orders[] = $order->get_id();

		return wc_get_order( $order->get_id() );
	}

	private static function cleanup(): void {
		foreach ( self::$rows as $id ) {
			BookingRepository::delete( $id );
		}
		foreach ( self::$orders as $id ) {
			$order = wc_get_order( $id );
			if ( $order ) {
				$order->delete( true );
			}
			BookingRepository::delete( $id );
		}
		self::$rows   = [];
		self::$orders = [];
	}

	public static function same( mixed $expected, mixed $actual, string $what ): void {
		if ( $expected === $actual ) {
			++self::$passed;
			return;
		}
		self::$failures[] = sprintf( '%s — %s: expected %s, got %s', self::$current, $what, wp_json_encode( $expected ), wp_json_encode( $actual ) );
	}

	public static function true( bool $actual, string $what ): void {
		self::same( true, $actual, $what );
	}

	public static function false( bool $actual, string $what ): void {
		self::same( false, $actual, $what );
	}
}

/** Slot ids offered on a date, for terse assertions. */
function fd_slot_ids( \Flexa\Delivery\Domain\Availability $availability, string $date ): array {
	return array_map( static fn ( $slot ) => $slot->id, $availability->slots_for_date( $date ) );
}
