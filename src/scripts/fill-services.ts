import config from '@payload-config'
import { getPayload } from 'payload'

// Replaces placeholder service texts with descriptions based on the agency's Instagram.
// Only fills services whose text is shorter than 20 characters, so real edits are kept.
const services: [string, string][] = [
  ['SMM', 'Ведення сторінок під ключ: контент-план, публікації та спілкування з аудиторією.'],
  ['Контент-зйомка', 'Професійна фотозйомка для бізнесу, особистого бренду та родини.'],
  ['Reels / TikTok', 'Зйомка й монтаж рекламних відео за участі професійного відеографа.'],
  ['Стратегія', 'SMM-стратегія та консультації: куди рухатися і що саме публікувати.'],
  ['Таргетинг', 'Запуск таргетованої реклами, щоб вас побачила ваша аудиторія.'],
  ['Брендинг', 'Візуальний стиль, за яким ваш бренд впізнають у стрічці.'],
  ['Оформлення stories', 'Stories у єдиному стилі, які хочеться додивитися до кінця.'],
  ['Тексти', 'Тексти для вашого проєкту: дописи, описи та заклики до дії.'],
]

const payload = await getPayload({ config })
const context = { disableRevalidate: true }

for (const [title, shortDescription] of services) {
  const { docs } = await payload.find({
    collection: 'services',
    where: { title: { equals: title } },
    limit: 1,
  })
  const current = docs[0]

  if (!current) {
    await payload.create({ collection: 'services', data: { title, shortDescription }, context })
  } else if (current.shortDescription.length < 20) {
    await payload.update({
      collection: 'services',
      id: current.id,
      data: { shortDescription },
      context,
    })
  }
}

payload.logger.info('Services filled')
process.exit(0)
