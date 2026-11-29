window.SITE_CONFIG = {
  brand: {
    name: 'Кофейня «Пар»',
    logo: './img/logo/logoipsum-423.png',
    favicon: './img/favicon/favicon-a.ico',
    primaryColor: '#0070f3',
    accentColor: '#4caf50',
  },

  // Две викторины — на главном экране будет карусель.
  quizzes: [
    {
      id: 'coffee',
      title: 'Кофе и бариста',
      description: 'Проверь, насколько хорошо ты знаешь свой напиток.',
      emoji: '☕',
      cover: './img/quiz/coffee-cover.svg',
      questions: [
        {
          text: 'Правда ли, что эспрессо готовят под давлением?',
          answer: true,
          audio: './audio/quiz/coffee-question.wav',
          explanation:
            'Да, вода проходит через таблетку кофе под давлением около 9 бар.',
        },
        {
          text: 'Арабика содержит больше кофеина, чем робуста?',
          answer: false,
          explanation: 'Нет: в робусте кофеина примерно вдвое больше.',
        },
        {
          text: 'Латте и капучино отличаются пропорцией молока и кофе?',
          answer: true,
          image: './img/quiz/latte.svg',
          explanation: 'Да: в латте больше молока, в капучино — плотнее пенка.',
        },
        {
          text: 'Кофе без кофеина совсем не содержит кофеина?',
          answer: false,
          explanation: 'В декофе остаются следы кофеина — обычно до 0,1%.',
        },
      ],
    },
    {
      id: 'bakery',
      title: 'Выпечка и десерты',
      description: 'Короткая викторина для тех, кто пришёл за круассаном.',
      emoji: '🥐',
      cover: './img/quiz/croissant.svg',
      questions: [
        {
          text: 'Круассан традиционно относится к французской выпечке?',
          answer: true,
          image: './img/quiz/croissant.svg',
          explanation:
            'Да, хотя его предки пришли из Австрии, символом он стал во Франции.',
        },
        {
          text: 'Макарон и макарун — это одно и то же?',
          answer: false,
          explanation:
            'Нет: макарон — французское миндальное печенье, макарун — американское кокосовое.',
        },
        {
          text: 'Слоёное тесто для круассана нужно охлаждать между слоями?',
          answer: true,
          explanation:
            'Да, холод не даёт маслу вытечь и сохраняет слоистость.',
        },
      ],
    },
  ],
};
