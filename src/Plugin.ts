import { getLanguage, Plugin, requireApiVersion } from 'obsidian';

import { getDefaultSettings, SettingTab, type Settings } from './settings';
import { tableExtension } from './codeblocks';
import { registerCommands } from './commands';
import { setLanguage } from './i18n';

class BudgetPlannerPlugin extends Plugin {
  declare public settings: Settings;

  private async loadSettings(): Promise<void> {
    const data = (await this.loadData()) as Partial<Settings> | null;
    this.settings = { ...getDefaultSettings(), ...data };
  }

  public async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  public async onload(): Promise<void> {
    // getLanguage() is new in Obsidian 1.8.7. A change of the app language reloads the app.
    setLanguage(requireApiVersion('1.8.7') ? getLanguage() : 'en');

    await this.loadSettings();

    this.registerEditorExtension(tableExtension);

    registerCommands(this);

    this.addSettingTab(new SettingTab(this.app, this));
  }
}

export default BudgetPlannerPlugin;
