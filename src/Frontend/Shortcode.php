<?php
declare(strict_types=1);

namespace Flexa\Delivery\Frontend;

use Flexa\Delivery\Support\SingletonTrait;

defined( 'ABSPATH' ) || exit;

/**
 * [flexa_delivery_picker] and its documented alias.
 *
 * The alias exists because the original plan documented
 * [delivery_date_picker]; both resolve to the same renderer.
 */
final class Shortcode {

	use SingletonTrait;

	public const TAG   = 'flexa_delivery_picker';
	public const ALIAS = 'delivery_date_picker';

	public function hooks(): void {
		add_shortcode( self::TAG, [ $this, 'render' ] );
		add_shortcode( self::ALIAS, [ $this, 'render' ] );
	}

	/**
	 * @param array<string,string>|string $atts
	 */
	public function render( $atts = [] ): string {
		$atts = shortcode_atts(
			[
				'title'       => '',
				'description' => '',
				'show_label'  => 'yes',
				'class'       => '',
			],
			is_array( $atts ) ? $atts : [],
			self::TAG
		);

		return PickerRenderer::render(
			[
				'context'     => 'shortcode',
				'title'       => (string) $atts['title'],
				'description' => (string) $atts['description'],
				'show_label'  => 'no' !== strtolower( (string) $atts['show_label'] ),
				'class'       => (string) $atts['class'],
			]
		);
	}
}
