// ============================================================
//  Настройки сайта «Мои игры и аниме»
// ============================================================
window.APP_CONFIG = {
  // Где хранятся данные:
  //   'github'   — файл data/list.json в вашем репозитории GitHub (по умолчанию).
  //                Ничего регистрировать не нужно. Для редактирования на сайте
  //                понадобится токен доступа GitHub (fine-grained token, см. README).
  //   'supabase' — база PostgreSQL в Supabase (нужны supabaseUrl, supabaseAnonKey
  //                и пользователь; инструкция — в README).
  backend: 'github',

  // --- Режим 'github' ---
  github: {
    owner: 'haint111',
    repo: 'my-games-list',
    branch: 'main',
    path: 'data/list.json'
  },

  // --- Режим 'supabase' (используется, только если backend: 'supabase') ---
  // Пока backend === 'github', эти поля можно не трогать.
  supabaseUrl: '',
  supabaseAnonKey: '',
  adminEmail: 'owner@example.com',

  // --- Оформление ---
  // Заголовок сайта (вкладка браузера и шапка страницы)
  title: 'Мои игры и аниме',

  // Необязательная подпись под заголовком. Пустая строка — скрыта.
  subtitle: ''
};
