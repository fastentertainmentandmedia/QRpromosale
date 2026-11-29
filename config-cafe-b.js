window.SITE_CONFIG = {
  brand: {
    name: 'Кофейня «Бамбл»',
    logo: './img/logo/logoipsum-439.png',
    favicon: './img/favicon/favicon-b.ico',
    primaryColor: '#e63946',
    accentColor: '#f4a261',
  },

  // Одна викторина — на главном экране будет одна карточка.
  quizzes: [
    {
      id: 'quick',
      title: 'Быстрый кофе-квиз',
      description: 'Три вопроса, пока бариста готовит твой напиток.',
      emoji: '⚡',
      questions: [
        {
          text: 'Эспрессо — это кофе, приготовленный под давлением?',
          answer: true,
          explanation: 'Да, это основной способ приготовления эспрессо.',
        },
        {
          text: 'В робусте меньше кофеина, чем в арабике?',
          answer: false,
          explanation: 'Нет, в робусте кофеина больше примерно вдвое.',
        },
        {
          text: 'Капучино обычно подают с плотной молочной пенкой?',
          answer: true,
          explanation: 'Да, пенка — визитная карточка капучино.',
        },
      ],
    },
  ],
};
