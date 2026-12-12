(() => {
  'use strict';

  const STORAGE_KEY = 'ledger_tracker_store_v2';

  const CURRENCIES = {
    RUB: { code: 'RUB', symbol: '₽' },
    UZS: { code: 'UZS', symbol: 'сўм' },
    USD: { code: 'USD', symbol: '$' },
    EUR: { code: 'EUR', symbol: '€' },
  };

  const ACCOUNT_KINDS = {
    card: 'Карта',
    cash: 'Наличные',
    savings: 'Накопительный',
  };

  const FREQ_LABELS = {
    monthly: 'Ежемесячно',
    biweekly: 'Раз в 2 недели',
    weekly: 'Еженедельно',
  };

  const PALETTE = [
    '#10B981',
    '#0EA5E9',
    '#6366F1',
    '#8B5CF6',
    '#EC4899',
    '#F43F5E',
    '#F97316',
    '#F59E0B',
    '#14B8A6',
    '#06B6D4',
  ];

  const ICONS = {
    briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    laptop: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M2 20h20"/>',
    percent: '<circle cx="7" cy="7" r="2"/><circle cx="17" cy="17" r="2"/><path d="M18 6 6 18"/>',
    gift: '<rect x="3" y="8" width="18" height="13" rx="1"/><path d="M12 8v13M3 12h18"/>',
    cart: '<circle cx="9" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/><path d="M3 4h2l2.4 10.5h10.8l2-7.5H6"/>',
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    car: '<path d="M4 13l2-5h12l2 5v5h-2v-2H6v2H4z"/><circle cx="7.5" cy="13.5" r="1"/><circle cx="16.5" cy="13.5" r="1"/>',
    utensils: '<path d="M6 3v18M4 3v5a2 2 0 0 0 4 0V3M15 3v18M15 3c2.5 0 4 2 4 5s-1.5 5-4 5"/>',
    phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
    heart: '<path d="M12 20s-7-4.5-7-9.8A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 7 3.2C19 15.5 12 20 12 20z"/>',
    bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    star: '<path d="m12 3 2.6 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.3 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    wallet: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M15 10h6v4h-6z"/>',
    tag: '<path d="M3 3h8l10 10-8 8L3 11z"/><circle cx="7.5" cy="7.5" r="1"/>',
  };

  const MONTHS_RU = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function toIsoDate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function parseIsoDate(iso) {
    const [y, m, d] = String(iso).split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
  }

  function addDaysIso(iso, days) {
    const dt = parseIsoDate(iso);
    dt.setDate(dt.getDate() + days);
    return toIsoDate(dt);
  }

  function advanceRecurringDate(iso, frequency) {
    if (frequency === 'weekly') return addDaysIso(iso, 7);
    if (frequency === 'biweekly') return addDaysIso(iso, 14);
    const dt = parseIsoDate(iso);
    const day = dt.getDate();
    const targetMonth = new Date(dt.getFullYear(), dt.getMonth() + 1, 1, 12, 0, 0, 0);
    const maxDay = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0).getDate();
    targetMonth.setDate(Math.min(day, maxDay));
    return toIsoDate(targetMonth);
  }

  function formatDisplayDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso))) return String(iso);
    return parseIsoDate(iso).toLocaleDateString('ru-RU', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function formatMoney(value, currencyCode) {
    const cfg = CURRENCIES[currencyCode] || CURRENCIES.RUB;
    const num = Number(value) || 0;
    const abs = Math.abs(num);
    const hasFraction = Math.round((abs % 1) * 100) !== 0 && currencyCode !== 'UZS';
    const formatted = new Intl.NumberFormat('ru-RU', {
      minimumFractionDigits: hasFraction ? 2 : 0,
      maximumFractionDigits: currencyCode === 'UZS' ? 0 : 2,
    }).format(abs);
    const sign = num < 0 ? '−' : '';
    if (currencyCode === 'USD' || currencyCode === 'EUR') return `${sign}${cfg.symbol}${formatted}`;
    return `${sign}${formatted} ${cfg.symbol}`;
  }

  function formatCompactAxis(value) {
    const abs = Math.abs(value);
    const sign = value < 0 ? '-' : '';
    if (abs >= 1_000_000) return `${sign}${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    if (abs >= 1_000) return `${sign}${Math.round(abs / 1_000)}K`;
    return `${sign}${Math.round(abs)}`;
  }

  function iconSvg(key) {
    const paths = ICONS[key] || ICONS.tag;
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
  }

  // =========================================================================
  // 1. Seed Data (счета, категории с лимитами, история за 12 мес., автоплатежи)
  // =========================================================================
  function buildSeedData() {
    const accounts = [
      { id: 1, name: 'Основная карта', kind: 'card', color: '#6366F1', initialBalance: 65000 },
      { id: 2, name: 'Наличные', kind: 'cash', color: '#10B981', initialBalance: 16000 },
      { id: 3, name: 'Накопительный счёт', kind: 'savings', color: '#0EA5E9', initialBalance: 140000 },
    ];

    const categories = [
      { id: 1, name: 'Зарплата', type: 'income', color: '#10B981', icon: 'briefcase', budgetLimit: 0 },
      { id: 2, name: 'Фриланс', type: 'income', color: '#0EA5E9', icon: 'laptop', budgetLimit: 0 },
      { id: 3, name: 'Кэшбэк и проценты', type: 'income', color: '#8B5CF6', icon: 'percent', budgetLimit: 0 },
      { id: 4, name: 'Возвраты и подарки', type: 'income', color: '#14B8A6', icon: 'gift', budgetLimit: 0 },

      { id: 5, name: 'Продукты', type: 'expense', color: '#F43F5E', icon: 'cart', budgetLimit: 28000 },
      { id: 6, name: 'Жильё и ЖКУ', type: 'expense', color: '#6366F1', icon: 'home', budgetLimit: 45000 },
      { id: 7, name: 'Транспорт', type: 'expense', color: '#F59E0B', icon: 'car', budgetLimit: 12000 },
      { id: 8, name: 'Кафе и рестораны', type: 'expense', color: '#EC4899', icon: 'utensils', budgetLimit: 15000 },
      { id: 9, name: 'Подписки и связь', type: 'expense', color: '#8B5CF6', icon: 'phone', budgetLimit: 5000 },
      { id: 10, name: 'Здоровье', type: 'expense', color: '#06B6D4', icon: 'heart', budgetLimit: 10000 },
      { id: 11, name: 'Одежда и покупки', type: 'expense', color: '#F97316', icon: 'bag', budgetLimit: 18000 },
      { id: 12, name: 'Развлечения', type: 'expense', color: '#0EA5E9', icon: 'star', budgetLimit: 10000 },
    ];

    const today = new Date();
    today.setHours(12, 0, 0, 0);
    const todayIso = toIsoDate(today);
    const transactions = [];
    let nextTxId = 1;

    const pushTx = (title, amount, type, categoryId, accountId, occurredOn, note = '', toAccountId = null) => {
      transactions.push({
        id: nextTxId++,
        title,
        amount,
        type,
        categoryId,
        accountId,
        toAccountId,
        occurredOn,
        note,
        createdAt: new Date().toISOString(),
      });
    };

    const clampMonthDate = (year, monthIdx, day) => {
      const lastDay = new Date(year, monthIdx + 1, 0).getDate();
      const dt = new Date(year, monthIdx, Math.min(day, lastDay), 12, 0, 0, 0);
      return dt > today ? null : toIsoDate(dt);
    };

    for (let m = 11; m >= 0; m -= 1) {
      const ref = new Date(today.getFullYear(), today.getMonth() - m, 1);
      const y = ref.getFullYear();
      const mi = ref.getMonth();

      const d5 = clampMonthDate(y, mi, 5);
      if (d5) pushTx('Аванс по зарплате', 54000, 'income', 1, 1, d5, 'Первая часть оклада');

      const d20 = clampMonthDate(y, mi, 20);
      if (d20) pushTx('Основная зарплата', 82000 + (m % 2 === 0 ? 5000 : 0), 'income', 1, 1, d20, 'Основная выплата');

      const d14 = clampMonthDate(y, mi, 14);
      if (d14 && m !== 2) {
        pushTx(
          m % 2 === 0 ? 'Разработка веб-модуля' : 'Аудит интерфейса',
          m % 2 === 0 ? 24000 : 16500,
          'income',
          2,
          1,
          d14,
          'Дополнительный проект'
        );
      }

      const d25 = clampMonthDate(y, mi, 25);
      if (d25) pushTx('Проценты и кэшбэк', 2400 + m * 210, 'income', 3, 3, d25, 'Начисление на остаток');

      const d3 = clampMonthDate(y, mi, 3);
      if (d3) pushTx('Аренда квартиры и ЖКУ', 41500, 'expense', 6, 1, d3, 'Ежемесячный платёж');

      const d7 = clampMonthDate(y, mi, 7);
      if (d7) pushTx('Связь, интернет и сервисы', 3150, 'expense', 9, 1, d7, 'Автосписание');

      [4, 11, 18, 26].forEach((gd, idx) => {
        const dtStr = clampMonthDate(y, mi, gd);
        if (dtStr) {
          pushTx(
            idx % 2 === 0 ? 'Супермаркет (на неделю)' : 'Фермерские продукты',
            4900 + ((m + idx) % 3) * 1100,
            'expense',
            5,
            1,
            dtStr
          );
        }
      });

      const d9 = clampMonthDate(y, mi, 9);
      if (d9) pushTx('Проезд и поездки на такси', 4700 + (m % 3) * 650, 'expense', 7, 1, d9);

      const d16 = clampMonthDate(y, mi, 16);
      if (d16) pushTx('Обеды и встречи в кафе', 3800 + (m % 4) * 850, 'expense', 8, 1, d16);

      const d12 = clampMonthDate(y, mi, 12);
      if (d12 && m % 2 === 1) pushTx('Аптека и обследование', 5200, 'expense', 10, 1, d12);

      const d19 = clampMonthDate(y, mi, 19);
      if (d19 && m % 2 === 0) pushTx('Обновление гардероба', 11400, 'expense', 11, 1, d19);

      const d21 = clampMonthDate(y, mi, 21);
      if (d21) pushTx('Перевод в финансовую подушку', 25000, 'transfer', null, 1, d21, 'Ежемесячное пополнение', 3);

      const d10 = clampMonthDate(y, mi, 10);
      if (d10) pushTx('Снятие наличных', 4500, 'transfer', null, 1, d10, 'Банкомат', 2);

      const d22 = clampMonthDate(y, mi, 22);
      if (d22) pushTx('Кино, книги и досуг', 3200 + (m % 2) * 1000, 'expense', 12, 2, d22);
    }

    pushTx('Кофе и завтрак по дороге', 790, 'expense', 8, 1, addDaysIso(todayIso, -1), 'Утренний кофе');
    pushTx('Продукты у дома', 2450, 'expense', 5, 1, addDaysIso(todayIso, -2), 'Покупки на ужин');
    pushTx('Снятие наличных на карманные расходы', 5000, 'transfer', null, 1, addDaysIso(todayIso, -2), 'Банкомат', 2);
    pushTx('Такси из центра', 680, 'expense', 7, 1, addDaysIso(todayIso, -3));
    pushTx('Быстрая вёрстка страницы', 14500, 'income', 2, 1, addDaysIso(todayIso, -4), 'Срочный заказ');
    pushTx('Возврат за билет', 3600, 'income', 4, 1, addDaysIso(todayIso, -6), 'Компенсация на карту');

    const nextMonth5 = toIsoDate(new Date(today.getFullYear(), today.getMonth() + 1, 5, 12, 0, 0, 0));
    const nextMonth20 = toIsoDate(new Date(today.getFullYear(), today.getMonth() + 1, 20, 12, 0, 0, 0));
    const nextMonth3 = toIsoDate(new Date(today.getFullYear(), today.getMonth() + 1, 3, 12, 0, 0, 0));

    const recurring = [
      { id: 1, title: 'Аванс по зарплате', type: 'income', amount: 54000, categoryId: 1, accountId: 1, frequency: 'monthly', nextRunOn: nextMonth5, active: true },
      { id: 2, title: 'Основная зарплата', type: 'income', amount: 82000, categoryId: 1, accountId: 1, frequency: 'monthly', nextRunOn: nextMonth20, active: true },
      { id: 3, title: 'Аренда квартиры и ЖКУ', type: 'expense', amount: 41500, categoryId: 6, accountId: 1, frequency: 'monthly', nextRunOn: nextMonth3, active: true },
      { id: 4, title: 'Облачное хранилище и музыка', type: 'expense', amount: 690, categoryId: 9, accountId: 1, frequency: 'monthly', nextRunOn: todayIso, active: true },
    ];

    return {
      nextAccountId: 4,
      nextCategoryId: 13,
      nextTransactionId: nextTxId,
      nextRecurringId: 5,
      accounts,
      categories,
      transactions,
      recurring,
      settings: {
        currency: 'RUB',
        monthlySavingsGoal: 50000,
        theme: 'dark',
      },
    };
  }

  // =========================================================================
  // 2. CRUD Repository (Accounts, Categories, Transactions, Recurring, Import/Export)
  // =========================================================================
  class LedgerRepository {
    constructor() {
      this.store = this.loadStore();
    }

    loadStore() {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) {
          const fresh = buildSeedData();
          this.saveStore(fresh);
          return fresh;
        }
        const parsed = JSON.parse(raw);
        if (!parsed || !Array.isArray(parsed.categories) || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.accounts)) {
          throw new Error('Bad store');
        }
        if (!Array.isArray(parsed.recurring)) parsed.recurring = [];
        return parsed;
      } catch {
        const fresh = buildSeedData();
        this.saveStore(fresh);
        return fresh;
      }
    }

    saveStore(next = this.store) {
      this.store = next;
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.store));
      } catch {
        // Игнорируем ограничения приватного режима
      }
    }

    resetDemo() {
      const theme = this.store?.settings?.theme || 'dark';
      const fresh = buildSeedData();
      fresh.settings.theme = theme;
      this.saveStore(fresh);
      return fresh;
    }

    getSettings() {
      return { ...this.store.settings };
    }

    updateSettings(patch) {
      this.store.settings = { ...this.store.settings, ...patch };
      this.saveStore();
      return this.getSettings();
    }

    // --- Accounts / Wallets CRUD ---
    getAccountsWithBalances() {
      const balances = new Map();
      const txCounts = new Map();
      for (const acc of this.store.accounts) {
        balances.set(acc.id, Number(acc.initialBalance) || 0);
        txCounts.set(acc.id, 0);
      }

      for (const tx of this.store.transactions) {
        if (tx.type === 'income') {
          if (balances.has(tx.accountId)) {
            balances.set(tx.accountId, balances.get(tx.accountId) + tx.amount);
            txCounts.set(tx.accountId, txCounts.get(tx.accountId) + 1);
          }
        } else if (tx.type === 'expense') {
          if (balances.has(tx.accountId)) {
            balances.set(tx.accountId, balances.get(tx.accountId) - tx.amount);
            txCounts.set(tx.accountId, txCounts.get(tx.accountId) + 1);
          }
        } else if (tx.type === 'transfer') {
          if (balances.has(tx.accountId)) {
            balances.set(tx.accountId, balances.get(tx.accountId) - tx.amount);
            txCounts.set(tx.accountId, txCounts.get(tx.accountId) + 1);
          }
          if (balances.has(tx.toAccountId)) {
            balances.set(tx.toAccountId, balances.get(tx.toAccountId) + tx.amount);
            txCounts.set(tx.toAccountId, txCounts.get(tx.toAccountId) + 1);
          }
        }
      }

      return this.store.accounts.map((acc) => ({
        ...acc,
        balance: Math.round((balances.get(acc.id) || 0) * 100) / 100,
        txCount: txCounts.get(acc.id) || 0,
      }));
    }

    getAccountById(id) {
      const acc = this.store.accounts.find((a) => a.id === Number(id));
      return acc ? { ...acc } : null;
    }

    createAccount(input) {
      const name = String(input.name || '').trim();
      const kind = ACCOUNT_KINDS[input.kind] ? input.kind : 'card';
      const initialBalance = Number(input.initialBalance);
      const color = String(input.color || '#6366F1');

      if (!name) return { ok: false, error: 'Укажите название счёта' };
      if (!Number.isFinite(initialBalance)) return { ok: false, error: 'Некорректный начальный остаток' };
      if (this.store.accounts.some((a) => a.name.toLowerCase() === name.toLowerCase())) {
        return { ok: false, error: 'Счёт с таким названием уже существует' };
      }

      const rec = {
        id: this.store.nextAccountId++,
        name: name.slice(0, 40),
        kind,
        color,
        initialBalance: Math.round(initialBalance * 100) / 100,
      };
      this.store.accounts.push(rec);
      this.saveStore();
      return { ok: true, data: rec };
    }

    updateAccount(id, input) {
      const idx = this.store.accounts.findIndex((a) => a.id === Number(id));
      if (idx === -1) return { ok: false, error: 'Счёт не найден' };
      const name = String(input.name || '').trim();
      const kind = ACCOUNT_KINDS[input.kind] ? input.kind : this.store.accounts[idx].kind;
      const initialBalance = Number(input.initialBalance);

      if (!name) return { ok: false, error: 'Укажите название счёта' };
      if (!Number.isFinite(initialBalance)) return { ok: false, error: 'Некорректный начальный остаток' };
      if (this.store.accounts.some((a) => a.id !== Number(id) && a.name.toLowerCase() === name.toLowerCase())) {
        return { ok: false, error: 'Счёт с таким названием уже существует' };
      }

      this.store.accounts[idx] = {
        ...this.store.accounts[idx],
        name: name.slice(0, 40),
        kind,
        color: String(input.color || this.store.accounts[idx].color),
        initialBalance: Math.round(initialBalance * 100) / 100,
      };
      this.saveStore();
      return { ok: true, data: { ...this.store.accounts[idx] } };
    }

    deleteAccount(id, reassignToId = null) {
      const numId = Number(id);
      if (this.store.accounts.length <= 1) {
        return { ok: false, error: 'Должен оставаться хотя бы один счёт' };
      }
      const linkedTx = this.store.transactions.filter((t) => t.accountId === numId || t.toAccountId === numId).length;
      const linkedRec = this.store.recurring.filter((r) => r.accountId === numId).length;
      if (linkedTx + linkedRec > 0) {
        const targetId = Number(reassignToId);
        const target = this.getAccountById(targetId);
        if (!target || target.id === numId) {
          return { ok: false, error: 'Выберите счёт для переноса связанных операций' };
        }
        this.store.transactions = this.store.transactions.map((t) => {
          const next = { ...t };
          if (next.accountId === numId) next.accountId = targetId;
          if (next.toAccountId === numId) next.toAccountId = targetId;
          return next;
        });
        this.store.recurring = this.store.recurring.map((r) =>
          r.accountId === numId ? { ...r, accountId: targetId } : r
        );
      }

      this.store.accounts = this.store.accounts.filter((a) => a.id !== numId);
      this.saveStore();
      return { ok: true };
    }

    // --- Categories CRUD ---
    getCategories(type = 'all') {
      return this.store.categories
        .filter((c) => type === 'all' || c.type === type)
        .map((c) => ({ ...c }));
    }

    getCategoryById(id) {
      const cat = this.store.categories.find((c) => c.id === Number(id));
      return cat ? { ...cat } : null;
    }

    createCategory(input) {
      const name = String(input.name || '').trim();
      const type = input.type === 'income' ? 'income' : 'expense';
      const color = String(input.color || '#6366F1');
      const icon = ICONS[input.icon] ? input.icon : 'tag';
      const budgetLimit = type === 'expense' ? Math.max(0, Number(input.budgetLimit) || 0) : 0;

      if (!name) return { ok: false, error: 'Введите название категории' };
      if (this.store.categories.some((c) => c.type === type && c.name.toLowerCase() === name.toLowerCase())) {
        return { ok: false, error: 'Категория с таким названием уже существует' };
      }

      const rec = {
        id: this.store.nextCategoryId++,
        name: name.slice(0, 50),
        type,
        color,
        icon,
        budgetLimit: Math.round(budgetLimit * 100) / 100,
      };
      this.store.categories.push(rec);
      this.saveStore();
      return { ok: true, data: { ...rec } };
    }

    updateCategory(id, input) {
      const idx = this.store.categories.findIndex((c) => c.id === Number(id));
      if (idx === -1) return { ok: false, error: 'Категория не найдена' };
      const existing = this.store.categories[idx];
      const name = String(input.name || '').trim();
      const type = input.type === 'income' ? 'income' : 'expense';
      const hasLinked = this.store.transactions.some((t) => t.categoryId === existing.id);

      if (!name) return { ok: false, error: 'Введите название категории' };
      if (hasLinked && type !== existing.type) {
        return { ok: false, error: 'Нельзя сменить тип категории, пока в ней есть операции' };
      }
      if (this.store.categories.some((c) => c.id !== existing.id && c.type === type && c.name.toLowerCase() === name.toLowerCase())) {
        return { ok: false, error: 'Категория с таким названием уже существует' };
      }

      this.store.categories[idx] = {
        ...existing,
        name: name.slice(0, 50),
        type,
        color: String(input.color || existing.color),
        icon: ICONS[input.icon] ? input.icon : existing.icon,
        budgetLimit: type === 'expense' ? Math.max(0, Math.round((Number(input.budgetLimit) || 0) * 100) / 100) : 0,
      };
      this.saveStore();
      return { ok: true, data: { ...this.store.categories[idx] } };
    }

    deleteCategory(id, reassignToId = null) {
      const numId = Number(id);
      const existing = this.getCategoryById(numId);
      if (!existing) return { ok: false, error: 'Категория не найдена' };

      const linkedCount = this.store.transactions.filter((t) => t.categoryId === numId).length;
      const linkedRec = this.store.recurring.filter((r) => r.categoryId === numId).length;
      if (linkedCount + linkedRec > 0) {
        const targetId = Number(reassignToId);
        const target = this.getCategoryById(targetId);
        if (!target || target.id === numId || target.type !== existing.type) {
          return { ok: false, error: 'Выберите категорию того же типа для переноса записей' };
        }
        this.store.transactions = this.store.transactions.map((t) =>
          t.categoryId === numId ? { ...t, categoryId: targetId } : t
        );
        this.store.recurring = this.store.recurring.map((r) =>
          r.categoryId === numId ? { ...r, categoryId: targetId } : r
        );
      }

      this.store.categories = this.store.categories.filter((c) => c.id !== numId);
      this.saveStore();
      return { ok: true, movedCount: linkedCount };
    }

    // --- Transactions CRUD ---
    getTransactions(filters = {}) {
      const catMap = new Map(this.store.categories.map((c) => [c.id, c]));
      const accMap = new Map(this.store.accounts.map((a) => [a.id, a]));
      const search = String(filters.search || '').trim().toLowerCase();

      let list = this.store.transactions.filter((tx) => {
        if (filters.from && tx.occurredOn < filters.from) return false;
        if (filters.to && tx.occurredOn > filters.to) return false;
        if (filters.type && filters.type !== 'all' && tx.type !== filters.type) return false;
        if (filters.categoryId && filters.categoryId !== 'all' && tx.categoryId !== Number(filters.categoryId)) {
          return false;
        }
        if (filters.accountId && filters.accountId !== 'all') {
          const accNum = Number(filters.accountId);
          if (tx.accountId !== accNum && tx.toAccountId !== accNum) return false;
        }
        if (search) {
          const catName = (catMap.get(tx.categoryId)?.name || '').toLowerCase();
          const accName = (accMap.get(tx.accountId)?.name || '').toLowerCase();
          const toAccName = (accMap.get(tx.toAccountId)?.name || '').toLowerCase();
          const hay = `${tx.title} ${tx.note} ${catName} ${accName} ${toAccName}`.toLowerCase();
          if (!hay.includes(search)) return false;
        }
        return true;
      });

      const sortMode = filters.sort || 'date-desc';
      list = list.slice().sort((a, b) => {
        if (sortMode === 'date-asc') return a.occurredOn.localeCompare(b.occurredOn) || a.id - b.id;
        if (sortMode === 'amount-desc') return b.amount - a.amount || b.occurredOn.localeCompare(a.occurredOn);
        if (sortMode === 'amount-asc') return a.amount - b.amount || b.occurredOn.localeCompare(a.occurredOn);
        return b.occurredOn.localeCompare(a.occurredOn) || b.id - a.id;
      });

      return list.map((tx) => ({
        ...tx,
        category:
          tx.type === 'transfer'
            ? { name: 'Перевод', color: '#38BDF8', icon: 'wallet' }
            : catMap.get(tx.categoryId) || { name: 'Без категории', color: '#64748B', icon: 'tag' },
        account: accMap.get(tx.accountId) || { name: 'Счёт', color: '#64748B' },
        toAccount: tx.toAccountId ? accMap.get(tx.toAccountId) || { name: 'Счёт', color: '#64748B' } : null,
      }));
    }

    getTransactionById(id) {
      const tx = this.store.transactions.find((t) => t.id === Number(id));
      return tx ? { ...tx } : null;
    }

    validateTransaction(input) {
      const title = String(input.title || '').trim();
      const amount = Number(input.amount);
      const type = ['income', 'expense', 'transfer'].includes(input.type) ? input.type : '';
      const occurredOn = String(input.occurredOn || '').trim();
      const accountId = Number(input.accountId);
      const toAccountId = type === 'transfer' ? Number(input.toAccountId) : null;
      const categoryId = type === 'transfer' ? null : Number(input.categoryId);
      const note = String(input.note || '').trim().slice(0, 500);

      if (!title) return { ok: false, error: 'Укажите название операции' };
      if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: 'Сумма должна быть больше нуля' };
      if (!type) return { ok: false, error: 'Выберите корректный тип операции' };
      if (!/^\d{4}-\d{2}-\d{2}$/.test(occurredOn)) return { ok: false, error: 'Укажите корректную дату' };
      if (!this.getAccountById(accountId)) return { ok: false, error: 'Выберите счёт' };

      if (type === 'transfer') {
        if (!this.getAccountById(toAccountId)) return { ok: false, error: 'Выберите счёт зачисления' };
        if (accountId === toAccountId) return { ok: false, error: 'Счёт списания и зачисления должны различаться' };
      } else {
        const category = this.getCategoryById(categoryId);
        if (!category) return { ok: false, error: 'Выберите категорию' };
        if (category.type !== type) return { ok: false, error: 'Категория не соответствует типу операции' };
      }

      return {
        ok: true,
        data: {
          title: title.slice(0, 120),
          amount: Math.round(amount * 100) / 100,
          type,
          categoryId,
          accountId,
          toAccountId,
          occurredOn,
          note,
        },
      };
    }

    createTransaction(input) {
      const checked = this.validateTransaction(input);
      if (!checked.ok) return checked;

      const rec = {
        id: this.store.nextTransactionId++,
        ...checked.data,
        createdAt: new Date().toISOString(),
      };
      this.store.transactions.push(rec);
      this.saveStore();
      return { ok: true, data: { ...rec } };
    }

    updateTransaction(id, input) {
      const idx = this.store.transactions.findIndex((t) => t.id === Number(id));
      if (idx === -1) return { ok: false, error: 'Операция не найдена' };
      const checked = this.validateTransaction(input);
      if (!checked.ok) return checked;

      this.store.transactions[idx] = {
        ...this.store.transactions[idx],
        ...checked.data,
        updatedAt: new Date().toISOString(),
      };
      this.saveStore();
      return { ok: true, data: { ...this.store.transactions[idx] } };
    }

    deleteTransaction(id) {
      const idx = this.store.transactions.findIndex((t) => t.id === Number(id));
      if (idx === -1) return { ok: false, error: 'Операция не найдена' };
      const [removed] = this.store.transactions.splice(idx, 1);
      this.saveStore();
      return { ok: true, removed };
    }

    restoreTransaction(record) {
      if (!record || this.store.transactions.some((t) => t.id === record.id)) return;
      this.store.transactions.push({ ...record });
      this.saveStore();
    }

    bulkDeleteTransactions(ids) {
      const idSet = new Set(ids.map(Number));
      const before = this.store.transactions.length;
      this.store.transactions = this.store.transactions.filter((t) => !idSet.has(t.id));
      this.saveStore();
      return before - this.store.transactions.length;
    }

    // --- Recurring Templates CRUD ---
    getRecurring() {
      const catMap = new Map(this.store.categories.map((c) => [c.id, c]));
      const accMap = new Map(this.store.accounts.map((a) => [a.id, a]));
      return this.store.recurring
        .slice()
        .sort((a, b) => a.nextRunOn.localeCompare(b.nextRunOn))
        .map((r) => ({
          ...r,
          category: catMap.get(r.categoryId) || { name: 'Категория', color: '#64748B', icon: 'tag' },
          account: accMap.get(r.accountId) || { name: 'Счёт', color: '#64748B' },
        }));
    }

    getRecurringById(id) {
      const rec = this.store.recurring.find((r) => r.id === Number(id));
      return rec ? { ...rec } : null;
    }

    getDueRecurring() {
      const todayIso = toIsoDate(new Date());
      return this.getRecurring().filter((r) => r.active && r.nextRunOn <= todayIso);
    }

    validateRecurring(input) {
      const title = String(input.title || '').trim();
      const type = input.type === 'income' ? 'income' : 'expense';
      const amount = Number(input.amount);
      const categoryId = Number(input.categoryId);
      const accountId = Number(input.accountId);
      const frequency = FREQ_LABELS[input.frequency] ? input.frequency : 'monthly';
      const nextRunOn = String(input.nextRunOn || '').trim();
      const active = Boolean(input.active);

      if (!title) return { ok: false, error: 'Укажите название шаблона' };
      if (!Number.isFinite(amount) || amount <= 0) return { ok: false, error: 'Сумма должна быть больше нуля' };
      if (!/^\d{4}-\d{2}-\d{2}$/.test(nextRunOn)) return { ok: false, error: 'Укажите корректную дату' };
      const cat = this.getCategoryById(categoryId);
      if (!cat || cat.type !== type) return { ok: false, error: 'Выберите подходящую категорию' };
      if (!this.getAccountById(accountId)) return { ok: false, error: 'Выберите счёт' };

      return {
        ok: true,
        data: { title: title.slice(0, 100), type, amount: Math.round(amount * 100) / 100, categoryId, accountId, frequency, nextRunOn, active },
      };
    }

    createRecurring(input) {
      const checked = this.validateRecurring(input);
      if (!checked.ok) return checked;
      const rec = { id: this.store.nextRecurringId++, ...checked.data };
      this.store.recurring.push(rec);
      this.saveStore();
      return { ok: true, data: rec };
    }

    updateRecurring(id, input) {
      const idx = this.store.recurring.findIndex((r) => r.id === Number(id));
      if (idx === -1) return { ok: false, error: 'Шаблон не найден' };
      const checked = this.validateRecurring(input);
      if (!checked.ok) return checked;
      this.store.recurring[idx] = { ...this.store.recurring[idx], ...checked.data };
      this.saveStore();
      return { ok: true, data: { ...this.store.recurring[idx] } };
    }

    deleteRecurring(id) {
      this.store.recurring = this.store.recurring.filter((r) => r.id !== Number(id));
      this.saveStore();
    }

    executeRecurring(id, useTodayIfPast = false) {
      const idx = this.store.recurring.findIndex((r) => r.id === Number(id));
      if (idx === -1) return { ok: false };
      const tpl = this.store.recurring[idx];
      const todayIso = toIsoDate(new Date());
      const dateToUse = useTodayIfPast && tpl.nextRunOn < todayIso ? todayIso : tpl.nextRunOn;

      const created = this.createTransaction({
        title: tpl.title,
        amount: tpl.amount,
        type: tpl.type,
        categoryId: tpl.categoryId,
        accountId: tpl.accountId,
        occurredOn: dateToUse,
        note: 'Автоплатёж по шаблону',
      });

      if (!created.ok) return created;
      this.store.recurring[idx] = {
        ...tpl,
        nextRunOn: advanceRecurringDate(tpl.nextRunOn, tpl.frequency),
      };
      this.saveStore();
      return { ok: true, data: created.data };
    }

    executeAllDueRecurring() {
      const due = this.getDueRecurring();
      let count = 0;
      const todayIso = toIsoDate(new Date());
      for (const item of due) {
        let guard = 0;
        let current = this.getRecurringById(item.id);
        while (current && current.active && current.nextRunOn <= todayIso && guard < 12) {
          const res = this.executeRecurring(current.id, false);
          if (!res.ok) break;
          count += 1;
          guard += 1;
          current = this.getRecurringById(item.id);
        }
      }
      return count;
    }

    // --- Import JSON / CSV ---
    importJsonBackup(rawText, mode = 'merge') {
      let parsed;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return { ok: false, error: 'Не удалось разобрать JSON-файл' };
      }

      if (!parsed || !Array.isArray(parsed.transactions) || !Array.isArray(parsed.categories)) {
        return { ok: false, error: 'Файл не похож на резервную копию Iskander Tracker Ledger' };
      }

      if (mode === 'replace') {
        const accounts = Array.isArray(parsed.accounts) && parsed.accounts.length ? parsed.accounts : this.store.accounts;
        const maxAccId = Math.max(0, ...accounts.map((a) => Number(a.id) || 0));
        const maxCatId = Math.max(0, ...parsed.categories.map((c) => Number(c.id) || 0));
        const maxTxId = Math.max(0, ...parsed.transactions.map((t) => Number(t.id) || 0));
        const rec = Array.isArray(parsed.recurring) ? parsed.recurring : [];
        const maxRecId = Math.max(0, ...rec.map((r) => Number(r.id) || 0));

        this.saveStore({
          nextAccountId: maxAccId + 1,
          nextCategoryId: maxCatId + 1,
          nextTransactionId: maxTxId + 1,
          nextRecurringId: maxRecId + 1,
          accounts,
          categories: parsed.categories,
          transactions: parsed.transactions,
          recurring: rec,
          settings: { ...this.store.settings, ...(parsed.settings || {}) },
        });
        return { ok: true, imported: parsed.transactions.length };
      }

      // Merge mode: добавляем операции с привязкой категорий по имени
      const oldCatNameById = new Map(parsed.categories.map((c) => [c.id, c]));
      const defaultAccId = this.store.accounts[0].id;
      let imported = 0;

      for (const tx of parsed.transactions) {
        if (!['income', 'expense'].includes(tx.type)) continue;
        const srcCat = oldCatNameById.get(tx.categoryId);
        let targetCat = srcCat
          ? this.store.categories.find((c) => c.type === tx.type && c.name.toLowerCase() === srcCat.name.toLowerCase())
          : null;
        if (!targetCat) {
          const createdCat = this.createCategory({
            name: srcCat ? srcCat.name : tx.type === 'income' ? 'Импорт доходов' : 'Импорт расходов',
            type: tx.type,
            color: srcCat?.color || '#6366F1',
            icon: srcCat?.icon || 'tag',
            budgetLimit: srcCat?.budgetLimit || 0,
          });
          if (createdCat.ok) targetCat = createdCat.data;
          else targetCat = this.getCategories(tx.type)[0];
        }
        const res = this.createTransaction({
          title: tx.title || 'Импортированная операция',
          amount: tx.amount,
          type: tx.type,
          categoryId: targetCat.id,
          accountId: this.getAccountById(tx.accountId) ? tx.accountId : defaultAccId,
          occurredOn: tx.occurredOn,
          note: tx.note || '',
        });
        if (res.ok) imported += 1;
      }

      return { ok: true, imported };
    }

    importCsvTransactions(rawText, defaultAccountId) {
      const clean = String(rawText || '').replace(/^\uFEFF/, '').trim();
      if (!clean) return { ok: false, error: 'CSV-файл пустой' };

      const lines = clean.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) return { ok: false, error: 'В CSV-файле не найдены строки операций' };

      const delimiter = lines[0].includes(';') ? ';' : ',';
      const parseLine = (line) => {
        const out = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i += 1) {
          const ch = line[i];
          if (ch === '"') {
            if (inQuotes && line[i + 1] === '"') {
              cur += '"';
              i += 1;
            } else {
              inQuotes = !inQuotes;
            }
          } else if (ch === delimiter && !inQuotes) {
            out.push(cur.trim());
            cur = '';
          } else {
            cur += ch;
          }
        }
        out.push(cur.trim());
        return out;
      };

      const headers = parseLine(lines[0]).map((h) => h.toLowerCase());
      const findCol = (keywords, fallbackIdx) => {
        const idx = headers.findIndex((h) => keywords.some((kw) => h.includes(kw)));
        return idx !== -1 ? idx : fallbackIdx;
      };

      const idxDate = findCol(['дата', 'date'], 1);
      const idxType = findCol(['тип', 'type'], 2);
      const idxTitle = findCol(['назван', 'операц', 'title'], 3);
      const idxCat = findCol(['катег', 'category'], 4);
      const idxAcc = findCol(['счёт', 'счет', 'account'], 5);
      const idxAmt = findCol(['сумм', 'amount'], 6);
      const idxNote = findCol(['коммент', 'опис', 'note'], 7);

      let imported = 0;
      let skipped = 0;

      for (let i = 1; i < lines.length; i += 1) {
        const cols = parseLine(lines[i]);
        const rawDate = (cols[idxDate] || '').trim();
        let isoDate = rawDate;
        const ruMatch = rawDate.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
        if (ruMatch) isoDate = `${ruMatch[3]}-${ruMatch[2]}-${ruMatch[1]}`;

        const rawType = (cols[idxType] || '').toLowerCase();
        const type = rawType.includes('доход') || rawType === 'income' ? 'income' : 'expense';
        const title = cols[idxTitle] || 'Импорт из CSV';
        const catName = cols[idxCat] || (type === 'income' ? 'Доход' : 'Расход');
        const accName = (cols[idxAcc] || '').toLowerCase();
        const rawAmt = String(cols[idxAmt] || '').replace(/\s+/g, '').replace(',', '.');
        const amount = Number(rawAmt);
        const note = cols[idxNote] || '';

        if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate) || !Number.isFinite(amount) || amount <= 0) {
          skipped += 1;
          continue;
        }

        let cat = this.store.categories.find((c) => c.type === type && c.name.toLowerCase() === catName.toLowerCase());
        if (!cat) {
          const created = this.createCategory({ name: catName, type, color: PALETTE[(i + 2) % PALETTE.length], icon: 'tag', budgetLimit: 0 });
          cat = created.ok ? created.data : this.getCategories(type)[0];
        }

        const matchedAcc = this.store.accounts.find((a) => a.name.toLowerCase() === accName);
        const res = this.createTransaction({
          title,
          amount,
          type,
          categoryId: cat.id,
          accountId: matchedAcc ? matchedAcc.id : Number(defaultAccountId),
          occurredOn: isoDate,
          note,
        });
        if (res.ok) imported += 1;
        else skipped += 1;
      }

      return { ok: true, imported, skipped };
    }
  }

  // =========================================================================
  // 3. Analytics Engine
  // =========================================================================
  const AnalyticsService = {
    resolvePeriodRange(period, customFrom, customTo) {
      const today = new Date();
      today.setHours(12, 0, 0, 0);
      const todayIso = toIsoDate(today);

      if (period === 'all') {
        return { from: null, to: null, prevFrom: null, prevTo: null, granularity: 'month' };
      }

      if (period === 'custom') {
        const from = customFrom || todayIso;
        const to = customTo || todayIso;
        const start = parseIsoDate(from <= to ? from : to);
        const end = parseIsoDate(from <= to ? to : from);
        const diffDays = Math.max(1, Math.round((end - start) / 86400000) + 1);
        const prevEnd = new Date(start);
        prevEnd.setDate(prevEnd.getDate() - 1);
        const prevStart = new Date(prevEnd);
        prevStart.setDate(prevStart.getDate() - (diffDays - 1));
        return {
          from: toIsoDate(start),
          to: toIsoDate(end),
          prevFrom: toIsoDate(prevStart),
          prevTo: toIsoDate(prevEnd),
          granularity: diffDays <= 45 ? 'day' : 'month',
        };
      }

      if (period === '7d' || period === '30d') {
        const days = period === '7d' ? 7 : 30;
        const start = new Date(today);
        start.setDate(start.getDate() - (days - 1));
        const prevEnd = new Date(start);
        prevEnd.setDate(prevEnd.getDate() - 1);
        const prevStart = new Date(prevEnd);
        prevStart.setDate(prevStart.getDate() - (days - 1));
        return {
          from: toIsoDate(start),
          to: todayIso,
          prevFrom: toIsoDate(prevStart),
          prevTo: toIsoDate(prevEnd),
          granularity: 'day',
        };
      }

      if (period === 'month') {
        const start = new Date(today.getFullYear(), today.getMonth(), 1, 12, 0, 0, 0);
        const prevStart = new Date(today.getFullYear(), today.getMonth() - 1, 1, 12, 0, 0, 0);
        const prevEnd = new Date(today.getFullYear(), today.getMonth(), 0, 12, 0, 0, 0);
        return {
          from: toIsoDate(start),
          to: todayIso,
          prevFrom: toIsoDate(prevStart),
          prevTo: toIsoDate(prevEnd),
          granularity: 'day',
        };
      }

      const monthsCount = period === '1y' ? 12 : 6;
      const start = new Date(today.getFullYear(), today.getMonth() - (monthsCount - 1), 1, 12, 0, 0, 0);
      const prevStart = new Date(start.getFullYear(), start.getMonth() - monthsCount, 1, 12, 0, 0, 0);
      const prevEnd = new Date(start.getFullYear(), start.getMonth(), 0, 12, 0, 0, 0);
      return {
        from: toIsoDate(start),
        to: todayIso,
        prevFrom: toIsoDate(prevStart),
        prevTo: toIsoDate(prevEnd),
        granularity: 'month',
      };
    },

    summarize(transactions) {
      let income = 0;
      let expense = 0;
      let incomeCount = 0;
      let expenseCount = 0;
      for (const tx of transactions) {
        if (tx.type === 'income') {
          income += tx.amount;
          incomeCount += 1;
        } else if (tx.type === 'expense') {
          expense += tx.amount;
          expenseCount += 1;
        }
      }
      const net = income - expense;
      const savingsRate = income > 0 ? Math.round((net / income) * 1000) / 10 : 0;
      return {
        income,
        expense,
        net,
        savingsRate,
        incomeCount,
        expenseCount,
        avgIncome: incomeCount > 0 ? income / incomeCount : 0,
        avgExpense: expenseCount > 0 ? expense / expenseCount : 0,
      };
    },

    calcDeltaPct(current, previous) {
      if (!previous) return null;
      return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
    },

    buildTimeSeries(transactions, range) {
      const buckets = new Map();

      if (range.granularity === 'day' && range.from && range.to) {
        const cursor = parseIsoDate(range.from);
        const end = parseIsoDate(range.to);
        while (cursor <= end) {
          const key = toIsoDate(cursor);
          const label = `${String(cursor.getDate()).padStart(2, '0')}.${String(cursor.getMonth() + 1).padStart(2, '0')}`;
          buckets.set(key, { key, label, fullLabel: formatDisplayDate(key), income: 0, expense: 0, net: 0, cumulative: 0 });
          cursor.setDate(cursor.getDate() + 1);
        }
      } else if (range.from && range.to) {
        const start = parseIsoDate(range.from);
        const end = parseIsoDate(range.to);
        const cursor = new Date(start.getFullYear(), start.getMonth(), 1, 12, 0, 0, 0);
        const endMonth = new Date(end.getFullYear(), end.getMonth(), 1, 12, 0, 0, 0);
        while (cursor <= endMonth) {
          const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`;
          const label = `${MONTHS_RU[cursor.getMonth()]} ${String(cursor.getFullYear()).slice(-2)}`;
          buckets.set(key, {
            key,
            label,
            fullLabel: `${MONTHS_RU[cursor.getMonth()]} ${cursor.getFullYear()}`,
            income: 0,
            expense: 0,
            net: 0,
            cumulative: 0,
          });
          cursor.setMonth(cursor.getMonth() + 1);
        }
      }

      for (const tx of transactions) {
        if (tx.type === 'transfer') continue;
        const key = range.granularity === 'day' ? tx.occurredOn : tx.occurredOn.slice(0, 7);
        if (!buckets.has(key)) {
          if (range.granularity === 'day') {
            const dt = parseIsoDate(key);
            const label = `${String(dt.getDate()).padStart(2, '0')}.${String(dt.getMonth() + 1).padStart(2, '0')}`;
            buckets.set(key, { key, label, fullLabel: formatDisplayDate(key), income: 0, expense: 0, net: 0, cumulative: 0 });
          } else {
            const [y, m] = key.split('-').map(Number);
            buckets.set(key, {
              key,
              label: `${MONTHS_RU[(m || 1) - 1]} ${String(y).slice(-2)}`,
              fullLabel: `${MONTHS_RU[(m || 1) - 1]} ${y}`,
              income: 0,
              expense: 0,
              net: 0,
              cumulative: 0,
            });
          }
        }
        const entry = buckets.get(key);
        if (tx.type === 'income') entry.income += tx.amount;
        else if (tx.type === 'expense') entry.expense += tx.amount;
      }

      const series = Array.from(buckets.values()).sort((a, b) => a.key.localeCompare(b.key));
      let running = 0;
      for (const item of series) {
        item.net = item.income - item.expense;
        running += item.net;
        item.cumulative = running;
      }
      return series;
    },

    buildCategoryBreakdown(transactions, categories, type) {
      const catMap = new Map(categories.map((c) => [c.id, c]));
      const totals = new Map();
      let grandTotal = 0;

      for (const tx of transactions) {
        if (tx.type !== type) continue;
        grandTotal += tx.amount;
        const prev = totals.get(tx.categoryId) || { amount: 0, count: 0 };
        prev.amount += tx.amount;
        prev.count += 1;
        totals.set(tx.categoryId, prev);
      }

      const items = Array.from(totals.entries())
        .map(([categoryId, stat]) => {
          const cat = catMap.get(categoryId) || { name: 'Другое', color: '#64748B', icon: 'tag' };
          return {
            categoryId,
            name: cat.name,
            color: cat.color,
            icon: cat.icon,
            amount: stat.amount,
            count: stat.count,
            share: grandTotal > 0 ? Math.round((stat.amount / grandTotal) * 1000) / 10 : 0,
          };
        })
        .sort((a, b) => b.amount - a.amount);

      return { items, total: grandTotal };
    },

    buildMonthlyBudgetStatus(allTransactions, categories) {
      const now = new Date();
      const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const spentByCategory = new Map();
      let monthlyIncome = 0;
      let monthlyExpense = 0;

      for (const tx of allTransactions) {
        if (!tx.occurredOn.startsWith(monthPrefix)) continue;
        if (tx.type === 'income') monthlyIncome += tx.amount;
        else if (tx.type === 'expense') {
          monthlyExpense += tx.amount;
          spentByCategory.set(tx.categoryId, (spentByCategory.get(tx.categoryId) || 0) + tx.amount);
        }
      }

      const budgets = categories
        .filter((c) => c.type === 'expense' && c.budgetLimit > 0)
        .map((c) => {
          const spent = spentByCategory.get(c.id) || 0;
          const pct = Math.round((spent / c.budgetLimit) * 100);
          return {
            ...c,
            spent,
            pct,
            status: pct >= 100 ? 'over' : pct >= 75 ? 'warn' : 'ok',
          };
        })
        .sort((a, b) => b.pct - a.pct);

      return {
        budgets,
        monthlyIncome,
        monthlyExpense,
        monthlyNet: monthlyIncome - monthlyExpense,
        spentByCategory,
      };
    },
  };

  // =========================================================================
  // 4. Canvas API Chart (Динамика доходов и расходов) + SVG Donut Chart
  // =========================================================================
  const CanvasChartRenderer = {
    hitZones: [],
    hoveredIdx: -1,
    lastArgs: null,
    bound: false,

    getColors() {
      const cs = getComputedStyle(document.documentElement);
      const read = (name, fb) => cs.getPropertyValue(name).trim() || fb;
      return {
        border: read('--border', '#1e293b'),
        borderStrong: read('--border-strong', '#334155'),
        textMuted: read('--text-muted', '#94a3b8'),
        surface: read('--bg-surface', '#111827'),
        hoverBg: read('--accent-soft', 'rgba(99,102,241,0.16)'),
        income: read('--income', '#34d399'),
        expense: read('--expense', '#fb7185'),
        accent: read('--accent', '#6366f1'),
      };
    },

    drawRoundedTopRect(ctx, x, y, w, h, r) {
      if (h <= 0 || w <= 0) return;
      const rad = Math.min(r, w / 2, h);
      ctx.beginPath();
      ctx.moveTo(x, y + h);
      ctx.lineTo(x, y + rad);
      ctx.quadraticCurveTo(x, y, x + rad, y);
      ctx.lineTo(x + w - rad, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
      ctx.lineTo(x + w, y + h);
      ctx.closePath();
      ctx.fill();
    },

    render(canvas, emptyEl, tooltipEl, series, mode, currency) {
      this.lastArgs = { canvas, emptyEl, tooltipEl, series, mode, currency };
      const hasData = series.some((d) => d.income > 0 || d.expense > 0);
      if (!series.length || !hasData) {
        canvas.classList.add('hidden');
        emptyEl.classList.remove('hidden');
        tooltipEl.classList.add('hidden');
        this.hitZones = [];
        return;
      }

      canvas.classList.remove('hidden');
      emptyEl.classList.add('hidden');

      const rect = canvas.parentElement.getBoundingClientRect();
      const width = Math.max(220, Math.floor(rect.width));
      const height = Math.max(240, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      canvas.width = width * dpr;
      canvas.height = height * dpr;

      const ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const colors = this.getColors();
      const pad = { top: 18, right: 16, bottom: 34, left: 54 };
      const plotW = Math.max(40, width - pad.left - pad.right);
      const plotH = Math.max(40, height - pad.top - pad.bottom);

      if (!this.bound) {
        this.bindCanvasEvents(canvas, tooltipEl);
        this.bound = true;
      }

      if (mode === 'line') {
        this.drawLineMode(ctx, width, height, pad, plotW, plotH, series, colors);
      } else {
        this.drawBarsMode(ctx, width, height, pad, plotW, plotH, series, colors);
      }
    },

    drawBarsMode(ctx, width, height, pad, plotW, plotH, series, colors) {
      const rawMax = Math.max(100, ...series.map((d) => Math.max(d.income, d.expense)));
      const yMax = rawMax * 1.15;
      const ticks = 4;

      ctx.font = '500 11px Inter, sans-serif';
      ctx.textBaseline = 'middle';

      for (let i = 0; i <= ticks; i += 1) {
        const val = (yMax / ticks) * i;
        const y = Math.round(pad.top + plotH - (val / yMax) * plotH) + 0.5;
        ctx.save();
        ctx.strokeStyle = colors.border;
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(width - pad.right, y);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = colors.textMuted;
        ctx.textAlign = 'right';
        ctx.fillText(formatCompactAxis(val), pad.left - 8, y);
      }

      const stepW = plotW / series.length;
      const barGap = Math.min(6, stepW * 0.12);
      const barW = Math.max(4, Math.min(24, (stepW * 0.68 - barGap) / 2));
      const labelStep = Math.ceil(series.length / Math.max(4, Math.floor(plotW / 72)));
      this.hitZones = [];

      series.forEach((item, idx) => {
        const x0 = pad.left + stepW * idx;
        const cx = x0 + stepW / 2;
        this.hitZones.push({ x: x0, w: stepW, idx });

        if (this.hoveredIdx === idx) {
          ctx.fillStyle = colors.hoverBg;
          this.drawRoundedTopRect(ctx, x0 + 2, pad.top, stepW - 4, plotH, 6);
        }

        const incH = item.income > 0 ? Math.max(3, (item.income / yMax) * plotH) : 0;
        const expH = item.expense > 0 ? Math.max(3, (item.expense / yMax) * plotH) : 0;

        ctx.fillStyle = colors.income;
        this.drawRoundedTopRect(ctx, cx - barW - barGap / 2, pad.top + plotH - incH, barW, incH, 4);

        ctx.fillStyle = colors.expense;
        this.drawRoundedTopRect(ctx, cx + barGap / 2, pad.top + plotH - expH, barW, expH, 4);

        if (idx % labelStep === 0 || idx === series.length - 1) {
          ctx.fillStyle = colors.textMuted;
          ctx.textAlign = 'center';
          ctx.fillText(item.label, cx, height - 14);
        }
      });
    },

    drawLineMode(ctx, width, height, pad, plotW, plotH, series, colors) {
      const values = series.map((d) => d.cumulative);
      const minVal = Math.min(0, ...values);
      const maxVal = Math.max(0, ...values);
      const span = Math.max(100, maxVal - minVal);
      const pMin = minVal - span * 0.08;
      const pMax = maxVal + span * 0.12;
      const range = pMax - pMin || 1;
      const mapY = (v) => pad.top + plotH - ((v - pMin) / range) * plotH;

      ctx.font = '500 11px Inter, sans-serif';
      ctx.textBaseline = 'middle';

      for (let i = 0; i <= 4; i += 1) {
        const val = pMin + (range / 4) * i;
        const y = Math.round(mapY(val)) + 0.5;
        ctx.save();
        ctx.strokeStyle = colors.border;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(pad.left, y);
        ctx.lineTo(width - pad.right, y);
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = colors.textMuted;
        ctx.textAlign = 'right';
        ctx.fillText(formatCompactAxis(val), pad.left - 8, y);
      }

      const zeroY = mapY(0);
      ctx.strokeStyle = colors.borderStrong;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(pad.left, zeroY);
      ctx.lineTo(width - pad.right, zeroY);
      ctx.stroke();

      const stepW = plotW / Math.max(1, series.length);
      const pts = series.map((item, idx) => ({
        x: series.length === 1 ? pad.left + plotW / 2 : pad.left + stepW * idx + stepW / 2,
        y: mapY(item.cumulative),
        item,
        idx,
      }));

      this.hitZones = series.map((_, idx) => ({ x: pad.left + stepW * idx, w: stepW, idx }));

      if (this.hoveredIdx >= 0 && this.hoveredIdx < series.length) {
        const hz = this.hitZones[this.hoveredIdx];
        ctx.fillStyle = colors.hoverBg;
        this.drawRoundedTopRect(ctx, hz.x + 2, pad.top, hz.w - 4, plotH, 6);
      }

      const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
      grad.addColorStop(0, 'rgba(99, 102, 241, 0.34)');
      grad.addColorStop(1, 'rgba(99, 102, 241, 0.01)');

      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.lineTo(pts[pts.length - 1].x, zeroY);
      ctx.lineTo(pts[0].x, zeroY);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 2.6;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();

      const labelStep = Math.ceil(series.length / Math.max(4, Math.floor(plotW / 72)));
      pts.forEach((p, idx) => {
        const isHot = this.hoveredIdx === idx;
        ctx.beginPath();
        ctx.arc(p.x, p.y, isHot ? 5.5 : series.length > 20 ? 3 : 4, 0, Math.PI * 2);
        ctx.fillStyle = colors.surface;
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = colors.accent;
        ctx.stroke();

        if (idx % labelStep === 0 || idx === series.length - 1) {
          ctx.fillStyle = colors.textMuted;
          ctx.textAlign = 'center';
          ctx.fillText(p.item.label, p.x, height - 14);
        }
      });
    },

    bindCanvasEvents(canvas, tooltipEl) {
      canvas.addEventListener('mousemove', (e) => {
        if (!this.lastArgs || !this.hitZones.length) return;
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const found = this.hitZones.find((z) => x >= z.x && x <= z.x + z.w);
        const nextIdx = found ? found.idx : -1;

        if (nextIdx !== this.hoveredIdx) {
          this.hoveredIdx = nextIdx;
          const a = this.lastArgs;
          this.render(a.canvas, a.emptyEl, a.tooltipEl, a.series, a.mode, a.currency);
        }

        if (nextIdx === -1) {
          tooltipEl.classList.add('hidden');
          return;
        }

        const item = this.lastArgs.series[nextIdx];
        const currency = this.lastArgs.currency;
        tooltipEl.innerHTML = `
          <div class="tooltip-title">${escapeHtml(item.fullLabel)}</div>
          <div class="tooltip-row">
            <span class="tooltip-key"><i class="dot income"></i> Доходы</span>
            <strong class="text-income tabular">${escapeHtml(formatMoney(item.income, currency))}</strong>
          </div>
          <div class="tooltip-row">
            <span class="tooltip-key"><i class="dot expense"></i> Расходы</span>
            <strong class="text-expense tabular">${escapeHtml(formatMoney(item.expense, currency))}</strong>
          </div>
          <div class="tooltip-row">
            <span class="tooltip-key"><i class="dot balance"></i> Итог</span>
            <strong class="tabular">${escapeHtml(formatMoney(item.net, currency))}</strong>
          </div>
        `;
        tooltipEl.classList.remove('hidden');

        const tipRect = tooltipEl.getBoundingClientRect();
        const zone = this.hitZones[nextIdx];
        let left = zone.x + zone.w / 2 - tipRect.width / 2;
        left = Math.max(8, Math.min(rect.width - tipRect.width - 8, left));
        tooltipEl.style.left = `${left}px`;
        tooltipEl.style.top = '8px';
      });

      canvas.addEventListener('mouseleave', () => {
        if (this.hoveredIdx !== -1) {
          this.hoveredIdx = -1;
          if (this.lastArgs) {
            const a = this.lastArgs;
            this.render(a.canvas, a.emptyEl, a.tooltipEl, a.series, a.mode, a.currency);
          }
        }
        tooltipEl.classList.add('hidden');
      });

      const redraw = () => {
        if (this.lastArgs && !this.lastArgs.canvas.classList.contains('hidden')) {
          const a = this.lastArgs;
          this.render(a.canvas, a.emptyEl, a.tooltipEl, a.series, a.mode, a.currency);
        }
      };

      if (typeof ResizeObserver === 'function' && canvas.parentElement) {
        let timer = null;
        const ro = new ResizeObserver(() => {
          cancelAnimationFrame(timer);
          timer = requestAnimationFrame(redraw);
        });
        ro.observe(canvas.parentElement);
      } else {
        window.addEventListener('resize', redraw);
      }
    },
  };

  const SvgDonutRenderer = {
    render(donutEl, legendEl, breakdown, type, currency, onCategoryClick) {
      const { items, total } = breakdown;
      if (!items.length || total <= 0) {
        donutEl.innerHTML = `<div class="chart-empty" style="position:static"><span>Нет данных</span></div>`;
        legendEl.innerHTML = `<div class="chart-empty" style="position:static; height: 110px;"><span>Нет ${type === 'expense' ? 'расходов' : 'доходов'} за период.</span></div>`;
        return;
      }

      const size = 204;
      const cx = size / 2;
      const cy = size / 2;
      const r = 74;
      const circ = 2 * Math.PI * r;
      const gap = items.length > 1 ? 3.5 : 0;

      let offset = 0;
      let circlesSvg = '';
      items.forEach((item, idx) => {
        const rawLen = (item.amount / total) * circ;
        const dashLen = Math.max(2, rawLen - gap);
        circlesSvg += `
          <circle class="donut-slice" data-idx="${idx}" data-cat-id="${item.categoryId}"
            cx="${cx}" cy="${cy}" r="${r}" fill="transparent"
            stroke="${escapeHtml(item.color)}" stroke-width="25"
            stroke-dasharray="${dashLen.toFixed(2)} ${(circ - dashLen).toFixed(2)}"
            stroke-dashoffset="${(-offset).toFixed(2)}"
            transform="rotate(-90 ${cx} ${cy})" />
        `;
        offset += rawLen;
      });

      const defaultCaption = type === 'expense' ? 'Всего расходов' : 'Всего доходов';
      const formattedTotal = formatMoney(total, currency);

      donutEl.innerHTML = `
        <svg viewBox="0 0 ${size} ${size}" role="img" aria-label="${escapeHtml(defaultCaption)}">
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="transparent" stroke="var(--bg-subtle)" stroke-width="25" />
          ${circlesSvg}
        </svg>
        <div class="donut-center-label">
          <span class="donut-center-caption" id="donut-center-caption">${escapeHtml(defaultCaption)}</span>
          <span class="donut-center-value tabular" id="donut-center-value">${escapeHtml(formattedTotal)}</span>
        </div>
      `;

      legendEl.innerHTML = items
        .map(
          (item, idx) => `
          <button type="button" class="donut-legend-row" data-idx="${idx}" data-cat-id="${item.categoryId}">
            <span class="donut-legend-left">
              <span class="donut-color-dot" style="background:${escapeHtml(item.color)}"></span>
              <span class="donut-legend-name">${escapeHtml(item.name)}</span>
            </span>
            <span class="donut-legend-right">
              <span class="donut-share tabular">${item.share}%</span>
              <span class="donut-amount tabular">${escapeHtml(formatMoney(item.amount, currency))}</span>
            </span>
          </button>
        `
        )
        .join('');

      const slices = donutEl.querySelectorAll('.donut-slice');
      const rows = legendEl.querySelectorAll('.donut-legend-row');
      const captionEl = donutEl.querySelector('#donut-center-caption');
      const valueEl = donutEl.querySelector('#donut-center-value');

      const highlightIndex = (idx) => {
        if (idx === null) {
          slices.forEach((s) => {
            s.style.opacity = '1';
            s.setAttribute('stroke-width', '25');
          });
          rows.forEach((rEl) => rEl.classList.remove('is-active'));
          captionEl.textContent = defaultCaption;
          valueEl.textContent = formattedTotal;
          return;
        }
        const item = items[idx];
        slices.forEach((s, i) => {
          s.style.opacity = i === idx ? '1' : '0.35';
          s.setAttribute('stroke-width', i === idx ? '30' : '25');
        });
        rows.forEach((rEl, i) => rEl.classList.toggle('is-active', i === idx));
        captionEl.textContent = item.name;
        valueEl.textContent = formatMoney(item.amount, currency);
      };

      slices.forEach((s) => {
        const idx = Number(s.dataset.idx);
        const catId = Number(s.dataset.catId);
        s.addEventListener('mouseenter', () => highlightIndex(idx));
        s.addEventListener('mouseleave', () => highlightIndex(null));
        s.addEventListener('click', () => onCategoryClick(catId, type));
      });

      rows.forEach((row) => {
        const idx = Number(row.dataset.idx);
        const catId = Number(row.dataset.catId);
        row.addEventListener('mouseenter', () => highlightIndex(idx));
        row.addEventListener('mouseleave', () => highlightIndex(null));
        row.addEventListener('click', () => onCategoryClick(catId, type));
      });
    },
  };

  // =========================================================================
  // 5. Application Controller
  // =========================================================================
  const repo = new LedgerRepository();

  const VIEW_ORDER = ['dashboard', 'transactions', 'accounts', 'budgets', 'categories', 'recurring', 'settings'];

  const state = {
    activeView: 'dashboard',
    leaveTimer: null,
    enterTimer: null,
    period: '6m',
    customFrom: '',
    customTo: '',
    chartMode: 'bars',
    donutType: 'expense',
    txFilters: { type: 'all', categoryId: 'all', accountId: 'all', search: '', sort: 'date-desc' },
    selectedTxIds: new Set(),
    catFilterType: 'all',
    txFormType: 'expense',
    catFormType: 'expense',
    catFormColor: PALETTE[2],
    catFormIcon: 'tag',
    accFormColor: PALETTE[2],
    recFormType: 'expense',
    confirmAction: null,
  };

  const VIEW_META = {
    dashboard: { title: 'Финансовый дашборд', subtitle: 'Сводка ключевых показателей и графики доходов и расходов' },
    transactions: { title: 'Журнал операций', subtitle: 'Создание, поиск, фильтрация, редактирование и удаление (CRUD)' },
    accounts: { title: 'Счета и кошельки', subtitle: 'Управление картами, наличными и переводами между счетами' },
    budgets: { title: 'Бюджеты и цели', subtitle: 'Контроль месячных лимитов расходов и целей накопления' },
    categories: { title: 'Категории', subtitle: 'Настройка статей доходов, расходов, цветов и иконок' },
    recurring: { title: 'Автоплатежи', subtitle: 'Шаблоны для зарплаты, аренды и повторяющихся подписок' },
    settings: { title: 'Данные и настройки', subtitle: 'Валюта, тема оформления, экспорт, импорт и сброс базы' },
  };

  const $ = (id) => document.getElementById(id);

  const els = {
    appShell: $('app-shell'),
    sidebarBackdrop: $('sidebar-backdrop'),
    btnOpenSidebar: $('btn-open-sidebar'),
    btnCloseSidebar: $('btn-close-sidebar'),
    navItems: document.querySelectorAll('.nav-item[data-view]'),
    tabsBar: $('tabs-bar'),
    tabsIndicator: $('tabs-indicator'),
    tabBtns: document.querySelectorAll('.tab-btn[data-view]'),
    navTxCount: $('nav-tx-count'),
    navAccCount: $('nav-acc-count'),
    navRecCount: $('nav-rec-count'),
    tabTxCount: $('tab-tx-count'),
    tabAccCount: $('tab-acc-count'),
    tabRecCount: $('tab-rec-count'),
    sidebarTotalBalance: $('sidebar-total-balance'),
    sidebarWalletsMini: $('sidebar-wallets-mini'),
    btnExportCsv: $('btn-export-csv'),
    btnExportJson: $('btn-export-json'),
    btnResetDemo: $('btn-reset-demo'),
    pageTitle: $('page-title'),
    pageSubtitle: $('page-subtitle'),
    periodPills: document.querySelectorAll('.period-pill[data-period]'),
    customDates: $('custom-dates'),
    customFrom: $('custom-from'),
    customTo: $('custom-to'),
    selectCurrency: $('select-currency'),
    btnThemeToggle: $('btn-theme-toggle'),
    btnAddTransaction: $('btn-add-transaction'),
    dueBanner: $('due-recurring-banner'),
    dueBannerText: $('due-banner-text'),
    btnRunDueRecurring: $('btn-run-due-recurring'),
    views: {
      dashboard: $('view-dashboard'),
      transactions: $('view-transactions'),
      accounts: $('view-accounts'),
      budgets: $('view-budgets'),
      categories: $('view-categories'),
      recurring: $('view-recurring'),
      settings: $('view-settings'),
    },
    kpiNet: $('kpi-net'),
    kpiNetDelta: $('kpi-net-delta'),
    kpiNetSub: $('kpi-net-sub'),
    kpiIncome: $('kpi-income'),
    kpiIncomeDelta: $('kpi-income-delta'),
    kpiIncomeAvg: $('kpi-income-avg'),
    kpiExpense: $('kpi-expense'),
    kpiExpenseDelta: $('kpi-expense-delta'),
    kpiExpenseAvg: $('kpi-expense-avg'),
    kpiSavingsRate: $('kpi-savings-rate'),
    kpiGoalBar: $('kpi-goal-bar'),
    kpiSavingsSub: $('kpi-savings-sub'),
    btnEditGoal: $('btn-edit-goal'),
    chartModeBtns: document.querySelectorAll('[data-chart-mode]'),
    donutTypeBtns: document.querySelectorAll('[data-donut-type]'),
    cashflowCanvas: $('cashflow-canvas'),
    cashflowEmpty: $('cashflow-empty'),
    cashflowTooltip: $('cashflow-tooltip'),
    cashflowSubtitle: $('cashflow-subtitle'),
    donutChart: $('donut-chart'),
    donutLegend: $('donut-legend'),
    txTypeTabs: document.querySelectorAll('#tx-type-tabs .seg-btn'),
    txSearch: $('tx-search'),
    txFilterAccount: $('tx-filter-account'),
    txFilterCategory: $('tx-filter-category'),
    txSort: $('tx-sort'),
    txCountLabel: $('tx-count-label'),
    txSumIncome: $('tx-sum-income'),
    txSumExpense: $('tx-sum-expense'),
    txSumNet: $('tx-sum-net'),
    btnBulkDelete: $('btn-bulk-delete'),
    bulkCount: $('bulk-count'),
    btnClearFilters: $('btn-clear-filters'),
    txTable: $('tx-table'),
    txSelectAll: $('tx-select-all'),
    txTableBody: $('tx-table-body'),
    txEmptyState: $('tx-empty-state'),
    btnEmptyClear: $('btn-empty-clear'),
    btnEmptyAdd: $('btn-empty-add'),
    accountsGrid: $('accounts-grid'),
    btnAddAccount: $('btn-add-account'),
    btnQuickTransfer: $('btn-quick-transfer'),
    budgetsMonthSubtitle: $('budgets-month-subtitle'),
    budgetsTotalSpent: $('budgets-total-spent'),
    budgetsTotalLimit: $('budgets-total-limit'),
    budgetsTotalBar: $('budgets-total-bar'),
    budgetsRemainingText: $('budgets-remaining-text'),
    budgetsTotalPct: $('budgets-total-pct'),
    budgetsGoalSaved: $('budgets-goal-saved'),
    budgetsGoalTarget: $('budgets-goal-target'),
    budgetsGoalBar: $('budgets-goal-bar'),
    budgetsGoalStatus: $('budgets-goal-status'),
    budgetsGoalPct: $('budgets-goal-pct'),
    budgetsCardsGrid: $('budgets-cards-grid'),
    recurringGrid: $('recurring-grid'),
    btnAddRecurring: $('btn-add-recurring'),
    catTypeTabs: document.querySelectorAll('#cat-type-tabs .seg-btn'),
    btnAddCategory: $('btn-add-category'),
    categoriesGrid: $('categories-grid'),
    settingsCurrency: $('settings-currency'),
    settingsThemeBtns: document.querySelectorAll('[data-set-theme]'),
    formSettingsGoal: $('form-settings-goal'),
    settingsGoalInput: $('settings-goal-input'),
    formImport: $('form-import'),
    importFormError: $('import-form-error'),
    importFileInput: $('import-file-input'),
    importMode: $('import-mode'),
    importTargetAccount: $('import-target-account'),
    modalTx: $('modal-transaction'),
    modalTxTitle: $('modal-tx-title'),
    formTx: $('form-transaction'),
    txFormId: $('tx-form-id'),
    txFormTypeBtns: document.querySelectorAll('[data-tx-form-type]'),
    txFormError: $('tx-form-error'),
    txFormTitle: $('tx-form-title'),
    txFormAmount: $('tx-form-amount'),
    txFormCurrency: $('tx-form-currency'),
    txFormDate: $('tx-form-date'),
    txFormAccount: $('tx-form-account'),
    txLabelAccount: $('tx-label-account'),
    txFieldCategory: $('tx-field-category'),
    txFormCategory: $('tx-form-category'),
    txFieldToAccount: $('tx-field-to-account'),
    txFormToAccount: $('tx-form-to-account'),
    txFormNote: $('tx-form-note'),
    modalCat: $('modal-category'),
    modalCatTitle: $('modal-cat-title'),
    formCat: $('form-category'),
    catFormId: $('cat-form-id'),
    catFormTypeBtns: document.querySelectorAll('[data-cat-form-type]'),
    catFormError: $('cat-form-error'),
    catFormName: $('cat-form-name'),
    catBudgetField: $('cat-budget-field'),
    catFormBudget: $('cat-form-budget'),
    catColorSwatches: $('cat-color-swatches'),
    catIconPicker: $('cat-icon-picker'),
    modalAcc: $('modal-account'),
    modalAccTitle: $('modal-acc-title'),
    formAcc: $('form-account'),
    accFormId: $('acc-form-id'),
    accFormError: $('acc-form-error'),
    accFormName: $('acc-form-name'),
    accFormKind: $('acc-form-kind'),
    accFormInitial: $('acc-form-initial'),
    accColorSwatches: $('acc-color-swatches'),
    modalRec: $('modal-recurring'),
    modalRecTitle: $('modal-rec-title'),
    formRec: $('form-recurring'),
    recFormId: $('rec-form-id'),
    recFormTypeBtns: document.querySelectorAll('[data-rec-form-type]'),
    recFormError: $('rec-form-error'),
    recFormTitle: $('rec-form-title'),
    recFormAmount: $('rec-form-amount'),
    recFormFreq: $('rec-form-freq'),
    recFormCategory: $('rec-form-category'),
    recFormAccount: $('rec-form-account'),
    recFormNext: $('rec-form-next'),
    recFormActive: $('rec-form-active'),
    modalConfirm: $('modal-confirm'),
    confirmTitle: $('confirm-title'),
    confirmMessage: $('confirm-message'),
    confirmReassignWrap: $('confirm-reassign-wrap'),
    confirmReassignSelect: $('confirm-reassign-select'),
    btnConfirmAccept: $('btn-confirm-accept'),
    modalGoal: $('modal-goal'),
    formGoal: $('form-goal'),
    goalFormInput: $('goal-form-input'),
    toastContainer: $('toast-container'),
  };

  function showToast(message, undoRecord = null) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<span>${escapeHtml(message)}</span>`;

    if (undoRecord) {
      const undoBtn = document.createElement('button');
      undoBtn.type = 'button';
      undoBtn.className = 'toast-undo-btn';
      undoBtn.textContent = 'Отменить';
      undoBtn.addEventListener('click', () => {
        repo.restoreTransaction(undoRecord);
        toast.remove();
        renderAll();
        showToast('Операция восстановлена');
      });
      toast.appendChild(undoBtn);
    }

    els.toastContainer.appendChild(toast);
    setTimeout(() => toast.remove(), undoRecord ? 5200 : 3200);
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme === 'light' ? 'light' : 'dark');
  }

  function updateTabIndicator(viewName) {
    const activeBtn = Array.from(els.tabBtns).find((b) => b.dataset.view === viewName);
    if (!activeBtn || !els.tabsIndicator) return;
    els.tabsIndicator.style.width = `${activeBtn.offsetWidth}px`;
    els.tabsIndicator.style.transform = `translateX(${activeBtn.offsetLeft}px)`;
  }

  function clearTransitionClasses() {
    Object.values(els.views).forEach((sec) => {
      sec.classList.remove('is-entering-next', 'is-entering-prev', 'is-leaving-next', 'is-leaving-prev');
    });
  }

  function switchView(viewName, animate = true) {
    if (!els.views[viewName]) return;
    const prevView = state.activeView;
    els.appShell.classList.remove('sidebar-open');

    if (prevView === viewName && animate) {
      updateTabIndicator(viewName);
      return;
    }

    clearTimeout(state.leaveTimer);
    clearTimeout(state.enterTimer);
    clearTransitionClasses();

    const prevIdx = VIEW_ORDER.indexOf(prevView);
    const nextIdx = VIEW_ORDER.indexOf(viewName);
    const dir = nextIdx >= prevIdx ? 'next' : 'prev';

    const outgoing = els.views[prevView];
    const incoming = els.views[viewName];

    state.activeView = viewName;

    els.navItems.forEach((btn) => btn.classList.toggle('active', btn.dataset.view === viewName));
    els.tabBtns.forEach((btn) => {
      const isAct = btn.dataset.view === viewName;
      btn.classList.toggle('active', isAct);
      btn.setAttribute('aria-selected', String(isAct));
      if (isAct) {
        btn.scrollIntoView({ behavior: animate ? 'smooth' : 'auto', inline: 'nearest', block: 'nearest' });
      }
    });

    els.pageTitle.textContent = VIEW_META[viewName].title;
    els.pageSubtitle.textContent = VIEW_META[viewName].subtitle;

    if (animate && outgoing && outgoing !== incoming) {
      outgoing.classList.remove('active');
      outgoing.classList.add(`is-leaving-${dir}`);
      incoming.classList.add('active', `is-entering-${dir}`);

      state.leaveTimer = setTimeout(() => {
        outgoing.classList.remove(`is-leaving-${dir}`);
      }, 260);
      state.enterTimer = setTimeout(() => {
        incoming.classList.remove(`is-entering-${dir}`);
      }, 320);
    } else {
      Object.entries(els.views).forEach(([key, sec]) => sec.classList.toggle('active', key === viewName));
    }

    try {
      history.replaceState(null, '', `#${viewName}`);
    } catch {
      // Игнорируем в средах без истории
    }

    renderAll();
    requestAnimationFrame(() => updateTabIndicator(viewName));
  }

  function setDeltaBadge(el, deltaPct, invertGood = false) {
    el.className = 'delta-badge';
    if (deltaPct === null || deltaPct === undefined) {
      el.textContent = 'Нет базы';
      return;
    }
    const sign = deltaPct > 0 ? '+' : '';
    el.textContent = `${sign}${deltaPct}% к пред. периоду`;
    const isPos = invertGood ? deltaPct < 0 : deltaPct > 0;
    const isNeg = invertGood ? deltaPct > 0 : deltaPct < 0;
    if (isPos) el.classList.add('positive');
    else if (isNeg) el.classList.add('negative');
  }

  function renderSidebarSummary(allTx, accounts, recurring, settings) {
    const totalWallets = accounts.reduce((sum, a) => sum + a.balance, 0);
    const activeRecCount = recurring.filter((r) => r.active).length;

    els.navTxCount.textContent = String(allTx.length);
    els.navAccCount.textContent = String(accounts.length);
    els.navRecCount.textContent = String(activeRecCount);
    els.tabTxCount.textContent = String(allTx.length);
    els.tabAccCount.textContent = String(accounts.length);
    els.tabRecCount.textContent = String(activeRecCount);
    els.sidebarTotalBalance.textContent = formatMoney(totalWallets, settings.currency);

    els.sidebarWalletsMini.innerHTML = accounts
      .slice(0, 4)
      .map(
        (acc) => `
        <div class="wallet-mini-row">
          <span class="wallet-mini-name">
            <span class="wallet-dot" style="background:${escapeHtml(acc.color)}"></span>
            ${escapeHtml(acc.name)}
          </span>
          <strong class="tabular">${escapeHtml(formatMoney(acc.balance, settings.currency))}</strong>
        </div>
      `
      )
      .join('');
  }

  function renderDueBanner() {
    const due = repo.getDueRecurring();
    if (!due.length) {
      els.dueBanner.classList.add('hidden');
      return;
    }
    els.dueBannerText.textContent = `Запланированные автоплатежи готовы к проведению (${due.length})`;
    els.dueBanner.classList.remove('hidden');
  }

  function renderDashboard(periodTx, prevTx, categories, settings, range, monthlyStatus) {
    const curr = AnalyticsService.summarize(periodTx);
    const prev = prevTx ? AnalyticsService.summarize(prevTx) : null;

    els.kpiNet.textContent = formatMoney(curr.net, settings.currency);
    els.kpiNet.className = `kpi-value tabular ${curr.net >= 0 ? 'text-income' : 'text-expense'}`;
    els.kpiNetSub.textContent = curr.net >= 0 ? 'Профицит за период' : 'Дефицит за период';
    setDeltaBadge(els.kpiNetDelta, prev ? AnalyticsService.calcDeltaPct(curr.net, prev.net) : null);

    els.kpiIncome.textContent = formatMoney(curr.income, settings.currency);
    els.kpiIncomeAvg.textContent = `Ср. чек: ${formatMoney(curr.avgIncome, settings.currency)}`;
    setDeltaBadge(els.kpiIncomeDelta, prev ? AnalyticsService.calcDeltaPct(curr.income, prev.income) : null);

    els.kpiExpense.textContent = formatMoney(curr.expense, settings.currency);
    els.kpiExpenseAvg.textContent = `Ср. чек: ${formatMoney(curr.avgExpense, settings.currency)}`;
    setDeltaBadge(els.kpiExpenseDelta, prev ? AnalyticsService.calcDeltaPct(curr.expense, prev.expense) : null, true);

    const goal = Math.max(0, Number(settings.monthlySavingsGoal) || 0);
    const monthSaved = Math.max(0, monthlyStatus.monthlyNet);
    const goalPct = goal > 0 ? Math.min(100, Math.round((monthSaved / goal) * 100)) : 0;
    els.kpiSavingsRate.textContent = `${curr.savingsRate}%`;
    els.kpiGoalBar.style.width = `${goalPct}%`;
    els.kpiSavingsSub.textContent = `Цель мес.: ${formatMoney(monthSaved, settings.currency)} / ${formatMoney(goal, settings.currency)}`;

    const series = AnalyticsService.buildTimeSeries(periodTx, range);
    els.cashflowSubtitle.textContent =
      range.granularity === 'day' ? 'Группировка по дням · Canvas API' : 'Группировка по месяцам · Canvas API';
    CanvasChartRenderer.render(
      els.cashflowCanvas,
      els.cashflowEmpty,
      els.cashflowTooltip,
      series,
      state.chartMode,
      settings.currency
    );

    const breakdown = AnalyticsService.buildCategoryBreakdown(periodTx, categories, state.donutType);
    SvgDonutRenderer.render(els.donutChart, els.donutLegend, breakdown, state.donutType, settings.currency, (catId, type) => {
      state.txFilters.type = type;
      state.txFilters.categoryId = String(catId);
      switchView('transactions');
    });
  }

  function renderBudgetsView(categories, settings, monthlyStatus) {
    const now = new Date();
    els.budgetsMonthSubtitle.textContent = `${MONTHS_RU[now.getMonth()]} ${now.getFullYear()} · ${monthlyStatus.budgets.length} категорий с лимитом`;

    const totalLimit = monthlyStatus.budgets.reduce((s, b) => s + b.budgetLimit, 0);
    const totalLimitedSpent = monthlyStatus.budgets.reduce((s, b) => s + b.spent, 0);
    const totalPct = totalLimit > 0 ? Math.round((totalLimitedSpent / totalLimit) * 100) : 0;
    const diff = totalLimit - totalLimitedSpent;
    const totalStatus = totalPct >= 100 ? 'over' : totalPct >= 75 ? 'warn' : 'ok';

    els.budgetsTotalSpent.textContent = formatMoney(totalLimitedSpent, settings.currency);
    els.budgetsTotalLimit.textContent = `из ${formatMoney(totalLimit, settings.currency)} лимита`;
    els.budgetsTotalBar.style.width = `${Math.min(100, totalPct)}%`;
    els.budgetsTotalBar.className = `progress-fill`;
    els.budgetsRemainingText.textContent =
      diff >= 0 ? `Остаток лимита: ${formatMoney(diff, settings.currency)}` : `Превышение: ${formatMoney(Math.abs(diff), settings.currency)}`;
    els.budgetsTotalPct.textContent = `${totalPct}%`;
    els.budgetsTotalPct.className = `status-pill ${totalStatus} tabular`;

    const goal = Math.max(0, Number(settings.monthlySavingsGoal) || 0);
    const saved = Math.max(0, monthlyStatus.monthlyNet);
    const goalPct = goal > 0 ? Math.min(100, Math.round((saved / goal) * 100)) : 0;
    const goalLeft = Math.max(0, goal - saved);

    els.budgetsGoalSaved.textContent = formatMoney(saved, settings.currency);
    els.budgetsGoalTarget.textContent = `цель ${formatMoney(goal, settings.currency)}`;
    els.budgetsGoalBar.style.width = `${goalPct}%`;
    els.budgetsGoalStatus.textContent =
      goal === 0 ? 'Цель не задана' : goalLeft === 0 ? 'Цель месяца достигнута!' : `До цели осталось: ${formatMoney(goalLeft, settings.currency)}`;
    els.budgetsGoalPct.textContent = `${goalPct}%`;
    els.budgetsGoalPct.className = `status-pill ${goalPct >= 100 ? 'ok' : goalPct >= 50 ? 'warn' : 'ok'} tabular`;

    const expenseCats = categories.filter((c) => c.type === 'expense');
    els.budgetsCardsGrid.innerHTML = expenseCats
      .map((cat) => {
        const spent = monthlyStatus.spentByCategory.get(cat.id) || 0;
        const hasBudget = cat.budgetLimit > 0;
        const pct = hasBudget ? Math.round((spent / cat.budgetLimit) * 100) : 0;
        const status = pct >= 100 ? 'over' : pct >= 75 ? 'warn' : 'ok';
        const statusLabel = !hasBudget ? 'Без лимита' : status === 'over' ? 'Превышен' : status === 'warn' ? 'Близко к лимиту' : 'В норме';
        const rem = cat.budgetLimit - spent;

        return `
          <article class="category-card">
            <div class="category-card-head">
              <div class="category-card-title-wrap">
                <span class="cat-avatar" style="background:${escapeHtml(cat.color)}">${iconSvg(cat.icon)}</span>
                <div style="min-width:0">
                  <div class="category-card-name">${escapeHtml(cat.name)}</div>
                  <span class="status-pill ${hasBudget ? status : 'ok'}">${statusLabel}</span>
                </div>
              </div>
              <button type="button" class="btn btn-secondary btn-sm" data-edit-cat="${cat.id}">Лимит</button>
            </div>

            <div class="category-stats">
              <div>
                <div class="category-stat-label">Потрачено в месяце</div>
                <div class="category-stat-val tabular">${escapeHtml(formatMoney(spent, settings.currency))}</div>
              </div>
              <div>
                <div class="category-stat-label">Месячный лимит</div>
                <div class="category-stat-val tabular">${hasBudget ? escapeHtml(formatMoney(cat.budgetLimit, settings.currency)) : 'Не задан'}</div>
              </div>
            </div>

            ${
              hasBudget
                ? `<div>
                    <div class="budget-bar-track"><div class="budget-bar-fill ${status}" style="width:${Math.min(100, pct)}%"></div></div>
                    <div class="budget-status-row" style="margin-top:6px">
                      <span>${rem >= 0 ? `Осталось ${escapeHtml(formatMoney(rem, settings.currency))}` : `Перерасход ${escapeHtml(formatMoney(Math.abs(rem), settings.currency))}`}</span>
                      <strong class="tabular">${pct}%</strong>
                    </div>
                  </div>`
                : `<div class="kpi-subtext">Нажмите «Лимит», чтобы ограничить расходы по категории</div>`
            }
          </article>
        `;
      })
      .join('');
  }

  function renderSettingsView(accounts, settings) {
    els.settingsCurrency.value = settings.currency;
    els.settingsGoalInput.value = String(settings.monthlySavingsGoal || 0);
    els.settingsThemeBtns.forEach((btn) => btn.classList.toggle('active', btn.dataset.setTheme === settings.theme));

    const prevAcc = els.importTargetAccount.value;
    els.importTargetAccount.innerHTML = accounts.map((a) => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
    if (prevAcc && accounts.some((a) => String(a.id) === prevAcc)) {
      els.importTargetAccount.value = prevAcc;
    }
  }

  function syncTransactionFilterControls(accounts) {
    els.txTypeTabs.forEach((btn) => btn.classList.toggle('active', btn.dataset.txType === state.txFilters.type));
    els.txSearch.value = state.txFilters.search;
    els.txSort.value = state.txFilters.sort;

    els.txFilterAccount.innerHTML = ['<option value="all">Все счета</option>']
      .concat(accounts.map((a) => `<option value="${a.id}">${escapeHtml(a.name)}</option>`))
      .join('');
    els.txFilterAccount.value = accounts.some((a) => String(a.id) === String(state.txFilters.accountId))
      ? String(state.txFilters.accountId)
      : 'all';

    const catType = state.txFilters.type === 'transfer' ? 'all' : state.txFilters.type;
    const categories = repo.getCategories(catType);
    els.txFilterCategory.innerHTML = ['<option value="all">Все категории</option>']
      .concat(categories.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`))
      .join('');
    const catOk = categories.some((c) => String(c.id) === String(state.txFilters.categoryId));
    els.txFilterCategory.value = catOk ? String(state.txFilters.categoryId) : 'all';
    if (!catOk) state.txFilters.categoryId = 'all';
  }

  function renderTransactionsView(range, accounts, settings) {
    syncTransactionFilterControls(accounts);

    const filtered = repo.getTransactions({
      from: range.from,
      to: range.to,
      type: state.txFilters.type,
      categoryId: state.txFilters.categoryId,
      accountId: state.txFilters.accountId,
      search: state.txFilters.search,
      sort: state.txFilters.sort,
    });

    const sum = AnalyticsService.summarize(filtered);
    els.txCountLabel.textContent = String(filtered.length);
    els.txSumIncome.textContent = formatMoney(sum.income, settings.currency);
    els.txSumExpense.textContent = formatMoney(sum.expense, settings.currency);
    els.txSumNet.textContent = formatMoney(sum.net, settings.currency);
    els.txSumNet.className = `tabular ${sum.net >= 0 ? 'text-income' : 'text-expense'}`;

    const hasFilters =
      state.txFilters.type !== 'all' ||
      state.txFilters.categoryId !== 'all' ||
      state.txFilters.accountId !== 'all' ||
      state.txFilters.search.trim() !== '';
    els.btnClearFilters.classList.toggle('hidden', !hasFilters);

    const visibleIds = new Set(filtered.map((t) => t.id));
    state.selectedTxIds.forEach((id) => {
      if (!visibleIds.has(id)) state.selectedTxIds.delete(id);
    });
    updateBulkControls(filtered.length);

    if (!filtered.length) {
      els.txTable.classList.add('hidden');
      els.txEmptyState.classList.remove('hidden');
      els.txTableBody.innerHTML = '';
      return;
    }

    els.txTable.classList.remove('hidden');
    els.txEmptyState.classList.add('hidden');

    els.txTableBody.innerHTML = filtered
      .map((tx) => {
        const checked = state.selectedTxIds.has(tx.id) ? 'checked' : '';
        const sign = tx.type === 'income' ? '+' : tx.type === 'expense' ? '−' : '⇄ ';
        const amtClass = tx.type === 'income' ? 'text-income' : tx.type === 'expense' ? 'text-expense' : 'text-transfer';
        const routeCol =
          tx.type === 'transfer'
            ? `<span class="cat-pill"><span class="cat-pill-dot" style="background:var(--transfer)"></span><span>${escapeHtml(tx.account.name)} → ${escapeHtml(tx.toAccount?.name || '')}</span></span>`
            : `<span class="cat-pill"><span class="cat-pill-dot" style="background:${escapeHtml(tx.category.color)}"></span><span>${escapeHtml(tx.category.name)}</span></span>`;

        return `
          <tr>
            <td class="col-check"><input type="checkbox" class="tx-row-check" data-tx-id="${tx.id}" ${checked} /></td>
            <td class="tabular">${escapeHtml(formatDisplayDate(tx.occurredOn))}</td>
            <td>
              <div class="tx-title-cell">
                <span class="tx-title-main">${escapeHtml(tx.title)}</span>
                ${tx.note ? `<span class="tx-note-sub">${escapeHtml(tx.note)}</span>` : ''}
              </div>
            </td>
            <td>${routeCol}</td>
            <td><span class="payment-tag">${escapeHtml(tx.account.name)}</span></td>
            <td class="text-right tx-amount tabular ${amtClass}">${sign}${escapeHtml(formatMoney(tx.amount, settings.currency))}</td>
            <td class="text-right">
              <div class="row-actions">
                <button type="button" class="mini-action-btn" data-edit-tx="${tx.id}" title="Редактировать">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2 2 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                </button>
                <button type="button" class="mini-action-btn delete" data-delete-tx="${tx.id}" title="Удалить">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>
                </button>
              </div>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  function updateBulkControls(visibleCount) {
    const count = state.selectedTxIds.size;
    els.bulkCount.textContent = String(count);
    els.btnBulkDelete.classList.toggle('hidden', count === 0);
    els.txSelectAll.checked = visibleCount > 0 && count === visibleCount;
    els.txSelectAll.indeterminate = count > 0 && count < visibleCount;
  }

  function renderAccountsView(accounts, settings) {
    els.accountsGrid.innerHTML = accounts
      .map(
        (acc) => `
        <article class="category-card">
          <div class="category-card-head">
            <div class="category-card-title-wrap">
              <span class="cat-avatar" style="background:${escapeHtml(acc.color)}">${iconSvg('wallet')}</span>
              <div style="min-width:0">
                <div class="category-card-name">${escapeHtml(acc.name)}</div>
                <span class="category-type-badge transfer">${escapeHtml(ACCOUNT_KINDS[acc.kind] || 'Счёт')}</span>
              </div>
            </div>
            <div class="row-actions">
              <button type="button" class="mini-action-btn" data-edit-acc="${acc.id}" title="Редактировать">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2 2 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
              </button>
              <button type="button" class="mini-action-btn delete" data-delete-acc="${acc.id}" title="Удалить">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>
              </button>
            </div>
          </div>

          <div class="wallet-balance-big tabular ${acc.balance >= 0 ? '' : 'text-expense'}">
            ${escapeHtml(formatMoney(acc.balance, settings.currency))}
          </div>

          <div class="category-stats">
            <div>
              <div class="category-stat-label">Начальный остаток</div>
              <div class="category-stat-val tabular">${escapeHtml(formatMoney(acc.initialBalance, settings.currency))}</div>
            </div>
            <div>
              <div class="category-stat-label">Операций</div>
              <div class="category-stat-val tabular">${acc.txCount}</div>
            </div>
          </div>
        </article>
      `
      )
      .join('');
  }

  function renderRecurringView(recurring, settings) {
    if (!recurring.length) {
      els.recurringGrid.innerHTML = `<div class="card empty-state" style="grid-column:1/-1"><h3>Шаблонов пока нет</h3><p>Создайте шаблон для зарплаты, аренды или подписок.</p></div>`;
      return;
    }
    const todayIso = toIsoDate(new Date());
    els.recurringGrid.innerHTML = recurring
      .map((r) => {
        const isDue = r.active && r.nextRunOn <= todayIso;
        const amtClass = r.type === 'income' ? 'text-income' : 'text-expense';
        const sign = r.type === 'income' ? '+' : '−';
        return `
          <article class="category-card">
            <div class="category-card-head">
              <div class="category-card-title-wrap">
                <span class="cat-avatar" style="background:${escapeHtml(r.category.color)}">${iconSvg(r.category.icon)}</span>
                <div style="min-width:0">
                  <div class="category-card-name">${escapeHtml(r.title)}</div>
                  <span class="category-type-badge ${r.type}">${escapeHtml(FREQ_LABELS[r.frequency] || 'Ежемесячно')} · ${r.active ? 'Активен' : 'Пауза'}</span>
                </div>
              </div>
              <div class="row-actions">
                <button type="button" class="mini-action-btn" data-edit-rec="${r.id}" title="Редактировать">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2 2 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                </button>
                <button type="button" class="mini-action-btn delete" data-delete-rec="${r.id}" title="Удалить">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>
                </button>
              </div>
            </div>

            <div class="category-stats">
              <div>
                <div class="category-stat-label">Сумма</div>
                <div class="category-stat-val tabular ${amtClass}">${sign}${escapeHtml(formatMoney(r.amount, settings.currency))}</div>
              </div>
              <div>
                <div class="category-stat-label">Следующая дата</div>
                <div class="category-stat-val tabular">${escapeHtml(formatDisplayDate(r.nextRunOn))}</div>
              </div>
            </div>

            <div class="budget-status-row">
              <span>${escapeHtml(r.category.name)} · ${escapeHtml(r.account.name)}</span>
              <button type="button" class="btn btn-sm ${isDue ? 'btn-primary' : 'btn-secondary'}" data-run-rec="${r.id}">
                Провести сейчас
              </button>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderCategoriesView(allTx, periodTx, categories, settings, monthlyStatus) {
    els.catTypeTabs.forEach((btn) => btn.classList.toggle('active', btn.dataset.catType === state.catFilterType));
    const list = categories.filter((c) => state.catFilterType === 'all' || c.type === state.catFilterType);

    els.categoriesGrid.innerHTML = list
      .map((cat) => {
        const periodTotal = periodTx.filter((t) => t.categoryId === cat.id).reduce((s, t) => s + t.amount, 0);
        const totalCount = allTx.filter((t) => t.categoryId === cat.id).length;
        const monthSpent = monthlyStatus.spentByCategory.get(cat.id) || 0;
        const hasBudget = cat.type === 'expense' && cat.budgetLimit > 0;
        const pct = hasBudget ? Math.round((monthSpent / cat.budgetLimit) * 100) : 0;
        const status = pct >= 100 ? 'over' : pct >= 75 ? 'warn' : 'ok';

        return `
          <article class="category-card">
            <div class="category-card-head">
              <div class="category-card-title-wrap">
                <span class="cat-avatar" style="background:${escapeHtml(cat.color)}">${iconSvg(cat.icon)}</span>
                <div style="min-width:0">
                  <div class="category-card-name">${escapeHtml(cat.name)}</div>
                  <span class="category-type-badge ${cat.type}">${cat.type === 'income' ? 'Доход' : 'Расход'}</span>
                </div>
              </div>
              <div class="row-actions">
                <button type="button" class="mini-action-btn" data-edit-cat="${cat.id}" title="Редактировать">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9M16.5 3.5a2 2 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                </button>
                <button type="button" class="mini-action-btn delete" data-delete-cat="${cat.id}" title="Удалить">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/></svg>
                </button>
              </div>
            </div>

            <div class="category-stats">
              <div>
                <div class="category-stat-label">Сумма за период</div>
                <div class="category-stat-val tabular">${escapeHtml(formatMoney(periodTotal, settings.currency))}</div>
              </div>
              <div>
                <div class="category-stat-label">Операций</div>
                <div class="category-stat-val tabular">${totalCount}</div>
              </div>
            </div>

            ${
              cat.type === 'expense'
                ? hasBudget
                  ? `<div>
                      <div class="budget-status-row" style="margin-bottom:6px">
                        <span>Лимит мес.: <strong class="tabular">${escapeHtml(formatMoney(cat.budgetLimit, settings.currency))}</strong></span>
                        <span class="status-pill ${status} tabular">${pct}%</span>
                      </div>
                      <div class="budget-bar-track"><div class="budget-bar-fill ${status}" style="width:${Math.min(100, pct)}%"></div></div>
                    </div>`
                  : `<div class="kpi-subtext">Месячный лимит не установлен</div>`
                : `<div class="kpi-subtext">Статья поступлений</div>`
            }
          </article>
        `;
      })
      .join('');
  }

  function renderAll() {
    const settings = repo.getSettings();
    applyTheme(settings.theme);
    els.selectCurrency.value = settings.currency;
    els.txFormCurrency.textContent = (CURRENCIES[settings.currency] || CURRENCIES.RUB).symbol;

    const range = AnalyticsService.resolvePeriodRange(state.period, state.customFrom, state.customTo);
    const allTx = repo.getTransactions({ sort: 'date-desc' });
    const periodTx = repo.getTransactions({ from: range.from, to: range.to, sort: 'date-desc' });
    const prevTx = range.prevFrom && range.prevTo ? repo.getTransactions({ from: range.prevFrom, to: range.prevTo }) : null;
    const categories = repo.getCategories('all');
    const accounts = repo.getAccountsWithBalances();
    const recurring = repo.getRecurring();
    const monthlyStatus = AnalyticsService.buildMonthlyBudgetStatus(allTx, categories);

    renderSidebarSummary(allTx, accounts, recurring, settings);
    renderDueBanner();

    if (state.activeView === 'dashboard') {
      renderDashboard(periodTx, prevTx, categories, settings, range, monthlyStatus);
    } else if (state.activeView === 'transactions') {
      renderTransactionsView(range, accounts, settings);
    } else if (state.activeView === 'accounts') {
      renderAccountsView(accounts, settings);
    } else if (state.activeView === 'budgets') {
      renderBudgetsView(categories, settings, monthlyStatus);
    } else if (state.activeView === 'categories') {
      renderCategoriesView(allTx, periodTx, categories, settings, monthlyStatus);
    } else if (state.activeView === 'recurring') {
      renderRecurringView(recurring, settings);
    } else if (state.activeView === 'settings') {
      renderSettingsView(accounts, settings);
    }
  }

  // =========================================================================
  // Modals & CRUD Handlers
  // =========================================================================
  function openModal(el) {
    el.classList.remove('hidden');
  }

  function closeModal(el) {
    el.classList.add('hidden');
  }

  function populateAccountSelect(selectEl, selectedId = null) {
    const accounts = repo.getAccountsWithBalances();
    selectEl.innerHTML = accounts.map((a) => `<option value="${a.id}">${escapeHtml(a.name)}</option>`).join('');
    if (selectedId && accounts.some((a) => a.id === Number(selectedId))) {
      selectEl.value = String(selectedId);
    }
  }

  function setTxFormType(type, selectedCatId = null) {
    state.txFormType = ['income', 'expense', 'transfer'].includes(type) ? type : 'expense';
    els.txFormTypeBtns.forEach((b) => b.classList.toggle('active', b.dataset.txFormType === state.txFormType));

    const isTransfer = state.txFormType === 'transfer';
    els.txFieldCategory.classList.toggle('hidden', isTransfer);
    els.txFieldToAccount.classList.toggle('hidden', !isTransfer);
    els.txLabelAccount.textContent = isTransfer ? 'Со счёта *' : 'Счёт *';

    if (!isTransfer) {
      const cats = repo.getCategories(state.txFormType);
      els.txFormCategory.innerHTML = cats.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
      if (selectedCatId && cats.some((c) => c.id === Number(selectedCatId))) {
        els.txFormCategory.value = String(selectedCatId);
      }
    }
  }

  function openTransactionModal(txId = null, presetType = 'expense') {
    els.txFormError.classList.add('hidden');
    const accounts = repo.getAccountsWithBalances();
    populateAccountSelect(els.txFormAccount);
    populateAccountSelect(els.txFormToAccount, accounts[1]?.id || accounts[0]?.id);

    if (txId) {
      const tx = repo.getTransactionById(txId);
      if (!tx) return;
      els.modalTxTitle.textContent = 'Редактировать операцию';
      els.txFormId.value = String(tx.id);
      setTxFormType(tx.type, tx.categoryId);
      els.txFormTitle.value = tx.title;
      els.txFormAmount.value = String(tx.amount);
      els.txFormDate.value = tx.occurredOn;
      els.txFormAccount.value = String(tx.accountId);
      if (tx.toAccountId) els.txFormToAccount.value = String(tx.toAccountId);
      els.txFormNote.value = tx.note || '';
    } else {
      els.modalTxTitle.textContent = 'Новая операция';
      els.txFormId.value = '';
      setTxFormType(presetType);
      els.txFormTitle.value = presetType === 'transfer' ? 'Перевод между счетами' : '';
      els.txFormAmount.value = '';
      els.txFormDate.value = toIsoDate(new Date());
      els.txFormNote.value = '';
    }
    openModal(els.modalTx);
    setTimeout(() => els.txFormTitle.focus(), 40);
  }

  function renderCategoryPickers() {
    els.catColorSwatches.innerHTML = PALETTE.map(
      (hex) =>
        `<button type="button" class="swatch-btn ${state.catFormColor === hex ? 'active' : ''}" data-pick-color="${hex}" style="background:${hex}"></button>`
    ).join('');
    els.catIconPicker.innerHTML = Object.keys(ICONS)
      .map(
        (key) =>
          `<button type="button" class="icon-pick-btn ${state.catFormIcon === key ? 'active' : ''}" data-pick-icon="${key}">${iconSvg(key)}</button>`
      )
      .join('');
  }

  function setCatFormType(type) {
    state.catFormType = type === 'income' ? 'income' : 'expense';
    els.catFormTypeBtns.forEach((b) => b.classList.toggle('active', b.dataset.catFormType === state.catFormType));
    els.catBudgetField.classList.toggle('hidden', state.catFormType === 'income');
  }

  function openCategoryModal(catId = null) {
    els.catFormError.classList.add('hidden');
    if (catId) {
      const cat = repo.getCategoryById(catId);
      if (!cat) return;
      els.modalCatTitle.textContent = 'Редактировать категорию';
      els.catFormId.value = String(cat.id);
      setCatFormType(cat.type);
      els.catFormName.value = cat.name;
      els.catFormBudget.value = String(cat.budgetLimit || 0);
      state.catFormColor = cat.color;
      state.catFormIcon = cat.icon;
    } else {
      els.modalCatTitle.textContent = 'Новая категория';
      els.catFormId.value = '';
      setCatFormType(state.catFilterType === 'income' ? 'income' : 'expense');
      els.catFormName.value = '';
      els.catFormBudget.value = '0';
      state.catFormColor = PALETTE[2];
      state.catFormIcon = 'tag';
    }
    renderCategoryPickers();
    openModal(els.modalCat);
    setTimeout(() => els.catFormName.focus(), 40);
  }

  function renderAccountSwatches() {
    els.accColorSwatches.innerHTML = PALETTE.map(
      (hex) =>
        `<button type="button" class="swatch-btn ${state.accFormColor === hex ? 'active' : ''}" data-pick-acc-color="${hex}" style="background:${hex}"></button>`
    ).join('');
  }

  function openAccountModal(accId = null) {
    els.accFormError.classList.add('hidden');
    if (accId) {
      const acc = repo.getAccountById(accId);
      if (!acc) return;
      els.modalAccTitle.textContent = 'Редактировать счёт';
      els.accFormId.value = String(acc.id);
      els.accFormName.value = acc.name;
      els.accFormKind.value = acc.kind;
      els.accFormInitial.value = String(acc.initialBalance);
      state.accFormColor = acc.color;
    } else {
      els.modalAccTitle.textContent = 'Новый счёт';
      els.accFormId.value = '';
      els.accFormName.value = '';
      els.accFormKind.value = 'card';
      els.accFormInitial.value = '0';
      state.accFormColor = PALETTE[1];
    }
    renderAccountSwatches();
    openModal(els.modalAcc);
    setTimeout(() => els.accFormName.focus(), 40);
  }

  function setRecFormType(type, selectedCatId = null) {
    state.recFormType = type === 'income' ? 'income' : 'expense';
    els.recFormTypeBtns.forEach((b) => b.classList.toggle('active', b.dataset.recFormType === state.recFormType));
    const cats = repo.getCategories(state.recFormType);
    els.recFormCategory.innerHTML = cats.map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    if (selectedCatId && cats.some((c) => c.id === Number(selectedCatId))) {
      els.recFormCategory.value = String(selectedCatId);
    }
  }

  function openRecurringModal(recId = null) {
    els.recFormError.classList.add('hidden');
    populateAccountSelect(els.recFormAccount);
    if (recId) {
      const rec = repo.getRecurringById(recId);
      if (!rec) return;
      els.modalRecTitle.textContent = 'Редактировать автоплатёж';
      els.recFormId.value = String(rec.id);
      setRecFormType(rec.type, rec.categoryId);
      els.recFormTitle.value = rec.title;
      els.recFormAmount.value = String(rec.amount);
      els.recFormFreq.value = rec.frequency;
      els.recFormAccount.value = String(rec.accountId);
      els.recFormNext.value = rec.nextRunOn;
      els.recFormActive.value = rec.active ? '1' : '0';
    } else {
      els.modalRecTitle.textContent = 'Новый автоплатёж';
      els.recFormId.value = '';
      setRecFormType('expense');
      els.recFormTitle.value = '';
      els.recFormAmount.value = '';
      els.recFormFreq.value = 'monthly';
      els.recFormNext.value = toIsoDate(new Date());
      els.recFormActive.value = '1';
    }
    openModal(els.modalRec);
    setTimeout(() => els.recFormTitle.focus(), 40);
  }

  function openConfirmModal({ title, message, acceptLabel = 'Удалить', reassignOptions = null, onAccept }) {
    els.confirmTitle.textContent = title;
    els.confirmMessage.textContent = message;
    els.btnConfirmAccept.textContent = acceptLabel;
    if (reassignOptions && reassignOptions.length) {
      els.confirmReassignWrap.classList.remove('hidden');
      els.confirmReassignSelect.innerHTML = reassignOptions
        .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`)
        .join('');
    } else {
      els.confirmReassignWrap.classList.add('hidden');
      els.confirmReassignSelect.innerHTML = '';
    }
    state.confirmAction = onAccept;
    openModal(els.modalConfirm);
  }

  function exportCsv() {
    const range = AnalyticsService.resolvePeriodRange(state.period, state.customFrom, state.customTo);
    const list = repo.getTransactions({
      from: range.from,
      to: range.to,
      type: state.activeView === 'transactions' ? state.txFilters.type : 'all',
      categoryId: state.activeView === 'transactions' ? state.txFilters.categoryId : 'all',
      accountId: state.activeView === 'transactions' ? state.txFilters.accountId : 'all',
      search: state.activeView === 'transactions' ? state.txFilters.search : '',
      sort: 'date-desc',
    });
    if (!list.length) return showToast('Нет операций для экспорта');

    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = ['ID', 'Дата', 'Тип', 'Название', 'Категория', 'Счёт', 'Сумма', 'Комментарий'];
    const rows = list.map((tx) =>
      [
        tx.id,
        tx.occurredOn,
        tx.type === 'income' ? 'Доход' : tx.type === 'expense' ? 'Расход' : 'Перевод',
        tx.title,
        tx.category.name,
        tx.type === 'transfer' ? `${tx.account.name} -> ${tx.toAccount?.name || ''}` : tx.account.name,
        tx.amount,
        tx.note,
      ]
        .map(esc)
        .join(';')
    );

    const blob = new Blob(['\uFEFF' + [header.map(esc).join(';'), ...rows].join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `iskander-tracker-ledger-${toIsoDate(new Date())}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`Экспортировано операций: ${list.length}`);
  }

  function exportJsonBackup() {
    const blob = new Blob([JSON.stringify(repo.store, null, 2)], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `iskander-tracker-ledger-backup-${toIsoDate(new Date())}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('Резервная копия JSON сохранена');
  }

  // =========================================================================
  // Event Binding
  // =========================================================================
  function bindEvents() {
    els.btnOpenSidebar.addEventListener('click', () => els.appShell.classList.add('sidebar-open'));
    els.btnCloseSidebar.addEventListener('click', () => els.appShell.classList.remove('sidebar-open'));
    els.sidebarBackdrop.addEventListener('click', () => els.appShell.classList.remove('sidebar-open'));

    els.navItems.forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.view)));
    els.tabBtns.forEach((btn) => btn.addEventListener('click', () => switchView(btn.dataset.view)));
    document.querySelectorAll('[data-goto-view]').forEach((btn) =>
      btn.addEventListener('click', () => switchView(btn.dataset.gotoView))
    );

    if (els.tabsBar) {
      els.tabsBar.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
        const idx = VIEW_ORDER.indexOf(state.activeView);
        const nextIdx =
          e.key === 'ArrowRight'
            ? (idx + 1) % VIEW_ORDER.length
            : (idx - 1 + VIEW_ORDER.length) % VIEW_ORDER.length;
        e.preventDefault();
        switchView(VIEW_ORDER[nextIdx]);
        const nextBtn = Array.from(els.tabBtns).find((b) => b.dataset.view === VIEW_ORDER[nextIdx]);
        nextBtn?.focus();
      });
    }

    window.addEventListener('resize', () => updateTabIndicator(state.activeView));

    els.periodPills.forEach((btn) =>
      btn.addEventListener('click', () => {
        state.period = btn.dataset.period;
        els.periodPills.forEach((p) => p.classList.toggle('active', p.dataset.period === state.period));
        const isCustom = state.period === 'custom';
        els.customDates.classList.toggle('hidden', !isCustom);
        if (isCustom && (!state.customFrom || !state.customTo)) {
          const now = new Date();
          state.customFrom = toIsoDate(new Date(now.getFullYear(), now.getMonth(), 1));
          state.customTo = toIsoDate(now);
          els.customFrom.value = state.customFrom;
          els.customTo.value = state.customTo;
        }
        renderAll();
      })
    );

    els.customFrom.addEventListener('change', (e) => {
      state.customFrom = e.target.value;
      renderAll();
    });
    els.customTo.addEventListener('change', (e) => {
      state.customTo = e.target.value;
      renderAll();
    });

    els.selectCurrency.addEventListener('change', (e) => {
      repo.updateSettings({ currency: e.target.value });
      renderAll();
    });

    els.btnThemeToggle.addEventListener('click', () => {
      const next = repo.getSettings().theme === 'dark' ? 'light' : 'dark';
      repo.updateSettings({ theme: next });
      renderAll();
    });

    els.btnAddTransaction.addEventListener('click', () => openTransactionModal());
    els.btnEmptyAdd.addEventListener('click', () => openTransactionModal());
    els.btnQuickTransfer.addEventListener('click', () => openTransactionModal(null, 'transfer'));
    els.btnAddAccount.addEventListener('click', () => openAccountModal());
    els.btnAddRecurring.addEventListener('click', () => openRecurringModal());
    els.btnAddCategory.addEventListener('click', () => openCategoryModal());

    els.btnRunDueRecurring.addEventListener('click', () => {
      const count = repo.executeAllDueRecurring();
      renderAll();
      showToast(`Проведено автоплатежей: ${count}`);
    });

    els.chartModeBtns.forEach((btn) =>
      btn.addEventListener('click', () => {
        state.chartMode = btn.dataset.chartMode;
        els.chartModeBtns.forEach((b) => b.classList.toggle('active', b.dataset.chartMode === state.chartMode));
        renderAll();
      })
    );

    els.donutTypeBtns.forEach((btn) =>
      btn.addEventListener('click', () => {
        state.donutType = btn.dataset.donutType;
        els.donutTypeBtns.forEach((b) => b.classList.toggle('active', b.dataset.donutType === state.donutType));
        renderAll();
      })
    );

    // Фильтры журнала операций
    els.txTypeTabs.forEach((btn) =>
      btn.addEventListener('click', () => {
        state.txFilters.type = btn.dataset.txType;
        state.txFilters.categoryId = 'all';
        renderAll();
      })
    );
    els.txSearch.addEventListener('input', (e) => {
      state.txFilters.search = e.target.value;
      renderAll();
    });
    els.txFilterAccount.addEventListener('change', (e) => {
      state.txFilters.accountId = e.target.value;
      renderAll();
    });
    els.txFilterCategory.addEventListener('change', (e) => {
      state.txFilters.categoryId = e.target.value;
      renderAll();
    });
    els.txSort.addEventListener('change', (e) => {
      state.txFilters.sort = e.target.value;
      renderAll();
    });

    const resetFilters = () => {
      state.txFilters = { type: 'all', categoryId: 'all', accountId: 'all', search: '', sort: 'date-desc' };
      renderAll();
    };
    els.btnClearFilters.addEventListener('click', resetFilters);
    els.btnEmptyClear.addEventListener('click', resetFilters);

    els.txSelectAll.addEventListener('change', (e) => {
      const checks = els.txTableBody.querySelectorAll('.tx-row-check');
      checks.forEach((cb) => {
        const id = Number(cb.dataset.txId);
        cb.checked = e.target.checked;
        if (e.target.checked) state.selectedTxIds.add(id);
        else state.selectedTxIds.delete(id);
      });
      updateBulkControls(checks.length);
    });

    els.txTableBody.addEventListener('change', (e) => {
      const cb = e.target.closest('.tx-row-check');
      if (!cb) return;
      const id = Number(cb.dataset.txId);
      if (cb.checked) state.selectedTxIds.add(id);
      else state.selectedTxIds.delete(id);
      updateBulkControls(els.txTableBody.querySelectorAll('.tx-row-check').length);
    });

    els.btnBulkDelete.addEventListener('click', () => {
      const ids = Array.from(state.selectedTxIds);
      if (!ids.length) return;
      openConfirmModal({
        title: 'Удалить выбранные операции?',
        message: `Будет удалено записей: ${ids.length}.`,
        onAccept: () => {
          const count = repo.bulkDeleteTransactions(ids);
          state.selectedTxIds.clear();
          renderAll();
          showToast(`Удалено операций: ${count}`);
        },
      });
    });

    // Делегирование кнопок редактирования, удаления и запуска
    document.addEventListener('click', (e) => {
      const editTx = e.target.closest('[data-edit-tx]');
      if (editTx) return openTransactionModal(Number(editTx.dataset.editTx));

      const delTx = e.target.closest('[data-delete-tx]');
      if (delTx) {
        const tx = repo.getTransactionById(Number(delTx.dataset.deleteTx));
        if (!tx) return;
        const res = repo.deleteTransaction(tx.id);
        if (res.ok) {
          state.selectedTxIds.delete(tx.id);
          renderAll();
          showToast(`Удалено: «${tx.title}»`, res.removed);
        }
        return;
      }

      const editCat = e.target.closest('[data-edit-cat]');
      if (editCat) return openCategoryModal(Number(editCat.dataset.editCat));

      const delCat = e.target.closest('[data-delete-cat]');
      if (delCat) {
        const cat = repo.getCategoryById(Number(delCat.dataset.deleteCat));
        if (!cat) return;
        const linked = repo.store.transactions.filter((t) => t.categoryId === cat.id).length +
          repo.store.recurring.filter((r) => r.categoryId === cat.id).length;
        const alts = repo.getCategories(cat.type).filter((c) => c.id !== cat.id);
        if (linked > 0 && !alts.length) {
          return showToast('Нельзя удалить последнюю категорию этого типа, пока в ней есть операции');
        }
        openConfirmModal({
          title: 'Удалить категорию?',
          message: linked
            ? `В категории «${cat.name}» есть связанные записи (${linked}). Выберите категорию для переноса:`
            : `Удалить категорию «${cat.name}»?`,
          reassignOptions: linked ? alts : null,
          onAccept: () => {
            const res = repo.deleteCategory(cat.id, linked ? els.confirmReassignSelect.value : null);
            if (!res.ok) return showToast(res.error);
            renderAll();
            showToast('Категория удалена');
          },
        });
        return;
      }

      const editAcc = e.target.closest('[data-edit-acc]');
      if (editAcc) return openAccountModal(Number(editAcc.dataset.editAcc));

      const delAcc = e.target.closest('[data-delete-acc]');
      if (delAcc) {
        const acc = repo.getAccountById(Number(delAcc.dataset.deleteAcc));
        if (!acc) return;
        const alts = repo.getAccountsWithBalances().filter((a) => a.id !== acc.id);
        if (!alts.length) return showToast('Нельзя удалить единственный счёт');
        const linked = repo.store.transactions.filter((t) => t.accountId === acc.id || t.toAccountId === acc.id).length;
        openConfirmModal({
          title: 'Удалить счёт?',
          message: linked ? `В счёте «${acc.name}» есть операции (${linked}). Перенести их на:` : `Удалить счёт «${acc.name}»?`,
          reassignOptions: linked ? alts : null,
          onAccept: () => {
            const res = repo.deleteAccount(acc.id, linked ? els.confirmReassignSelect.value : null);
            if (!res.ok) return showToast(res.error);
            renderAll();
            showToast('Счёт удалён');
          },
        });
        return;
      }

      const editRec = e.target.closest('[data-edit-rec]');
      if (editRec) return openRecurringModal(Number(editRec.dataset.editRec));

      const delRec = e.target.closest('[data-delete-rec]');
      if (delRec) {
        repo.deleteRecurring(Number(delRec.dataset.deleteRec));
        renderAll();
        showToast('Шаблон автоплатежа удалён');
        return;
      }

      const runRec = e.target.closest('[data-run-rec]');
      if (runRec) {
        const res = repo.executeRecurring(Number(runRec.dataset.runRec), true);
        if (res.ok) {
          renderAll();
          showToast('Операция по шаблону проведена');
        }
        return;
      }

      const closeBtn = e.target.closest('[data-close-modal]');
      if (closeBtn) {
        const modal = $(closeBtn.dataset.closeModal);
        if (modal) closeModal(modal);
      }
    });

    // Форма операции
    els.txFormTypeBtns.forEach((b) => b.addEventListener('click', () => setTxFormType(b.dataset.txFormType)));
    els.formTx.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = els.txFormId.value ? Number(els.txFormId.value) : null;
      const payload = {
        type: state.txFormType,
        title: els.txFormTitle.value,
        amount: els.txFormAmount.value,
        occurredOn: els.txFormDate.value,
        accountId: els.txFormAccount.value,
        toAccountId: els.txFormToAccount.value,
        categoryId: els.txFormCategory.value,
        note: els.txFormNote.value,
      };
      const res = id ? repo.updateTransaction(id, payload) : repo.createTransaction(payload);
      if (!res.ok) {
        els.txFormError.textContent = res.error;
        els.txFormError.classList.remove('hidden');
        return;
      }
      closeModal(els.modalTx);
      renderAll();
      showToast(id ? 'Операция обновлена' : 'Операция добавлена');
    });

    // Форма категории
    els.catTypeTabs.forEach((b) =>
      b.addEventListener('click', () => {
        state.catFilterType = b.dataset.catType;
        renderAll();
      })
    );
    els.catFormTypeBtns.forEach((b) => b.addEventListener('click', () => setCatFormType(b.dataset.catFormType)));
    els.catColorSwatches.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pick-color]');
      if (!b) return;
      state.catFormColor = b.dataset.pickColor;
      renderCategoryPickers();
    });
    els.catIconPicker.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pick-icon]');
      if (!b) return;
      state.catFormIcon = b.dataset.pickIcon;
      renderCategoryPickers();
    });
    els.formCat.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = els.catFormId.value ? Number(els.catFormId.value) : null;
      const res = id
        ? repo.updateCategory(id, {
            type: state.catFormType,
            name: els.catFormName.value,
            budgetLimit: els.catFormBudget.value,
            color: state.catFormColor,
            icon: state.catFormIcon,
          })
        : repo.createCategory({
            type: state.catFormType,
            name: els.catFormName.value,
            budgetLimit: els.catFormBudget.value,
            color: state.catFormColor,
            icon: state.catFormIcon,
          });
      if (!res.ok) {
        els.catFormError.textContent = res.error;
        els.catFormError.classList.remove('hidden');
        return;
      }
      closeModal(els.modalCat);
      renderAll();
      showToast(id ? 'Категория обновлена' : 'Категория создана');
    });

    // Форма счёта
    els.accColorSwatches.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pick-acc-color]');
      if (!b) return;
      state.accFormColor = b.dataset.pickAccColor;
      renderAccountSwatches();
    });
    els.formAcc.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = els.accFormId.value ? Number(els.accFormId.value) : null;
      const payload = {
        name: els.accFormName.value,
        kind: els.accFormKind.value,
        initialBalance: els.accFormInitial.value,
        color: state.accFormColor,
      };
      const res = id ? repo.updateAccount(id, payload) : repo.createAccount(payload);
      if (!res.ok) {
        els.accFormError.textContent = res.error;
        els.accFormError.classList.remove('hidden');
        return;
      }
      closeModal(els.modalAcc);
      renderAll();
      showToast(id ? 'Счёт обновлён' : 'Счёт добавлен');
    });

    // Форма автоплатежа
    els.recFormTypeBtns.forEach((b) => b.addEventListener('click', () => setRecFormType(b.dataset.recFormType)));
    els.formRec.addEventListener('submit', (e) => {
      e.preventDefault();
      const id = els.recFormId.value ? Number(els.recFormId.value) : null;
      const payload = {
        type: state.recFormType,
        title: els.recFormTitle.value,
        amount: els.recFormAmount.value,
        frequency: els.recFormFreq.value,
        categoryId: els.recFormCategory.value,
        accountId: els.recFormAccount.value,
        nextRunOn: els.recFormNext.value,
        active: els.recFormActive.value === '1',
      };
      const res = id ? repo.updateRecurring(id, payload) : repo.createRecurring(payload);
      if (!res.ok) {
        els.recFormError.textContent = res.error;
        els.recFormError.classList.remove('hidden');
        return;
      }
      closeModal(els.modalRec);
      renderAll();
      showToast(id ? 'Шаблон обновлён' : 'Шаблон создан');
    });

    // Настройки и Импорт / Экспорт / Сброс / Цель
    els.settingsCurrency.addEventListener('change', (e) => {
      repo.updateSettings({ currency: e.target.value });
      renderAll();
      showToast('Валюта обновлена');
    });

    els.settingsThemeBtns.forEach((btn) =>
      btn.addEventListener('click', () => {
        repo.updateSettings({ theme: btn.dataset.setTheme });
        renderAll();
      })
    );

    els.formSettingsGoal.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = Math.max(0, Number(els.settingsGoalInput.value) || 0);
      repo.updateSettings({ monthlySavingsGoal: Math.round(val * 100) / 100 });
      renderAll();
      showToast('Цель накоплений обновлена');
    });

    els.btnExportCsv.addEventListener('click', exportCsv);
    els.btnExportJson.addEventListener('click', exportJsonBackup);

    els.formImport.addEventListener('submit', async (e) => {
      e.preventDefault();
      els.importFormError.classList.add('hidden');
      const file = els.importFileInput.files?.[0];
      if (!file) {
        els.importFormError.textContent = 'Выберите файл (.json или .csv) для импорта';
        els.importFormError.classList.remove('hidden');
        return;
      }
      const text = await file.text();
      const isJson = file.name.toLowerCase().endsWith('.json') || text.trim().startsWith('{');
      const res = isJson
        ? repo.importJsonBackup(text, els.importMode.value)
        : repo.importCsvTransactions(text, els.importTargetAccount.value);

      if (!res.ok) {
        els.importFormError.textContent = res.error;
        els.importFormError.classList.remove('hidden');
        return;
      }
      els.importFileInput.value = '';
      renderAll();
      const skipInfo = res.skipped ? `, пропущено: ${res.skipped}` : '';
      showToast(`Импортировано операций: ${res.imported}${skipInfo}`);
    });

    els.btnResetDemo.addEventListener('click', () => {
      openConfirmModal({
        title: 'Сбросить демонстрационные данные?',
        message: 'Текущие операции, счета, категории и шаблоны будут заменены исходными демо-данными.',
        acceptLabel: 'Сбросить',
        onAccept: () => {
          repo.resetDemo();
          state.selectedTxIds.clear();
          renderAll();
          showToast('Демо-данные восстановлены');
        },
      });
    });

    els.btnConfirmAccept.addEventListener('click', () => {
      const action = state.confirmAction;
      closeModal(els.modalConfirm);
      state.confirmAction = null;
      if (typeof action === 'function') action();
    });

    els.btnEditGoal.addEventListener('click', () => {
      els.goalFormInput.value = String(repo.getSettings().monthlySavingsGoal || 0);
      openModal(els.modalGoal);
      setTimeout(() => els.goalFormInput.focus(), 40);
    });
    els.formGoal.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = Math.max(0, Number(els.goalFormInput.value) || 0);
      repo.updateSettings({ monthlySavingsGoal: Math.round(val * 100) / 100 });
      closeModal(els.modalGoal);
      renderAll();
      showToast('Цель накоплений обновлена');
    });

    document.querySelectorAll('.modal-overlay').forEach((overlay) => {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) closeModal(overlay);
      });
    });

    // Горячие клавиши: N (новая операция), Ctrl+K (поиск), 1-7 (вкладки), Esc (закрыть)
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(closeModal);
        els.appShell.classList.remove('sidebar-open');
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(closeModal);
        switchView('transactions');
        setTimeout(() => els.txSearch.focus(), 60);
        return;
      }

      const tag = document.activeElement?.tagName;
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || document.activeElement?.isContentEditable;
      const anyModalOpen = Boolean(document.querySelector('.modal-overlay:not(.hidden)'));
      if (isTyping || anyModalOpen || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === 'n' || e.key === 'N' || e.key === 'т' || e.key === 'Т') {
        e.preventDefault();
        openTransactionModal();
        return;
      }

      if (/^[1-7]$/.test(e.key)) {
        const target = VIEW_ORDER[Number(e.key) - 1];
        if (target) {
          e.preventDefault();
          switchView(target);
        }
      }
    });
  }

  bindEvents();
  const initialHash = location.hash.replace('#', '');
  const initialView = VIEW_ORDER.includes(initialHash) ? initialHash : 'dashboard';
  switchView(initialView, false);
})();
