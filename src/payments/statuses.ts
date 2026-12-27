export const PAYMENT_STATUSES = {
  unpaid: 'Очікує оплати',
  paid: 'Оплачено',
  cancelled: 'Скасовано',
}

export const REMINDER_STATUSES = {
  planned: 'Заплановано',
  sending: 'Надсилається',
  sent: 'Надіслано',
  skipped: 'Пропущено',
  cancelled: 'Скасовано',
  failed: 'Не надіслано',
}

export const toOptions = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ label, value }))
