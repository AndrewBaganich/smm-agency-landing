export const INQUIRY_STATUSES = {
  new: 'Нова',
  'in-progress': 'В роботі',
  proposal: 'Пропозицію надіслано',
  won: 'Став клієнтом',
  closed: 'Закрита',
  spam: 'Спам',
}

/** Inquiries that still need someone's attention. */
export const OPEN_STATUSES = ['new', 'in-progress', 'proposal'] as const

export const CHANNELS = {
  site: 'Сайт',
  instagram: 'Instagram',
  telegram: 'Telegram',
  phone: 'Дзвінок',
  referral: 'Рекомендація',
  other: 'Інше',
}
