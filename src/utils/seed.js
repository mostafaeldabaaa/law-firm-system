/**
 * Seed script: populates the database with a realistic sample dataset
 * (admin, lawyers, clients, a case, a session, a task) so the API can
 * be explored immediately after setup without manually creating every
 * record by hand.
 *
 * Usage: npm run seed
 */
require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const logger = require('./logger');

const { User } = require('../models/User');
const Lawyer = require('../models/Lawyer');
const Client = require('../models/Client');
const { Case } = require('../models/Case');
const Session = require('../models/Session');

const seed = async () => {
  await connectDB();

  logger.info('Clearing existing data...');
  await Promise.all([
    User.deleteMany({}),
    Lawyer.deleteMany({}),
    Client.deleteMany({}),
    Case.deleteMany({}),
    Session.deleteMany({}),
  ]);

  logger.info('Creating users...');
  const admin = await User.create({
    firstName: 'Sarah',
    lastName: 'Admin',
    email: 'admin@lawfirm.com',
    password: 'Admin@12345',
    role: 'super_admin',
  });

  const lawyerUser1 = await User.create({
    firstName: 'Ahmed',
    lastName: 'Hassan',
    email: 'ahmed.hassan@lawfirm.com',
    password: 'Lawyer@12345',
    role: 'senior_lawyer',
  });

  const lawyerUser2 = await User.create({
    firstName: 'Mona',
    lastName: 'Tarek',
    email: 'mona.tarek@lawfirm.com',
    password: 'Lawyer@12345',
    role: 'lawyer',
  });

  const clientUser = await User.create({
    firstName: 'Khaled',
    lastName: 'Ibrahim',
    email: 'khaled.ibrahim@client.com',
    password: 'Client@12345',
    role: 'client',
  });

  logger.info('Creating lawyer profiles...');
  const lawyer1 = await Lawyer.create({
    user: lawyerUser1._id,
    barNumber: 'BAR-001234',
    specialties: ['Commercial Law', 'Corporate Law'],
    yearsOfExperience: 12,
    hourlyRate: 150,
    performance: {
      casesClosed: 143,
      casesWon: 124,
      casesLost: 19,
      activeCases: 8,
      averageResolutionDays: 45,
      revenueGenerated: 250000,
      attendanceRate: 96,
      lastCalculatedAt: new Date(),
    },
  });

  const lawyer2 = await Lawyer.create({
    user: lawyerUser2._id,
    barNumber: 'BAR-005678',
    specialties: ['Family Law', 'Labor Law'],
    yearsOfExperience: 5,
    hourlyRate: 90,
  });

  logger.info('Creating client...');
  const client = await Client.create({
    user: clientUser._id,
    type: 'individual',
    fullName: 'Khaled Ibrahim',
    email: 'khaled.ibrahim@client.com',
    phone: '+20-100-000-0000',
    assignedLawyer: lawyer1._id,
  });

  logger.info('Creating sample case...');
  const sampleCase = await Case.create({
    caseNumber: 'CASE-2026-000001',
    title: 'Commercial Contract Dispute - ABC Trading Co.',
    description: 'Breach of contract dispute regarding a commercial supply agreement.',
    caseType: 'Commercial',
    status: 'active',
    client: client._id,
    leadLawyer: lawyer1._id,
    assignedLawyers: [lawyer1._id, lawyer2._id],
    court: 'Cairo Economic Court',
    opposingParty: 'ABC Trading Co.',
    estimatedValue: 75000,
    timeline: [
      { type: 'CASE_CREATED', description: 'Case created and assigned.', performedBy: admin._id },
      { type: 'STATUS_CHANGE', description: "Status changed from 'draft' to 'under_review'.", performedBy: admin._id },
      { type: 'STATUS_CHANGE', description: "Status changed from 'under_review' to 'active'.", performedBy: admin._id },
    ],
  });

  logger.info('Creating sample session...');
  const startTime = new Date();
  startTime.setDate(startTime.getDate() + 7);
  startTime.setHours(10, 0, 0, 0);
  const endTime = new Date(startTime);
  endTime.setHours(11, 30, 0, 0);

  await Session.create({
    case: sampleCase._id,
    type: 'court_hearing',
    title: 'First Hearing - Commercial Contract Dispute',
    location: 'Cairo Economic Court, Room 4',
    startTime,
    endTime,
    lawyer: lawyer1._id,
    attendees: [{ user: clientUser._id, role: 'client', attended: null }],
  });

  logger.info('✅ Seed completed successfully!');
  logger.info('--- Sample credentials ---');
  logger.info('Super Admin: admin@lawfirm.com / Admin@12345');
  logger.info('Senior Lawyer: ahmed.hassan@lawfirm.com / Lawyer@12345');
  logger.info('Lawyer: mona.tarek@lawfirm.com / Lawyer@12345');
  logger.info('Client: khaled.ibrahim@client.com / Client@12345');

  await mongoose.connection.close();
  process.exit(0);
};

seed().catch(async (err) => {
  logger.error(`Seed failed: ${err.message}`);
  await mongoose.connection.close();
  process.exit(1);
});
