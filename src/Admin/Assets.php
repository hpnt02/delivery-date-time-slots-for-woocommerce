<?php
declare(strict_types=1);

namespace Flexa\Delivery\Admin;

use Flexa\Delivery\Rest\BaseController;
use Flexa\Delivery\Support\Dates;
use Flexa\Delivery\Support\Settings;
use Flexa\Delivery\Support\SingletonTrait;

defined( 'ABSPATH' ) || exit;

/**
 * Loads the built React admin app, and only on our own screen.
 */
final class Assets {

	use SingletonTrait;

	public const HANDLE    = 'flexa-delivery-admin';
	private const DIST     = 'assets/dist/admin/';
	private const JS_FILE  = 'app.js';
	private const CSS_FILE = 'app.css';

	public function hooks(): void {
		add_action( 'admin_enqueue_scripts', [ $this, 'enqueue' ] );
	}

	public function enqueue( string $hook_suffix = '' ): void {
		if ( ! str_contains( $hook_suffix, Menu::PAGE_SLUG ) ) {
			return;
		}

		$js_path = FLEXA_DELIVERY_PATH . self::DIST . self::JS_FILE;

		if ( ! is_readable( $js_path ) ) {
			add_action( 'admin_notices', [ $this, 'render_missing_build_notice' ] );

			return;
		}

		// The bundle takes React from WordPress rather than shipping its own
		// (apps/admin/wp-react-globals.ts). "react-jsx-runtime" arrived in
		// WordPress 6.6; before that the bundle builds JSX with createElement.
		$deps = [ 'react', 'react-dom', 'wp-hooks', 'wp-i18n' ];
		if ( wp_script_is( 'react-jsx-runtime', 'registered' ) ) {
			$deps[] = 'react-jsx-runtime';
		}

		wp_enqueue_script(
			self::HANDLE,
			FLEXA_DELIVERY_URL . self::DIST . self::JS_FILE,
			$deps,
			(string) filemtime( $js_path ),
			true
		);

		$css_path = FLEXA_DELIVERY_PATH . self::DIST . self::CSS_FILE;

		if ( is_readable( $css_path ) ) {
			wp_enqueue_style(
				self::HANDLE,
				FLEXA_DELIVERY_URL . self::DIST . self::CSS_FILE,
				[],
				(string) filemtime( $css_path )
			);
		}

		wp_localize_script( self::HANDLE, 'flexaDeliveryAdmin', $this->script_data() );
		wp_set_script_translations( self::HANDLE, 'flexa-delivery', FLEXA_DELIVERY_PATH . 'languages' );
	}

	/**
	 * @return array<string,mixed>
	 */
	public function script_data(): array {
		global $wp_locale;

		$data = [
			'restUrl'      => esc_url_raw( rest_url( BaseController::REST_NAMESPACE ) ),
			'nonce'        => wp_create_nonce( 'wp_rest' ),
			'mountId'      => Menu::MOUNT_ID,
			'adminTheme'   => self::detect_admin_theme(),
			'weekdays'     => $wp_locale ? array_values( $wp_locale->weekday ) : [],
			// Short forms come translated from WordPress: cutting the full name
			// gives "Thứ" for every Vietnamese weekday but Sunday.
			'weekdaysShort'   => $wp_locale ? array_values( array_map( [ $wp_locale, 'get_weekday_abbrev' ], $wp_locale->weekday ) ) : [],
			'weekdaysInitial' => $wp_locale ? array_values( array_map( [ $wp_locale, 'get_weekday_initial' ], $wp_locale->weekday ) ) : [],
			'dateFormat'   => (string) get_option( 'date_format', 'F j, Y' ),
			'startOfWeek'  => (int) get_option( 'start_of_week', 0 ),
			'schema'       => array_keys( Settings::schema() ),
			// Default selection for the holiday importer.
			'storeCountry' => \Flexa\Delivery\Rest\HolidaysController::store_country(),
			// Which tab opens first: operations (the daily list) or settings.
			'view'         => $this->current_view(),
			'today'        => Dates::today(),
			'pages'        => [
				'settings'   => add_query_arg( 'tab', 'settings', Menu::url() ),
				'operations' => Operations::url(),
			],
			// Base download link; the screen appends &date= and &format=.
			'exportUrl'    => wp_nonce_url( admin_url( 'admin-post.php?action=flexa_delivery_operations_export' ), 'flexa_delivery_operations_export' ),
		];

		/** Filter the data object handed to the React admin app. */
		return (array) apply_filters( 'flexa_delivery/admin/script_data', $data );
	}

	private function current_view(): string {
		$tab = isset( $_GET['tab'] ) ? sanitize_key( wp_unslash( $_GET['tab'] ) ) : ''; // phpcs:ignore WordPress.Security.NonceVerification.Recommended -- read-only screen switch.

		if ( in_array( $tab, [ 'operations', 'settings' ], true ) ) {
			return $tab;
		}

		// No tab asked for: open the daily list once the shop is set up, and the
		// settings while it is not.
		return self::is_set_up() ? 'operations' : 'settings';
	}

	/** The essentials a shop needs before customers can book anything. */
	private static function is_set_up(): bool {
		$settings = Settings::instance();

		if ( ! $settings->bool( 'enabled' ) || count( (array) $settings->get( 'blocked_weekdays', [] ) ) >= 7 ) {
			return false;
		}

		return ! $settings->bool( 'slots_enabled' ) || [] !== (array) $settings->get( 'time_slots', [] );
	}

	/**
	 * Map the user's WP admin colour scheme onto our light/dark wrapper.
	 *
	 * WordPress has no "dark mode" flag, so the dark-leaning bundled schemes are
	 * enumerated; anything else, including custom schemes, renders light.
	 */
	public static function detect_admin_theme(): string {
		$scheme = get_user_option( 'admin_color' );
		$dark   = [ 'midnight', 'ectoplasm', 'ocean', 'coffee', 'blue' ];

		return in_array( (string) $scheme, $dark, true ) ? 'dark' : 'light';
	}

	public function render_missing_build_notice(): void {
		printf(
			'<div class="notice notice-warning"><p>%s</p></div>',
			esc_html__(
				'The Delivery Date admin interface has not been built yet. Run "pnpm install && pnpm build" inside apps/admin.',
				'flexa-delivery'
			)
		);
	}
}
