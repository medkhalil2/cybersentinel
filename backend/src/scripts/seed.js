import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { DetectionRule } from '../models/DetectionRule.js';
import { config } from 'dotenv';
import { DEFAULT_RULES } from '../config/defaultRules.js';

config();

async function seedDatabase() {
  if (process.env.NODE_ENV === 'production') {
    console.error('Refusing to run the demo seed in production: it deletes all users and rules.');
    process.exit(1);
  }

  try {
    const mongoUri = process.env.MONGODB_URI || 'mongodb://admin:changeme@localhost:27017/cybersentinel?authSource=admin';
    
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB');

    // Clear existing data (optional - comment out for production)
    await User.deleteMany({});
    await DetectionRule.deleteMany({});
    console.log('Cleared existing data');

    // Create default admin user
    const adminPassword = await User.hashPassword('AdminPass123!');
    const admin = await User.create({
      name: 'Admin User',
      email: 'admin@cybersentinel.local',
      passwordHash: adminPassword,
      role: 'admin',
      isActive: true,
    });
    console.log('Created admin user:', admin.email);

    // Create default analyst user
    const analystPassword = await User.hashPassword('AnalystPass123!');
    const analyst = await User.create({
      name: 'Security Analyst',
      email: 'analyst@cybersentinel.local',
      passwordHash: analystPassword,
      role: 'analyst',
      isActive: true,
    });
    console.log('Created analyst user:', analyst.email);

    // Create default viewer user
    const viewerPassword = await User.hashPassword('ViewerPass123!');
    const viewer = await User.create({
      name: 'Readonly Viewer',
      email: 'viewer@cybersentinel.local',
      passwordHash: viewerPassword,
      role: 'viewer',
      isActive: true,
    });
    console.log('Created viewer user:', viewer.email);

    // Create default detection rules
    const rules = DEFAULT_RULES.map((rule) => ({ ...rule, createdBy: admin._id }));

    for (const rule of rules) {
      await DetectionRule.create(rule);
    }
    console.log(`Created ${rules.length} detection rules`);

    console.log('\n✅ Database seeded successfully!');
    console.log('\nDefault credentials:');
    console.log('  Admin:    admin@cybersentinel.local / AdminPass123!');
    console.log('  Analyst:  analyst@cybersentinel.local / AnalystPass123!');
    console.log('  Viewer:   viewer@cybersentinel.local / ViewerPass123!');
    
    process.exit(0);
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  }
}

seedDatabase();