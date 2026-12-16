// LAYER 4: PRESENTATION — Bilingual EN / বাংলা strings.

export type Lang = 'en' | 'bn';

export const copy = {
  en: {
    appName: 'Hishabe Khata',
    settings: 'Settings',
    todaySell: "Today's Sell",
    customerDue: 'Customer Due',
    todayExpense: "Today's Expense",
    todayProfit: "Today's Profit",
    quickMenu: 'Business Modules',
    recentActivity: 'Recent Sales',
    sell: 'Sell',
    buy: 'Buy',
    dueBook: 'Due Book',
    stock: 'Stock',
    expense: 'Expense',
    contact: 'Contact',
    history: 'Sales',
    report: 'Report',
    home: 'Home',
  },
  bn: {
    appName: 'হিসাবে খাতা',
    settings: 'সেটিংস',
    todaySell: 'আজকের বিক্রি',
    customerDue: 'কাস্টমার বাকি',
    todayExpense: 'আজকের খরচ',
    todayProfit: 'আজকের লাভ',
    quickMenu: 'ব্যবসার মডিউল',
    recentActivity: 'সাম্প্রতিক বিক্রি',
    sell: 'বিক্রি',
    buy: 'কেনা',
    dueBook: 'বাকি খাতা',
    stock: 'স্টক',
    expense: 'খরচ',
    contact: 'যোগাযোগ',
    history: 'বিক্রির তালিকা',
    report: 'রিপোর্ট',
    home: 'হোম',
  },
} as const;
