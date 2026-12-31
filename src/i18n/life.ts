import { town } from '../composables/town'
export const say = (zh: string, en: string) => (town.locale === 'en' ? en : zh)
