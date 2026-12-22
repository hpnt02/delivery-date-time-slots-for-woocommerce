# Changelog

All notable changes to this plugin are documented here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

The user-facing copy of this list lives in the `== Changelog ==` section of
[`readme.txt`](readme.txt), which is what WordPress.org displays. Keep the two in
step when tagging a release.

## [Unreleased]

### Added

- Choose where delivery or pickup is decided: in the Flexa Delivery calendar,
  or by the WooCommerce shipping method the shopper picks.
- Delivery / Pickup cards in the picker, followed by a card per store with its
  address. On the Checkout Block the picker sits above the address form.
- Pickup locations take a street address. Pickup shoppers are not asked for a
  delivery address: the fields are hidden and the store is written to the order
  as its shipping address.
- A switch to charge slot and weekday fees on pickup orders too (off by default).
- Order emails show the date, time and pickup location on their own lines.
- The operations list breaks the orders that are not going out down by status,
  each one a filter.
- An order note when restoring or moving an order puts a slot or day over its
  limit.
- Vietnamese translation, and HOOKS.md listing every PHP and JavaScript hook.
- Integration tests in tests/ for availability, capacity, pickup stores, fees
  and the booking lifecycle, run against a live site with
  `wp eval-file tests/run.php`.

### Changed

- Renamed to Flexa Delivery; settings redesigned into tabs, with the daily
  operations list as the first one.
- Fees are named after their slot or weekday ("Evening delivery fee") and apply
  to delivery only unless pickup is switched on.
- The shipping rate for pickup reads "Pickup – <store>".
- The order box, order notes and date-change emails say pickup for pickup
  orders.
- The admin takes React from WordPress instead of bundling its own copy, which
  cuts the bundle from 445 KB to 296 KB.

- Keep the delivery the customer booked apart from one the shop moved them to.
  The order records what was chosen at checkout and never overwrites it, the
  edit box shows it back when the two differ, and every change an admin makes
  leaves an order note naming both — who changed it and when come free with the
  note. Orders placed before this say nothing rather than claiming they are
  unchanged.

### Fixed

- A name or email typed while the Checkout Block refreshed its totals could be
  wiped by the refreshed cart.
- Editing the date of a cancelled or refunded order took its place back.
- Clearing a pickup order's date dropped its store, so a new date turned it into
  a delivery.
- Weekday labels in the admin were cut from the full name, which gives the same
  label for every day in languages such as Vietnamese.

- Re-take the capacity hold at checkout. The hold placed when a shopper picked a
  date expires, but the session choice outlives it, so two shoppers who came
  back later could both pass the capacity count and both book the last place.
- Stop a Checkout Block draft order from occupying a delivery place. The Store
  API hands over a draft that already has an id, so a shopper turned away by an
  address error was then blocked by their own unfinished order.
- Refresh the cart when the date changes, on both checkouts, so a scheduling fee
  can no longer be a reload behind the chosen slot.
- Register the Store API extension data and the cart-refresh callback even
  though WooCommerce fires `woocommerce_blocks_loaded` before this plugin boots.
- Keep pickup capacity keys consistent from reservation through order persistence and restoration; isolate pickup from delivery day limits.
- Retain PHP 8.1 support using readonly properties instead of readonly classes.
- Read daily operations, CSV/ICS exports and reminders in batches without the previous 500-order cutoff.
- Update storefront payload tests and cover switching pickup locations and returning to delivery.

## [0.1.0] — unreleased

First public release. Nothing has shipped before this, so everything below is
new rather than a change; later entries will be grouped as Added / Changed /
Fixed in the usual way.

### Choosing a date and a slot

- Inline delivery-date calendar at checkout, with unavailable days already
  unselectable rather than merely greyed.
- Admin-defined time slots. Each runs every day, on chosen weekdays, or only on
  dates it names.
- Bulk slot generation from a window, a duration and a gap.
- Slots render as radio buttons or a dropdown. `Automatic` switches to a
  dropdown past five slots **on the day being viewed**, so a shop with twelve
  windows that runs two on Sundays still gets radios on a Sunday.
- Slot labels display as the name, the time range, or both — a store-wide
  choice rather than something you express by blanking the label.
- Optional preselection of the first available date.

### Availability rules

- Minimum notice in hours.
- Daily cut-off time.
- Maximum days ahead.
- Order caps per day and per time slot.
- Blocked weekdays and blocked dates.
- Cancelled, refunded, failed and trashed orders release their slot;
  restoring an order claims it back.

### Holidays and special days

- Block a date every year by month and day, independently of one-off dates.
- Blocked dates are listed as a table with editable names.
- One-click import of public holidays from Nager.Date, carrying their names, with
  an optional "close these every year" choice. Holidays that move year to year
  (Easter and friends) are detected and added for the current year only, with a
  warning — pinning them to a month-day would close the wrong day next year.
- Special opening hours on a single date: a slot pinned to a date replaces the
  ordinary timetable on that date.
- Individual slots can be closed on a single date without closing the day.

### Where the choice shows up

- Cart, checkout, order-received page, order emails, My Account order view and
  the admin order screen.
- Sortable Delivery column and a date-range filter on WooCommerce → Orders.
- Shop managers can edit or clear the delivery date on an existing order.

### Notifications

- Optional delivery reminder email, sent a configurable number of days ahead.
  Guarded against double-sending by recording the date it was sent for, so an
  order moved to a new date becomes eligible again.
- Optional email to the customer when a shop manager changes or clears their
  delivery date.

### Placement

- Checkout Block (a native inner block), classic checkout (at a hook you
  choose), shortcode `[flexa_delivery_picker]`, Gutenberg block and Elementor
  widget — all rendering through one code path.
- Carts that need no shipping skip the picker entirely, so a download-only order
  is never blocked by a required delivery date.

### For developers

- Around fifty documented hooks and filters — see `HOOKS.md`.
- REST namespace `flexa-delivery/v1`, every route behind an explicit
  `permission_callback`.
- A bookings index table keyed by `(delivery_date, slot_id)`, so capacity checks
  are an indexed count rather than a meta scan. Order meta stays authoritative
  and the table can be rebuilt from it.
- Declared compatible with High-Performance Order Storage and with Cart and
  Checkout Blocks.

### Notes for the first release

Three defects were found and fixed during pre-release testing. They never
reached users, but they are recorded because all three are easy to reintroduce:

- Slot times posted as `HH:MM:SS` — which a browser time input will do — failed
  validation and the slot was **silently dropped on save**. Times are now
  normalised to `HH:MM` before the interval is judged, the same way the cut-off
  time already was.
- The storefront picker rebuilt itself from `innerHTML` on every change, so the
  control that fired the change no longer existed and focus was lost. A keyboard
  shopper could not move from one slot to the next. Focus is now handed back
  after the re-render.
- `uninstall.php` cleared the daily cleanup cron but not the reminder cron added
  alongside it, so a scheduled job outlived the plugin that listened for it.

[Unreleased]: https://github.com/hpnt02/Order-delivery/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/hpnt02/Order-delivery/releases/tag/v0.1.0
