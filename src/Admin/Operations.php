<?php
declare(strict_types=1);

namespace Flexa\Delivery\Admin;

use Flexa\Delivery\Domain\Booking;
use Flexa\Delivery\Domain\BookingRepository;
use Flexa\Delivery\Support\Dates;
use Flexa\Delivery\Support\SingletonTrait;

defined( 'ABSPATH' ) || exit;

/** Daily dispatch list with capability- and nonce-protected exports. */
final class Operations {
	use SingletonTrait;

	/**
	 * The old standalone submenu page. The screen is now a tab of the main
	 * Flexa Delivery page; links and bookmarks to this slug are redirected.
	 */
	public const LEGACY_SLUG = 'flexa-delivery-operations';

	public function hooks(): void {
		add_action( 'admin_menu', [ $this, 'register_legacy' ], 61 );
		add_action( 'admin_post_flexa_delivery_operations_export', [ $this, 'export' ] );
	}

	/** The operations tab, optionally opened on one delivery date. */
	public static function url( string $date = '' ): string {
		$url = add_query_arg( 'tab', 'operations', Menu::url() );

		return '' !== $date ? add_query_arg( 'date', rawurlencode( $date ), $url ) : $url;
	}

	/**
	 * Keep the old slug as a hidden page so WordPress still knows it (newer
	 * versions answer an unknown page with a 404 before admin_init), then send
	 * it to the tab from its load hook, before any output.
	 */
	public function register_legacy(): void {
		// Under options.php: registered, but never listed in a menu.
		$hook = add_submenu_page( 'options.php', __( 'Delivery operations', 'flexa-delivery' ), '', Menu::instance()->capability(), self::LEGACY_SLUG, '__return_null' );

		if ( $hook ) {
			add_action( 'load-' . $hook, [ $this, 'redirect_legacy' ] );
		}
	}

