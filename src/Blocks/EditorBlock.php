<?php
declare(strict_types=1);

namespace Flexa\Delivery\Blocks;

use Flexa\Delivery\Frontend\PickerRenderer;
use Flexa\Delivery\Support\SingletonTrait;

defined( 'ABSPATH' ) || exit;

/**
 * Standalone Gutenberg block for placing the picker on any page.
 *
 * Dynamic (render_callback) rather than a saved-markup block: availability
 * changes daily, so markup persisted at edit time would be stale the moment the
 * lead-time window rolled over.
 */
final class EditorBlock {

	use SingletonTrait;

	public const BLOCK_NAME = 'flexa-delivery/picker';

	public function hooks(): void {
		add_action( 'init', [ $this, 'register' ] );
	}

	public function register(): void {
		if ( ! function_exists( 'register_block_type' ) || \WP_Block_Type_Registry::get_instance()->is_registered( self::BLOCK_NAME ) ) {
			return;
		}

		wp_register_script(
			'flexa-delivery-editor-block',
			FLEXA_DELIVERY_URL . 'assets/js/flexa-delivery-editor-block.js',
			[ 'wp-blocks', 'wp-element', 'wp-i18n', 'wp-block-editor', 'wp-components' ],
			FLEXA_DELIVERY_VERSION,
			true
		);
		wp_set_script_translations( 'flexa-delivery-editor-block', 'flexa-delivery', FLEXA_DELIVERY_PATH . 'languages' );

		register_block_type(
			self::BLOCK_NAME,
			[
				'api_version'     => 3,
				'title'           => __( 'Delivery date picker', 'flexa-delivery' ),
				'description'     => __( 'Let customers choose a delivery date and time slot.', 'flexa-delivery' ),
				'category'        => 'woocommerce',
				'icon'            => 'calendar-alt',
				'editor_script'   => 'flexa-delivery-editor-block',
				'render_callback' => [ $this, 'render' ],
				'supports'        => [
					'html'  => false,
					'align' => [ 'wide', 'full' ],
				],
				'attributes'      => [
					'title'       => [
						'type'    => 'string',
						'default' => '',
					],
					'description' => [
						'type'    => 'string',
						'default' => '',
					],
					'showLabel'   => [
						'type'    => 'boolean',
						'default' => true,
					],
					'align'       => [ 'type' => 'string' ],
				],
			]
		);
	}

	/**
	 * @param array<string,mixed> $attributes Block attributes.
	 */
	public function render( array $attributes = [] ): string {
		return PickerRenderer::render(
			[
				'context'     => 'block',
				'title'       => (string) ( $attributes['title'] ?? '' ),
				'description' => (string) ( $attributes['description'] ?? '' ),
				'show_label'  => ! isset( $attributes['showLabel'] ) || (bool) $attributes['showLabel'],
			]
		);
	}
}
