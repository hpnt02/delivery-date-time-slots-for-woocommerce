<?php
declare(strict_types=1);

namespace DDTS\Integrations\Elementor;

use DDTS\Frontend\PickerRenderer;
use Elementor\Controls_Manager;
use Elementor\Widget_Base;

defined( 'ABSPATH' ) || exit;

/**
 * Elementor widget wrapping the shared picker renderer.
 *
 * Style controls write to the CSS custom properties the storefront stylesheet
 * already exposes, so the widget restyles the picker without introducing a
 * competing set of selectors that would have to be kept in sync.
 */
final class PickerWidget extends Widget_Base {

	public function get_name(): string {
		return 'ddts_delivery_picker';
	}

	public function get_title(): string {
		return __( 'Delivery Date Picker', 'delivery-date-time-slots-for-woocommerce' );
	}

	public function get_icon(): string {
		return 'eicon-calendar';
	}

	/** @return string[] */
	public function get_categories(): array {
		return [ 'ddts', 'woocommerce-elements' ];
	}

	/** @return string[] */
	public function get_keywords(): array {
		return [ 'delivery', 'date', 'time slot', 'checkout', 'woocommerce' ];
	}

	protected function register_controls(): void {
		$this->start_controls_section(
			'content',
			[ 'label' => __( 'Content', 'delivery-date-time-slots-for-woocommerce' ) ]
		);

		$this->add_control(
			'show_label',
			[
				'label'        => __( 'Show field label', 'delivery-date-time-slots-for-woocommerce' ),
				'type'         => Controls_Manager::SWITCHER,
				'default'      => 'yes',
				'return_value' => 'yes',
			]
		);

		$this->add_control(
			'title',
			[
				'label'       => __( 'Custom label', 'delivery-date-time-slots-for-woocommerce' ),
				'type'        => Controls_Manager::TEXT,
				'placeholder' => __( 'Delivery date', 'delivery-date-time-slots-for-woocommerce' ),
				'condition'   => [ 'show_label' => 'yes' ],
			]
		);

		$this->add_control(
			'description',
			[
				'label' => __( 'Help text', 'delivery-date-time-slots-for-woocommerce' ),
				'type'  => Controls_Manager::TEXTAREA,
				'rows'  => 2,
			]
		);

		$this->end_controls_section();

		$this->start_controls_section(
			'style',
			[
				'label' => __( 'Style', 'delivery-date-time-slots-for-woocommerce' ),
				'tab'   => Controls_Manager::TAB_STYLE,
			]
		);

		$this->add_control(
			'accent',
			[
				'label'     => __( 'Accent colour', 'delivery-date-time-slots-for-woocommerce' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [
					'{{WRAPPER}} .ddts-picker' => '--ddts-accent: {{VALUE}};',
				],
			]
		);

		$this->add_control(
			'border_color',
			[
				'label'     => __( 'Border colour', 'delivery-date-time-slots-for-woocommerce' ),
				'type'      => Controls_Manager::COLOR,
				'selectors' => [
					'{{WRAPPER}} .ddts-picker' => '--ddts-border: {{VALUE}};',
				],
			]
		);

		$this->add_control(
			'radius',
			[
				'label'      => __( 'Corner radius', 'delivery-date-time-slots-for-woocommerce' ),
				'type'       => Controls_Manager::SLIDER,
				'size_units' => [ 'px' ],
				'range'      => [
					'px' => [
						'min' => 0,
						'max' => 24,
					],
				],
				'selectors'  => [
					'{{WRAPPER}} .ddts-picker' => '--ddts-radius: {{SIZE}}{{UNIT}};',
				],
			]
		);

		$this->end_controls_section();
	}

	protected function render(): void {
		$settings = $this->get_settings_for_display();

		// phpcs:disable WordPress.Security.EscapeOutput.OutputNotEscaped -- PickerRenderer escapes every value it emits.
		echo PickerRenderer::render(
			[
				'context'     => 'elementor',
				'title'       => (string) ( $settings['title'] ?? '' ),
				'description' => (string) ( $settings['description'] ?? '' ),
				'show_label'  => 'yes' === ( $settings['show_label'] ?? 'yes' ),
			]
		);
		// phpcs:enable WordPress.Security.EscapeOutput.OutputNotEscaped
	}
}
