import { db } from './index';
import { users, companies, currencies, products, expenseBooks, warehouses } from './schema';
import { hashPassword } from '@/lib/auth';

async function seed() {
  console.log('🌱 Seeding database...');

  try {
    // Create default admin user
    const hashedPassword = await hashPassword('aria1234');
    
    await db.insert(users).values({
      email: 'turkman',
      password: hashedPassword,
      fullName: 'مدیر ترکمن',
      role: 'admin',
      isActive: true,
    }).onConflictDoNothing();

    console.log('✅ Admin user created');

    // Create default companies (Arya / Turkmen — align with companyIdForKey defaults)
    await db.insert(companies).values([
      {
        key: 'arya',
        name: 'آزیا آریا لمتید',
        nameEn: 'Azya Aria LTD',
        taxId: 'TAX-ARYA',
        registrationNumber: 'REG-ARYA',
        isActive: true,
      },
      {
        key: 'turkmen',
        name: 'ترکمن پترولیم',
        nameEn: 'Turkmen Petroleum',
        taxId: 'TAX-TURKMEN',
        registrationNumber: 'REG-TURKMEN',
        isActive: true,
      },
    ]).onConflictDoNothing();

    console.log('✅ Companies created');

    await db.insert(warehouses).values([
      {
        companyId: 1,
        code: 'WH-MAIN',
        name: 'گدام اصلی آria',
        location: 'Herat',
        type: 'warehouse',
        unit: 'ton',
        capacity: '50000',
        isActive: true,
      },
      {
        companyId: 2,
        code: 'WH-TKM',
        name: 'گدام ترکمن',
        location: 'Ashgabat',
        type: 'warehouse',
        unit: 'ton',
        capacity: '30000',
        isActive: true,
      },
    ]).onConflictDoNothing();

    console.log('✅ Warehouses created');

    // Create currencies
    await db.insert(currencies).values([
      { code: 'USD', symbol: '$', name: 'US Dollar', nameLocal: 'دلار آمریکا', isActive: true },
      { code: 'EUR', symbol: '€', name: 'Euro', nameLocal: 'یورو', isActive: true },
      { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', nameLocal: 'درهم امارات', isActive: true },
      { code: 'AFN', symbol: '؋', name: 'Afghan Afghani', nameLocal: 'افغانی', isActive: true },
      { code: 'IRR', symbol: '﷼', name: 'Iranian Rial', nameLocal: 'ریال ایران', isActive: true },
    ]).onConflictDoNothing();

    console.log('✅ Currencies created');

    // Create products
    await db.insert(products).values([
      { code: 'DIESEL', name: 'دیزل', nameEn: 'Diesel', category: 'fuel', unit: 'ton', isActive: true },
      { code: 'DIESEL-LS', name: 'دیزل کم‌گوگرد', nameEn: 'Low Sulfur Diesel', category: 'fuel', unit: 'ton', isActive: true },
      { code: 'PETROL', name: 'پترول', nameEn: 'Petrol', category: 'fuel', unit: 'ton', isActive: true },
      { code: 'PETROL-92', name: 'پترول 92', nameEn: 'Petrol 92', category: 'fuel', unit: 'ton', isActive: true },
      { code: 'GAS', name: 'گاز', nameEn: 'Gas', category: 'fuel', unit: 'ton', isActive: true },
      { code: 'LPG', name: 'گاز مایع', nameEn: 'LPG', category: 'fuel', unit: 'ton', isActive: true },
      { code: 'JET-FUEL', name: 'سوخت جت', nameEn: 'Jet Fuel', category: 'fuel', unit: 'ton', isActive: true },
      { code: 'OIL', name: 'روغن', nameEn: 'Oil', category: 'oil', unit: 'ton', isActive: true },
    ]).onConflictDoNothing();

    console.log('✅ Products created');

    await db.insert(expenseBooks).values([
      { code: 'bank_commission', name: 'کمیشن بانکی', nameEn: 'Bank commission', kind: 'company', sortOrder: 1 },
      { code: 'balance_expenses', name: 'مصارف بیلانس', nameEn: 'Balance expenses', kind: 'company', sortOrder: 2 },
      { code: 'duplicate_tariffs', name: 'تعرفه‌های تکراری و مصارف قابل مجرایی', nameEn: 'Duplicate tariffs', kind: 'company', sortOrder: 3 },
      { code: 'misc', name: 'مصارف متفرقه', nameEn: 'Company miscellaneous', kind: 'company', sortOrder: 4 },
      { code: 'goods', name: 'مصارف بالای اجناس', nameEn: 'Expenses on goods', kind: 'goods', sortOrder: 5 },
    ]).onConflictDoNothing();

    console.log('✅ Expense books created');

    console.log('🎉 Seeding completed successfully!');
  } catch (error) {
    console.error('❌ Seeding failed:', error);
    throw error;
  }
}

seed()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
