<?php
declare(strict_types=1);

namespace DDTS\Rest;

use DDTS\Support\Dates;
use WP_REST_Request;
use WP_REST_Response;

defined( 'ABSPATH' ) || exit;

/**
 * Public-holiday lookup, proxied through WordPress.
 *
 * Backed by the Nager.Date public API. Three reasons the request is made here
 * rather than from the browser:
 *
 * 1. It is cached in a transient, so a shop configuring several years does not
 *    hammer a free public service.
 * 2. No CORS dependency, and no third-party host in the admin page's CSP.
 * 3. The call only ever happens when an administrator explicitly asks for it —
 *    nothing contacts the network on activation, page load or checkout.
 */
final class HolidaysController extends BaseController {

	protected $rest_base = 'holidays';

	private const API_BASE = 'https://date.nager.at/api/v3';
	private const CACHE_TTL = WEEK_IN_SECONDS;

	// Public so nothing has to hardcode them. The version suffix is bumped when
	// the cached shape changes, and a copy of it elsewhere silently goes stale —
	// which is exactly how the cache-flush helper in tests/live-holidays.php
	// stopped clearing anything.
	public const CACHE_PREFIX  = 'ddts_holidays_v2_';
	public const COUNTRIES_KEY = 'ddts_holiday_countries';
	private const TIMEOUT       = 10;

	public function register_routes(): void {
		register_rest_route(
			$this->namespace,
			'/holidays',
			[
				[
					'methods'             => 'GET',
					'callback'            => [ $this, 'get_holidays' ],
					'permission_callback' => [ $this, 'manage_permission' ],
					'args'                => [
						'country' => [
							'type'        => 'string',
							'required'    => false,
							'description' => __( 'ISO 3166-1 alpha-2 country code.', 'delivery-date-time-slots-for-woocommerce' ),
						],
						'year'    => [
							'type'     => 'integer',
							'required' => false,
						],
					],
				],
			]
		);

		register_rest_route(
			$this->namespace,
			'/holidays/countries',
			[
				[
					'methods'             => 'GET',
					'callback'            => [ $this, 'get_countries' ],
					'permission_callback' => [ $this, 'manage_permission' ],
				],
			]
		);
	}

	/** The WooCommerce store's own country, used as the default selection. */
	public static function store_country(): string {
		if ( ! function_exists( 'wc_get_base_location' ) ) {
			return 'US';
		}

		$base = wc_get_base_location();

		return isset( $base['country'] ) && 2 === strlen( (string) $base['country'] )
			? strtoupper( (string) $base['country'] )
			: 'US';
	}

	public function get_holidays( WP_REST_Request $request ): WP_REST_Response|\WP_Error {
		$requested = (string) $request->get_param( 'country' );
		$country   = strtoupper( trim( '' !== $requested ? $requested : self::store_country() ) );
		$year      = (int) $request->get_param( 'year' );
		$year      = $year > 0 ? $year : (int) Dates::now()->format( 'Y' );

		if ( 1 !== preg_match( '/^[A-Z]{2}$/', $country ) ) {
			return new \WP_Error(
				'ddts_bad_country',
				__( 'That country code is not valid.', 'delivery-date-time-slots-for-woocommerce' ),
				[ 'status' => 400 ]
			);
		}

		$this_year = (int) Dates::now()->format( 'Y' );

		// The picker only ever books inside a one-year window, so there is no
		// legitimate reason to fetch a year far outside it.
		if ( $year < $this_year - 1 || $year > $this_year + 5 ) {
			return new \WP_Error(
				'ddts_bad_year',
				__( 'That year is outside the supported range.', 'delivery-date-time-slots-for-woocommerce' ),
				[ 'status' => 400 ]
			);
		}

		$cache_key = self::CACHE_PREFIX . $country . '_' . $year;
		$cached    = get_transient( $cache_key );

		if ( is_array( $cached ) ) {
			return rest_ensure_response(
				[
					'country'  => $country,
					'year'     => $year,
					'cached'   => true,
					'holidays' => $cached,
				]
			);
		}

		$body = $this->fetch( sprintf( '%s/PublicHolidays/%d/%s', self::API_BASE, $year, $country ) );

		if ( is_wp_error( $body ) ) {
			return $body;
		}

		$holidays = [];

		foreach ( (array) $body as $row ) {
			if ( ! is_array( $row ) ) {
				continue;
			}

			$date = isset( $row['date'] ) ? (string) $row['date'] : '';

			if ( ! Dates::is_valid( $date ) ) {
				continue;
			}

			$holidays[] = [
				'date'      => $date,
				'localName' => sanitize_text_field( (string) ( $row['localName'] ?? '' ) ),
				'name'      => sanitize_text_field( (string) ( $row['name'] ?? '' ) ),
				// Regional holidays are not observed everywhere in the country, so
				// the UI can leave them unticked by default.
				'global'    => ! isset( $row['global'] ) || (bool) $row['global'],
				// Easter, Thanksgiving and friends move year to year. The UI needs
				// this to stop an admin pinning one to a month-day that will be
				// wrong next year.
				'fixed'     => isset( $row['fixed'] ) && (bool) $row['fixed'],
			];
		}

		set_transient( $cache_key, $holidays, self::CACHE_TTL );

		return rest_ensure_response(
			[
				'country'  => $country,
				'year'     => $year,
				'cached'   => false,
				'holidays' => $holidays,
			]
		);
	}

