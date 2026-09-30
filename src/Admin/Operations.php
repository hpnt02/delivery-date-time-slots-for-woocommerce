<?php
declare(strict_types=1);

namespace DDTS\Admin;

use DDTS\Domain\Booking;
use DDTS\Domain\BookingRepository;
use DDTS\Support\Dates;
use DDTS\Support\SingletonTrait;

defined( 'ABSPATH' ) || exit;

/** Daily dispatch list with capability- and nonce-protected exports. */
final class Operations {
	use SingletonTrait;
	public const PAGE_SLUG = 'ddts-operations';

	public function hooks(): void { add_action( 'admin_menu', [ $this, 'register' ], 61 ); add_action( 'admin_post_ddts_operations_export', [ $this, 'export' ] ); }
	public function register(): void { add_submenu_page( 'woocommerce', __( 'Delivery operations', 'delivery-date-time-slots-for-woocommerce' ), __( 'Delivery operations', 'delivery-date-time-slots-for-woocommerce' ), Menu::instance()->capability(), self::PAGE_SLUG, [ $this, 'render' ] ); }

	public function render(): void {
		$date = isset( $_GET['date'] ) ? sanitize_text_field( wp_unslash( $_GET['date'] ) ) : Dates::today(); // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only filter.
		$date = Dates::is_valid( $date ) ? $date : Dates::today(); $ids = BookingRepository::all_order_ids_for_date( $date ); $has_orders = false; ?>
		<div class="wrap"><h1><?php esc_html_e( 'Delivery operations', 'delivery-date-time-slots-for-woocommerce' ); ?></h1><form method="get"><input type="hidden" name="page" value="<?php echo esc_attr( self::PAGE_SLUG ); ?>"><label for="ddts-operation-date"><?php esc_html_e( 'Delivery date', 'delivery-date-time-slots-for-woocommerce' ); ?></label> <input id="ddts-operation-date" type="date" name="date" value="<?php echo esc_attr( $date ); ?>"> <button class="button"><?php esc_html_e( 'View', 'delivery-date-time-slots-for-woocommerce' ); ?></button></form><p><?php foreach ( [ 'csv' => 'CSV', 'ics' => 'iCalendar' ] as $format => $label ) : ?><a class="button" href="<?php echo esc_url( wp_nonce_url( admin_url( 'admin-post.php?action=ddts_operations_export&date=' . rawurlencode( $date ) . '&format=' . $format ), 'ddts_operations_export' ) ); ?>"><?php echo esc_html( $label ); ?></a> <?php endforeach; ?></p><table class="widefat striped"><thead><tr><th><?php esc_html_e( 'Order', 'delivery-date-time-slots-for-woocommerce' ); ?></th><th><?php esc_html_e( 'Customer', 'delivery-date-time-slots-for-woocommerce' ); ?></th><th><?php esc_html_e( 'Time slot', 'delivery-date-time-slots-for-woocommerce' ); ?></th><th><?php esc_html_e( 'Status', 'delivery-date-time-slots-for-woocommerce' ); ?></th></tr></thead><tbody><?php foreach ( $ids as $id ) : $has_orders = true; $order = wc_get_order( $id ); if ( ! $order instanceof \WC_Order ) { continue; } ?><tr><td><a href="<?php echo esc_url( $order->get_edit_order_url() ); ?>">#<?php echo esc_html( (string) $order->get_order_number() ); ?></a></td><td><?php echo esc_html( $order->get_formatted_billing_full_name() ); ?></td><td><?php echo esc_html( Booking::slot_label_for_order( $order ) ); ?></td><td><?php echo esc_html( wc_get_order_status_name( $order->get_status() ) ); ?></td></tr><?php endforeach; if ( ! $has_orders ) : ?><tr><td colspan="4"><?php esc_html_e( 'No deliveries scheduled for this date.', 'delivery-date-time-slots-for-woocommerce' ); ?></td></tr><?php endif; ?></tbody></table></div><?php
	}

