<?php
declare(strict_types=1);

namespace Flexa\Delivery\Rest;

use Flexa\Delivery\Domain\Booking;
use Flexa\Delivery\Domain\BookingRepository;
use Flexa\Delivery\Domain\Fulfillment;
use Flexa\Delivery\Support\Dates;
use WP_REST_Request;
use WP_REST_Response;

defined( 'ABSPATH' ) || exit;

/**
 * The daily dispatch list behind the Delivery operations screen.
 *
 * Read-only. The CSV and iCalendar downloads stay on admin-post.php, where a
 * plain link can stream a file; this route only feeds the on-screen table.
 */
final class OperationsController extends BaseController {

	/** @var array<string,string>|null Slot id => start time, built once per request. */
	private ?array $starts = null;

	protected $rest_base = 'operations';

	/** Rows rendered on screen. A larger day is still complete in the exports. */
	private const MAX_ROWS = 500;

	public function register_routes(): void {
		register_rest_route(
			$this->namespace,
			'/operations',
			[
				[
					'methods'             => 'GET',
					'callback'            => [ $this, 'get_day' ],
					'permission_callback' => [ $this, 'manage_permission' ],
					'args'                => [
						'date' => [
							'type'     => 'string',
							'required' => false,
						],
					],
				],
			]
		);
	}

	public function get_day( WP_REST_Request $request ): WP_REST_Response {
		$date = sanitize_text_field( (string) $request->get_param( 'date' ) );
		$date = Dates::is_valid( $date ) ? $date : Dates::today();

		// Read from the order's own delivery date, not the booking index: the
		// index drops an order the moment it is cancelled, refunded or fails
		// (that is what frees its place), and the day's list has to show those
		// too, so whoever dispatches knows not to send them out.
		$statuses = array_diff(
			array_map( static fn( string $s ): string => preg_replace( '/^wc-/', '', $s ), array_keys( wc_get_order_statuses() ) ),
			[ 'checkout-draft', 'trash' ]
		);

		$found = wc_get_orders(
			[
				'status'     => array_values( $statuses ),
				'limit'      => self::MAX_ROWS + 1,
				'orderby'    => 'ID',
				'order'      => 'ASC',
				'meta_query' => [ // phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- one day's orders, capped at MAX_ROWS.
					[
						'key'   => Booking::META_DATE,
						'value' => $date,
					],
				],
			]
		);

		$truncated = count( $found ) > self::MAX_ROWS;
		$orders    = [];

		foreach ( array_slice( $found, 0, self::MAX_ROWS ) as $order ) {
			if ( $order instanceof \WC_Order ) {
				$orders[] = $this->order_row( $order );
			}
		}

		return new WP_REST_Response(
			[
				'date'      => $date,
				'dateLabel' => Dates::format( $date ),
				'today'     => Dates::today(),
				'orders'    => $orders,
				'truncated' => $truncated,
				'week'      => $this->week( $date ),
			]
		);
	}

	/** @return array<string,mixed> */
	private function order_row( \WC_Order $order ): array {
		$selection = Booking::for_order( $order );
		$pickup    = $selection && 'pickup' === $selection->fulfillment;
		$location  = $pickup ? Fulfillment::location( $selection->location_id ) : null;
		$customer  = trim( $order->get_formatted_billing_full_name() );

		return [
			'id'          => $order->get_id(),
			'number'      => (string) $order->get_order_number(),
			'editUrl'     => $order->get_edit_order_url(),
			'customer'    => '' !== $customer ? $customer : __( 'Guest', 'flexa-delivery' ),
			'email'       => $order->get_billing_email(),
			'phone'       => $order->get_billing_phone(),
			'slot'        => Booking::slot_label_for_order( $order ),
			'slotStart'   => $this->slot_start( $selection ? $selection->slot_id : '' ),
			'fulfillment' => $pickup ? 'pickup' : 'delivery',
			'location'    => Fulfillment::location_text( $location ),
			'address'     => $pickup ? '' : $this->address( $order ),
			'status'      => $order->get_status(),
			'statusLabel' => wc_get_order_status_name( $order->get_status() ),
			// False once the order no longer holds its place: shown, not dispatched.
			'active'      => ! in_array( $order->get_status(), \Flexa\Delivery\Domain\BookingLifecycle::released_statuses(), true ),
			'total'       => wp_strip_all_tags( html_entity_decode( (string) $order->get_formatted_order_total(), ENT_QUOTES, 'UTF-8' ) ),
			'items'       => $order->get_item_count(),
		];
	}

	/**
	 * "HH:MM" the slot starts at, so the day reads in time order; labels like
	 * "Evening" and "Morning" sort the wrong way round alphabetically. Read
	 * from the stored timetable rather than Availability, which would drop
	 * slots that are disabled or no longer bookable but still have orders.
	 */
	private function slot_start( string $slot_id ): string {
		if ( null === $this->starts ) {
			$this->starts = [];

			foreach ( (array) \Flexa\Delivery\Support\Settings::instance()->get( 'time_slots', [] ) as $slot ) {
				if ( is_array( $slot ) && isset( $slot['id'], $slot['start'] ) ) {
					$this->starts[ (string) $slot['id'] ] = (string) $slot['start'];
				}
			}
		}

		return $this->starts[ $slot_id ] ?? '';
	}

	/** One line: shipping address when the order has one, billing otherwise. */
	private function address( \WC_Order $order ): string {
		$parts = $order->has_shipping_address()
			? [ $order->get_shipping_address_1(), $order->get_shipping_address_2(), $order->get_shipping_city() ]
			: [ $order->get_billing_address_1(), $order->get_billing_address_2(), $order->get_billing_city() ];

		return implode( ', ', array_filter( array_map( 'trim', $parts ) ) );
	}

	/**
	 * Booking counts for the week around the selected date, starting on the
	 * site's first day of the week.
	 *
	 * @return array<int,array{date:string,count:int}>
	 */
	private function week( string $date ): array {
		$day = Dates::to_datetime( $date );

		if ( ! $day ) {
			return [];
		}

		$start  = (int) get_option( 'start_of_week', 0 );
		$offset = ( (int) $day->format( 'w' ) - $start + 7 ) % 7;
		$first  = $day->modify( '-' . $offset . ' days' );
		$last   = $first->modify( '+6 days' );
		$counts = BookingRepository::counts_between( $first->format( Dates::FORMAT ), $last->format( Dates::FORMAT ) );
		$week   = [];

		for ( $i = 0; $i < 7; $i++ ) {
			$key    = $first->modify( '+' . $i . ' days' )->format( Dates::FORMAT );
			$week[] = [
				'date'  => $key,
				'count' => (int) ( $counts[ $key ] ?? 0 ),
			];
		}

		return $week;
	}
}
