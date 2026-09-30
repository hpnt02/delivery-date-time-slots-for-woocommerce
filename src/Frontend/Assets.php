<?php
declare(strict_types=1);

namespace DDTS\Frontend;

use DDTS\Rest\BaseController;
use DDTS\Domain\Booking;
use DDTS\Support\Settings;
use DDTS\Support\SingletonTrait;

defined( 'ABSPATH' ) || exit;

/**
 * Storefront script and style registration.
 *
 * Registered on wp_enqueue_scripts but only *enqueued* where a picker actually
 * renders, so a product page does not pay for checkout assets. Callers signal
 * the need through Assets::require_picker().
 */
final class Assets {

	use SingletonTrait;

	public const HANDLE_JS  = 'ddts-picker';
	public const HANDLE_CSS = 'ddts-picker';

	private bool $needed = false;

	public function hooks(): void {
		add_action( 'wp_enqueue_scripts', [ $this, 'register' ], 5 );
		add_action( 'wp_enqueue_scripts', [ $this, 'maybe_enqueue' ], 20 );
	}

	public function register(): void {
		wp_register_style(
			self::HANDLE_CSS,
			DDTS_URL . 'assets/css/ddts-picker.css',
			[],
			DDTS_VERSION
		);

		wp_register_script(
			self::HANDLE_JS,
			DDTS_URL . 'assets/js/ddts-picker.js',
			[ 'wp-hooks' ],
			DDTS_VERSION,
			true
		);

		wp_localize_script( self::HANDLE_JS, 'ddtsData', $this->script_data() );
	}

	/** Flag that this request renders a picker; safe to call many times. */
	public function require_picker(): void {
		$this->needed = true;

		// Late callers (a shortcode inside the_content) run after
		// wp_enqueue_scripts has already fired, so enqueue immediately too.
		if ( did_action( 'wp_enqueue_scripts' ) ) {
			$this->enqueue();
		}
	}

	public function maybe_enqueue(): void {
		if ( $this->needed ) {
			$this->enqueue();
		}
	}

	public function enqueue(): void {
		wp_enqueue_style( self::HANDLE_CSS );
		wp_enqueue_script( self::HANDLE_JS );
	}

	/**
	 * @return array<string,mixed>
	 */
	public function script_data(): array {
		global $wp_locale;

		$settings = Settings::instance();

		$data = [
			'restUrl'      => esc_url_raw( rest_url( BaseController::REST_NAMESPACE ) ),
			'nonce'        => wp_create_nonce( 'wp_rest' ),
			'csrfToken'    => Booking::csrf_token(),
			'dateLabel'    => $this->date_label(),
			'slotLabel'    => $this->slot_label(),
			// Month and weekday names come from WP_Locale so the calendar is
			// translated by the site locale without shipping our own list.
			'monthNames'   => $wp_locale ? array_values( $wp_locale->month ) : [],
			'weekdayNames' => $wp_locale ? array_values( $wp_locale->weekday_abbrev ) : [],
			'i18n'         => [
				'loading'         => __( 'Loading delivery dates…', 'delivery-date-time-slots-for-woocommerce' ),
				'prevMonth'       => __( 'Previous month', 'delivery-date-time-slots-for-woocommerce' ),
				'nextMonth'       => __( 'Next month', 'delivery-date-time-slots-for-woocommerce' ),
				'slotLabel'       => $this->slot_label(),
				'slotPlaceholder' => __( 'Choose a time…', 'delivery-date-time-slots-for-woocommerce' ),
				'genericError'    => __( 'Something went wrong. Please try again.', 'delivery-date-time-slots-for-woocommerce' ),
			],
			'settings'     => [
				'dateRequired'   => $settings->bool( 'date_required' ),
				'slotRequired'   => $settings->bool( 'slot_required' ),
				'slotInputStyle' => (string) $settings->get( 'slot_input_style', 'auto' ),
				// 'auto' is resolved in the browser, not here: the slot count
				// changes with the date the shopper picks, so there is no single
				// answer to bake into the payload.
				'slotRadioMax'   => Settings::SLOT_RADIO_MAX,
				'autoSelectFirst' => $settings->bool( 'auto_select_first' ),
				'deliveryEnabled' => $settings->bool( 'delivery_enabled' ),
				'pickupEnabled' => $settings->bool( 'pickup_enabled' ),
				'pickupLocations' => (array) $settings->get( 'pickup_locations', [] ),
			],
		];

		/** Filter the data object handed to the storefront picker. */
		return (array) apply_filters( 'ddts/frontend/script_data', $data );
	}

	public function date_label(): string {
		$label = (string) Settings::instance()->get( 'date_label', '' );

		return '' !== $label ? $label : __( 'Delivery date', 'delivery-date-time-slots-for-woocommerce' );
	}

	public function slot_label(): string {
		$label = (string) Settings::instance()->get( 'slot_label', '' );

		return '' !== $label ? $label : __( 'Delivery time', 'delivery-date-time-slots-for-woocommerce' );
	}
}
