import { t } from '@/i18n';

import type { Settings } from './models/Settings';

export const getDefaultSettings = (): Settings => {
  return { defaultBudgetBlock: t('defaultBlock') };
};
