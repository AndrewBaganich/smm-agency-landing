export const SITE_NAME = 'Kachkovska Agency'
export const SITE_DESCRIPTION =
  'SMM-агенція: стратегія, контент, фото та відео. Створюємо контент, який продає.'

/** Title of the form (Admin → Forms) that receives requests from the site. */
export const CONTACT_FORM_TITLE = 'Заявка з сайту'

export const INSTAGRAM_URL = 'https://www.instagram.com/kachkovska.agency/'

/** Team groups on the home page; `values` are the specialties from Admin → Team. */
export const TEAM_ROLES = [
  {
    title: 'Фото та відео',
    values: ['photographer', 'videographer'],
    text: 'Комерційні, особисті та сімейні зйомки.',
    href: '/photographers',
  },
  {
    title: 'Графічні дизайнери',
    values: ['designer'],
    text: 'Візуальний стиль, stories та макети.',
  },
  {
    title: 'SMM та таргет',
    values: ['smm', 'targeting'],
    text: 'Стратегія, тексти, ведення та реклама.',
  },
]

export const DEFAULT_NAV = [
  { label: 'Послуги', href: '/#services' },
  { label: 'Портфоліо', href: '/portfolio' },
  { label: 'Фото та відео', href: '/photographers' },
  { label: 'Навчання', href: '/courses' },
  { label: 'Команда', href: '/#team' },
]

export const PROJECT_CATEGORIES: Record<string, string> = {
  restaurant: 'Ресторан',
  brand: 'Бренд',
  education: 'Освіта',
  'personal-brand': 'Особистий бренд',
  other: 'Інше',
}
