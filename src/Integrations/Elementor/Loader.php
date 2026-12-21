<?php
declare(strict_types=1);

namespace Flexa\Delivery\Integrations\Elementor;

use Flexa\Delivery\Support\SingletonTrait;

defined( 'ABSPATH' ) || exit;

/**
 * Registers the Elementor widget, and only then.
 *
 * PickerWidget extends \Elementor\Widget_Base, so it is referenced exclusively
 * from inside elementor/widgets/register — autoloading it on a site without
 * Elementor would fatal on the missing parent class.
 */
final class Loader {

	use SingletonTrait;

	public function hooks(): void {
		add_action( 'elementor/widgets/register', [ $this, 'register_widget' ] );
		add_action( 'elementor/elements/categories_registered', [ $this, 'register_category' ] );
	}

	/**
	 * @param object $widgets_manager Elementor widget manager.
	 */
	public function register_widget( $widgets_manager ): void {
		if ( ! class_exists( \Elementor\Widget_Base::class ) ) {
			return;
		}

		if ( is_object( $widgets_manager ) && method_exists( $widgets_manager, 'register' ) ) {
			$widgets_manager->register( new PickerWidget() );
		}
	}

	/**
	 * @param object $elements_manager Elementor elements manager.
	 */
	public function register_category( $elements_manager ): void {
		if ( ! is_object( $elements_manager ) || ! method_exists( $elements_manager, 'add_category' ) ) {
			return;
		}

		$elements_manager->add_category(
			'flexa-delivery',
			[
				'title' => __( 'Delivery', 'flexa-delivery' ),
				'icon'  => 'eicon-calendar',
			]
		);
	}
}
