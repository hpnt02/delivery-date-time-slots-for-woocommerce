<?php
declare(strict_types=1);

namespace DDTS\Admin;

use DDTS\Rest\BaseController;
use DDTS\Support\Settings;
use DDTS\Support\SingletonTrait;

defined( 'ABSPATH' ) || exit;

/**
 * Loads the built React admin app, and only on our own screen.
 */
final class Assets {

	use SingletonTrait;

	public const HANDLE    = 'ddts-admin';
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

		$js_path = DDTS_PATH . self::DIST . self::JS_FILE;

		if ( ! is_readable( $js_path ) ) {
			add_action( 'admin_notices', [ $this, 'render_missing_build_notice' ] );

			return;
		}

		wp_enqueue_script(
			self::HANDLE,
			DDTS_URL . self::DIST . self::JS_FILE,
			[ 'wp-hooks', 'wp-i18n' ],
			(string) filemtime( $js_path ),
			true
		);

		$css_path = DDTS_PATH . self::DIST . self::CSS_FILE;

		if ( is_readable( $css_path ) ) {
			wp_enqueue_style(
				self::HANDLE,
				DDTS_URL . self::DIST . self::CSS_FILE,
				[],
				(string) filemtime( $css_path )
			);
		}

		wp_localize_script( self::HANDLE, 'ddtsAdmin', $this->script_data() );
		wp_set_script_translations( self::HANDLE, 'delivery-date-time-slots-for-woocommerce', DDTS_PATH . 'languages' );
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
			'dateFormat'   => (string) get_option( 'date_format', 'F j, Y' ),
			'startOfWeek'  => (int) get_option( 'start_of_week', 0 ),
			'schema'       => array_keys( Settings::schema() ),
			// Default selection for the holiday importer.
			'storeCountry' => \DDTS\Rest\HolidaysController::store_country(),
		];

		/** Filter the data object handed to the React admin app. */
		return (array) apply_filters( 'ddts/admin/script_data', $data );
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
				'delivery-date-time-slots-for-woocommerce'
			)
		);
	}
}
