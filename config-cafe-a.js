window.SITE_CONFIG = {
  brand: {
    name: 'Кофейня «Пар»',
    logo: './img/logo/logoipsum-423.png',
    favicon: './img/favicon/favicon-a.ico',
    primaryColor: '#0070f3',
    accentColor: '#4caf50',
  },
  // Сколько подарков можно выбрать в Tinder-режиме (по умолчанию 2).
  maxLikes: 2,
  initialCardIndex: 2,
  promos: [
    {
      id: '1',
      title: 'Скидка 20% на кофе',
      text: 'Покажи этот экран официанту и получи скидку на любой напиток.',
      emoji: '☕',
      expires: '2027-12-31T23:59:59',
    },
    {
      id: '2',
      title: 'Бесплатный сироп',
      text: 'Добавь любой сироп к напитку бесплатно.',
      emoji: '🍯',
      expires: '2027-11-30T23:59:59',
    },
    {
      id: '3',
      title: 'Второй десерт в подарок',
      text: 'При покупке одного десерта — второй бесплатно.',
      emoji: '🍰',
      expires: '2027-10-15T23:59:59',
    },
    {
      id: '4',
      title: 'Кофе с собой — 150 ₽',
      text: 'Любой напиток в стакане с собой по фиксированной цене.',
      emoji: '🥤',
      expires: '2027-09-30T23:59:59',
    },
  ],
};