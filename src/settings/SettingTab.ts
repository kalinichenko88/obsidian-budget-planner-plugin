import { type App, PluginSettingTab, Setting, type SettingDefinitionItem } from 'obsidian';

import { t } from '@/i18n';
import type BudgetPlannerPlugin from '@/Plugin';

export class SettingTab extends PluginSettingTab {
  plugin: BudgetPlannerPlugin;

  constructor(app: App, plugin: BudgetPlannerPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  public getSettingDefinitions(): SettingDefinitionItem[] {
    return [
      {
        name: t('settingDefaultBlockName'),
        control: {
          type: 'textarea',
          key: 'defaultBudgetBlock',
          placeholder: t('settingDefaultBlockPlaceholder'),
        },
      },
    ];
  }

  /** Fallback for Obsidian < 1.13.0, which has no declarative settings API. */
  public display(): void {
    const { containerEl } = this;

    containerEl.empty();

    new Setting(containerEl).setName(t('settingDefaultBlockName')).addTextArea((text) =>
      text
        .setPlaceholder(t('settingDefaultBlockPlaceholder'))
        .setValue(this.plugin.settings.defaultBudgetBlock)
        .onChange(async (value) => {
          this.plugin.settings.defaultBudgetBlock = value;
          await this.plugin.saveSettings();
        })
    );
  }
}