	public function export(): void {
		if ( ! current_user_can( Menu::instance()->capability() ) ) {
			wp_die( esc_html__( 'You are not allowed to export deliveries.', 'delivery-date-time-slots-for-woocommerce' ), 403 );
		}

		check_admin_referer( 'ddts_operations_export' );

		$date   = isset( $_GET['date'] ) ? sanitize_text_field( wp_unslash( $_GET['date'] ) ) : '';
		$format = isset( $_GET['format'] ) ? sanitize_key( wp_unslash( $_GET['format'] ) ) : '';

		if ( ! Dates::is_valid( $date ) || ! in_array( $format, [ 'csv', 'ics' ], true ) ) {
			wp_die( esc_html__( 'Invalid export request.', 'delivery-date-time-slots-for-woocommerce' ), 400 );
		}

		$orders = ( static function () use ( $date ): \Generator {
			foreach ( BookingRepository::all_order_ids_for_date( $date ) as $id ) {
				$order = wc_get_order( $id );
				if ( $order instanceof \WC_Order ) {
					yield $order;
				}
			}
		} )();

		nocache_headers();

		if ( 'csv' === $format ) {
			$this->send_csv( $date, $orders );
		}

		$this->send_ics( $date, $orders );
	}

	/**
	 * Stream the day's deliveries as a spreadsheet.
	 *
	 * @param string       $date   Delivery date, already validated.
	 * @param iterable<\WC_Order> $orders Orders for that date.
	 */
	private function send_csv( string $date, iterable $orders ): void {
		header( 'Content-Type: text/csv; charset=utf-8' );
		header( 'Content-Disposition: attachment; filename="deliveries-' . $date . '.csv"' );

		/*
		 * php://output is a stream, not a file on disk. WP_Filesystem has no
		 * method that writes to it, and buffering the whole export into a
		 * string just to hand it back would give up the streaming this exists
		 * for — a busy shop's day can be thousands of rows.
		 */
		$out = fopen( 'php://output', 'w' ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_fopen -- writing to the response stream, not the filesystem.

		if ( false === $out ) {
			return;
		}

		fputcsv(
			$out,
			[
				__( 'Order', 'delivery-date-time-slots-for-woocommerce' ),
				__( 'Customer', 'delivery-date-time-slots-for-woocommerce' ),
				__( 'Email', 'delivery-date-time-slots-for-woocommerce' ),
				__( 'Delivery date', 'delivery-date-time-slots-for-woocommerce' ),
				__( 'Time slot', 'delivery-date-time-slots-for-woocommerce' ),
				__( 'Status', 'delivery-date-time-slots-for-woocommerce' ),
			]
		);

		foreach ( $orders as $order ) {
			$selection = Booking::for_order( $order );

			fputcsv(
				$out,
				array_map(
					[ $this, 'csv_cell' ],
					[
						$order->get_order_number(),
						$order->get_formatted_billing_full_name(),
						$order->get_billing_email(),
						$selection?->date ?? '',
						Booking::slot_label_for_order( $order ),
						$order->get_status(),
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
	 * @param string       $date   Delivery date, already validated.
	 * @param iterable<\WC_Order> $orders Orders for that date.
	 */
	private function send_ics( string $date, iterable $orders ): void {
		header( 'Content-Type: text/calendar; charset=utf-8' );
		header( 'Content-Disposition: attachment; filename="deliveries-' . $date . '.ics"' );

		$host = $this->ics_text( (string) wp_parse_url( home_url(), PHP_URL_HOST ) );
		echo "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//DDTS//Delivery operations//EN\r\n";

		foreach ( $orders as $order ) {
			$selection = Booking::for_order( $order );

			if ( ! $selection ) {
				continue;
			}

			$body = "BEGIN:VEVENT\r\n"
				. 'UID:ddts-' . (int) $order->get_id() . '@' . $host . "\r\n"
				. 'DTSTART;VALUE=DATE:' . preg_replace( '/[^0-9]/', '', $selection->date ) . "\r\n"
				. 'SUMMARY:' . $this->ics_text(
					sprintf(
						/* translators: %s: order number, e.g. 1482. */
						__( 'Delivery #%s', 'delivery-date-time-slots-for-woocommerce' ),
						$order->get_order_number()
					)
				) . "\r\n"
				. 'DESCRIPTION:' . $this->ics_text( Booking::slot_label_for_order( $order ) ) . "\r\n"
				. "END:VEVENT\r\n";
			echo $body; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- calendar values escaped with ics_text().
		}

		$body = "END:VCALENDAR\r\n";

		/*
		 * Not HTML. This is an RFC 5545 calendar being downloaded, and every
		 * value interpolated above has been through ics_text(), which is that
		 * format's own escaper. esc_html() here would write HTML entities into
		 * the .ics file and corrupt it.
		 */
		echo $body; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- RFC 5545 body, escaped for its own format by ics_text().
		exit;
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
