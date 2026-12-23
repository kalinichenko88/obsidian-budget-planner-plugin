import type { Editor } from 'obsidian';

import { t } from '@/i18n';
import type BudgetPlannerPlugin from '@/Plugin';

export const registerCommands = (plugin: BudgetPlannerPlugin): void => {
  plugin.addCommand({
    id: 'insert',
    name: t('commandInsertBlock'),
    editorCallback: (editor: Editor) => {
      editor.replaceSelection('```budget\n' + plugin.settings.defaultBudgetBlock + '\n```\n');
    },
  });
};
