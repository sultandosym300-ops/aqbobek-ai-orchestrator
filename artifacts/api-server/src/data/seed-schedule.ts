// Mock weekly schedule data for Aqbobek school
// dayOfWeek: 1=Monday ... 5=Friday
// lessonNumber: 1-6

export const SCHEDULE_SEED = [
  // Monday (1)
  { dayOfWeek: 1, lessonNumber: 1, className: "9A", subjectName: "Алгебра", teacherName: "Жоламан Мейрамбек", roomNumber: "201" },
  { dayOfWeek: 1, lessonNumber: 2, className: "9A", subjectName: "Физика", teacherName: "Сулейманов Бегдулла", roomNumber: "305" },
  { dayOfWeek: 1, lessonNumber: 3, className: "9A", subjectName: "Казахский язык", teacherName: "Халелова Анель", roomNumber: "102" },
  { dayOfWeek: 1, lessonNumber: 4, className: "9A", subjectName: "Английский язык", teacherName: "Ақырап Ақерке", roomNumber: "208" },
  { dayOfWeek: 1, lessonNumber: 5, className: "9A", subjectName: "История Казахстана", teacherName: "Қангерей Қанат", roomNumber: "115" },
  { dayOfWeek: 1, lessonNumber: 6, className: "9A", subjectName: "Физкультура", teacherName: "Аділов Тлепберген Бекболұлы", roomNumber: "Спортзал" },

  { dayOfWeek: 1, lessonNumber: 1, className: "8A", subjectName: "Русский язык", teacherName: "Гореева Альфия Махмудовна", roomNumber: "103" },
  { dayOfWeek: 1, lessonNumber: 2, className: "8A", subjectName: "Алгебра", teacherName: "Жоламан Мейрамбек", roomNumber: "201" },
  { dayOfWeek: 1, lessonNumber: 3, className: "8A", subjectName: "Информатика", teacherName: "Ахметова Индира", roomNumber: "Каб.ИТ" },
  { dayOfWeek: 1, lessonNumber: 4, className: "8A", subjectName: "Физика", teacherName: "Сунгариева Айгерим Бисенбаевна", roomNumber: "305" },
  { dayOfWeek: 1, lessonNumber: 5, className: "8A", subjectName: "Биология", teacherName: "Карaева Аружан", roomNumber: "210" },
  { dayOfWeek: 1, lessonNumber: 6, className: "8A", subjectName: "Физкультура", teacherName: "Аділов Тлепберген Бекболұлы", roomNumber: "Спортзал" },

  { dayOfWeek: 1, lessonNumber: 1, className: "10A", subjectName: "Математика", teacherName: "Даулетбаева Сая", roomNumber: "202" },
  { dayOfWeek: 1, lessonNumber: 2, className: "10A", subjectName: "Физика", teacherName: "Сулейманов Бегдулла", roomNumber: "305" },
  { dayOfWeek: 1, lessonNumber: 3, className: "10A", subjectName: "Английский язык", teacherName: "Таңатар Мадина", roomNumber: "208" },
  { dayOfWeek: 1, lessonNumber: 4, className: "10A", subjectName: "История", teacherName: "Балтабай Жанболат Бекболатұлы", roomNumber: "115" },
  { dayOfWeek: 1, lessonNumber: 5, className: "10A", subjectName: "Химия", teacherName: "Назаров Дастан", roomNumber: "306" },
  { dayOfWeek: 1, lessonNumber: 6, className: "10A", subjectName: "Физкультура", teacherName: "Аділов Тлепберген Бекболұлы", roomNumber: "Спортзал" },

  // Tuesday (2)
  { dayOfWeek: 2, lessonNumber: 1, className: "9A", subjectName: "Химия", teacherName: "Назаров Дастан", roomNumber: "306" },
  { dayOfWeek: 2, lessonNumber: 2, className: "9A", subjectName: "Алгебра", teacherName: "Жоламан Мейрамбек", roomNumber: "201" },
  { dayOfWeek: 2, lessonNumber: 3, className: "9A", subjectName: "Физика", teacherName: "Сулейманов Бегдулла", roomNumber: "305" },
  { dayOfWeek: 2, lessonNumber: 4, className: "9A", subjectName: "Биология", teacherName: "Карaева Аружан", roomNumber: "210" },
  { dayOfWeek: 2, lessonNumber: 5, className: "9A", subjectName: "Русский язык", teacherName: "Матигулова Гульсара Бактыбергеновна", roomNumber: "103" },
  { dayOfWeek: 2, lessonNumber: 6, className: "9A", subjectName: "Информатика", teacherName: "Ахметова Индира", roomNumber: "Каб.ИТ" },

  { dayOfWeek: 2, lessonNumber: 1, className: "11A", subjectName: "Казахский язык", teacherName: "Халелова Анель", roomNumber: "102" },
  { dayOfWeek: 2, lessonNumber: 2, className: "11A", subjectName: "Алгебра", teacherName: "Есалина Айзада", roomNumber: "201" },
  { dayOfWeek: 2, lessonNumber: 3, className: "11A", subjectName: "Физика", teacherName: "Сулейманов Бегдулла", roomNumber: "305" },
  { dayOfWeek: 2, lessonNumber: 4, className: "11A", subjectName: "История", teacherName: "Балтабай Жанболат Бекболатұлы", roomNumber: "115" },
  { dayOfWeek: 2, lessonNumber: 5, className: "11A", subjectName: "Английский язык", teacherName: "Ақырап Ақерке", roomNumber: "208" },
  { dayOfWeek: 2, lessonNumber: 6, className: "11A", subjectName: "Химия", teacherName: "Назаров Дастан", roomNumber: "306" },

  // Wednesday (3)
  { dayOfWeek: 3, lessonNumber: 1, className: "9A", subjectName: "Английский язык", teacherName: "Ақырап Ақерке", roomNumber: "208" },
  { dayOfWeek: 3, lessonNumber: 2, className: "9A", subjectName: "Математика", teacherName: "Жоламан Мейрамбек", roomNumber: "201" },
  { dayOfWeek: 3, lessonNumber: 3, className: "9A", subjectName: "Казахский язык", teacherName: "Жомартова Айым Кайратқызы", roomNumber: "102" },
  { dayOfWeek: 3, lessonNumber: 4, className: "9A", subjectName: "География", teacherName: "Жадырасын Ернұр", roomNumber: "112" },
  { dayOfWeek: 3, lessonNumber: 5, className: "9A", subjectName: "Физкультура", teacherName: "Аділов Тлепберген Бекболұлы", roomNumber: "Спортзал" },
  { dayOfWeek: 3, lessonNumber: 6, className: "9A", subjectName: "Русский язык", teacherName: "Матигулова Гульсара Бактыбергеновна", roomNumber: "103" },

  { dayOfWeek: 3, lessonNumber: 1, className: "7A", subjectName: "Математика", teacherName: "Арыстанғалиқызы Ақмарал", roomNumber: "203" },
  { dayOfWeek: 3, lessonNumber: 2, className: "7A", subjectName: "Физика", teacherName: "Сунгариева Айгерим Бисенбаевна", roomNumber: "305" },
  { dayOfWeek: 3, lessonNumber: 3, className: "7A", subjectName: "Казахский язык", teacherName: "Халелова Анель", roomNumber: "102" },
  { dayOfWeek: 3, lessonNumber: 4, className: "7A", subjectName: "Английский язык", teacherName: "Қайыржанова Аружан", roomNumber: "208" },
  { dayOfWeek: 3, lessonNumber: 5, className: "7A", subjectName: "История", teacherName: "Қангерей Қанат", roomNumber: "115" },

  // Thursday (4)
  { dayOfWeek: 4, lessonNumber: 1, className: "9A", subjectName: "Биология", teacherName: "Карaева Аружан", roomNumber: "210" },
  { dayOfWeek: 4, lessonNumber: 2, className: "9A", subjectName: "Химия", teacherName: "Назаров Дастан", roomNumber: "306" },
  { dayOfWeek: 4, lessonNumber: 3, className: "9A", subjectName: "Алгебра", teacherName: "Жоламан Мейрамбек", roomNumber: "201" },
  { dayOfWeek: 4, lessonNumber: 4, className: "9A", subjectName: "Физика", teacherName: "Сулейманов Бегдулла", roomNumber: "305" },
  { dayOfWeek: 4, lessonNumber: 5, className: "9A", subjectName: "Английский язык", teacherName: "Ақырап Ақерке", roomNumber: "208" },
  { dayOfWeek: 4, lessonNumber: 6, className: "9A", subjectName: "Информатика", teacherName: "Ахметова Индира", roomNumber: "Каб.ИТ" },

  // Friday (5)
  { dayOfWeek: 5, lessonNumber: 1, className: "9A", subjectName: "Казахский язык", teacherName: "Жомартова Айым Кайратқызы", roomNumber: "102" },
  { dayOfWeek: 5, lessonNumber: 2, className: "9A", subjectName: "История Казахстана", teacherName: "Қангерей Қанат", roomNumber: "115" },
  { dayOfWeek: 5, lessonNumber: 3, className: "9A", subjectName: "Русский язык", teacherName: "Матигулова Гульсара Бактыбергеновна", roomNumber: "103" },
  { dayOfWeek: 5, lessonNumber: 4, className: "9A", subjectName: "Физкультура", teacherName: "Аділов Тлепберген Бекболұлы", roomNumber: "Спортзал" },
  { dayOfWeek: 5, lessonNumber: 5, className: "9A", subjectName: "География", teacherName: "Жадырасын Ернұр", roomNumber: "112" },
];
