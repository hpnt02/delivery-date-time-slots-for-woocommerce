<?php
declare(strict_types=1);

namespace Flexa\Delivery\Rest;

use Flexa\Delivery\Support\Settings;
use WP_REST_Request;
use WP_REST_Response;

defined( 'ABSPATH' ) || exit;

/**
 * Settings routes backing the React admin app.
 */
final class SettingsController extends BaseController {

	protected $rest_base = 'settings';

	public function register_routes(): void {
		register_rest_route(
			$this->namespace,
			'/settings',
			[
				[
					'methods'             => 'GET',
					'callback'            => [ $this, 'get_settings' ],
					'permission_callback' => [ $this, 'manage_permission' ],
				],
				[
					'methods'             => 'POST',
					'callback'            => [ $this, 'save_settings' ],
					'permission_callback' => [ $this, 'manage_permission' ],
				],
			]
		);

		register_rest_route(
			$this->namespace,
			'/settings/reset',
			[
				[
					'methods'             => 'POST',
					'callback'            => [ $this, 'reset_settings' ],
					'permission_callback' => [ $this, 'manage_permission' ],
					'args'                => [
						'confirm' => [
							'type'     => 'string',
							'required' => true,
						],
					],
				],
			]
		);
	}

	public function get_settings( WP_REST_Request $request ): WP_REST_Response {
		return rest_ensure_response( $this->response_payload( $request ) );
	}

	/**
	 * Partial write.
	 *
	 * Only the keys present in the body are touched, so a second admin editing a
	 * different tab at the same time does not have their fields reverted.
	 */
	public function save_settings( WP_REST_Request $request ): WP_REST_Response|\WP_Error {
		$body = $request->get_json_params();

		if ( ! is_array( $body ) || [] === $body ) {
			return new \WP_Error(
				'flexa_delivery_empty_payload',
				__( 'No settings were supplied.', 'flexa-delivery' ),
				[ 'status' => 400 ]
			);
		}

		Settings::instance()->update( $body );

		return rest_ensure_response( $this->response_payload( $request ) );
	}

	public function reset_settings( WP_REST_Request $request ): WP_REST_Response|\WP_Error {
		if ( 'RESET' !== strtoupper( trim( (string) $request->get_param( 'confirm' ) ) ) ) {
			return new \WP_Error(
				'flexa_delivery_confirm_required',
				__( 'Type RESET to confirm.', 'flexa-delivery' ),
				[ 'status' => 400 ]
			);
		}

		Settings::instance()->reset();

		do_action( 'flexa_delivery/settings/reset' );

		return rest_ensure_response( $this->response_payload( $request ) );
	}

	/**
	 * @return array<string,mixed>
	 */
	private function response_payload( WP_REST_Request $request ): array {
		$payload = [
			'settings'     => Settings::instance()->all(),
			'classicHooks' => Settings::allowed_hooks(),
		];

		/** Filter the settings REST response — the bridge for Pro fields. */
		return (array) apply_filters( 'flexa_delivery/rest/settings_response', $payload, $request );
	}
}