	public function get_countries(): WP_REST_Response|\WP_Error {
		$cached = get_transient( self::COUNTRIES_KEY );

		if ( is_array( $cached ) ) {
			return rest_ensure_response( [ 'countries' => $cached ] );
		}

		$body = $this->fetch( self::API_BASE . '/AvailableCountries' );

		if ( is_wp_error( $body ) ) {
			return $body;
		}

		$countries = [];

		foreach ( (array) $body as $row ) {
			$code = isset( $row['countryCode'] ) ? strtoupper( (string) $row['countryCode'] ) : '';

			if ( 1 === preg_match( '/^[A-Z]{2}$/', $code ) ) {
				$countries[] = [
					'code' => $code,
					'name' => sanitize_text_field( (string) ( $row['name'] ?? $code ) ),
				];
			}
		}

		// The country list barely changes; cache it far longer than the holidays.
		set_transient( self::COUNTRIES_KEY, $countries, MONTH_IN_SECONDS );

		return rest_ensure_response( [ 'countries' => $countries ] );
	}

	/**
	 * One outbound request, with every failure translated into a WP_Error the
	 * admin UI can actually show.
	 *
	 * @return array<mixed>|\WP_Error
	 */
	private function fetch( string $url ): array|\WP_Error {
		/** Filter the holiday API base request arguments, or short-circuit it entirely. */
		$pre = apply_filters( 'ddts/holidays/pre_fetch', null, $url );

		if ( null !== $pre ) {
			return is_array( $pre ) ? $pre : [];
		}

		$response = wp_remote_get(
			$url,
			[
				'timeout' => self::TIMEOUT,
				'headers' => [ 'Accept' => 'application/json' ],
			]
		);

		if ( is_wp_error( $response ) ) {
			return new \WP_Error(
				'ddts_holidays_unreachable',
				sprintf(
					/* translators: %s: underlying transport error. */
					__( 'Could not reach the holiday service: %s', 'delivery-date-time-slots-for-woocommerce' ),
					$response->get_error_message()
				),
				[ 'status' => 502 ]
			);
		}

		$code = wp_remote_retrieve_response_code( $response );

		if ( 404 === $code ) {
			return new \WP_Error(
				'ddts_holidays_not_found',
				__( 'The holiday service has no data for that country and year.', 'delivery-date-time-slots-for-woocommerce' ),
				[ 'status' => 404 ]
			);
		}

		if ( 200 !== $code ) {
			return new \WP_Error(
				'ddts_holidays_http_error',
				sprintf(
					/* translators: %d: HTTP status code. */
					__( 'The holiday service returned an unexpected response (%d).', 'delivery-date-time-slots-for-woocommerce' ),
					(int) $code
				),
				[ 'status' => 502 ]
			);
		}

		$decoded = json_decode( wp_remote_retrieve_body( $response ), true );

		if ( ! is_array( $decoded ) ) {
			return new \WP_Error(
				'ddts_holidays_bad_payload',
				__( 'The holiday service returned something unreadable.', 'delivery-date-time-slots-for-woocommerce' ),
				[ 'status' => 502 ]
			);
		}

		return $decoded;
	}
}
