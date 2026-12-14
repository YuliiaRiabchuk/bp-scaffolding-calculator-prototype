/**
 * Дані для бічної панелі контрагента (варіант D): контактні особи, реквізити,
 * коментарі, переписка. Усе вигадане, репозиторій публічний.
 */
export interface ContactPerson {
  name: string
  position: string
  phone: string
  main?: boolean
}

export interface Comment {
  id: string
  author: string
  at: string
  body: string
}

export interface ChatMessage {
  id: string
  from: 'client' | 'us'
  at: string
  body: string
}

export interface CounterpartyDetails {
  director?: string
  activity?: string
  address?: string
  email?: string
  contacts: ContactPerson[]
  comments: Comment[]
  channel: 'Viber' | 'Telegram'
  chat: ChatMessage[]
}

const EMPTY: CounterpartyDetails = { contacts: [], comments: [], channel: 'Viber', chat: [] }

const DETAILS: Record<string, CounterpartyDetails> = {
  'cp-1': {
    director: 'Гнатюк Роман Степанович',
    activity: 'Фасадні роботи',
    address: 'м. Київ, вул. Прикладна, 1',
    email: 'office@example.com',
    contacts: [
      { name: 'Гнатюк Роман', position: 'Директор', phone: '+380670000011', main: true },
      { name: 'Лисенко Оксана', position: 'Бухгалтер', phone: '+380670000012' },
      { name: 'Бойко Тарас', position: 'Виконроб, корпус 2', phone: '+380670000013' },
    ],
    comments: [
      { id: 'c1', author: 'Олена Коваль', at: '02.12.2026, 11:20', body: 'Доставку приймає Тарас, дзвонити за годину.' },
      { id: 'c2', author: 'Петро Мороз', at: '08.12.2026, 16:05', body: 'Рахунки надсилати бухгалтеру на пошту, директору тільки КП.' },
    ],
    channel: 'Viber',
    chat: [
      { id: 'm1', from: 'client', at: '10:12', body: 'Добрий день! Потрібні ліса на корпус 2, стіна 10 на 57.' },
      { id: 'm2', from: 'us', at: '10:15', body: 'Добрий день! Рахую, за кілька хвилин надішлю пропозицію.' },
    ],
  },
  'cp-2': {
    activity: 'Приватне будівництво',
    contacts: [],
    comments: [{ id: 'c1', author: 'Олена Коваль', at: '21.11.2026, 09:40', body: 'Просить дзвонити після 17:00.' }],
    channel: 'Telegram',
    chat: [],
  },
  'cp-3': {
    director: 'Марчук Олена Ігорівна',
    activity: 'Забудовник',
    address: 'м. Київ, вул. Зразкова, 7',
    email: 'tender@example.com',
    contacts: [{ name: 'Ткач Віталій', position: 'Постачання', phone: '+380670000034', main: true }],
    comments: [],
    channel: 'Viber',
    chat: [],
  },
}

export const detailsOf = (id: string): CounterpartyDetails => DETAILS[id] ?? EMPTY
