<?php
declare(strict_types=1);

namespace Flexa\Delivery\Rest;

use Flexa\Delivery\Domain\Availability;
use Flexa\Delivery\Domain\Booking;
use Flexa\Delivery\Domain\Fulfillment;
use Flexa\Delivery\Domain\Selection;
use Flexa\Delivery\Frontend\PickerRenderer;
use WP_REST_Request;
use WP_REST_Response;

defined( 'ABSPATH' ) || exit;

/**
 * The two routes every front end talks to.
 *
 * GET  /availability — the selectable window.
 * GET  /selection    — what is currently held in session.
 * POST /selection    — store a choice (or clear it with a null date).
 *
 * The Checkout Block does not use these; it rides the Store API instead so its
 * write is atomic with the rest of the checkout payload. Everything else — the
 * classic checkout island, shortcode, Gutenberg block, Elementor widget — posts
 * here, which is why they all behave identically.
 */
final class StorefrontController extends BaseController {

	protected $rest_base = '';

	public function register_routes(): void {
		register_rest_route(
			$this->namespace,
			'/availability',
			[
				[
					'methods'             => 'GET',
					'callback'            => [ $this, 'get_availability' ],
					'permission_callback' => [ $this, 'public_permission' ],
				],
			]
		);

		register_rest_route(
			$this->namespace,
			'/csrf',
			[
				[
					'methods'             => 'GET',
					'callback'            => [ $this, 'get_csrf' ],
					'permission_callback' => [ $this, 'public_permission' ],
				],
			]
		);

		register_rest_route(
			$this->namespace,
			'/selection',
			[
				[
					'methods'             => 'GET',
					'callback'            => [ $this, 'get_selection' ],
					'permission_callback' => [ $this, 'public_permission' ],
				],
				[
					'methods'             => 'POST',
					'callback'            => [ $this, 'set_selection' ],
					'permission_callback' => [ $this, 'public_permission' ],
					'args'                => [
						'date'    => [
							'type'        => [ 'string', 'null' ],
							'required'    => false,
							'description' => __( 'Delivery date as Y-m-d, or null to clear the selection.', 'flexa-delivery' ),
						],
						'slot_id' => [
							'type'              => 'string',
							'required'          => false,
							'sanitize_callback' => 'sanitize_key',
						],
						'fulfillment' => [ 'type' => 'string', 'required' => false, 'sanitize_callback' => 'sanitize_key' ],
						'location_id' => [ 'type' => 'string', 'required' => false, 'sanitize_callback' => 'sanitize_key' ],
					],
				],
			]
		);
	}

	public function get_availability( WP_REST_Request $request ): WP_REST_Response {
		$fulfillment = sanitize_key( (string) $request->get_param( 'fulfillment' ) );
		$location_id = sanitize_key( (string) $request->get_param( 'location_id' ) );

		// Cart rules narrow the slots by what is in the cart, and a custom REST
		// route boots without one: without this the calendar offered slots the
		// checkout then refused (an evening run for a cake, say).
		$this->ensure_session();

		return rest_ensure_response( ( new Availability( null, $fulfillment, $location_id ) )->calendar() );
	}

	public function get_selection(): WP_REST_Response {
		$this->ensure_session();

		$selection = Booking::session_get();

		return rest_ensure_response(
			[
				'selection'   => $selection?->to_array(),
				// What the chooser shows before a date is picked: [fulfillment, location id].
				'fulfillment' => Fulfillment::current(),
			]
		);
	}

	/** Token is session-bound; exposing it without the matching HttpOnly cookie is harmless. */
	public function get_csrf(): WP_REST_Response {
		$this->ensure_session();
		$response = rest_ensure_response( [ 'token' => Booking::csrf_token() ] );
		$response->header( 'Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0' );
		$response->header( 'Pragma', 'no-cache' );
		return $response;
	}

	public function set_selection( WP_REST_Request $request ): WP_REST_Response|\WP_Error {
		$this->ensure_session();

		if ( ! Booking::valid_csrf_token( (string) $request->get_header( 'X-Flexa-Delivery-CSRF' ) ) ) {
			return new \WP_Error(
				'flexa_delivery_invalid_csrf',
				__( 'Your delivery session has expired. Please reload the page and try again.', 'flexa-delivery' ),
				[ 'status' => 403 ]
			);
		}

		// A switched-off picker must not be drivable from outside. Clearing is
		// still allowed, so a choice made before the switch can be put down.
		$date = $request->get_param( 'date' );

		if ( null !== $date && '' !== $date && ! PickerRenderer::should_render( 'checkout' ) ) {
			return new \WP_Error(
				'flexa_delivery_disabled',
				__( 'Delivery scheduling is not available.', 'flexa-delivery' ),
				[ 'status' => 400 ]
			);
		}

		// An explicit empty/null date is how a front end clears the choice; it is
		// not a validation failure, so it short-circuits before validate().
		$fulfillment = (string) $request->get_param( 'fulfillment' );
		$location_id = (string) $request->get_param( 'location_id' );

		// In WooCommerce mode the shipping method in the cart decides; whatever
		// the browser claims is overruled so the two cannot disagree.
		if ( 'woocommerce' === Fulfillment::mode() ) {
			$fulfillment = Fulfillment::chosen_method_is_pickup() ? 'pickup' : 'delivery';
			$location_id = 'pickup' === $fulfillment ? $location_id : '';
		}

		if ( '' !== $fulfillment ) {
			Fulfillment::remember( $fulfillment, $location_id );
		}

		if ( null === $date || '' === $date ) {
			Booking::session_clear();

			return rest_ensure_response(
				[
					'selection' => null,
					'saved'     => true,
				]
			);
		}

		$selection = Selection::from_array(
			[
				'date'    => (string) $date,
				'slot_id' => (string) $request->get_param( 'slot_id' ),
				'fulfillment' => $fulfillment,
				'location_id' => $location_id,
			]
		);

		if ( ! $selection instanceof Selection ) {
			return new \WP_Error(
				'flexa_delivery_invalid_date',
				__( 'That delivery date could not be understood.', 'flexa-delivery' ),
				[ 'status' => 400 ]
			);
		}

		$valid = ( new Availability( null, $selection->fulfillment, $selection->location_id ) )->validate( $selection, true );

		if ( is_wp_error( $valid ) ) {
			$valid->add_data( [ 'status' => 400 ] );

			return $valid;
		}

		$availability = new Availability( null, $selection->fulfillment, $selection->location_id );
		if ( ! Booking::reserve_session( $selection, $availability ) ) {
			return new \WP_Error(
				'flexa_delivery_slot_reserved',
				__( 'That delivery slot was just reserved by another customer. Please choose another slot.', 'flexa-delivery' ),
				[ 'status' => 409 ]
			);
		}

		Booking::session_set( $selection );

		return rest_ensure_response(
			[
				'selection' => $selection->to_array(),
				'saved'     => true,
			]
		);
	}
}