	public function redirect_legacy(): void {
		$date = isset( $_GET['date'] ) ? sanitize_text_field( wp_unslash( $_GET['date'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only redirect.

		wp_safe_redirect( self::url( Dates::is_valid( $date ) ? $date : '' ) );
		exit;
	}

	public function export(): void {
		if ( ! current_user_can( Menu::instance()->capability() ) ) {
			wp_die( esc_html__( 'You are not allowed to export deliveries.', 'flexa-delivery' ), 403 );
		}

		check_admin_referer( 'flexa_delivery_operations_export' );

		$date   = isset( $_GET['date'] ) ? sanitize_text_field( wp_unslash( $_GET['date'] ) ) : '';
		$format = isset( $_GET['format'] ) ? sanitize_key( wp_unslash( $_GET['format'] ) ) : '';

		if ( ! Dates::is_valid( $date ) || ! in_array( $format, [ 'csv', 'ics' ], true ) ) {
			wp_die( esc_html__( 'Invalid export request.', 'flexa-delivery' ), 400 );
		}

		$orders = [];

		foreach ( BookingRepository::all_order_ids_for_date( $date ) as $id ) {
			$order = wc_get_order( $id );

			if ( $order instanceof \WC_Order ) {
				$orders[] = $order;
			}
		}

		// The same order as the screen: by when the slot starts, no slot last.
		$starts = $this->slot_times();
		usort(
			$orders,
			static function ( \WC_Order $a, \WC_Order $b ) use ( $starts ): int {
				$sa = $starts[ (string) Booking::for_order( $a )?->slot_id ][0] ?? '99:99';
				$sb = $starts[ (string) Booking::for_order( $b )?->slot_id ][0] ?? '99:99';

				return strcmp( $sa, $sb ) ?: $a->get_id() <=> $b->get_id();
			}
		);

		nocache_headers();

		if ( 'csv' === $format ) {
			$this->send_csv( $date, $orders );
		}

		$this->send_ics( $date, $orders );
	}

	/**
	 * Slot id => [start, end] from the stored timetable, including slots that
	 * have since been disabled: an order already booked into one still has to
	 * go out at that time.
	 *
	 * @return array<string,array{0:string,1:string}>
	 */
	private function slot_times(): array {
		$times = [];

		foreach ( (array) \Flexa\Delivery\Support\Settings::instance()->get( 'time_slots', [] ) as $slot ) {
			if ( is_array( $slot ) && isset( $slot['id'], $slot['start'], $slot['end'] ) ) {
				$times[ (string) $slot['id'] ] = [ (string) $slot['start'], (string) $slot['end'] ];
			}
		}

		return $times;
	}

	/** "Delivery" or "Pickup: <location>", the way a driver sheet needs it. */
	private function fulfillment_text( ?\Flexa\Delivery\Domain\Selection $selection ): string {
		if ( ! $selection || 'pickup' !== $selection->fulfillment ) {
			return __( 'Delivery', 'flexa-delivery' );
		}

		$location = \Flexa\Delivery\Domain\Fulfillment::location( $selection->location_id );

		return sprintf(
			/* translators: %s: pickup location name. */
			__( 'Pickup: %s', 'flexa-delivery' ),
			\Flexa\Delivery\Domain\Fulfillment::location_text( $location, $selection->location_id )
		);
	}

	/** One line of address: shipping when the order has one, billing otherwise. */
	private function address( \WC_Order $order ): string {
		$parts = $order->has_shipping_address()
			? [ $order->get_shipping_address_1(), $order->get_shipping_address_2(), $order->get_shipping_city() ]
			: [ $order->get_billing_address_1(), $order->get_billing_address_2(), $order->get_billing_city() ];

		return implode( ', ', array_filter( array_map( 'trim', $parts ) ) );
	}

	/** "2 × Red rose bouquet, 1 × Greeting card". */
	private function items_text( \WC_Order $order ): string {
		$lines = [];

		foreach ( $order->get_items() as $item ) {
			$lines[] = sprintf( '%d × %s', (int) $item->get_quantity(), $item->get_name() );
		}

		return implode( ', ', $lines );
	}

	/**
	 * Stream the day's deliveries as a spreadsheet.
	 *
	 * Built for whoever packs and drives the day: everything needed to reach
	 * the customer is on the row, so nobody has to open each order.
	 *
	 * @param string      $date   Delivery date, already validated.
	 * @param \WC_Order[] $orders Orders for that date, in delivery order.
	 */
	private function send_csv( string $date, array $orders ): void {
		header( 'Content-Type: text/csv; charset=utf-8' );
		header( 'Content-Disposition: attachment; filename="deliveries-' . $date . '.csv"' );

		/*
		 * php://output is a stream, not a file on disk. WP_Filesystem has no
		 * method that writes to it.
		 */
		$out = fopen( 'php://output', 'w' ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fopen -- writing to the response stream, not the filesystem.

		if ( false === $out ) {
			return;
		}

		// Excel reads a CSV without a byte-order mark as the local code page and
		// garbles every accented name; the BOM makes it read UTF-8.
		fwrite( $out, "\xEF\xBB\xBF" ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fwrite -- response stream.

		fputcsv(
			$out,
			[
				__( 'Order', 'flexa-delivery' ),
				__( 'Delivery date', 'flexa-delivery' ),
				__( 'Time slot', 'flexa-delivery' ),
				__( 'Delivery or pickup', 'flexa-delivery' ),
				__( 'Customer', 'flexa-delivery' ),
				__( 'Phone', 'flexa-delivery' ),
				__( 'Email', 'flexa-delivery' ),
				__( 'Address', 'flexa-delivery' ),
				__( 'Items', 'flexa-delivery' ),
				__( 'Customer note', 'flexa-delivery' ),
				__( 'Total', 'flexa-delivery' ),
				__( 'Payment method', 'flexa-delivery' ),
				__( 'Status', 'flexa-delivery' ),
			]
		);

		foreach ( $orders as $order ) {
			$selection = Booking::for_order( $order );
			$pickup    = $selection && 'pickup' === $selection->fulfillment;

			fputcsv(
				$out,
				array_map(
					[ $this, 'csv_cell' ],
					[
						$order->get_order_number(),
						$selection?->date ?? '',
						Booking::slot_label_for_order( $order ),
						$this->fulfillment_text( $selection ),
						$order->get_formatted_billing_full_name(),
						$order->get_billing_phone(),
						$order->get_billing_email(),
						$pickup ? '' : $this->address( $order ),
						$this->items_text( $order ),
						$order->get_customer_note(),
						wc_format_decimal( $order->get_total(), wc_get_price_decimals() ) . ' ' . $order->get_currency(),
						$order->get_payment_method_title(),
						wc_get_order_status_name( $order->get_status() ),
					]
				)
			);
		}

		fclose( $out ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fclose -- closes the php://output stream opened above.
		exit;
	}

	/**
	 * Keep a spreadsheet from executing a cell.
	 *
	 * Excel and Google Sheets run any cell that opens with =, +, - or @, so a
	 * customer who names themselves `=HYPERLINK(...)` gets their formula run on
	 * the shop manager's machine the moment the export is opened. A leading tab
	 * leaves the value readable and inert.
	 */
	private function csv_cell( mixed $value ): string {
		$value = (string) $value;

		return '' !== $value && false !== strpos( "=+-@\t\r", $value[0] ) ? "\t" . $value : $value;
	}

	/**
	 * Stream the day's deliveries as a calendar feed.
	 *
	 * Each order becomes an event at its slot's time (all day when it has no
	 * slot), with the address as the location so a phone calendar can route to
	 * it. DTSTAMP is required by RFC 5545; Outlook refuses events without it.
	 *
	 * @param string      $date   Delivery date, already validated.
	 * @param \WC_Order[] $orders Orders for that date, in delivery order.
	 */
	private function send_ics( string $date, array $orders ): void {
		header( 'Content-Type: text/calendar; charset=utf-8' );
		header( 'Content-Disposition: attachment; filename="deliveries-' . $date . '.ics"' );

		$host  = (string) wp_parse_url( home_url(), PHP_URL_HOST );
		$stamp = gmdate( 'Ymd\THis\Z' );
		$times = $this->slot_times();
		$zone  = wp_timezone();
		$lines = [ 'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Flexa Delivery//Delivery operations//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH' ];

		foreach ( $orders as $order ) {
			$selection = Booking::for_order( $order );

			if ( ! $selection ) {
				continue;
			}

			$pickup = 'pickup' === $selection->fulfillment;
			$lines[] = 'BEGIN:VEVENT';
			$lines[] = 'UID:flexa-delivery-' . (int) $order->get_id() . '@' . $this->ics_text( $host );
			$lines[] = 'DTSTAMP:' . $stamp;

			$slot = $times[ $selection->slot_id ] ?? null;

			if ( $slot ) {
				// Written in UTC so every calendar places it at the shop's time,
				// whatever timezone the phone that imports it is set to.
				foreach ( [ 'DTSTART' => $slot[0], 'DTEND' => $slot[1] ] as $field => $time ) {
					$local   = new \DateTimeImmutable( $selection->date . ' ' . $time, $zone );
					$lines[] = $field . ':' . $local->setTimezone( new \DateTimeZone( 'UTC' ) )->format( 'Ymd\THis\Z' );
				}
			} else {
				$day     = new \DateTimeImmutable( $selection->date, $zone );
				$lines[] = 'DTSTART;VALUE=DATE:' . $day->format( 'Ymd' );
				$lines[] = 'DTEND;VALUE=DATE:' . $day->modify( '+1 day' )->format( 'Ymd' );
			}

			$lines[] = 'SUMMARY:' . $this->ics_text(
				sprintf(
					/* translators: 1: order number, e.g. 1482. 2: customer name. */
					$pickup ? __( 'Pickup #%1$s – %2$s', 'flexa-delivery' ) : __( 'Delivery #%1$s – %2$s', 'flexa-delivery' ),
					$order->get_order_number(),
					$order->get_formatted_billing_full_name()
				)
			);

			$where = $pickup ? $this->fulfillment_text( $selection ) : $this->address( $order );

			if ( '' !== $where ) {
				$lines[] = 'LOCATION:' . $this->ics_text( $where );
			}

			$details = array_filter(
				[
					Booking::slot_label_for_order( $order ),
					$order->get_billing_phone(),
					$this->items_text( $order ),
					$order->get_customer_note(),
					$order->get_edit_order_url(),
				]
			);
			$lines[] = 'DESCRIPTION:' . $this->ics_text( implode( "\n", $details ) );
			$lines[] = 'END:VEVENT';
		}

		$lines[] = 'END:VCALENDAR';

		/*
		 * Not HTML. This is an RFC 5545 calendar being downloaded, and every
		 * value interpolated above has been through ics_text(), which is that
		 * format's own escaper. esc_html() here would write HTML entities into
		 * the .ics file and corrupt it.
		 */
		echo implode( "\r\n", array_map( [ $this, 'ics_fold' ], $lines ) ) . "\r\n"; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- RFC 5545 body, escaped for its own format by ics_text().
		exit;
	}

	/**
	 * Fold a content line at 75 octets, as RFC 5545 requires, without cutting
	 * a multi-byte character in half; continuation lines start with a space.
	 */
	private function ics_fold( string $line ): string {
		$out   = '';
		$limit = 75;

		while ( strlen( $line ) > $limit ) {
			$cut = $limit;

			// Step back off any UTF-8 continuation byte (10xxxxxx).
			while ( $cut > 0 && ( ord( $line[ $cut ] ) & 0xC0 ) === 0x80 ) {
				--$cut;
			}

			$out  .= substr( $line, 0, $cut ) . "\r\n ";
			$line  = substr( $line, $cut );
			$limit = 74; // The leading space counts towards the next line.
		}

		return $out . $line;
	}

	/**
	 * Escape a value for an RFC 5545 text field.
	 *
	 * Backslash, semicolon and comma are the format's own delimiters and have
	 * to be escaped; a carriage return is dropped and a newline becomes the
	 * two-character sequence the spec uses for a line break.
	 */
	private function ics_text( string $value ): string {
		return str_replace(
			[ '\\', ';', ',', "\r", "\n" ],
			[ '\\\\', '\\;', '\\,', '', '\\n' ],
			$value
		);
	}
}
