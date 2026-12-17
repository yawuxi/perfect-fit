import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import Gdk from 'gi://Gdk';
import Gio from 'gi://Gio';
import GObject from 'gi://GObject';

import { ExtensionPreferences, gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

class ShortcutSettingButton extends Gtk.Button {
  static {
      GObject.registerClass({
          Properties: {
              shortcut: GObject.ParamSpec.string(
                  'shortcut',
                  'shortcut',
                  'Keyboard shortcut',
                  GObject.ParamFlags.READWRITE,
                  '',
              ),
          },
      }, this);
  }

  private _shortcut: string;
  private _settingsKey: string;
  private _settings: Gio.Settings;
  private _label: Gtk.ShortcutLabel;

  constructor(settingsKey: string, settings: Gio.Settings) {
      super({ valign: Gtk.Align.CENTER, hexpand: false, has_frame: true });

      this._settingsKey = settingsKey;
      this._settings = settings;
      this._shortcut = settings.get_strv(settingsKey)[0] || '';
      this._label = new Gtk.ShortcutLabel({
          accelerator: this._shortcut,
          disabled_text: _('Set shortcut…'),
      });

      this.set_child(this._label);
      this.connect('clicked', () => this._openShortcutDialog());
  }

  private _openShortcutDialog() {
      const controller = new Gtk.EventControllerKey();

      const content = new Adw.StatusPage({
          title: _('Press a shortcut'),
          description: _('Press keys or Backspace to clear.'),
          icon_name: 'preferences-desktop-keyboard-shortcuts-symbolic',
      });

      const dialog = new Adw.Window({
          modal: true,
          hide_on_close: true,
          transient_for: this.get_root() as Gtk.Window,
          content,
      });

      controller.connect('key-pressed', (_c, keyval, keycode, state) => {
          const mods = state & Gtk.accelerator_get_default_mod_mask();

          if (keyval === Gdk.KEY_Escape) {
              dialog.close();
              return Gdk.EVENT_STOP;
          }

          if (keyval === Gdk.KEY_BackSpace) {
              this._updateShortcut('');
              dialog.close();
              return Gdk.EVENT_STOP;
          }

          const accel = Gtk.accelerator_name_with_keycode(null, keyval, keycode, mods);
          if (Gtk.accelerator_valid(keyval, mods)) {
              this._updateShortcut(accel);
              dialog.close();
          }

          return Gdk.EVENT_STOP;
      });

      dialog.add_controller(controller);
      dialog.present();
  }

  private _updateShortcut(accel: string) {
      this._shortcut = accel;
      this._label.set_accelerator(this._shortcut);
      this._settings.set_strv(this._settingsKey, [this._shortcut]);
  }
}

export default class PerfectFitPreferences extends ExtensionPreferences {
  async fillPreferencesWindow(window: Adw.PreferencesWindow) {
    const settings = this.getSettings();

    const page = new Adw.PreferencesPage({
        title: _('General'),
        icon_name: 'dialog-information-symbolic',
    });

    window.add(page);

    const group = new Adw.PreferencesGroup({
        title: _('Window Behavior'),
    });

    page.add(group);

    const linkScaleRow = new Adw.SwitchRow({
        title: _('Link width and height'),
        subtitle: _('Change width and height scale factors together'),
        active: settings.get_boolean('link-scale-factors'),
    });

    group.add(linkScaleRow);

    // horiz
    const widthScaleRow = new Adw.ActionRow({
        title: _('Width scale factor'),
        subtitle: _('Resize window width to % of screen'),
    });

    const widthScaleAdjustment = new Gtk.Adjustment({
        lower: 0.5,
        upper: 1.0,
        step_increment: 0.05,
        value: settings.get_double('width-scale-factor'),
    });

    const widthScaleSlider = new Gtk.Scale({
        orientation: Gtk.Orientation.HORIZONTAL,
        adjustment: widthScaleAdjustment,
        digits: 2,
        hexpand: true,
        draw_value: true,
    });

    widthScaleSlider.connect('value-changed', () => {
        const value = widthScaleSlider.get_value();
        settings.set_double('width-scale-factor', value);

        if (settings.get_boolean('link-scale-factors')) {
            heightScaleAdjustment.set_value(value);
        }
    });

    widthScaleRow.add_suffix(widthScaleSlider);
    widthScaleRow.activatable_widget = widthScaleSlider;
    group.add(widthScaleRow);

    const heightScaleRow = new Adw.ActionRow({
        title: _('Height scale factor'),
        subtitle: _('Resize window height to % of screen'),
    });

    const heightScaleAdjustment = new Gtk.Adjustment({
        lower: 0.5,
        upper: 1.0,
        step_increment: 0.05,
        value: settings.get_double('height-scale-factor'),
    });

    const heightScaleSlider = new Gtk.Scale({
        orientation: Gtk.Orientation.HORIZONTAL,
        adjustment: heightScaleAdjustment,
        digits: 2,
        hexpand: true,
        draw_value: true,
    });

    heightScaleSlider.connect('value-changed', () => {
        const value = heightScaleSlider.get_value();
        settings.set_double('height-scale-factor', value);

        if (settings.get_boolean('link-scale-factors')) {
            widthScaleAdjustment.set_value(value);
        }
    });

    heightScaleRow.add_suffix(heightScaleSlider);
    heightScaleRow.activatable_widget = heightScaleSlider;
    group.add(heightScaleRow);

    linkScaleRow.connect('notify::active', () => {
        settings.set_boolean('link-scale-factors', linkScaleRow.active);

        if (linkScaleRow.active) {
            heightScaleAdjustment.set_value(widthScaleAdjustment.get_value());
        }
    });

    const centerAndFitShortCutRow = new Adw.ActionRow({
      title: _('Center and fit'),
    });

    const centerAndFitShortCutButton = new ShortcutSettingButton('resize-and-fit', settings);
    centerAndFitShortCutRow.add_suffix(centerAndFitShortCutButton);
    centerAndFitShortCutRow.activatable_widget = centerAndFitShortCutButton;
    group.add(centerAndFitShortCutRow);

    const centerWithoutFitShortcutRow = new Adw.ActionRow({
        title: _('Center without fit'),
    });

    const centerWithoutFitShortCutButton = new ShortcutSettingButton('resize', settings);
    centerWithoutFitShortcutRow.add_suffix(centerWithoutFitShortCutButton);
    centerWithoutFitShortcutRow.activatable_widget = centerWithoutFitShortCutButton;
    group.add(centerWithoutFitShortcutRow);
  }
}
